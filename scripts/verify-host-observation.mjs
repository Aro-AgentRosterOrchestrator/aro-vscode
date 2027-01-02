import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  readAndValidateAhpObservation,
  validateAhpObservation,
} from "./ahp-observation-evidence.mjs";
import { verifyEvidenceDirectory } from "./verify-evidence.mjs";

const expectedRows = new Map([
  ["P001", ["real-host identity", "Supported", "Visual Studio Code 1.151.1 and bundled GitHub.copilot-chat 0.79.0, observed as the official package in place and unmodified", "evidence/host-observation/packet-2-vscode-1.151.1-copilot-0.79.0/P001-evidence.json"]],
  ["P002-EH", ["public Extension Host Copilot visibility and activation", "Unsupported", "Visual Studio Code 1.151.1 / GitHub.copilot-chat 0.79.0 only; no public Extension Host visibility or activation is exposed and Copilot is unobservable", "evidence/host-observation/packet-2-vscode-1.151.1-copilot-0.79.0/P002-evidence.json"]],
  ["P002-AHP", ["AHP observation and replay", "Supported", "AHP 1.0.0 with @microsoft/agent-host-protocol 1.1.0 against one registered localhost VS Code Agent Host 1.151.1 endpoint; observation/replay only and no session or chat creation", "evidence/host-observation/ahp-observation-vscode-1.151.1/AHP-01-observation.json"]],
  ["P002-CONTROL", ["session, control, and execution", "Excluded", "Any Agent Host session authority, control API, turn execution, tool execution, approval, or mutation", "docs/adr/0006-vscode-1511-copilot-agent-host-boundary.md"]],
  ["P003-REQUESTED", ["requested capability state", "Excluded", "Requested capability state for any agent, tool, MCP, skill, or model", "evidence/host-observation/final-matrix.json"]],
  ["P003-AVAILABLE", ["available capability inventory", "Supported", "Extension Host registered public tools plus the exact empty public model inventory observed in VS Code 1.151.1 / Copilot 0.79.0; no selection, effectiveness, or permission claim", "evidence/host-observation/packet-2-vscode-1.151.1-copilot-0.79.0/P003-evidence.json"]],
  ["P003-EFFECTIVE", ["selected, effective, and permission capability state", "Excluded", "Selected, effective, or permitted agent, tool, MCP, skill, and model state", "evidence/host-observation/final-matrix.json"]],
  ["P004", ["live capability mutation", "Excluded", "Any live session or capability mutation", "evidence/host-observation/packet-2-vscode-1.151.1-copilot-0.79.0/P004-evidence.json"]],
  ["P005", ["cost and behavior", "Excluded", "Actual token use, generation latency, cost, quality, host-context impact, and behavior difference", "evidence/host-observation/final-matrix.json#p005StaticExclusion"]],
  ["P006-AHP", ["AHP disconnect and reconnect observation", "Supported", "Same-generation localhost AHP disconnect/reconnect observation with fresh authoritative snapshots and replay or snapshot resynchronization; no blind operation replay", "evidence/host-observation/ahp-observation-vscode-1.151.1/AHP-01-observation.json"]],
  ["P006-RECOVERY", ["cancellation, restart, disconnect recovery, reconciliation, and authoritative outcome", "Excluded", "Cancellation, restart recovery, disconnect recovery, reconciliation, blind replay protection for operations, and authoritative completion outcome", "evidence/host-observation/packet-2-vscode-1.151.1-copilot-0.79.0/P006-evidence.json"]],
  ["P007", ["native Skills-over-MCP complete lifecycle", "Excluded", "Complete native discovery, verification, loading, invocation, restart, and persistence lifecycle for Skills-over-MCP", "evidence/host-observation/packet-2-vscode-1.151.1-copilot-0.79.0/P007-evidence.json"]],
]);

const isRecord = (value) =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export function validateHostObservationMatrix(value, ahpEvidence) {
  const errors = [];
  if (!isRecord(value)) return { ok: false, errors: ["matrix must be an object"] };
  if (value.schema !== "aro-host-observation-final-matrix") errors.push("matrix schema is invalid");
  if (value.schemaVersion !== 1) errors.push("matrix schemaVersion must be 1");

  const review = isRecord(value.review) ? value.review : {};
  if (
    review.reviewer !== "Copilot" ||
    review.role !== "Host observation Evidence Reviewer" ||
    review.reviewedAt !== "2027-01-01" ||
    typeof review.basis !== "string" ||
    review.basis.length === 0
  ) {
    errors.push("review attribution and basis must be exact and complete");
  }

  const rows = Array.isArray(value.rows) ? value.rows : [];
  if (rows.length !== expectedRows.size) errors.push(`matrix must contain exactly ${expectedRows.size} rows`);
  for (const [index, row] of rows.entries()) {
    if (!isRecord(row)) {
      errors.push(`rows[${index}] must be an object`);
      continue;
    }
    const expected = expectedRows.get(row.id);
    if (!expected) {
      errors.push(`unexpected matrix row ${String(row.id)}`);
      continue;
    }
    if (row.claim !== expected[0]) errors.push(`${row.id} claim is not exact`);
    if (row.disposition !== expected[1]) errors.push(`${row.id} disposition must be ${expected[1]}`);
    if (row.scope !== expected[2]) errors.push(`${row.id} scope is not exact`);
    if (
      JSON.stringify(row.evidence) !== JSON.stringify([expected[3]])
    ) {
      errors.push(`${row.id} evidence linkage is not exact`);
    }
    if (!["Supported", "Unsupported", "Excluded"].includes(row.disposition)) {
      errors.push(`${row.id} has an invalid final disposition`);
    }
    if (typeof row.scope !== "string" || row.scope.length === 0) errors.push(`${row.id} scope is required`);
    if (!Array.isArray(row.evidence) || row.evidence.length === 0) errors.push(`${row.id} evidence linkage is required`);
    if (typeof row.consequence !== "string" || row.consequence.length === 0) errors.push(`${row.id} consequence is required`);
  }
  for (const [id] of expectedRows) {
    if (rows.filter((row) => row?.id === id).length !== 1) errors.push(`matrix row ${id} must occur exactly once`);
  }
  if (rows.some((row) => row?.disposition === "Unknown")) errors.push("final Unknown disposition is prohibited");

  const p005 = isRecord(value.p005StaticExclusion) ? value.p005StaticExclusion : {};
  const operations = isRecord(p005.operations) ? p005.operations : {};
  if (
    p005.recordKind !== "host-observation-static-p005-exclusion" ||
    p005.disposition !== "Excluded" ||
    Object.values(operations).some((operation) => operation !== false)
  ) {
    errors.push("P005 must have an attributed static exclusion with all operations false");
  }
  for (const name of ["modelRequest", "toolInvocation", "sessionMutation", "liveMutation", "lifecycleOperation", "authentication", "quotaConsumed"]) {
    if (!Object.hasOwn(operations, name)) errors.push(`P005 operation ${name} is required`);
  }
  const ahp = isRecord(value.ahpEvidence) ? value.ahpEvidence : {};
  const ahpPath = "evidence/host-observation/ahp-observation-vscode-1.151.1/AHP-01-observation.json";
  if (ahp.artifact !== ahpPath) errors.push("AHP evidence linkage is not exact");
  for (const id of ["P002-AHP", "P006-AHP"]) {
    const row = rows.find((candidate) => candidate?.id === id);
    if (!row?.evidence?.includes(ahpPath)) errors.push(`${id} must link AHP-01 evidence`);
  }
  if (ahpEvidence !== undefined) {
    const validation = validateAhpObservation(ahpEvidence);
    if (!validation.ok) errors.push(...validation.errors.map((error) => `AHP evidence: ${error}`));
    if (ahpEvidence.protocol?.selected !== "1.0.0") errors.push("AHP evidence must select protocol 1.0.0");
  }
  return errors.length === 0 ? { ok: true, rowCount: rows.length } : { ok: false, errors };
}

async function readJson(file) {
  return JSON.parse(await fs.readFile(file, "utf8"));
}

export async function verifyHostObservation({
  matrixFile,
  hostEvidenceDirectory,
  ahpEvidenceFile,
}) {
  const errors = [];
  const [matrix, ahpEvidence] = await Promise.all([
    readJson(matrixFile),
    readJson(ahpEvidenceFile),
  ]);
  const matrixResult = validateHostObservationMatrix(matrix, ahpEvidence);
  if (!matrixResult.ok) errors.push(...matrixResult.errors);
  const ahpResult = await readAndValidateAhpObservation(ahpEvidenceFile);
  if (!ahpResult.ok) errors.push(...ahpResult.errors);
  const hostResult = await verifyEvidenceDirectory(hostEvidenceDirectory);
  if (!hostResult.ok) errors.push(...hostResult.errors);
  const p008File = path.join(hostEvidenceDirectory, "P008-evidence.json");
  try {
    const p008 = await readJson(p008File);
    if (
      p008.rawResult?.status !== "PASS" ||
      p008.rawResult?.closure?.status !== "COMPLETE" ||
      p008.rawResult?.closure?.scope !== "NO_OPERATION_OBSERVATION" ||
      !Array.isArray(p008.rawResult?.blockers) ||
      p008.rawResult.blockers.length !== 0
    ) {
      errors.push("P008 evidence must be a complete no-operation observation with no blockers");
    }
  } catch (error) {
    errors.push(`${p008File}: cannot validate P008 contract: ${error.message}`);
  }
  if (matrix?.readiness?.status !== "PASS") errors.push("matrix readiness status must be PASS");
  if (
    matrix?.readiness?.closure !== "COMPLETE" ||
    matrix?.readiness?.scope !== "NO_OPERATION_OBSERVATION"
  ) {
    errors.push("matrix closure must be complete no-operation observation");
  }
  return errors.length === 0
    ? { ok: true, rows: matrixResult.rowCount, hostArtifacts: hostResult.artifacts }
    : { ok: false, errors };
}

async function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const [hostDirectory, ahpFile] = process.argv.slice(2);
  const result = await verifyHostObservation({
    matrixFile: path.join(root, "evidence", "host-observation", "final-matrix.json"),
    hostEvidenceDirectory: path.resolve(
      hostDirectory ?? path.join(root, "evidence", "host-observation", "packet-2-vscode-1.151.1-copilot-0.79.0"),
    ),
    ahpEvidenceFile: path.resolve(
      ahpFile ?? path.join(root, "evidence", "host-observation", "ahp-observation-vscode-1.151.1", "AHP-01-observation.json"),
    ),
  });
  if (!result.ok) throw new Error(result.errors.join("\n"));
  process.stdout.write(
    `Verified Host observation closure: PASS; ${result.rows} rows; ${result.hostArtifacts} host artifacts; scope=NO_OPERATION_OBSERVATION\n`,
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  });
}
