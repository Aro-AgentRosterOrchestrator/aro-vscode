import fs from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const require = createRequire(import.meta.url);
const repositoryRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const {
  HOST_OBSERVATION_REQUIRED_TASKS,
  HOST_OBSERVATION_TASK_COMMANDS,
  canonicalJson,
  sha256Hex,
  validateEvidenceEnvelope,
} = require("../out/evidence.js");

async function jsonFiles(directory) {
  const entries = await fs.readdir(directory, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isSymbolicLink()) {
      throw new Error(`symbolic links are not permitted: ${entryPath}`);
    }
    if (entry.isDirectory()) {
      files.push(...(await jsonFiles(entryPath)));
    } else if (entry.isFile() && entry.name.endsWith(".json")) {
      files.push(entryPath);
    }
  }

  return files.sort();
}

function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nonExecutingErrors(envelope) {
  const errors = [];
  const operation = isRecord(envelope.operation) ? envelope.operation : {};
  const quota = isRecord(envelope.quota) ? envelope.quota : {};

  if (
    operation.performed !== false ||
    operation.mutating !== false ||
    operation.modelRequest !== false ||
    operation.toolInvocation !== false
  ) {
    errors.push("Host observation evidence must not perform, mutate, request a model, or invoke a tool");
  }
  if (quota.consumed !== false || quota.units !== 0) {
    errors.push("Host observation evidence must not consume quota");
  }
  if (
    envelope.identities?.model?.id !== "not-requested" ||
    envelope.identities?.model?.vendor !== "none" ||
    envelope.identities?.model?.version !== "not-applicable" ||
    envelope.identities?.tool?.name !== "not-invoked" ||
    envelope.identities?.tool?.extensionId !==
      "aro-agent-roster-orchestrator.aro-vscode"
  ) {
    errors.push("Host observation model and tool identities must record no request or invocation");
  }
  if (
    !isRecord(envelope.rawResult) ||
    envelope.rawResult.schemaVersion !== 1
  ) {
    errors.push("rawResult.schemaVersion must be exactly 1");
  }
  const publicCopilot = envelope.identities?.copilot?.publicExtension;
  if (
    publicCopilot?.visibility !== "not-visible" ||
    publicCopilot?.activationState !== "unobservable" ||
    publicCopilot?.activationAttempted !== false
  ) {
    errors.push(
      "Packet 2 capture must record bundled Copilot as not publicly visible and activation as unobservable in the isolated Extension Host",
    );
  }

  if (envelope.task === "P007") {
    const decisionOperation = isRecord(envelope.rawResult?.operation)
      ? envelope.rawResult.operation
      : {};
    for (const [name, value] of Object.entries(decisionOperation)) {
      if (value === true) {
        errors.push(`P007 rawResult.operation.${name} must remain false`);
      }
    }
  }

  return errors;
}

export async function verifyEvidenceDirectory(directory) {
  const root = path.resolve(directory);
  const files = await jsonFiles(root);
  const expectedInputDigest = await sha256Hex(canonicalJson(null));
  const errors = [];
  const tasks = new Map();

  if (files.length === 0) {
    errors.push("no evidence JSON artifacts found");
  }

  for (const file of files) {
    let value;
    try {
      value = JSON.parse(await fs.readFile(file, "utf8"));
    } catch (error) {
      errors.push(`${file}: invalid JSON: ${error.message}`);
      continue;
    }

    const validation = await validateEvidenceEnvelope(value);
    if (!validation.ok) {
      errors.push(...validation.errors.map((error) => `${file}: ${error}`));
      continue;
    }

    const task = value.task;
    if (!Object.hasOwn(HOST_OBSERVATION_TASK_COMMANDS, task)) {
      errors.push(`${file}: ${task} is not permitted in Host observation batch evidence`);
    } else if (value.command !== HOST_OBSERVATION_TASK_COMMANDS[task]) {
      errors.push(
        `${file}: command must be exactly ${HOST_OBSERVATION_TASK_COMMANDS[task]} for ${task}`,
      );
    }
    if (value.inputDigest !== expectedInputDigest) {
      errors.push(`${file}: inputDigest must match the no-input batch contract`);
    }

    const expectedUri = pathToFileURL(file).href;
    const relativeFile = path.relative(repositoryRoot, file);
    const portableUri =
      relativeFile.startsWith("..") || path.isAbsolute(relativeFile)
        ? null
        : `file:./${relativeFile.split(path.sep).join("/")}`;
    if (
      value.artifactUri !== expectedUri &&
      (portableUri === null || value.artifactUri !== portableUri)
    ) {
      errors.push(`${file}: artifactUri must exactly identify this artifact`);
    }

    errors.push(...nonExecutingErrors(value).map((error) => `${file}: ${error}`));

    if (tasks.has(task)) {
      errors.push(`${file}: duplicate evidence for ${task}`);
    } else {
      tasks.set(task, file);
    }
  }

  for (const task of HOST_OBSERVATION_REQUIRED_TASKS) {
    if (!tasks.has(task)) {
      errors.push(`required Host observation task is missing: ${task}`);
    }
  }

  return errors.length === 0
    ? { ok: true, artifacts: files.length, tasks: [...tasks.keys()].sort() }
    : { ok: false, errors };
}

async function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const directory =
    process.argv[2] ??
    path.join(
      root,
      "evidence",
      "host-observation",
      "packet-2-vscode-1.151.1-copilot-0.79.0",
    );

  const result = await verifyEvidenceDirectory(directory);
  if (!result.ok) {
    throw new Error(result.errors.join("\n"));
  }

  process.stdout.write(
    `Verified ${result.artifacts} Host observation artifacts from ${directory}: ${result.tasks.join(", ")}\n`,
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  });
}
