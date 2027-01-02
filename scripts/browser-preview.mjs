#!/usr/bin/env node

import { spawn, spawnSync } from "node:child_process";
import { createWriteStream, existsSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import process from "node:process";

const READY_MESSAGE = "[Aro Browser Preview] Ready";
const PREVIEW_HOST = "127.0.0.1";
const PREVIEW_PORT = "8000";
const PREVIEW_BASE_URL = `http://${PREVIEW_HOST}:${PREVIEW_PORT}/`;

function fail(message) {
  console.error(`[Aro Browser Preview] Error: ${message}`);
  process.exitCode = 1;
}

function previewUrl(workspaceFolder) {
  const url = new URL(PREVIEW_BASE_URL);
  url.searchParams.set("folder", path.resolve(workspaceFolder));
  return url.toString();
}

function expectedVersion() {
  const packageJson = JSON.parse(
    readFileSync(new URL("../package.json", import.meta.url), "utf8"),
  );
  const version = packageJson.engines?.vscode;
  if (typeof version !== "string") {
    throw new Error("package.json does not pin engines.vscode");
  }
  return version;
}

function executableVersion(executable) {
  const result = spawnSync(executable, ["--version"], {
    encoding: "utf8",
    timeout: 10_000,
  });
  if (result.error || result.status !== 0) return undefined;
  return result.stdout.split(/\r?\n/, 1)[0]?.trim();
}

function sortedDirectories(directory) {
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.join(directory, entry.name))
    .sort();
}

function matchingVersion(candidates) {
  const version = expectedVersion();
  return candidates.find((candidate) => executableVersion(candidate) === version);
}

function resolveCodeServer() {
  if (process.env.ARO_CODE_SERVER) return process.env.ARO_CODE_SERVER;

  const home = homedir();
  const candidates = [
    ...sortedDirectories(path.join(home, ".vscode", "cli", "serve-web")).map(
      (directory) => path.join(directory, "bin", "code-server"),
    ),
    ...sortedDirectories(
      path.join(home, ".vscode-server", "cli", "servers"),
    ).map((directory) => path.join(directory, "server", "bin", "code-server")),
  ].filter(existsSync);

  const executable = matchingVersion(candidates);
  if (executable === undefined) {
    throw new Error(
      `No VS Code ${expectedVersion()} code-server executable was found`,
    );
  }
  return executable;
}

function run(executable, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(executable, args, {
      ...options,
      stdio: options.stdio ?? "inherit",
    });
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`${path.basename(executable)} timed out`));
    }, options.timeout ?? 30_000);
    child.once("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.once("exit", (code, signal) => {
      clearTimeout(timer);
      if (code === 0) {
        resolve();
      } else {
        reject(
          new Error(
            `${path.basename(executable)} exited with ${signal ?? `code ${code}`}`,
          ),
        );
      }
    });
  });
}

async function isHealthy() {
  try {
    const response = await fetch(PREVIEW_BASE_URL, {
      signal: AbortSignal.timeout(2_000),
    });
    return (
      response.ok &&
      (await response.text()).includes("vscode-workbench-web-configuration")
    );
  } catch {
    return false;
  }
}

async function waitUntilHealthy(server) {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    if (await isHealthy()) return;
    if (server.exitCode !== null) {
      throw new Error(`serve-web exited before it became ready (code ${server.exitCode})`);
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("serve-web did not become ready within 30 seconds");
}

async function install(vsix, workspaceFolder) {
  const extensionDirectory = path.join(
    workspaceFolder,
    ".preview-serve-web",
    "extensions",
  );
  mkdirSync(extensionDirectory, { recursive: true });
  await run(resolveCodeServer(), [
    "--install-extension",
    vsix,
    "--extensions-dir",
    extensionDirectory,
    "--force",
  ]);
}

async function open(workspaceFolder) {
  const url = previewUrl(workspaceFolder);
  console.log(`[Aro Browser Preview] Ready URL: ${url}`);
}

async function serve(workspaceFolder) {
  const url = previewUrl(workspaceFolder);
  console.log(`[Aro Browser Preview] Starting readiness check for ${url}`);

  if (await isHealthy()) {
    console.log(`${READY_MESSAGE} (reused existing server): ${url}`);
    return;
  }

  const executable = resolveCodeServer();
  const dataDirectory = path.join(workspaceFolder, ".preview-serve-web");
  const logPath = path.join(workspaceFolder, ".preview-serve-web.log");
  const log = createWriteStream(logPath, { flags: "a" });
  const server = spawn(
    executable,
    [
      "serve-web",
      "--host",
      PREVIEW_HOST,
      "--port",
      PREVIEW_PORT,
      "--without-connection-token",
      "--accept-server-license-terms",
      "--server-data-dir",
      dataDirectory,
      "--default-folder",
      workspaceFolder,
      "--disable-telemetry",
    ],
    { stdio: ["ignore", "pipe", "pipe"] },
  );
  server.stdout.pipe(process.stdout);
  server.stdout.pipe(log);
  server.stderr.pipe(process.stderr);
  server.stderr.pipe(log);

  try {
    await waitUntilHealthy(server);
    console.log(`${READY_MESSAGE} (started server): ${url}`);
  } catch (error) {
    server.kill();
    throw error;
  }

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.once("exit", (code, signal) => {
      reject(
        new Error(
          `serve-web stopped after readiness (${signal ?? `code ${code}`})`,
        ),
      );
    });
  });
}

async function main() {
  const [action, workspaceFolder, argument] = process.argv.slice(2);
  if (!action || !workspaceFolder) {
    throw new Error(
      "usage: browser-preview.mjs <install|serve|open> <workspaceFolder> [vsix]",
    );
  }

  switch (action) {
    case "install":
      if (!argument) throw new Error("install requires a VSIX path");
      await install(argument, workspaceFolder);
      break;
    case "serve":
      await serve(workspaceFolder);
      break;
    case "open":
      if (argument) throw new Error("open no longer accepts a client executable");
      await open(workspaceFolder);
      break;
    default:
      throw new Error(`Unknown browser preview action: ${action}`);
  }
}

main().catch((error) => {
  fail(error instanceof Error ? error.message : String(error));
});

