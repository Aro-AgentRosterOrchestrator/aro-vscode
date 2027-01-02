const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const {
  calculateRoutingPlan,
  scheduleTaskGraph,
} = require("../out/routing-planner");
const {
  DurableLifecycleLedger,
  DURABLE_LIFECYCLE_STORAGE_KEY,
} = require("../out/durable-lifecycle-ledger");
const { runDispatchReadyDryRun } = require("../out/control-plane-lifecycle");

const fixture = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, "fixtures", "routing-contract.json"),
    "utf8",
  ),
);
const dryRunFixture = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, "fixtures", "control-plane-dry-run.json"),
    "utf8",
  ),
);

class MemoryStorage {
  values = new Map();
  get(key) {
    return this.values.get(key);
  }
  async update(key, value) {
    this.values.set(key, structuredClone(value));
  }
}

test("direct routing requires every conservative eligibility condition", () => {
  const direct = calculateRoutingPlan(fixture.direct);
  assert.equal(direct.ok, true);
  assert.equal(direct.plan.mode, "direct");
  assert.equal(direct.plan.executionPerformed, false);

  const ambiguous = structuredClone(fixture.direct);
  ambiguous.candidates.push({
    ...ambiguous.candidates[0],
    routeId: "route-architecture-002",
  });
  assert.equal(calculateRoutingPlan(ambiguous).plan.mode, "planning");

  const external = structuredClone(fixture.direct);
  external.candidates[0].externalEffect = true;
  const externalResult = calculateRoutingPlan(external);
  assert.equal(externalResult.plan.directEligible, false);
  assert.match(externalResult.plan.eligibilityReasons.join(" "), /external effect/);

  const unknownEffect = structuredClone(fixture.direct);
  delete unknownEffect.candidates[0].externalEffect;
  assert.deepEqual(calculateRoutingPlan(unknownEffect), {
    ok: false,
    code: "INVALID_CONTRACT",
  });
});

test("task graph scheduling is deterministic and requires specialist plans", () => {
  const result = calculateRoutingPlan(fixture.graph);
  assert.equal(result.ok, true);
  assert.deepEqual(
    result.plan.schedule.map(({ taskId }) => taskId),
    ["task-graph-001", "task-graph-002"],
  );
  assert.ok(
    result.plan.schedule.every(
      ({ planBeforeExecution, executionPerformed }) =>
        planBeforeExecution && !executionPerformed,
    ),
  );
  assert.deepEqual(
    scheduleTaskGraph(fixture.graph.tasks, fixture.graph.candidates, []),
    { ok: false, code: "PLAN_REQUIRED" },
  );
  const awaitingPlan = structuredClone(fixture.graph);
  awaitingPlan.plans = [];
  const planning = calculateRoutingPlan(awaitingPlan);
  assert.equal(planning.ok, true);
  assert.equal(planning.plan.mode, "planning");
  assert.deepEqual(planning.plan.schedule, []);
  assert.match(
    planning.plan.eligibilityReasons.join(" "),
    /accepted specialist plan/,
  );

  const cycle = structuredClone(fixture.graph);
  cycle.tasks[1].dependencies = ["task-graph-002"];
  assert.deepEqual(
    scheduleTaskGraph(cycle.tasks, cycle.candidates, cycle.plans),
    { ok: false, code: "INVALID_DEPENDENCY" },
  );
});

test("every recovery signal is bounded and authority stays least privileged", () => {
  const result = calculateRoutingPlan(fixture.recoveries);
  assert.equal(result.ok, true);
  assert.deepEqual(
    result.plan.transitions.map(({ signal }) => signal),
    [
      "REPLAN_REQUIRED",
      "REWORK_REQUIRED",
      "CLARIFICATION_REQUIRED",
      "NO_RIGHT_FIT",
      "REJECTED",
    ],
  );
  assert.deepEqual(
    result.plan.transitions.map(({ nextOwner }) => nextOwner),
    ["Planning", "Specialist", "Planning", "Fallback", "Fallback"],
  );
  assert.ok(
    result.plan.transitions.every(
      ({ bounded, authorityBroadened }) => bounded && !authorityBroadened,
    ),
  );
  assert.deepEqual(
    result.plan.transitions
      .filter(({ action }) => action === "SAFE_FALLBACK")
      .map(({ fallbackRole, fallbackRouteId }) => ({
        fallbackRole,
        fallbackRouteId,
      })),
    [
      { fallbackRole: "Writer", fallbackRouteId: "route-writer-001" },
      { fallbackRole: "Writer", fallbackRouteId: "route-writer-001" },
    ],
  );
  assert.deepEqual(
    result.plan.capabilityGaps.map(({ kind }) => kind),
    ["missing-agent", "missing-skill"],
  );

  const excessive = structuredClone(fixture.recoveries);
  excessive.recoveries[0].attempt = 4;
  assert.deepEqual(calculateRoutingPlan(excessive), {
    ok: false,
    code: "ATTEMPT_LIMIT_EXCEEDED",
  });
  const broadened = structuredClone(fixture.recoveries);
  broadened.recoveries[3].requiredRole = "Publisher";
  broadened.recoveries[3].authorizedRole = "Writer";
  broadened.recoveries[4].requiredRole = "Publisher";
  broadened.recoveries[4].authorizedRole = "Writer";
  assert.deepEqual(calculateRoutingPlan(broadened), {
    ok: false,
    code: "AUTHORITY_BROADENING_BLOCKED",
  });
});

test("dry-run compatibility integrates Routing without external execution", async () => {
  const input = structuredClone(dryRunFixture.input);
  const tasks = structuredClone(fixture.graph.tasks);
  const plans = structuredClone(fixture.graph.plans);
  for (const task of tasks) task.correlationId = input.request.correlationId;
  for (const plan of plans) plan.correlationId = input.request.correlationId;
  const lifecycleTask = tasks.find(
    ({ taskId }) => taskId === "task-graph-002",
  );
  const lifecyclePlan = plans.find(
    ({ taskId }) => taskId === "task-graph-002",
  );
  Object.assign(lifecycleTask, {
    taskId: input.task.taskId,
    domain: input.task.domain,
    expectedOutput: input.task.expectedOutput,
    dependencies: [...input.task.dependencies],
    suggestedSkills: [...input.task.suggestedSkills],
  });
  Object.assign(lifecyclePlan, {
    taskId: input.task.taskId,
    dependencyIds: [...input.task.dependencies],
  });
  input.routing = {
    tasks,
    plans,
    candidates: fixture.graph.candidates,
  };
  delete input.routing.candidates;
  input.candidates = fixture.graph.candidates;
  const result = runDispatchReadyDryRun(input);
  assert.equal(result.ok, true);
  assert.equal(result.disposition, "planning");
  assert.equal(result.routing.executionPerformed, false);
  assert.deepEqual(result.routing.externalEffects, []);
  assert.equal(result.routing.schedule.length, 2);

  const directInput = structuredClone(dryRunFixture.input);
  const directResult = runDispatchReadyDryRun(directInput);
  assert.equal(directResult.routing.mode, "direct");
  const storage = new MemoryStorage();
  const persisted = await new DurableLifecycleLedger(storage).append(
    directInput,
    directResult,
  );
  assert.equal(persisted.ok, true);
  assert.equal(
    storage.get(DURABLE_LIFECYCLE_STORAGE_KEY).events[0].attempt.snapshot.routing,
    undefined,
  );
});

test("custom routing cannot replace the lifecycle task or authorize unsafe work", () => {
  const input = structuredClone(dryRunFixture.input);
  input.candidates[0].externalEffect = true;
  input.routing = {
    tasks: [{
      taskId: "task-unrelated",
      correlationId: input.request.correlationId,
      domain: "Research",
      expectedOutput: "Unrelated safe output.",
      dependencies: [],
      suggestedSkills: [],
    }],
    candidates: [],
  };
  delete input.routing.candidates;
  assert.deepEqual(runDispatchReadyDryRun(input), {
    ok: false,
    code: "IDENTITY_MISMATCH",
  });
});

test("malformed recovery input fails closed without throwing", () => {
  for (const recovery of [
    null,
    {
      signal: "REPLAN_REQUIRED",
      taskId: "task-recovery-001",
      attempt: 1,
      reason: 42,
    },
    {
      signal: "CLARIFICATION_REQUIRED",
      taskId: "task-recovery-001",
      attempt: 1,
      reason: "Missing owner",
    },
  ]) {
    const input = structuredClone(fixture.recoveries);
    input.recoveries = [recovery];
    assert.doesNotThrow(() => calculateRoutingPlan(input));
    assert.deepEqual(calculateRoutingPlan(input), {
      ok: false,
      code: "INVALID_CONTRACT",
    });
  }
});

test("rework and no-right-fit retain owner-accurate recovery signals", () => {
  const rework = structuredClone(fixture.recoveries);
  rework.recoveries = [rework.recoveries[1]];
  const reworkResult = calculateRoutingPlan(rework);
  assert.equal(reworkResult.ok, true);
  assert.equal(reworkResult.plan.transitions[0].nextOwner, "Specialist");
  assert.equal(reworkResult.plan.transitions[0].signal, "REWORK_REQUIRED");

  const noFit = structuredClone(fixture.recoveries);
  noFit.recoveries = [noFit.recoveries[3]];
  const noFitResult = calculateRoutingPlan(noFit);
  assert.equal(noFitResult.ok, true);
  assert.equal(noFitResult.plan.transitions[0].signal, "NO_RIGHT_FIT");
});

test("capability gaps ignore ineligible candidates", () => {
  const input = structuredClone(fixture.recoveries);
  input.candidates.push({
    routeId: "route-research-reader",
    domain: "Research",
    specialistId: "specialist-research-reader",
    role: "Reader",
    fallback: false,
    externalEffect: false,
    skills: ["rare-research"],
  });
  input.recoveries = [];
  const result = calculateRoutingPlan(input);
  assert.equal(result.ok, true);
  assert.ok(
    result.plan.capabilityGaps.some(({ kind }) => kind === "missing-agent"),
  );
  assert.ok(
    result.plan.capabilityGaps.some(({ kind }) => kind === "missing-skill"),
  );
});

