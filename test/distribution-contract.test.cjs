const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const Ajv2020 = require("ajv/dist/2020").default;
const addFormats = require("ajv-formats").default;

const {
  validateDistributionContract,
} = require("../.task-temp/contract-out/test/contracts/distribution-contract");

const fixture = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, "fixtures", "distribution-contract.json"),
    "utf8",
  ),
);
const schema = JSON.parse(
  fs.readFileSync(
    path.join(
      __dirname,
      "..",
      "schema",
      "control-plane",
      "distribution.v1.schema.json",
    ),
    "utf8",
  ),
);
const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv);
const validateSchema = ajv.compile(schema);

test("Distribution fixture passes strict schema and contract evaluator", () => {
  assert.equal(validateSchema(fixture), true, JSON.stringify(validateSchema.errors));
  assert.deepEqual(validateDistributionContract(fixture), { ok: true });
});

test("package manifest exactly matches the command-only package boundary", () => {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(__dirname, "..", "package.json"), "utf8"),
  );
  assert.equal(
    manifest.publisher,
    "aro-agent-roster-orchestrator",
  );
  assert.equal(manifest.name, "aro-vscode");
  assert.equal(manifest.version, fixture.package.version);
  assert.equal(manifest.engines.vscode, fixture.package.vscodeVersion);
  assert.equal(manifest.main, "./out/extension.js");
  assert.equal(manifest.browser, undefined);
  assert.deepEqual(Object.keys(manifest.contributes), ["commands"]);
  assert.deepEqual(
    manifest.files.slice().sort(),
    fixture.package.runtimeAllowlist.slice().sort(),
  );
  assert.deepEqual(manifest.activationEvents, fixture.package.activationEvents);
  assert.equal(
    manifest.dependencies,
    undefined,
    "runtime npm dependencies are not allowed",
  );
  for (const field of fixture.package.forbiddenManifestFields) {
    assert.equal(Object.hasOwn(manifest, field), false, field);
  }
  assert.deepEqual(
    manifest.contributes.commands.map(({ command }) => command),
    fixture.package.activationEvents.map((event) => event.slice("onCommand:".length)),
  );
});

test("unsupported package transitions and publication cannot be overclaimed", () => {
  for (const operation of fixture.transitions.notEvidenced) {
    assert.equal(fixture.transitions.supported.includes(operation), false);
  }
  const publication = fixture.claims.find(({ area }) => area === "publication");
  assert.equal(publication.disposition, "FORBIDDEN");
  assert.equal(fixture.prohibitions.publication, true);
  assert.equal(fixture.items.P050, "P1-OPEN");
  assert.equal(fixture.distributionReadiness, "P1-OPEN");
});

test("contract, item status, signing, and prohibition mutations fail closed", () => {
  const mutations = [
    (copy) => { copy.items.P050 = "SUPPORTED-SCOPE-COMPLETE"; },
    (copy) => { copy.items.P052 = "COMPLETE"; },
    (copy) => { copy.distributionReadiness = "PASS"; },
    (copy) => { copy.package.vscodeVersion = "^1.151.1"; },
    (copy) => { copy.package.runtimeAllowlist.push("out/secret.js"); },
    (copy) => { copy.package.activationEvents[0] = "*"; },
    (copy) => { copy.transitions.notEvidenced.shift(); },
    (copy) => { copy.claims.find(({ area }) => area === "signing").disposition = "SUPPORTED"; },
    (copy) => { copy.prohibitions.publication = false; },
    (copy) => { copy.prohibitions.modelOrToolQuota = false; },
  ];
  for (const mutate of mutations) {
    const changed = structuredClone(fixture);
    mutate(changed);
    assert.equal(validateSchema(changed), false);
    assert.equal(validateDistributionContract(changed).ok, false);
  }
});

test("strict version and malformed fixtures fail without throwing", () => {
  const future = structuredClone(fixture);
  future.schemaVersion = 2;
  assert.deepEqual(validateDistributionContract(future), {
    ok: false,
    code: "VERSION_MISMATCH",
  });
  assert.equal(validateSchema(future), false);
  for (const malformed of [null, [], {}, { schemaVersion: 1 }]) {
    assert.doesNotThrow(() => validateDistributionContract(malformed));
    assert.equal(validateDistributionContract(malformed).ok, false);
  }
});
