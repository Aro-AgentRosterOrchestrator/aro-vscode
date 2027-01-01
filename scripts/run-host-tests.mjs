import fs from "node:fs/promises";
import { existsSync as fsSyncExists } from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  downloadAndUnzipVSCode,
  runTests,
} from "@vscode/test-electron";

const VSCODE_VERSION = "1.151.1";
const COPILOT_EXTENSION_ID = "GitHub.copilot-chat";
const COPILOT_VERSION = "0.79.0";
const RUN_ID = `packet-2-vscode-${VSCODE_VERSION}-copilot-${COPILOT_VERSION}`;
const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(scriptDirectory, "..");
const cacheDirectory = path.join(root, ".vscode-test");
const runtimeStateDirectory = path.join(
  cacheDirectory,
  "packet-2-host-state",
);
const evidenceDirectory = path.join(root, "test-results");

async function pathExists(candidate) {
  try {
    await fs.access(candidate);
    return true;
  } catch {
    return false;
  }
}

async function readExtensionManifest(extensionDirectory) {
  try {
    const manifest = JSON.parse(
      await fs.readFile(path.join(extensionDirectory, "package.json"), "utf8"),
    );
    return manifest;
  } catch {
    return null;
  }
}

export async function validateBundledCopilotPackage(executablePath) {
  const extensionDirectory = path.join(
    path.dirname(executablePath),
    "resources",
    "app",
    "extensions",
    "copilot",
  );
  const manifest = await readExtensionManifest(extensionDirectory);

  if (
    manifest?.publisher !== "GitHub" ||
    manifest?.name !== "copilot-chat" ||
    manifest?.version !== COPILOT_VERSION
  ) {
    throw new Error(
      `Bundled Copilot package mismatch at ${extensionDirectory}: expected ${COPILOT_EXTENSION_ID} ${COPILOT_VERSION}`,
    );
  }

  return {
    directory: extensionDirectory,
    extensionId: `${manifest.publisher}.${manifest.name}`,
    version: manifest.version,
  };
}

async function validateRuntime(executablePath) {
  const productPath = path.join(
    path.dirname(executablePath),
    "resources",
    "app",
    "product.json",
  );
  const product = JSON.parse(await fs.readFile(productPath, "utf8"));

  if (product.version !== VSCODE_VERSION) {
    throw new Error(
      `Official VS Code runtime mismatch: expected ${VSCODE_VERSION}, observed ${product.version}. Stop and preserve Unknown.`,
    );
  }

  return productPath;
}

async function prepareRuntimeState() {
  await fs.rm(runtimeStateDirectory, { recursive: true, force: true });

  const userDataDirectory = path.join(runtimeStateDirectory, "user-data");
  const extensionsDirectory = path.join(
    runtimeStateDirectory,
    "extensions",
  );
  const settingsDirectory = path.join(
    userDataDirectory,
    "User",
  );
  await fs.mkdir(settingsDirectory, { recursive: true });
  await fs.mkdir(extensionsDirectory, { recursive: true });
  await fs.writeFile(
    path.join(settingsDirectory, "settings.json"),
    `${JSON.stringify(
      {
        "extensions.autoCheckUpdates": false,
        "extensions.autoUpdate": false,
        "telemetry.telemetryLevel": "off",
        "update.mode": "none",
      },
      null,
      2,
    )}\n`,
  );
  return { extensionsDirectory, userDataDirectory };
}

function chooseDisplay() {
  const start = 90 + (process.pid % 40);

  for (let display = start; display < 200; display += 1) {
    const socket = path.join("/tmp/.X11-unix", `X${display}`);
    if (!fsSyncExists(socket)) {
      return display;
    }
  }

  throw new Error("No free Xvfb display number is available");
}

async function waitForXvfb(child, display) {
  const socket = path.join("/tmp/.X11-unix", `X${display}`);
  const deadline = Date.now() + 5000;

  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`Xvfb exited before readiness with code ${child.exitCode}`);
    }
    if (await pathExists(socket)) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }

  throw new Error(`Xvfb did not create display :${display}`);
}

async function withXvfb(action) {
  const display = chooseDisplay();
  const child = spawn(
    "Xvfb",
    [`:${display}`, "-nolisten", "tcp", "-screen", "0", "1280x720x24"],
    { stdio: ["ignore", "pipe", "pipe"] },
  );
  child.stderr.on("data", (chunk) => process.stderr.write(chunk));

  try {
    await waitForXvfb(child, display);
    return await action(`:${display}`);
  } finally {
    if (child.exitCode === null) {
      child.kill("SIGTERM");
      await Promise.race([
        new Promise((resolve) => child.once("exit", resolve)),
        new Promise((resolve) => setTimeout(resolve, 2000)),
      ]);
      if (child.exitCode === null) {
        child.kill("SIGKILL");
      }
    }
  }
}

async function main() {
  const executablePath = await downloadAndUnzipVSCode({
    version: VSCODE_VERSION,
    platform: "linux-x64",
    cachePath: cacheDirectory,
  });
  const runtimeManifest = await validateRuntime(executablePath);
  const copilotPackage =
    await validateBundledCopilotPackage(executablePath);

  const runDirectory = path.join(evidenceDirectory, "phase-1", RUN_ID);
  await fs.rm(runDirectory, { recursive: true, force: true });
  const { extensionsDirectory, userDataDirectory } =
    await prepareRuntimeState();

  await withXvfb(async (display) =>
    runTests({
      vscodeExecutablePath: executablePath,
      extensionDevelopmentPath: root,
      extensionTestsPath: path.join(root, "test", "host", "index.cjs"),
      reuseMachineInstall: false,
      extensionTestsEnv: {
        ARO_HOST_EVIDENCE_DIRECTORY: evidenceDirectory,
        ARO_HOST_RUN_ID: RUN_ID,
        ARO_HOST_COPILOT_PACKAGE_ID: copilotPackage.extensionId,
        ARO_HOST_COPILOT_PACKAGE_VERSION: copilotPackage.version,
        DISPLAY: display,
      },
      launchArgs: [
        `--user-data-dir=${userDataDirectory}`,
        `--extensions-dir=${extensionsDirectory}`,
        "--disable-crash-reporter",
        "--disable-gpu",
        "--disable-telemetry",
        "--disable-updates",
        "--disable-workspace-trust",
        "--no-proxy-server",
        "--skip-release-notes",
        "--skip-welcome",
      ],
    }),
  );

  process.stdout.write(
    `Host capture complete with ${runtimeManifest} and evidence at ${runDirectory}\n`,
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  });
}
