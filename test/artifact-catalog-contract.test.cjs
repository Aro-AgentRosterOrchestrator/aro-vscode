const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const { validateArtifactCatalogContract } = require("../.task-temp/contract-out/test/contracts/artifact-catalog-contract");

const fixture = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, "fixtures", "catalog-contract.json"),
    "utf8",
  ),
);

test("Artifact catalog contract fixture is complete and machine-valid", () => {
  assert.deepEqual(validateArtifactCatalogContract(fixture), { ok: true });
});

test("Artifact catalog contract rejects unsupported generations and extra fixture data", () => {
  assert.deepEqual(validateArtifactCatalogContract({
    ...fixture,
    schemaVersion: 2,
  }), { ok: false, code: "VERSION_MISMATCH" });
  assert.deepEqual(validateArtifactCatalogContract({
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
