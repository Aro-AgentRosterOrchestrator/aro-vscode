import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { validatePhase13GateFixture } from "../.task-temp/gate-out/test/gates/control-plane-phase13-gate.js";
import { PHASE13_OPERATION_LIMITS } from "../out/control-plane-lifecycle.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outputDirectory = path.join(root, ".task-temp", "phase13");
const fixturePath = path.join(root, "test", "fixtures", "phase-13-gate.json");
const schemaPath = path.join(root, "schema", "control-plane", "production-hardening-gate.v1.schema.json");
const evidenceSchemaPath = path.join(root, "schema", "control-plane", "phase13-evidence.v1.schema.json");
const trackedEvidencePath = path.join(root, "evidence", "phase-13", "acceptance-evidence.json");
const runbookPath = path.join(root, "docs", "operations", "phase-13-runbooks.md");

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

execFileSync(process.execPath, [
  "--test",
  "test/operational-hardening.test.cjs",
  "test/durable-lifecycle-ledger.test.cjs",
  "test/phase13-hardening-load.test.cjs",
  "test/phase13-gate.test.cjs",
], { cwd: root, stdio: "inherit" });

const fixture = readJson(fixturePath);
const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv);
const validateFixture = ajv.compile(readJson(schemaPath));
const validateEvidence = ajv.compile(readJson(evidenceSchemaPath));
assert(validateFixture(fixture), `Phase 13 fixture schema failed: ${JSON.stringify(validateFixture.errors)}`);
assert(validatePhase13GateFixture(fixture).ok, "Phase 13 strict contract failed");
assert(
  JSON.stringify(PHASE13_OPERATION_LIMITS) === JSON.stringify(fixture.limits),
  "Runtime operational limits differ from the strict fixture",
);
const manifest = readJson(path.join(root, "package.json"));
assert(manifest.engines.vscode === fixture.host.vscodeVersion, "Package VS Code pin drifted");
assert(fs.existsSync(runbookPath), "Phase 13 runbooks are missing");
const runbooks = fs.readFileSync(runbookPath, "utf8");
for (const heading of [
  "Incident response", "Vulnerability response", "Coordinated disclosure",
  "Escalation and support", "Service objectives", "Rollback notice",
  "Downgrade notice",
]) {
  assert(runbooks.includes(`## ${heading}`), `Missing Phase 13 runbook: ${heading}`);
}

const evidence = readJson(trackedEvidencePath);
assert(validateEvidence(evidence), `Phase 13 evidence schema failed: ${JSON.stringify(validateEvidence.errors)}`);
assert(!evidence.release.productionReady && !evidence.release.publicationAllowed);
assert(fixture.prohibitions.release && fixture.hardeningEvidence.rollback === "NOT_EVIDENCED");
fs.mkdirSync(outputDirectory, { recursive: true });
fs.writeFileSync(
  path.join(outputDirectory, "acceptance-evidence.json"),
  `${JSON.stringify(evidence, null, 2)}\n`,
);
console.log(
  "Phase 13 local hardening checks passed. P050/P052/P044/DistributionGate/VAL-013/VAL-014 remain open; P1/P2 audits are NOT PASS; rollback/downgrade are unproven; production readiness and release are forbidden.",
);
