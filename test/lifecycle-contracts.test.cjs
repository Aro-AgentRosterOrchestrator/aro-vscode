const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const lifecycle = require("../.task-temp/contract-out/test/contracts/control-plane-acceptance");
const {
  validateLifecycleContract,
} = require("../.task-temp/contract-out/test/contracts/lifecycle-contract");

const fixture = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, "fixtures", "lifecycle-contract.json"),
    "utf8",
  ),
);

test("Lifecycle contract fixture is complete and machine-valid", () => {
  assert.deepEqual(validateLifecycleContract(fixture), { ok: true });
  assert.equal(
    fixture.preflightConsumers.length,
    lifecycle.OUTCOMES.length * 4,
  );
});

test("every Lifecycle contract has an independently strict v1 validator", () => {
  const cases = [
    [lifecycle.validateDomainCatalog, fixture.contracts.domainCatalog],
    [lifecycle.validateControlPlaneCodeCatalog, fixture.contracts.codeCatalog],
    [lifecycle.validateRequest, fixture.contracts.request],
    [lifecycle.validateTask, fixture.contracts.task],
    [lifecycle.validateDependency, fixture.contracts.dependency],
    [lifecycle.validateSpecialistPlan, fixture.contracts.specialistPlan],
    [lifecycle.validateRoute, fixture.contracts.route],
    [lifecycle.validateApproval, fixture.contracts.approval],
    [lifecycle.validateEvidence, fixture.contracts.evidence],
    [lifecycle.validateOutcome, fixture.contracts.outcome],
    [lifecycle.validateJudgeResult, fixture.contracts.judgeResult],
    [lifecycle.validateCompletion, fixture.contracts.completion],
  ];
  for (const [validate, contract] of cases) {
    assert.deepEqual(validate(contract), { ok: true });
    assert.deepEqual(validate({ ...contract, unexpected: true }), {
      ok: false,
      code: "INVALID_CONTRACT",
    });

    assert.deepEqual(validate({ ...contract, schemaVersion: 2 }), {
      ok: false,
      code: "VERSION_MISMATCH",
    });
  }
});

test("malformed Judge and completion evidence fail closed without throwing", () => {
  const judge = structuredClone(fixture.contracts.judgeResult);
  judge.rubricScores = Array.from({ length: 5 }, () => null);
  assert.doesNotThrow(() => lifecycle.validateJudgeResult(judge));
  assert.deepEqual(lifecycle.validateJudgeResult(judge), {
    ok: false,
    code: "INVALID_CONTRACT",
  });

  const completion = structuredClone(fixture.contracts.completion);
  completion.executionEvidenceIds = null;
  assert.doesNotThrow(() => lifecycle.validateCompletion(completion));
  assert.deepEqual(lifecycle.validateCompletion(completion), {
    ok: false,
    code: "INVALID_CONTRACT",
  });
});

test("Lifecycle contracts acceptance timestamps reject impossible calendar dates", () => {
  const cases = [
    ["domainCatalog", "publishedAt", lifecycle.validateDomainCatalog],
    ["specialistPlan", "plannedAt", lifecycle.validateSpecialistPlan],
    ["judgeResult", "judgedAt", lifecycle.validateJudgeResult],
    ["completion", "completedAt", lifecycle.validateCompletion],
  ];
  for (const [contractName, field, validate] of cases) {
    const invalid = structuredClone(fixture.contracts[contractName]);
    invalid[field] = "2027-02-30T00:00:00Z";
    assert.deepEqual(validate(invalid), {
      ok: false,
      code: "INVALID_CONTRACT",
    });
  }
});

test("Task planning detail and dependency identity are validated", () => {
  const taskMutations = [
    ["dependencies", ["task-lifecycle-001"]],
    ["dependencies", ["task-foundation-001", "task-foundation-001"]],
    ["risk", "unknown"],
    ["suggestedSkills", ["contract-validation", "contract-validation"]],
  ];
  for (const [field, value] of taskMutations) {
    const invalid = {
      ...fixture.contracts.task,
      [field]: value,
    };
    assert.deepEqual(lifecycle.validateTask(invalid), {
      ok: false,
      code: "INVALID_CONTRACT",
    });
  }
  const selfDependency = {
    ...fixture.contracts.dependency,
    dependsOnTaskId: fixture.contracts.dependency.taskId,
  };
  assert.deepEqual(lifecycle.validateDependency(selfDependency), {
    ok: false,
    code: "INVALID_CONTRACT",
  });
});

test("Lifecycle contracts ownership and predecessor fixtures are exhaustive", () => {
  assert.deepEqual(
    [...new Set(fixture.ownedTransitions.map(({ owner }) => owner))].sort(),
    ["Aro", "Copilot", "Human", "Judges", "Planner", "Specialist", "Synthesis"],
  );
  const successors = fixture.ownedTransitions.map(({ successor }) => successor);
  assert.equal(
    successors.filter((successor) => successor === "Proposed").length,
    2,
  );
  assert.equal(
    successors.filter((successor) => successor === "Approved").length,
    2,
  );
  for (const transition of fixture.ownedTransitions) {
    assert.deepEqual(lifecycle.validateOwnedTransition(transition), {
      ok: true,
    });
  }
  assert.deepEqual(
    fixture.ownedTransitions.filter(
      ({ runtime }) => runtime === "dispatch-ready-only",
    ).map(({ successor }) => successor),
      ["Prepared", "Proposed", "Approved", "DispatchReady"],
  );
  const runtimeOwners = fixture.ownedTransitions
      .filter(({ runtime }) => runtime === "dispatch-ready-only")
      .map(({ owner }) => owner);
  assert.deepEqual(runtimeOwners, ["Aro", "Aro", "Human", "Aro"]);
});

test("Preflight outcomes are exhaustive for every declared consumer", () => {
  for (const consumer of ["routing", "Judge", "recovery", "Synthesis"]) {
    const outcomes = fixture.preflightConsumers
      .filter((transition) => transition.consumer === consumer)
      .map((transition) => transition.outcome);
    assert.deepEqual(outcomes, lifecycle.OUTCOMES);
  }
  for (const transition of fixture.preflightConsumers) {
    assert.deepEqual(
      lifecycle.validatePreflightConsumerTransition(transition),
      { ok: true },
    );
  }
  const rejected = fixture.preflightConsumers.find(
    ({ outcome, consumer }) =>
      outcome === "REJECTED" && consumer === "routing",
  );
  assert.equal(rejected.successor, "PlannerReview");
  assert.equal(rejected.recoveryCode, "RETURN_TO_PLANNER");
  const approvedJudge = fixture.preflightConsumers.find(
    ({ outcome, consumer }) =>
      outcome === "APPROVED" && consumer === "Judge",
  );
  assert.equal(approvedJudge.successor, "JudgmentRecorded");
  assert.equal(approvedJudge.recoveryCode, "RECOVERY_NOT_AUTHORIZED");
});

test("owned transitions reject reassigned authority and runtime substitution", () => {
  const direct = fixture.ownedTransitions.find(
    ({ transitionId }) => transitionId === "aro-propose-direct-route",
  );
  assert.deepEqual(lifecycle.validateOwnedTransition({
    ...direct,
    owner: "Copilot",
  }), {
    ok: false,
    code: "INVALID_CONTRACT",
  });
  assert.deepEqual(lifecycle.validateOwnedTransition({
    ...direct,
    acceptedPredecessor: "PreflightReviewed",
  }), {
    ok: false,
    code: "INVALID_CONTRACT",
  });
  assert.deepEqual(lifecycle.validateOwnedTransition({
    ...direct,
    runtime: "contract-only",
  }), {
    ok: false,
    code: "INVALID_CONTRACT",
  });
});

test("unknown generations fail closed without a migration path", () => {
  for (const generation of [0, 2, "1", "2", "unknown", null]) {
    assert.deepEqual(
      lifecycle.validateContractGeneration({ schemaVersion: generation }),
      { ok: false, code: "VERSION_MISMATCH" },
    );
  }
  assert.deepEqual(
    lifecycle.validateContractGeneration({ schemaVersion: 1 }),
    { ok: true },
  );
  assert.equal("migrateContract" in lifecycle, false);
});

test("contract rejects non-contract runtime authority and effects", () => {
  const invalid = structuredClone(fixture);
  invalid.ownedTransitions.find(
    ({ transitionId }) => transitionId === "copilot-observe-execution",
  ).runtime = "dispatch-ready-only";
  assert.deepEqual(validateLifecycleContract(invalid), {
    ok: false,
    code: "INVALID_CONTRACT",
  });

  invalid.dryRunInput.request.sessionHistory = [];
  assert.deepEqual(validateLifecycleContract(invalid), {
    ok: false,
    code: "INVALID_CONTRACT",
  });
});

test("combined schema declares every strict Lifecycle contract", () => {
  const schema = JSON.parse(
    fs.readFileSync(
      path.join(
        __dirname,
        "..",
        "schema",
        "control-plane",
        "lifecycle.v1.schema.json",
      ),
      "utf8",
    ),
  );
  for (const definition of [
    "domainCatalog",
    "codeCatalog",
    "request",
    "task",
    "dependency",
    "specialistPlan",
    "route",
    "approval",
    "evidence",
    "outcome",
    "judgeResult",
    "completion",
    "preflightConsumerTransition",
    "ownedTransition",
  ]) {
    assert.equal(schema.$defs[definition].additionalProperties, false);
  }
  assert.equal(schema.$defs.task.properties.schemaVersion.const, 1);
  assert.equal(schema.$defs.completion.properties.schemaVersion.const, 1);
  assert.equal(schema.$defs.completion.allOf.length, 1);
  assert.equal(
    schema.$defs.completion.allOf[0].then.properties.executionEvidenceIds
      .minItems,
    1,
  );
  assert.equal(
    schema.$defs.completion.allOf[0].then.properties.qualityEvidenceIds
      .minItems,
    1,
  );
});
