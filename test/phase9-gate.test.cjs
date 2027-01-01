const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const {
  evaluateCapabilityGapThreshold,
  simulateEvolutionApply,
  simulateEvolutionCompensation,
  validatePhase9GateFixture,
} = require("../.task-temp/gate-out/test/gates/control-plane-phase9-gate");

const fixture = JSON.parse(
  fs.readFileSync(path.join(__dirname, "fixtures", "phase-9-gate.json"), "utf8"),
);

test("Phase 9 fixture passes the simulation-only Evolution contract", () => {
  assert.deepEqual(validatePhase9GateFixture(fixture), { ok: true });
});

test("capability gaps remain append-only and obey event thresholds", () => {
  assert.equal(
    evaluateCapabilityGapThreshold(fixture.thresholdCases[0]).eligible,
    false,
  );
  assert.equal(
    evaluateCapabilityGapThreshold(fixture.thresholdCases[1]).eligible,
    true,
  );
  assert.equal(
    evaluateCapabilityGapThreshold(fixture.thresholdCases[2]).eligible,
    false,
  );
  assert.equal(
    evaluateCapabilityGapThreshold(fixture.thresholdCases[3]).eligible,
    true,
  );
  assert.equal(
    evaluateCapabilityGapThreshold(fixture.thresholdCases[4]).reason,
    "explicit-agent-boundary-gap",
  );

  const overwritten = structuredClone(fixture);
  overwritten.gapLedger.entries[0].comparableKey = "silently-replaced";
  assert.equal(validatePhase9GateFixture(overwritten).ok, false);

  const reordered = structuredClone(fixture);
  [reordered.gapLedger.entries[0], reordered.gapLedger.entries[1]] = [
    reordered.gapLedger.entries[1],
    reordered.gapLedger.entries[0],
  ];
  assert.equal(validatePhase9GateFixture(reordered).ok, false);

  const duplicateSource = structuredClone(fixture.thresholdCases[1]);
  duplicateSource.gaps[1].sourceRequestId =
    duplicateSource.gaps[0].sourceRequestId;
  duplicateSource.gaps[1].correlationId =
    duplicateSource.gaps[0].correlationId;
  duplicateSource.gaps[1].qualityEvidenceId =
    "quality-alias-different";
  assert.equal(evaluateCapabilityGapThreshold(duplicateSource).ok, false);

  const approvedLedgerGap = structuredClone(fixture);
  approvedLedgerGap.gapLedger.entries.push({
    ...approvedLedgerGap.gapLedger.entries[0],
    gapId: "gap-approved-unused",
    sourceRequestId: "request-approved-unused",
    correlationId: "correlation-approved-unused",
    qualityEvidenceId: "quality-approved-unused",
    resultQuality: "APPROVED",
  });
  assert.equal(validatePhase9GateFixture(approvedLedgerGap).ok, false);

  const rewrittenHead = structuredClone(fixture);
  rewrittenHead.gapLedger.entries[0].fallback = "different-fallback";
  rewrittenHead.gapLedger.appendOnlyProof.priorEntries[0].fallback =
    "different-fallback";
  assert.equal(validatePhase9GateFixture(rewrittenHead).ok, false);
});

test("proposal digest, exact operation, and separated roles fail closed", () => {
  for (const mutate of [
    (copy) => {
      copy.cycles[0].proposal.evaluatorId =
        copy.cycles[0].proposal.proposerId;
    },
    (copy) => {
      copy.cycles[0].proposal.proposalDigest =
        "0".repeat(64);
    },
    (copy) => {
      copy.cycles[0].approval.approvedOperation.operationId =
        "operation-other";
    },
    (copy) => {
      copy.cycles[0].approval.humanApproverId =
        copy.cycles[0].proposal.evaluatorId;
    },
  ]) {
    const invalid = structuredClone(fixture);
    mutate(invalid);
    assert.equal(validatePhase9GateFixture(invalid).ok, false);
  }
});

test("weak evidence cannot promote definition-changing proposals", () => {
  for (const mutate of [
    (copy) => {
      copy.cycles[0].proposal.confidence.evidenceStrength = 0;
    },
    (copy) => {
      copy.cycles[0].proposal.confidence.coverage = 0;
    },
    (copy) => {
      copy.cycles[0].proposal.confidence.risk = "high";
    },
  ]) {
    const weak = structuredClone(fixture);
    mutate(weak);
    assert.equal(validatePhase9GateFixture(weak).ok, false);
  }
});

test("application is exact, digest-bound, and simulation-only", () => {
  const cycle = fixture.cycles[0];
  const result = simulateEvolutionApply(
    cycle.proposal,
    cycle.approval,
    cycle.application.currentBefore,
  );
  assert.deepEqual(result, {
    ok: true,
    effect: "simulation-only",
    resultingIdentityId: cycle.application.actualAfter,
  });
  assert.equal(
    simulateEvolutionApply(
      cycle.proposal,
      cycle.approval,
      "artifact-later-state",
    ).ok,
    false,
  );

  const changedApproval = structuredClone(cycle.approval);
  changedApproval.approvedOperation.toIdentityId = "artifact-other-state";
  assert.equal(
    simulateEvolutionApply(cycle.proposal, changedApproval, cycle.application.currentBefore).ok,
    false,
  );

  const changedInverseDigest = structuredClone(fixture);
  changedInverseDigest.cycles[0].compensation.inverseOperationDigest =
    "0".repeat(64);
  assert.equal(validatePhase9GateFixture(changedInverseDigest).ok, false);
});

test("compensation cannot overwrite a later state", () => {
  const compensation = fixture.cycles[0].compensation;
  assert.deepEqual(
    simulateEvolutionCompensation(
      compensation.inverseOperation,
      compensation.expectedPostState,
      compensation.currentState,
    ),
    {
      ok: true,
      effect: "simulation-only",
      resultingIdentityId:
        compensation.inverseOperation.toIdentityId,
    },
  );
  assert.equal(
    simulateEvolutionCompensation(
      compensation.inverseOperation,
      compensation.expectedPostState,
      "artifact-later-state",
    ).ok,
    false,
  );
});

test("regression evidence and retention risk gates remain explicit and open", () => {
  const regression = structuredClone(fixture);
  regression.cycles[0].regression.scenarios[1].regressed = true;
  assert.equal(validatePhase9GateFixture(regression).ok, false);

  const contradictory = structuredClone(fixture);
  contradictory.cycles[0].regression.scenarios[1].after = 0;
  assert.equal(validatePhase9GateFixture(contradictory).ok, false);

  const retention = structuredClone(fixture);
  retention.learningRetention.approvedRetentionTreatment = true;
  assert.equal(validatePhase9GateFixture(retention).ok, false);

  const activated = structuredClone(fixture);
  activated.openRisks.VAL019.policyActivation = true;
  assert.equal(validatePhase9GateFixture(activated).ok, false);

  const authoritative = structuredClone(fixture);
  authoritative.openRisks.VAL020.authoritativeEvidence = true;
  assert.equal(validatePhase9GateFixture(authoritative).ok, false);
});

test("strict v1 schema rejects effects, authority expansion, and version drift", () => {
  const Ajv2020 = require("ajv/dist/2020").default;
  const addFormats = require("ajv-formats").default;
  const schema = JSON.parse(
    fs.readFileSync(
      path.join(
        __dirname,
        "..",
        "schema",
        "control-plane",
        "evolution-gate.v1.schema.json",
      ),
      "utf8",
    ),
  );
  const ajv = new Ajv2020({ allErrors: true, strict: true });
  addFormats(ajv);
  const validate = ajv.compile(schema);
  assert.equal(validate(fixture), true, JSON.stringify(validate.errors));

  for (const mutate of [
    (copy) => { copy.operations.catalogWrites = 1; },
    (copy) => { copy.operations.activations = 1; },
    (copy) => { copy.operations.hostCalls = 1; },
    (copy) => { copy.learningRetention.policyActivation = true; },
    (copy) => { copy.cycles[0].proposal.schemaVersion = 2; },
    (copy) => { copy.schemaVersion = 2; },
  ]) {
    const invalid = structuredClone(fixture);
    mutate(invalid);
    assert.equal(validate(invalid), false);
  }
  const future = structuredClone(fixture);
  future.schemaVersion = 2;
  assert.deepEqual(validatePhase9GateFixture(future), {
    ok: false,
    code: "VERSION_MISMATCH",
  });
});

test("malformed Phase 9 timestamps fail closed without throwing", () => {
  for (const mutation of [
    (copy) => {
      copy.evaluatedAt = "2027-13-01T22:20:00Z";
    },
    (copy) => {
      copy.gapLedger.entries[0].occurredAt =
        "2027-02-30T20:01:00Z";
    },
  ]) {
    const invalid = structuredClone(fixture);
    mutation(invalid);
    assert.doesNotThrow(() => validatePhase9GateFixture(invalid));
    assert.deepEqual(validatePhase9GateFixture(invalid), {
      ok: false,
      code: "INVALID_CONTRACT",
    });
  }
});
