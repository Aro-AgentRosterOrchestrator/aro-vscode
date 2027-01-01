const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const { validatePhase3GateFixture } = require("../.task-temp/gate-out/test/support/control-plane-phase3-gate");

const fixture = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, "fixtures", "phase-3-gate.json"),
    "utf8",
  ),
);

test("Phase 3 gate fixture is complete and machine-valid", () => {
  assert.deepEqual(validatePhase3GateFixture(fixture), { ok: true });
});

test("Phase 3 gate rejects unsupported generations and extra fixture data", () => {
  assert.deepEqual(validatePhase3GateFixture({
    ...fixture,
    schemaVersion: 2,
  }), { ok: false, code: "VERSION_MISMATCH" });
  assert.deepEqual(validatePhase3GateFixture({
    ...fixture,
    unexpected: true,
  }), { ok: false, code: "INVALID_CONTRACT" });
});

test("combined schema declares strict artifact and redacted export contracts", () => {
  const schema = JSON.parse(
    fs.readFileSync(
      path.join(
        __dirname,
        "..",
        "schema",
        "control-plane",
        "artifact-catalog.v1.schema.json",
      ),
      "utf8",
    ),
  );
  assert.equal(schema.$schema, "https://json-schema.org/draft/2020-12/schema");
  assert.equal(schema.$defs.artifact.additionalProperties, false);
  assert.equal(schema.$defs.exportEntry.additionalProperties, false);
  assert.deepEqual(
    schema.$defs.artifact.properties.signatureState.enum,
    ["not-provided", "unverified"],
  );
  assert.equal(
    schema.$defs.artifact.properties.signatureVerificationSupport.const,
    "unsupported",
  );
});
