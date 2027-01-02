const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const Ajv2020 = require("ajv/dist/2020").default;
const addFormats = require("ajv-formats").default;

const {
  PHASE13_OPERATION_LIMITS,
} = require("../out/control-plane-lifecycle");
const {
  validatePhase13GateFixture,
} = require("../.task-temp/gate-out/test/gates/control-plane-phase13-gate");

const fixture = JSON.parse(
  fs.readFileSync(path.join(__dirname, "fixtures", "phase-13-gate.json"), "utf8"),
);
const schema = JSON.parse(
  fs.readFileSync(
    path.join(
      __dirname,
      "..",
      "schema",
      "control-plane",
      "production-hardening-gate.v1.schema.json",
    ),
    "utf8",
  ),
);
const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv);
const validateSchema = ajv.compile(schema);

test("Phase 13 fixture passes strict schema and contract evaluator", () => {
  assert.equal(validateSchema(fixture), true, JSON.stringify(validateSchema.errors));
  assert.deepEqual(validatePhase13GateFixture(fixture), { ok: true });
  assert.deepEqual(PHASE13_OPERATION_LIMITS, fixture.limits);
});

test("runtime pin and dry-run startup guard are exact and local-only", () => {
  const root = path.resolve(__dirname, "..");
  const manifest = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
  const extension = fs.readFileSync(path.join(root, "src", "extension.ts"), "utf8");
  assert.equal(manifest.engines.vscode, fixture.host.vscodeVersion);
  assert.match(extension, /validateSupportedHostVersion\(vscode\.version\)/);
  assert.match(extension, /new OperationalHardeningGate\(vscode\.version\)/);
  assert.doesNotMatch(extension, /lm\.sendChatRequest|\.invokeTool\(|copilot.*dispatch\(/);
  assert.equal(fixture.telemetry.productionCollection, false);
  assert.equal(fixture.prohibitions.productionTelemetry, true);
});

test("P1/P2 audits, rollback, downgrade, and release cannot be overclaimed", () => {
  assert.equal(fixture.items.P058, "P1-OPEN");
  assert.equal(fixture.items.P059, "P2-OPEN");
  assert.equal(fixture.items.P060, "P1-OPEN");
  assert.equal(fixture.items.P061, "RELEASE-FORBIDDEN / P1-P2-OPEN");
  assert.equal(fixture.releaseAudits.P058.disposition, "NOT PASS");
  assert.equal(fixture.releaseAudits.P059.disposition, "NOT PASS");
  assert.equal(fixture.releaseAudits.P060.disposition, "NOT PASS");
  assert.equal(fixture.releaseAudits.P061.disposition, "NOT PASS");
  assert.equal(fixture.hardeningEvidence.rollback, "NOT_EVIDENCED");
  assert.equal(fixture.hardeningEvidence.downgrade, "NOT_EVIDENCED");
  assert.equal(fixture.prohibitions.release, true);
});

test("strict Phase 13 version, limit, audit, and prohibition mutations fail closed", () => {
  const mutations = [
    (copy) => { copy.items.P054 = "COMPLETE"; },
    (copy) => { copy.host.vscodeVersion = "^1.151.1"; },
    (copy) => { copy.limits.maxConcurrency = 2; },
    (copy) => { copy.limits.maxRetries = 1; },
    (copy) => { copy.limits.maxQuotaUnits = 1; },
    (copy) => { copy.backup.laterStateDisposition = "OVERWRITE"; },
    (copy) => { copy.hardeningEvidence.rollback = "LOCAL-PASS"; },
    (copy) => { copy.releaseAudits.P058.classification = "PASS"; },
    (copy) => { copy.releaseAudits.P059.openValidations.shift(); },
    (copy) => { copy.telemetry.productionCollection = true; },
    (copy) => { copy.prohibitions.release = false; },
  ];
  for (const mutate of mutations) {
    const changed = structuredClone(fixture);
    mutate(changed);
    assert.equal(validateSchema(changed), false);
    assert.equal(validatePhase13GateFixture(changed).ok, false);
  }
});

test("unknown schema and malformed fixtures do not throw", () => {
  const future = structuredClone(fixture);
  future.schemaVersion = 2;
  assert.deepEqual(validatePhase13GateFixture(future), {
    ok: false,
    code: "VERSION_MISMATCH",
  });
  assert.equal(validateSchema(future), false);
  for (const malformed of [null, [], {}, { schemaVersion: 1 }]) {
    assert.doesNotThrow(() => validatePhase13GateFixture(malformed));
    assert.equal(validatePhase13GateFixture(malformed).ok, false);
  }
});
