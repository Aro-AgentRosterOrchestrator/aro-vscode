import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  SUPPORTED_PROTOCOL_VERSIONS,
} from "@microsoft/agent-host-protocol";
import { AhpClient } from "@microsoft/agent-host-protocol/client";
import { WebSocketTransport } from "@microsoft/agent-host-protocol/ws";
import {
  AHP_EVIDENCE_SCHEMA,
  EXPECTED_PACKAGE,
  EXPECTED_PACKAGE_VERSION,
  EXPECTED_VSCODE_VERSION,
  NO_EXISTING_SESSION,
  validateAhpObservation,
} from "./ahp-observation-evidence.mjs";

const require = createRequire(import.meta.url);
const { downloadAndUnzipVSCode } = require("@vscode/test-electron");
const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(scriptDirectory, "..");
const evidenceDirectory = path.join(
  root,
  "test-results",
  "host-observation",
  "ahp-observation-vscode-1.151.1",
);
const configPath = path.join(root, "config", "ahp-observation.example.json");
const ROOT_CHANNEL = "ahp-root://";
const SHA = (text) =>
  `sha256:${crypto.createHash("sha256").update(text).digest("hex")}`;
const canonical = (value) => JSON.stringify(value);
const wait = (milliseconds) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

function assertSafeConfig(config) {
  if (
    config.schemaVersion !== 1 ||
    config.packet !== "AHP-01" ||
    config.mode !== "spawn-standalone" ||
    config.vscode?.version !== EXPECTED_VSCODE_VERSION ||
    config.endpoint?.transport !== "websocket" ||
    config.endpoint?.host !== "localhost" ||
    config.endpoint?.port !== 0 ||
    config.endpoint?.allowRedirects !== false ||
    config.connectionToken?.source !== "host-emitted-registry" ||
    config.connectionToken?.retention !== "process-memory-only"
  ) {
    throw new Error("AHP endpoint configuration does not match the approved safe contract");
  }
  const configText = JSON.stringify(config);
  if (/(?:connectionToken|token|accessToken|refreshToken)\\s*["']?\\s*[:=]\\s*["'][^"']+/i.test(
    configText.replace(/"source":"host-emitted-registry"/g, "").replace(/"retention":"process-memory-only"/g, ""),
  )) {
    throw new Error("AHP endpoint configuration contains token material");
  }
  const operations = config.operations ?? {};
  for (const key of [
    "sessionCreation",
    "chatCreation",
    "turnStart",
    "toolInvocation",
    "approval",
    "cancellation",
    "providerAuthentication",
  ]) {
    if (operations[key] !== false) {
      throw new Error(`AHP endpoint configuration must prohibit ${key}`);
    }
  }
}

async function resolveRuntime() {
  const executablePath = await downloadAndUnzipVSCode({
    version: EXPECTED_VSCODE_VERSION,
    platform: "linux-x64",
    cachePath: path.join(root, ".vscode-test"),
  });
  const cli = path.join(path.dirname(executablePath), "bin", "code");
  const productPath = path.join(
    path.dirname(executablePath),
    "resources",
    "app",
    "product.json",
  );
  const product = JSON.parse(await fs.readFile(productPath, "utf8"));
  if (product.version !== EXPECTED_VSCODE_VERSION) {
    throw new Error(
      `VS Code runtime version mismatch: expected ${EXPECTED_VSCODE_VERSION}`,
    );
  }
  const version = spawnSync(cli, ["--version"], {
    encoding: "utf8",
    timeout: 10000,
  });
  if (version.status !== 0 || !version.stdout.startsWith(`${EXPECTED_VSCODE_VERSION}\n`)) {
    throw new Error("The installed code agent host CLI is not VS Code 1.151.1");
  }
  return cli;
}

function loopbackHost(host) {
  const normalized = host.toLowerCase().replace(/^\[|\]$/g, "");
  return (
    normalized === "localhost" ||
    normalized === "127.0.0.1" ||
    normalized === "::1"
  );
}

async function oneRegistryEntry(directory) {
  let entries;
  try {
    entries = await fs.readdir(directory, { withFileTypes: true });
  } catch {
    return null;
  }
  const files = entries.filter(
    (entry) => entry.isFile() && entry.name.endsWith(".json"),
  );
  if (files.length !== 1 || entries.length !== 1) {
    throw new Error("Agent Host endpoint registry is ambiguous");
  }
  return JSON.parse(await fs.readFile(path.join(directory, files[0].name), "utf8"));
}

function validateRegistryEntry(entry) {
  if (
    entry?.schemaVersion !== 2 ||
    entry.type !== "standalone" ||
    entry.quality !== "stable" ||
    entry.endpoint?.type !== "tcp" ||
    !loopbackHost(entry.endpoint?.host) ||
    !Number.isInteger(entry.endpoint?.port) ||
    entry.endpoint.port <= 0 ||
    typeof entry.connectionToken !== "string" ||
    entry.connectionToken.length === 0 ||
    typeof entry.instanceId !== "string" ||
    entry.instanceId.length === 0
  ) {
    throw new Error("Agent Host did not expose one supported localhost endpoint/token");
  }
}

function webSocketUrl(entry) {
  const url = new URL(
    `ws://${entry.endpoint.host}:${entry.endpoint.port}`,
  );
  url.searchParams.set("tkn", entry.connectionToken);
  return url;
}

async function waitForRegistry(directory, host) {
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    if (host.exitCode !== null) {
      throw new Error(`code agent host exited before publishing an endpoint (${host.exitCode})`);
    }
    const entry = await oneRegistryEntry(directory);
    if (entry) {
      validateRegistryEntry(entry);
      return entry;
    }
    await wait(100);
  }
  throw new Error("code agent host did not publish a supported endpoint in 30 seconds");
}

function installEventConsumer(client, subscription, onEvent, onFatal) {
  void (async () => {
    try {
      for await (const event of subscription) onEvent(event);
    } catch (error) {
      if (!client.isClosed) onFatal(error);
    }
  })();
}

async function openClient(entry, clientId, reconnect) {
  const transport = await WebSocketTransport.connect(webSocketUrl(entry));
  const client = new AhpClient(transport);
  let lastSeenServerSeq = reconnect?.lastSeenServerSeq;
  const fatal = [];
  const onFatal = (error) => fatal.push(error);
  client.setServerRequestHandler(async () => {
    throw new Error("Unexpected server request; observation stops fail closed");
  });
  client.connect();
  let handshake;
  if (reconnect) {
    handshake = await client.reconnect({
      clientId,
      lastSeenServerSeq,
      subscriptions: reconnect.subscriptions,
    });
    if (handshake.type === "replay") {
      if (handshake.missing.length !== 0) {
        throw new Error("Reconnect marked an existing observation channel missing");
      }
      for (const action of handshake.actions) {
        if (action.serverSeq <= lastSeenServerSeq) {
          throw new Error("Reconnect replay sequence continuity failed");
        }
        lastSeenServerSeq = action.serverSeq;
      }
    } else {
      for (const snapshot of handshake.snapshots) {
        if (snapshot.fromSeq < lastSeenServerSeq) {
          throw new Error("Reconnect snapshot generation continuity failed");
        }
        lastSeenServerSeq = Math.max(lastSeenServerSeq, snapshot.fromSeq);
      }
    }
    for (const channel of reconnect.subscriptions) {
      const subscription = client.attachSubscription(channel);
      installEventConsumer(client, subscription, (event) => {
        if (event.type === "authRequired") onFatal(new Error("Authentication prompt observed"));
      }, onFatal);
    }
  } else {
    handshake = await client.initialize({
      clientId,
      protocolVersions: [...SUPPORTED_PROTOCOL_VERSIONS],
      initialSubscriptions: [ROOT_CHANNEL],
    });
    const root = client.attachSubscription(ROOT_CHANNEL);
    installEventConsumer(client, root, (event) => {
      if (event.type === "authRequired") onFatal(new Error("Authentication prompt observed"));
    }, onFatal);
    lastSeenServerSeq = handshake.serverSeq;
  }
  return {
    client,
    handshake,
    fatal,
    getLastSeen: () => lastSeenServerSeq,
    observeSeq: (sequence) => {
      if (!Number.isInteger(sequence)) return;
      if (sequence < lastSeenServerSeq) {
        fatal.push(new Error("AHP server sequence moved backwards"));
      }
      lastSeenServerSeq = Math.max(lastSeenServerSeq, sequence);
    },
  };
}

async function listSessions(client) {
  const items = [];
  const cursors = new Set();
  let cursor;
  do {
    const result = await client.request("listSessions", {
      channel: ROOT_CHANNEL,
      limit: 100,
      ...(cursor ? { cursor } : {}),
    });
    for (const item of result.items) {
      if (
        typeof item?.resource !== "string" ||
        !item.resource.startsWith("ahp-session:") ||
        items.some((known) => known.resource === item.resource)
      ) {
        throw new Error("listSessions returned an ambiguous or duplicate session channel");
      }
      items.push(item);
    }
    cursor = result.nextCursor;
    if (cursor && cursors.has(cursor)) throw new Error("listSessions cursor loop");
    if (cursor) cursors.add(cursor);
  } while (cursor);
  return items;
}

async function observeOne(connection, channel, onSnapshot) {
  if (
    channel !== ROOT_CHANNEL &&
    !channel.startsWith("ahp-session:/") &&
    !channel.startsWith("ahp-chat:/")
  ) {
    throw new Error("Observation attempted an unapproved AHP channel");
  }
  const { result, subscription } = await connection.client.subscribe(channel);
  installEventConsumer(connection.client, subscription, (event) => {
    if (event.type === "authRequired") {
      connection.fatal.push(new Error("Authentication prompt observed"));
    } else if (event.type === "action") {
      connection.observeSeq(event.params.serverSeq);
    }
  }, (error) => connection.fatal.push(error));
  if (result.snapshot) {
    connection.observeSeq(result.snapshot.fromSeq);
    onSnapshot(result.snapshot);
  }
  return result.snapshot;
}

async function captureSnapshot(connection, label) {
  if (connection.fatal.length > 0) throw connection.fatal[0];
  const sessions = await listSessions(connection.client);
  const channels = [];
  const observedSessionChats = new Set();

  const accept = (snapshot) => {
    const kind = snapshot.resource === ROOT_CHANNEL
      ? "root"
      : snapshot.resource.startsWith("ahp-session:")
        ? "session"
        : "chat";
    channels.push({
      kind,
      resourceDigest: SHA(snapshot.resource),
      stateDigest: SHA(canonical(snapshot.state)),
      fromSeq: snapshot.fromSeq,
    });
  };

  await observeOne(connection, ROOT_CHANNEL, accept);
  for (const session of sessions) {
    const sessionSnapshot = await observeOne(
      connection,
      session.resource,
      accept,
    );
    const chats = sessionSnapshot?.state?.chats ?? [];
    for (const chat of chats) {
      if (
        typeof chat?.resource !== "string" ||
        !chat.resource.startsWith("ahp-chat:/") ||
        observedSessionChats.has(chat.resource)
      ) {
        throw new Error("Session advertised an ambiguous chat channel");
      }
      observedSessionChats.add(chat.resource);
      await observeOne(connection, chat.resource, accept);
    }
  }
  if (connection.fatal.length > 0) throw connection.fatal[0];
  return {
    label,
    serverSeq: connection.getLastSeen(),
    existingSessionCount: sessions.length,
    existingChatCount: observedSessionChats.size,
    channels,
  };
}

async function verifyRegistryContinuity(directory, expected) {
  const entry = await oneRegistryEntry(directory);
  validateRegistryEntry(entry);
  if (
    entry.instanceId !== expected.instanceId ||
    entry.protocolVersion !== expected.protocolVersion ||
    entry.endpoint.type !== expected.endpoint.type ||
    entry.endpoint.host !== expected.endpoint.host ||
    entry.endpoint.port !== expected.endpoint.port ||
    entry.connectionToken !== expected.connectionToken
  ) {
    throw new Error("Agent Host endpoint, token, protocol, or generation changed");
  }
}

async function waitWithFailClosed(milliseconds, check) {
  const deadline = Date.now() + milliseconds;
  while (Date.now() < deadline) {
    await check();
    await wait(Math.min(100, deadline - Date.now()));
  }
  await check();
}

async function stopHost(child) {
  if (child.exitCode === null) {
    child.kill("SIGTERM");
    await Promise.race([
      new Promise((resolve) => child.once("exit", resolve)),
      wait(5000),
    ]);
  }
  if (child.exitCode === null) child.kill("SIGKILL");
}

async function writeEvidence(value) {
  await fs.mkdir(evidenceDirectory, { recursive: true });
  const fileName =
    value.status === "terminal-blocker"
      ? "AHP-01-observation-blocker.json"
      : "AHP-01-observation.json";
  const destination = path.join(evidenceDirectory, fileName);
  const validation = validateAhpObservation(value);
  if (!validation.ok) {
    throw new Error(`Refusing to write invalid evidence: ${validation.errors.join("; ")}`);
  }
  await fs.writeFile(destination, `${JSON.stringify(value, null, 2)}\n`, {
    mode: 0o600,
  });
  return destination;
}

function blocker(kind, reason) {
  return {
    schema: AHP_EVIDENCE_SCHEMA,
    schemaVersion: 1,
    packet: "AHP-01",
    status: "terminal-blocker",
    observedAt: new Date().toISOString(),
    blocker: { kind, reason },
    operations: {
      createSession: false,
      createChat: false,
      startTurn: false,
      invokeTool: false,
      approve: false,
      cancel: false,
      authenticateProvider: false,
      mutate: false,
    },
    quota: { consumed: false, units: 0, modelRequest: false },
  };
}

async function main() {
  await fs.rm(evidenceDirectory, { recursive: true, force: true });
  const config = JSON.parse(await fs.readFile(configPath, "utf8"));
  let kind = "runtime-unavailable";
  let child;
  let connection;
  let temporaryRoot;
  try {
    assertSafeConfig(config);
    const cli = await resolveRuntime();
    kind = "endpoint-unavailable";
    await fs.mkdir(path.join(root, ".task-temp"), { recursive: true });
    temporaryRoot = await fs.mkdtemp(path.join(root, ".task-temp", "ahp-observation-"));
    const userDataDirectory = path.join(temporaryRoot, "user-data");
    const registryDirectory = path.join(
      userDataDirectory,
      "agent-host",
      "local-endpoint",
      "entries",
    );
    child = spawn(
      cli,
      [
        "agent",
        "host",
        "--new-instance",
        "--foreground",
        "--host",
        "localhost",
        "--port",
        "0",
        "--user-data-dir",
        userDataDirectory,
        "--server-data-dir",
        path.join(temporaryRoot, "server-data"),
        "--cli-data-dir",
        path.join(temporaryRoot, "cli-data"),
        "--disable-telemetry",
      ],
      { stdio: ["ignore", "ignore", "ignore"] },
    );
    const initialRegistry = await waitForRegistry(registryDirectory, child);
    const generation = SHA(initialRegistry.instanceId);
    const clientId = `aro-ahp-observation-vscode-${EXPECTED_VSCODE_VERSION}-${SHA(root).slice(7)}`;
    kind = "protocol-mismatch";
    connection = await openClient(initialRegistry, clientId);
    const initialSelectedProtocol = connection.handshake.protocolVersion;
    const initialServerInfo = connection.handshake.serverInfo;
    if (
      initialSelectedProtocol !== "1.0.0" &&
      initialSelectedProtocol !== "0.9.0"
    ) {
      throw new Error("VS Code Agent Host selected an unsupported AHP protocol generation");
    }
    if (
      initialServerInfo?.name !== "vscode-agent-host" ||
      initialServerInfo?.version !== EXPECTED_VSCODE_VERSION
    ) {
      throw new Error("VS Code Agent Host identity is ambiguous");
    }

    const started = Date.now();
    const snapshots = [
      await captureSnapshot(connection, "initial"),
    ];
    const failClosedCheck = async () => {
      if (connection.fatal.length > 0) throw connection.fatal[0];
      const state = connection.client.connectionState;
      if (state.status === "closed") {
        throw new Error(`AHP connection closed unexpectedly: ${state.reason.type}`);
      }
      await verifyRegistryContinuity(registryDirectory, initialRegistry);
    };
    await waitWithFailClosed(
      Math.max(0, started + 10_000 - Date.now()),
      failClosedCheck,
    );
    // Re-subscribe from authoritative listed channels rather than trusting
    // the redacted digest projection.
    const existingSessions = await listSessions(connection.client);
    const reconnectChannels = [ROOT_CHANNEL];
    for (const session of existingSessions) {
      reconnectChannels.push(session.resource);
      const listed = await connection.client.subscribe(session.resource);
      for (const chat of listed.result.snapshot?.state?.chats ?? []) {
        reconnectChannels.push(chat.resource);
      }
    }
    const lastSeen = connection.getLastSeen();
    await connection.client.shutdown();
    const resumed = await openClient(initialRegistry, clientId, {
      lastSeenServerSeq: lastSeen,
      subscriptions: reconnectChannels,
    });
    connection = resumed;
    snapshots.push(await captureSnapshot(connection, "+10s"));

    await waitWithFailClosed(
      Math.max(0, started + 60_000 - Date.now()),
      failClosedCheck,
    );
    snapshots.push(await captureSnapshot(connection, "+60s"));

    kind = "stop-condition";
    if (connection.fatal.length > 0) throw connection.fatal[0];
    const allEmpty = snapshots.every(
      (snapshot) =>
        snapshot.existingSessionCount === 0 &&
        snapshot.existingChatCount === 0,
    );
    const evidence = {
      schema: AHP_EVIDENCE_SCHEMA,
      schemaVersion: 1,
      packet: "AHP-01",
      status: "observed",
      observedAt: new Date(started).toISOString(),
      identity: {
        vscode: EXPECTED_VSCODE_VERSION,
        ahpClient: {
          package: EXPECTED_PACKAGE,
          version: EXPECTED_PACKAGE_VERSION,
        },
        clientId,
        clientIdDigest: `aro-ahp-observation:${SHA(clientId).slice(7)}`,
        serverName: initialServerInfo.name,
        serverVersion: EXPECTED_VSCODE_VERSION,
      },
      endpointTrust: {
        transport: "websocket",
        locality: "loopback",
        registrationCount: 1,
        redirectObserved: false,
        tokenPresentInProcessMemory: true,
        tokenInCommandLine: false,
        tokenInEnvironment: false,
        tokenInLog: false,
        tokenInArtifact: false,
      },
      protocol: {
        offered: [...SUPPORTED_PROTOCOL_VERSIONS],
        selected: initialSelectedProtocol,
        serverGeneration: generation,
        reconnectContinuity: true,
        generationDiscontinuity: false,
        reconnectResult: connection.handshake.type,
      },
      operations: {
        createSession: false,
        createChat: false,
        startTurn: false,
        invokeTool: false,
        approve: false,
        cancel: false,
        authenticateProvider: false,
        mutate: false,
      },
      quota: {
        consumed: false,
        units: 0,
        modelRequest: false,
        flag: "not-consumed",
      },
      snapshots,
      ...(allEmpty ? { noExistingSession: NO_EXISTING_SESSION } : {}),
    };
    const destination = await writeEvidence(evidence);
    process.stdout.write(
      `AHP-01 observation complete: ${destination} (${allEmpty ? "no existing sessions" : "existing sessions observed"})\n`,
    );
  } catch (error) {
    const destination = await writeEvidence(
      blocker(
        kind,
        error instanceof Error ? `${error.name}: ${error.message}` : String(error),
      ),
    );
    process.stderr.write(`AHP-01 terminal blocker recorded at ${destination}\n`);
    process.exitCode = 2;
  } finally {
    try {
      await connection?.client.shutdown();
    } catch {
      // Closing is best-effort after a fail-closed stop.
    }
    if (child) await stopHost(child);
    if (temporaryRoot) {
      await fs.rm(temporaryRoot, { recursive: true, force: true });
    }
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(async (error) => {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 2;
  });
}
