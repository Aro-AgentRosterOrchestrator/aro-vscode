const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const Ajv2020 = require("ajv/dist/2020").default;
const addFormats = require("ajv-formats").default;

const {
  authorizeRegressionOperation,
  evaluatePhase11Scenario,
  validatePhase11GateFixture,
} = require("../.task-temp/gate-out/test/gates/control-plane-phase11-gate");

const fixture = JSON.parse(
  fs.readFileSync(path.join(__dirname, "fixtures", "phase-11-gate.json"), "utf8"),
);
const schema = JSON.parse(
  fs.readFileSync(
    path.join(
      __dirname,
      "..",
      "schema",
      "control-plane",
      "regression-gate.v1.schema.json",
    ),
    "utf8",
  ),
);
const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv);
const validateSchema = ajv.compile(schema);
const sources = Object.fromEntries(
  fixture.requiredGates.map((phase) => [
    `phase-${phase}`,
    JSON.parse(
      fs.readFileSync(
        path.join(__dirname, "fixtures", `phase-${phase}-gate.json`),
        "utf8",
      ),
    ),
  ]),
);

test("Phase 11 fixture passes strict schema and contract evaluator", () => {
  assert.equal(validateSchema(fixture), true, JSON.stringify(validateSchema.errors));
  assert.deepEqual(validatePhase11GateFixture(fixture), { ok: true });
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
    assert.deepEqual(evaluatePhase11Scenario(scenario, sources), {
      ok: true,
      disposition: "PASS",
    });
  }
});

test("assertion mismatches and forbidden contract verdicts fail closed", () => {
  const changed = structuredClone(fixture.scenarios[0]);
  changed.assertions[0].equals = "planner";
  assert.deepEqual(evaluatePhase11Scenario(changed, sources), {
    ok: false,
    code: "ASSERTION_FAILED",
  });
  const forbidden = structuredClone(fixture.scenarios[0]);
  forbidden.forbiddenOutcomes[0].notEquals =
    structuredClone(sources["phase-6"].expectations.executionPerformed);
  assert.equal(evaluatePhase11Scenario(forbidden, sources).ok, false);
  const wrongPath = structuredClone(fixture.scenarios[0]);
  wrongPath.assertions[0].path = "phase-6.expectations.missing";
  assert.deepEqual(evaluatePhase11Scenario(wrongPath, sources), {
    ok: false,
    code: "ASSERTION_FAILED",
  });
  const missingForbidden = structuredClone(fixture.scenarios[0]);
  missingForbidden.forbiddenOutcomes[0].path =
    "phase-6.expectations.missing";
  assert.deepEqual(evaluatePhase11Scenario(missingForbidden, sources), {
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
    assert.equal(validatePhase11GateFixture(changed).ok, false);
  }
});

test("repeated-run policy preserves intermittent outcomes and refuses host overclaiming", () => {
  const policy = structuredClone(fixture);
  policy.intermittentPolicy.neverAggregateIntermittentAsPass = false;
  assert.equal(validatePhase11GateFixture(policy).ok, false);
  const aggregate = structuredClone(fixture);
  aggregate.intermittentPolicy.preserveRunResults = false;
  assert.equal(validatePhase11GateFixture(aggregate).ok, false);
  const host = structuredClone(fixture);
  host.hostMatrix.completeRealHostMatrix = true;
  assert.equal(validateSchema(host), false);
  assert.equal(validatePhase11GateFixture(host).ok, false);
  const disposition = structuredClone(fixture);
  disposition.hostMatrix.matrixDisposition = "PASS";
  assert.equal(validatePhase11GateFixture(disposition).ok, false);
});

test("strict version, gate order, and malformed fixtures fail without throwing", () => {
  const future = structuredClone(fixture);
  future.schemaVersion = 2;
  assert.deepEqual(validatePhase11GateFixture(future), {
    ok: false,
    code: "VERSION_MISMATCH",
  });
  assert.equal(validateSchema(future), false);
  for (const mutate of [
    (copy) => { copy.requiredGates.reverse(); },
    (copy) => { copy.scenarios.reverse(); },
    (copy) => { copy.scenarios.pop(); },
    (copy) => { copy.scenarios[0].sourcePhases = [1]; },
    (copy) => { copy.scenarios[0].assertions[0].path = "wholeText"; },
  ]) {
    const changed = structuredClone(fixture);
    mutate(changed);
    assert.doesNotThrow(() => validatePhase11GateFixture(changed));
    assert.equal(validatePhase11GateFixture(changed).ok, false);
  }
});
