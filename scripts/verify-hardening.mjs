import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { validateHardeningContract } from "../.task-temp/contract-out/test/contracts/hardening-contract.js";
import { OPERATION_LIMITS } from "../out/control-plane-lifecycle.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outputDirectory = path.join(root, ".task-temp", "hardening");
const fixturePath = path.join(root, "test", "fixtures", "hardening-contract.json");
const schemaPath = path.join(root, "schema", "control-plane", "hardening.v1.schema.json");
const evidenceSchemaPath = path.join(root, "schema", "control-plane", "hardening-evidence.v1.schema.json");
const trackedEvidencePath = path.join(root, "evidence", "hardening", "acceptance-evidence.json");
const runbookPath = path.join(root, "docs", "operations", "runbooks.md");

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const testPaths = [
  "test/operational-hardening.test.cjs",
  "test/durable-lifecycle-ledger.test.cjs",
  "test/hardening-load.test.cjs",
  "test/hardening-contract.test.cjs",
];
for (const testPath of testPaths) {
  assert(fs.existsSync(path.join(root, testPath)), `Required test is missing: ${testPath}`);
}
execFileSync(process.execPath, ["--test", ...testPaths], {
  cwd: root,
  stdio: "inherit",
});

const fixture = readJson(fixturePath);
const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv);
const validateFixture = ajv.compile(readJson(schemaPath));
const validateEvidence = ajv.compile(readJson(evidenceSchemaPath));
assert(validateFixture(fixture), `Operational hardening fixture schema failed: ${JSON.stringify(validateFixture.errors)}`);
assert(validateHardeningContract(fixture).ok, "Operational hardening strict contract failed");
assert(
  JSON.stringify(OPERATION_LIMITS) === JSON.stringify(fixture.limits),
  "Runtime operational limits differ from the strict fixture",
);
const manifest = readJson(path.join(root, "package.json"));
assert(manifest.engines.vscode === fixture.host.vscodeVersion, "Package VS Code pin drifted");
assert(fs.existsSync(runbookPath), "Operational hardening runbooks are missing");
const runbooks = fs.readFileSync(runbookPath, "utf8");
for (const heading of [
  "Incident response", "Vulnerability response", "Coordinated disclosure",
  "Escalation and support", "Service objectives", "Rollback notice",
  "Downgrade notice",
]) {
  assert(runbooks.includes(`## ${heading}`), `Missing Operational hardening runbook: ${heading}`);
}

const evidence = readJson(trackedEvidencePath);
assert(validateEvidence(evidence), `Operational hardening evidence schema failed: ${JSON.stringify(validateEvidence.errors)}`);
assert(!evidence.release.productionReady && !evidence.release.publicationAllowed);
assert(fixture.prohibitions.release && fixture.hardeningEvidence.rollback === "NOT_EVIDENCED");
fs.mkdirSync(outputDirectory, { recursive: true });
fs.writeFileSync(
  path.join(outputDirectory, "acceptance-evidence.json"),
  `${JSON.stringify(evidence, null, 2)}\n`,
);
console.log(
  "Operational hardening local hardening checks passed. P050/P052/P044/Distribution readiness/VAL-013/VAL-014 remain open; P1/P2 audits are NOT PASS; rollback/downgrade are unproven; production readiness and release are forbidden.",
);
