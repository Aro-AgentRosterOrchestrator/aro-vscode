const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const {
  validateRoutingContract,
} = require("../.task-temp/contract-out/test/contracts/routing-contract");

const fixture = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, "fixtures", "routing-contract.json"),
    "utf8",
  ),
);

test("Routing fixture is complete, bounded, and authority-safe", () => {
  assert.deepEqual(validateRoutingContract(fixture), { ok: true });
});

test("Routing contract rejects broadened fallback and unsupported generations", () => {
  const broadened = structuredClone(fixture);
  broadened.expectations.authorityBroadened = true;
  assert.deepEqual(validateRoutingContract(broadened), {
    ok: false,
    code: "INVALID_CONTRACT",
  });
  const future = structuredClone(fixture);
  future.schemaVersion = 2;
  assert.deepEqual(validateRoutingContract(future), {
    ok: false,
    code: "VERSION_MISMATCH",
  });
});

test("Routing schema strictly rejects host execution claims", () => {
  const Ajv2020 = require("ajv/dist/2020").default;
  const addFormats = require("ajv-formats").default;
  const schema = JSON.parse(
    fs.readFileSync(
      path.join(
        __dirname,
        "..",
        "schema",
        "control-plane",
        "routing-planning.v1.schema.json",
      ),
      "utf8",
    ),
  );
  const ajv = new Ajv2020({ allErrors: true, strict: true });
  addFormats(ajv);
  const validate = ajv.compile(schema);
  assert.equal(validate(fixture), true, JSON.stringify(validate.errors));
  const hostClaim = structuredClone(fixture);
  hostClaim.recoveries.executionPerformed = true;
  assert.equal(validate(hostClaim), false);
});
