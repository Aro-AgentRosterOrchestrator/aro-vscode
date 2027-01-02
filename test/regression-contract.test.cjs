const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const Ajv2020 = require("ajv/dist/2020").default;
const addFormats = require("ajv-formats").default;

const {
  authorizeRegressionOperation,
  evaluateRegressionScenario,
  validateRegressionContract,
} = require("../.task-temp/contract-out/test/contracts/regression-contract");

const fixture = JSON.parse(
  fs.readFileSync(path.join(__dirname, "fixtures", "regression-contract.json"), "utf8"),
);
const schema = JSON.parse(
  fs.readFileSync(
    path.join(
      __dirname,
      "..",
      "schema",
      "control-plane",
      "regression.v1.schema.json",
    ),
    "utf8",
  ),
);
const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv);
const validateSchema = ajv.compile(schema);
const sources = Object.fromEntries(
  fixture.requiredContracts.map((contract) => [
    contract,
    JSON.parse(
      fs.readFileSync(
        path.join(__dirname, "fixtures", `${contract}-contract.json`),
        "utf8",
      ),
    ),
  ]),
);

test("Regression fixture passes strict schema and contract evaluator", () => {
  assert.equal(validateSchema(fixture), true, JSON.stringify(validateSchema.errors));
  assert.deepEqual(validateRegressionContract(fixture), { ok: true });
});

test("the 14 required scenarios use structured semantic assertions", () => {
  const expectedIds = [
    "direct-route-and-planner-split",
    "preflight-replan-and-clarification",
    "no-right-fit",
    "digest-mismatch",
    "model-fallback",
    "multi-specialist-synthesis",
    "rework-and-rejection",
    "restart-and-disconnect",
    "duplicate-delivery",
    "unknown-outcome",
    "cancellation",
    "stale-target",
    "compensation-success-and-refusal",
    "out-of-scope-mutation",
  ];
  assert.deepEqual(fixture.scenarios.map((scenario) => scenario.id), expectedIds);
  for (const scenario of fixture.scenarios) {
    assert.equal(scenario.contractDisposition, "PASS");
    assert.ok(["BLOCKED", "EXCLUDED"].includes(scenario.hostDisposition));
    assert.ok(scenario.assertions.length > 0);
    assert.deepEqual(evaluateRegressionScenario(scenario, sources), {
      ok: true,
      disposition: "PASS",
    });
  }
});

test("assertion mismatches and forbidden contract verdicts fail closed", () => {
  const changed = structuredClone(fixture.scenarios[0]);
  changed.assertions[0].equals = "planner";
  assert.deepEqual(evaluateRegressionScenario(changed, sources), {
    ok: false,
    code: "ASSERTION_FAILED",
  });
  const forbidden = structuredClone(fixture.scenarios[0]);
  forbidden.forbiddenOutcomes[0].notEquals =
    structuredClone(sources["routing"].expectations.executionPerformed);
  assert.equal(evaluateRegressionScenario(forbidden, sources).ok, false);
  const wrongPath = structuredClone(fixture.scenarios[0]);
  wrongPath.assertions[0].path = "routing.expectations.missing";
  assert.deepEqual(evaluateRegressionScenario(wrongPath, sources), {
    ok: false,
    code: "ASSERTION_FAILED",
  });
  const missingForbidden = structuredClone(fixture.scenarios[0]);
  missingForbidden.forbiddenOutcomes[0].path =
    "routing.expectations.missing";
  assert.deepEqual(evaluateRegressionScenario(missingForbidden, sources), {
    ok: false,
    code: "ASSERTION_FAILED",
  });
});

test("all prohibited operations are explicitly blocked without attempting them", () => {
  for (const prohibition of fixture.isolation.prohibitions) {
    assert.deepEqual(authorizeRegressionOperation(prohibition, fixture), {
      ok: true,
      disposition: "BLOCKED",
      prohibition,
    });
  }
  assert.deepEqual(authorizeRegressionOperation("unknown-operation", fixture), {
    ok: false,
    code: "INVALID_CONTRACT",
  });
});

test("isolation, operation, cost, quota, timeout, and concurrency limits are strict", () => {
  const mutations = [
    (copy) => { copy.isolation.networkAccess = true; },
    (copy) => { copy.isolation.publication = true; },
    (copy) => { copy.isolation.secretAccess = true; },
    (copy) => { copy.isolation.realDataAccess = true; },
    (copy) => { copy.isolation.quotaUse = true; },
    (copy) => { copy.isolation.realHostDispatch = true; },
    (copy) => { copy.isolation.externalEffects = true; },
    (copy) => { copy.isolation.outOfScopeMutation = true; },
    (copy) => { copy.limits.timeoutMs = 2001; },
    (copy) => { copy.limits.maxConcurrency = 2; },
    (copy) => { copy.limits.maxRuns = 4; },
    (copy) => { copy.limits.maxCostUnits = 1; },
    (copy) => { copy.limits.maxQuotaUnits = 1; },
    (copy) => { copy.operations.model = 1; },
  ];
  for (const mutate of mutations) {
    const changed = structuredClone(fixture);
    mutate(changed);
    assert.equal(validateSchema(changed), false);
    assert.equal(validateRegressionContract(changed).ok, false);
  }
});

test("repeated-run policy preserves intermittent outcomes and refuses host overclaiming", () => {
  const policy = structuredClone(fixture);
  policy.intermittentPolicy.neverCombineIntermittentAsPass = false;
  assert.equal(validateRegressionContract(policy).ok, false);
  const combined = structuredClone(fixture);
  combined.intermittentPolicy.preserveRunResults = false;
  assert.equal(validateRegressionContract(combined).ok, false);
  const host = structuredClone(fixture);
  host.hostMatrix.completeRealHostMatrix = true;
  assert.equal(validateSchema(host), false);
  assert.equal(validateRegressionContract(host).ok, false);
  const disposition = structuredClone(fixture);
  disposition.hostMatrix.matrixDisposition = "PASS";
  assert.equal(validateRegressionContract(disposition).ok, false);
});

test("strict version, contract order, and malformed fixtures fail without throwing", () => {
  const future = structuredClone(fixture);
  future.schemaVersion = 2;
  assert.deepEqual(validateRegressionContract(future), {
    ok: false,
    code: "VERSION_MISMATCH",
  });
  assert.equal(validateSchema(future), false);
  for (const mutate of [
    (copy) => { copy.requiredContracts.reverse(); },
    (copy) => { copy.scenarios.reverse(); },
    (copy) => { copy.scenarios.pop(); },
    (copy) => { copy.scenarios[0].sourceContracts = [1]; },
    (copy) => { copy.scenarios[0].assertions[0].path = "wholeText"; },
  ]) {
    const changed = structuredClone(fixture);
    mutate(changed);
    assert.doesNotThrow(() => validateRegressionContract(changed));
    assert.equal(validateRegressionContract(changed).ok, false);
  }
});
