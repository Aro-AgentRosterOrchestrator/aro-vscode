const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const {
  evaluatePreflightArtifact,
  evaluateQualityArtifact,
  validatePhase8GateFixture,
} = require("../.task-temp/gate-out/test/gates/control-plane-phase8-gate");

const fixture = JSON.parse(
  fs.readFileSync(path.join(__dirname, "fixtures", "phase-8-gate.json"), "utf8"),
);

test("Phase 8 fixture passes the read-only evaluator contract", () => {
  assert.deepEqual(validatePhase8GateFixture(fixture), { ok: true });
});

test("Phase 8 strict v1 schema rejects authority and effect mutations", () => {
  const Ajv2020 = require("ajv/dist/2020").default;
  const addFormats = require("ajv-formats").default;
  const schema = JSON.parse(
    fs.readFileSync(
      path.join(__dirname, "..", "schema", "control-plane", "judging-gate.v1.schema.json"),
      "utf8",
    ),
  );
  const ajv = new Ajv2020({ allErrors: true, strict: true });
  addFormats(ajv);
  const validate = ajv.compile(schema);
  assert.equal(validate(fixture), true, JSON.stringify(validate.errors));
  for (const mutation of [
    (copy) => { copy.operations.judgeModelCalls = 1; },
    (copy) => { copy.operations.dispatches = 1; },
    (copy) => { copy.operations.artifactMutations = 1; },
    (copy) => { copy.operations.publications = 1; },
    (copy) => { copy.operations.extensionRuntimeCalls = 1; },
    (copy) => { copy.synthesis.aroSubstantiveSynthesis = true; },
    (copy) => { copy.qualityCases[0].input.templateEvidence[0] = "requirements-wrong"; },
    (copy) => { copy.synthesis.inputs[0].outputId = "quality-never-evaluated"; },
  ]) {
    const invalid = structuredClone(fixture);
    mutation(invalid);
    assert.equal(validate(invalid), false);
  }
});

test("five-criterion rubric and critical failures determine deterministic outcomes", () => {
  const preflight = fixture.preflightCases[0].input;
  assert.equal(evaluatePreflightArtifact(preflight).outcome, "APPROVED");
  const critical = structuredClone(preflight);
  critical.artifact.criticalFailures = ["scope"];
  assert.equal(evaluatePreflightArtifact(critical).outcome, "REJECTED");

  const quality = fixture.qualityCases[0].input;
  assert.equal(evaluateQualityArtifact(quality).outcome, "APPROVED");
  const rework = structuredClone(quality);
  rework.rubric.verifiability = 2;
  assert.equal(evaluateQualityArtifact(rework).outcome, "REWORK_REQUIRED");
  const rejected = structuredClone(quality);
  rejected.rubric.completeness = 1;
  assert.equal(evaluateQualityArtifact(rejected).outcome, "REJECTED");
});

test("execution evidence remains separate and missing evidence stays unknown", () => {
  const quality = structuredClone(fixture.qualityCases[0].input);
  quality.executionEvidence = { level: "missing", authoritative: false };
  assert.deepEqual(evaluateQualityArtifact(quality), {
    ok: true,
    outcome: "APPROVED",
    criticalFailure: false,
    executionOutcome: "outcome-unknown",
    rubric: quality.rubric,
  });
  quality.executionEvidence.authoritative = true;
  assert.equal(evaluateQualityArtifact(quality).ok, false);
  quality.executionEvidence = {
    level: "agent-attested",
    authoritative: false,
  };
  assert.equal(
    evaluateQualityArtifact(quality).executionOutcome,
    "outcome-unknown",
  );
});

test("rework, rejection, synthesis, disagreement, and independence fail closed", () => {
  const wrongSpecialist = structuredClone(fixture);
  wrongSpecialist.recovery[0].returnSpecialistId = "specialist-other-001";
  assert.equal(validatePhase8GateFixture(wrongSpecialist).ok, false);

  const invalidation = structuredClone(fixture);
  invalidation.recovery[1].attemptInvalidated = false;
  assert.equal(validatePhase8GateFixture(invalidation).ok, false);

  const aroSynthesis = structuredClone(fixture);
  aroSynthesis.synthesis.authorRole = "aro";
  assert.equal(validatePhase8GateFixture(aroSynthesis).ok, false);

  const unjudgedSynthesis = structuredClone(fixture);
  unjudgedSynthesis.synthesis.inputs[0].outputId =
    "quality-never-evaluated";
  assert.equal(validatePhase8GateFixture(unjudgedSynthesis).ok, false);

  const unsafeChoice = structuredClone(fixture);
  unsafeChoice.disagreements[0].selectedOutcome = "APPROVED";
  assert.equal(validatePhase8GateFixture(unsafeChoice).ok, false);

  const criticalApproved = structuredClone(fixture);
  criticalApproved.disagreements[0].judges.forEach((judge) => {
    judge.verdict = "APPROVED";
  });
  criticalApproved.disagreements[0].selectedOutcome = "APPROVED";
  assert.equal(validatePhase8GateFixture(criticalApproved).ok, false);

  const hiddenEscalation = structuredClone(fixture);
  hiddenEscalation.disagreements[0].escalationRequired = false;
  assert.equal(validatePhase8GateFixture(hiddenEscalation).ok, false);

  const independent = structuredClone(fixture);
  independent.reviewIndependence.contractResult.independenceAchieved = true;
  assert.equal(validatePhase8GateFixture(independent).ok, false);

  const labelOnlyDisagreement = structuredClone(fixture);
  labelOnlyDisagreement.disagreements[1].trigger = "low-confidence";
  assert.equal(validatePhase8GateFixture(labelOnlyDisagreement).ok, false);
});

test("type templates, calibration disposition, and schema version remain strict", () => {
  const template = structuredClone(fixture);
  template.templates.Code.pop();
  assert.equal(validatePhase8GateFixture(template).ok, false);

  const calibration = structuredClone(fixture);
  calibration.calibration.policyActivation = true;
  assert.equal(validatePhase8GateFixture(calibration).ok, false);

  const future = structuredClone(fixture);
  future.schemaVersion = 2;
  assert.deepEqual(validatePhase8GateFixture(future), {
    ok: false,
    code: "VERSION_MISMATCH",
  });
});
