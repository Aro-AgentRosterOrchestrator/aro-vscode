import fs from "node:fs/promises";
import path from "node:path";
import { execFileSync, spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const outputDirectory = path.join(root, ".task-temp", "distribution");
const stateDirectory = path.join(outputDirectory, "install-state");
const extensionsDirectory = path.join(stateDirectory, "extensions");
const userDataDirectory = path.join(stateDirectory, "user-data");
const workspaceDirectory = path.join(stateDirectory, "workspace");
const executablePath = path.join(
  root,
  ".vscode-test",
  "vscode-linux-x64-1.151.1",
  "code",
);
const cliPath = path.join(
  root,
  ".vscode-test",
  "vscode-linux-x64-1.151.1",
  "bin",
  "code",
);
const extensionId = "aro-agent-roster-orchestrator.aro-vscode";
const runtimeVersion = "1.151.1";
const reportPath = path.join(outputDirectory, "installation-state-report.json");
let activeDisplay;

function runCode(args) {
  return execFileSync(cliPath, args, {
    encoding: "utf8",
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: undefined,
      DISPLAY: activeDisplay,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
}

function listInstalled() {
  return runCode([
    `--user-data-dir=${userDataDirectory}`,
    `--extensions-dir=${extensionsDirectory}`,
    "--list-extensions",
    "--show-versions",
    "--disable-updates",
  ])
    .split(/\r?\n/u)
    .filter(Boolean);
}

function install(artifactPath) {
  runCode([
    `--user-data-dir=${userDataDirectory}`,
    `--extensions-dir=${extensionsDirectory}`,
    `--install-extension=${artifactPath}`,
    "--force",
    "--disable-updates",
  ]);
}

function uninstall() {
  runCode([
    `--user-data-dir=${userDataDirectory}`,
    `--extensions-dir=${extensionsDirectory}`,
    `--uninstall-extension=${extensionId}`,
    "--disable-updates",
  ]);
}

async function allocateDisplay(child) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(
      () => reject(new Error("Xvfb did not allocate a display")),
      5000,
    );
    let output = "";
    child.stdout.on("data", (chunk) => {
      output += chunk.toString();
      const match = output.match(/^(\d+)\n/u);
      if (match === null) return;
      clearTimeout(timeout);
      resolve(Number.parseInt(match[1], 10));
    });
    child.once("error", (error) => {
      clearTimeout(timeout);
      reject(error);
    });
    child.once("exit", (code) => {
      clearTimeout(timeout);
      reject(new Error(`Xvfb exited before allocation with code ${code}`));
    });
  });
}

async function withXvfb(action) {
  const child = spawn(
    "Xvfb",
    [
      "-displayfd",
      "1",
      "-nolisten",
      "tcp",
      "-screen",
      "0",
      "1280x720x24",
    ],
    { stdio: ["ignore", "pipe", "pipe"] },
  );
  child.stderr.on("data", (chunk) => process.stderr.write(chunk));
  try {
    const display = await allocateDisplay(child);
    return await action(`:${display}`);
  } finally {
    if (child.exitCode === null) {
      child.kill("SIGTERM");
      await Promise.race([
        new Promise((resolve) => child.once("exit", resolve)),
        new Promise((resolve) => setTimeout(resolve, 2000)),
      ]);
      if (child.exitCode === null) child.kill("SIGKILL");
    }
  }
}

async function smoke() {
  await fs.mkdir(outputDirectory, { recursive: true });
  const artifactManifest = JSON.parse(
    await fs.readFile(
      path.join(outputDirectory, "artifact-manifest.json"),
      "utf8",
    ),
  );
  const artifactPath = path.join(root, artifactManifest.artifact.path);
  const product = JSON.parse(
    await fs.readFile(
      path.join(
        path.dirname(executablePath),
        "resources",
        "app",
        "product.json",
      ),
      "utf8",
    ),
  );
  if (product.version !== runtimeVersion) {
    throw new Error(`Expected VS Code ${runtimeVersion}, observed ${product.version}`);
  }

  await fs.rm(stateDirectory, { recursive: true, force: true });
  await fs.mkdir(workspaceDirectory, { recursive: true });
  await fs.mkdir(extensionsDirectory, { recursive: true });
  await fs.mkdir(path.join(userDataDirectory, "User"), { recursive: true });
  await fs.writeFile(
    path.join(userDataDirectory, "User", "settings.json"),
    `${JSON.stringify(
      {
        "chat.enabled": false,
        "chat.agent.enabled": false,
        "extensions.autoCheckUpdates": false,
        "extensions.autoUpdate": false,
        "telemetry.telemetryLevel": "off",
        "update.mode": "none",
      },
      null,
      2,
    )}\n`,
  );
  await fs.writeFile(
    path.join(workspaceDirectory, ".gitkeep"),
    "",
  );

  install(artifactPath);
  const installed = listInstalled();
  const installedEntry = `${extensionId}@0.8.0`;
  if (!installed.some((entry) => entry.toLowerCase() === installedEntry.toLowerCase())) {
    throw new Error(`Installed VSIX was not visible to VS Code: ${installed.join(", ")}`);
  }
  uninstall();
  if (listInstalled().some((entry) =>
    entry.toLowerCase().startsWith(`${extensionId.toLowerCase()}@`)
  )) {
    throw new Error("VS Code still lists the extension after uninstall");
  }

  install(artifactPath);
  const reinstalled = listInstalled();
  if (!reinstalled.some((entry) =>
    entry.toLowerCase() === installedEntry.toLowerCase()
  )) {
    throw new Error("VS Code did not list the extension after reinstall");
  }
  const report = {
    schemaVersion: 1,
    runtime: {
      product: product.nameShort,
      version: product.version,
      executable: ".vscode-test/vscode-linux-x64-1.151.1/code",
    },
    extension: {
      id: extensionId,
      version: "0.8.0",
      artifactSha256: artifactManifest.artifact.sha256,
    },
    transitions: [
      {
        operation: "install-current",
        disposition: "PASS",
        observedVersion: "0.8.0",
      },
      {
        operation: "uninstall-current",
        disposition: "PASS",
        extensionPresent: false,
      },
      {
        operation: "reinstall-current",
        disposition: "PASS",
        extensionPresent: true,
        observedVersion: "0.8.0",
      },
    ],
    ledgerContinuity: {
      disposition: "NOT_EVIDENCED",
      reason:
        "The supported CLI smoke proves install, uninstall, and reinstall only; no workspaceState survival claim is made.",
    },
    unsupportedTransitions: [
      { operation: "upgrade", disposition: "NOT_EVIDENCED" },
      { operation: "downgrade", disposition: "NOT_EVIDENCED" },
      { operation: "migration", disposition: "NOT_EVIDENCED" },
      { operation: "rollback", disposition: "NOT_EVIDENCED" },
      { operation: "failed-install-recovery", disposition: "NOT_EVIDENCED" },
    ],
  };
  await fs.writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(
    `Package transition smoke passed on VS Code ${runtimeVersion}: install, uninstall, and reinstall; ledger continuity is not claimed.\n`,
  );
}

async function main() {
  await withXvfb(async (display) => {
    activeDisplay = display;
    await smoke();
  });
}

main().catch((error) => {
  process.stderr.write(`${error.stack ?? error.message}\n`);
  process.exitCode = 1;
});
