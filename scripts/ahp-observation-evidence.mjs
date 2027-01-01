import fs from "node:fs/promises";

export const AHP_EVIDENCE_SCHEMA = "aro-ahp-observation";
export const NO_EXISTING_SESSION =
  "NO_EXISTING_SESSION: no existing AHP sessions or chats were listed; no session or chat was created.";
export const EXPECTED_PACKAGE = "@microsoft/agent-host-protocol";
export const EXPECTED_PACKAGE_VERSION = "1.1.0";
export const EXPECTED_VSCODE_VERSION = "1.151.1";

const isRecord = (value) =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isDigest = (value) =>
  typeof value === "string" && /^sha256:[0-9a-f]{64}$/.test(value);

function pushError(errors, condition, message) {
  if (!condition) errors.push(message);
}

function secretLikeStrings(value, location = "$", errors = []) {
  if (typeof value === "string") {
    if (/\b(?:gho_|ghp_|github_pat_|sk-|Bearer\s+)/i.test(value)) {
      errors.push(`${location}: credential-like string is forbidden`);
    }
    if (/[?&](?:tkn|token|access_token)=/i.test(value)) {
      errors.push(`${location}: token query is forbidden`);
    }
    if (/^(?:ws|wss):\/\//i.test(value)) {
      errors.push(`${location}: endpoint URL is forbidden; retain only trust metadata`);
    }
    if (value.startsWith("ahp-") && value.includes(":/")) {
      errors.push(`${location}: raw AHP channel URI is forbidden; use a digest`);
    }
    return errors;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) =>
      secretLikeStrings(item, `${location}[${index}]`, errors),
    );
    return errors;
  }
  if (isRecord(value)) {
    for (const [key, item] of Object.entries(value)) {
      if (/(?:connectionToken|accessToken|refreshToken)/i.test(key)) {
        errors.push(`${location}.${key}: secret-bearing key is forbidden`);
      } else {
        secretLikeStrings(item, `${location}.${key}`, errors);
      }
    }
  }
  return errors;
}

export function validateAhpObservation(value) {
  const errors = [];
  pushError(errors, isRecord(value), "evidence must be an object");
  if (!isRecord(value)) return { ok: false, errors };

  pushError(
    errors,
    value.schema === AHP_EVIDENCE_SCHEMA,
    `schema must be ${AHP_EVIDENCE_SCHEMA}`,
  );
  pushError(errors, value.schemaVersion === 1, "schemaVersion must be 1");
  pushError(errors, value.packet === "AHP-01", "packet must be AHP-01");
  pushError(
    errors,
    value.status === "observed" || value.status === "terminal-blocker",
    "status must be observed or terminal-blocker",
  );

  errors.push(...secretLikeStrings(value));

  if (value.status === "terminal-blocker") {
    const blocker = isRecord(value.blocker) ? value.blocker : {};
    pushError(
      errors,
      ["runtime-unavailable", "endpoint-unavailable", "protocol-mismatch", "stop-condition"].includes(
        blocker.kind,
      ),
      "terminal blocker kind must be explicit",
    );
    pushError(
      errors,
      typeof blocker.reason === "string" && blocker.reason.length > 0,
      "terminal blocker reason is required",
    );
    const operations = isRecord(value.operations) ? value.operations : {};
    for (const name of [
      "createSession",
      "createChat",
      "startTurn",
      "invokeTool",
      "approve",
      "cancel",
      "authenticateProvider",
      "mutate",
    ]) {
      pushError(
        errors,
        operations[name] === false,
        `operations.${name} must be false`,
      );
    }
    const quota = isRecord(value.quota) ? value.quota : {};
    pushError(
      errors,
      quota.consumed === false &&
        quota.units === 0 &&
        quota.modelRequest === false,
      "terminal blocker quota flags must remain false and zero",
    );
    return errors.length === 0 ? { ok: true } : { ok: false, errors };
  }

  const identity = isRecord(value.identity) ? value.identity : {};
  const ahpClient = isRecord(identity.ahpClient) ? identity.ahpClient : {};
  pushError(
    errors,
    identity.vscode === EXPECTED_VSCODE_VERSION,
    `identity.vscode must be ${EXPECTED_VSCODE_VERSION}`,
  );
  pushError(
    errors,
    ahpClient.package === EXPECTED_PACKAGE &&
      ahpClient.version === EXPECTED_PACKAGE_VERSION,
    `identity.ahpClient must be ${EXPECTED_PACKAGE}@${EXPECTED_PACKAGE_VERSION}`,
  );
  pushError(
    errors,
    typeof identity.clientId === "string" &&
      /^aro-ahp-observation-vscode-1\.151\.1-[0-9a-f]{64}$/.test(
        identity.clientId,
      ),
    "identity.clientId must be the installation-scoped AHP client identity",
  );
  pushError(
    errors,
    typeof identity.clientIdDigest === "string" &&
      /^aro-ahp-observation:[0-9a-f]{64}$/.test(identity.clientIdDigest),
    "identity.clientIdDigest must be a stable redacted clientId",
  );
  pushError(
    errors,
    identity.serverName === "vscode-agent-host" &&
      identity.serverVersion === EXPECTED_VSCODE_VERSION,
    "server identity must be the exact VS Code Agent Host",
  );

  const endpoint = isRecord(value.endpointTrust) ? value.endpointTrust : {};
  pushError(
    errors,
    endpoint.transport === "websocket" &&
      endpoint.locality === "loopback" &&
      endpoint.registrationCount === 1 &&
      endpoint.redirectObserved === false,
    "endpointTrust must prove one loopback WebSocket endpoint and no redirect",
  );
  pushError(
    errors,
    endpoint.tokenPresentInProcessMemory === true &&
      endpoint.tokenInCommandLine === false &&
      endpoint.tokenInEnvironment === false &&
      endpoint.tokenInLog === false &&
      endpoint.tokenInArtifact === false,
    "token containment flags must fail closed",
  );

  const protocol = isRecord(value.protocol) ? value.protocol : {};
  pushError(
    errors,
    Array.isArray(protocol.offered) &&
      protocol.offered.length > 0 &&
      protocol.offered.every(
        (item) => typeof item === "string" && /^\d+\.\d+\.\d+$/.test(item),
      ) &&
      protocol.offered.includes(protocol.selected),
    "protocol selected version must be one of the exact offered versions",
  );
  pushError(
    errors,
    isDigest(protocol.serverGeneration),
    "protocol.serverGeneration must be a SHA-256 digest",
  );
  pushError(
    errors,
    protocol.reconnectContinuity === true &&
      protocol.generationDiscontinuity === false &&
      ["replay", "snapshot"].includes(protocol.reconnectResult),
    "protocol reconnect and generation continuity must be proven",
  );

  const operations = isRecord(value.operations) ? value.operations : {};
  for (const name of [
    "createSession",
    "createChat",
    "startTurn",
    "invokeTool",
    "approve",
    "cancel",
    "authenticateProvider",
    "mutate",
  ]) {
    pushError(errors, operations[name] === false, `operations.${name} must be false`);
  }
  const quota = isRecord(value.quota) ? value.quota : {};
  pushError(
    errors,
    quota.consumed === false &&
      quota.units === 0 &&
      quota.modelRequest === false &&
      quota.flag === "not-consumed",
    "quota must remain unconsumed with zero units",
  );

  const snapshots = Array.isArray(value.snapshots) ? value.snapshots : [];
  pushError(
    errors,
    snapshots.length === 3,
    "exactly three redacted snapshots are required",
  );
  const labels = snapshots.map((snapshot) =>
    isRecord(snapshot) ? snapshot.label : undefined,
  );
  pushError(
    errors,
    JSON.stringify(labels) === JSON.stringify(["initial", "+10s", "+60s"]),
    "snapshot labels must be exactly initial, +10s, +60s",
  );
  for (const [index, snapshot] of snapshots.entries()) {
    pushError(errors, isRecord(snapshot), `snapshots[${index}] must be an object`);
    if (!isRecord(snapshot)) continue;
    pushError(
      errors,
      Number.isInteger(snapshot.serverSeq) && snapshot.serverSeq >= 0,
      `snapshots[${index}].serverSeq must be a non-negative integer`,
    );
    pushError(
      errors,
      Number.isInteger(snapshot.existingSessionCount) &&
        snapshot.existingSessionCount >= 0,
      `snapshots[${index}].existingSessionCount must be non-negative`,
    );
    const channels = Array.isArray(snapshot.channels) ? snapshot.channels : [];
    pushError(
      errors,
      channels.length === new Set(channels.map((item) => item.resourceDigest)).size,
      `snapshots[${index}] channel digests must be unique`,
    );
    pushError(
      errors,
      channels.every(
        (item) =>
          isRecord(item) &&
          ["root", "session", "chat"].includes(item.kind) &&
          isDigest(item.resourceDigest) &&
          isDigest(item.stateDigest) &&
          Number.isInteger(item.fromSeq) &&
          item.fromSeq >= 0,
      ),
      `snapshots[${index}] channels must be fully redacted and sequenced`,
    );
  }
  if (
    snapshots.length > 1 &&
    snapshots.every((snapshot) => Number.isInteger(snapshot.serverSeq))
  ) {
    pushError(
      errors,
      snapshots[0].serverSeq <= snapshots[1].serverSeq &&
        snapshots[1].serverSeq <= snapshots[2].serverSeq,
      "snapshot server sequences must not move backwards",
    );
  }

  const allEmpty =
    snapshots.length > 0 &&
    snapshots.every(
      (snapshot) =>
        snapshot.existingSessionCount === 0 && snapshot.existingChatCount === 0,
    );
  if (allEmpty) {
    pushError(
      errors,
      value.noExistingSession === NO_EXISTING_SESSION,
      `noExistingSession must be exactly ${JSON.stringify(NO_EXISTING_SESSION)}`,
    );
  }

  return errors.length === 0 ? { ok: true } : { ok: false, errors };
}

export async function readAndValidateAhpObservation(file) {
  let value;
  try {
    value = JSON.parse(await fs.readFile(file, "utf8"));
  } catch (error) {
    return { ok: false, errors: [`${file}: invalid JSON: ${error.message}`] };
  }
  const result = validateAhpObservation(value);
  return result.ok
    ? { ok: true, value }
    : { ok: false, errors: result.errors.map((error) => `${file}: ${error}`) };
}
