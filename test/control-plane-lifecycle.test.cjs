const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const {
  LIFECYCLE_TRANSITIONS,
  OUTCOMES,
  reduceLifecycleState,
  runDispatchReadyDryRun,
  validateApproval,
  validateEvidence,
  validateOutcome,
  validateRequest,
  validateTask,
} = require("../out/control-plane-lifecycle");

const fixture = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, "fixtures", "control-plane-dry-run.json"),
    "utf8",
  ),
);

test("fixture-only dry run reaches exactly one dispatch-ready boundary", () => {
  const result = runDispatchReadyDryRun(fixture.input);
  assert.equal(result.ok, true);
  assert.equal(result.boundary, "dispatch-ready");
  assert.equal(result.disposition, "approved");
  assert.equal(result.outcome.outcome, "APPROVED");
  assert.equal(result.route.state, "DispatchReady");
  assert.equal(result.route.routeId, "route-code-001");
  assert.equal(result.route.approvalId, fixture.input.approval.approvalId);
  assert.equal(result.lifecycle.state, "DispatchReady");
  assert.deepEqual(
    result.lifecycle.history.map(({ successorState }) => successorState),
    ["Prepared", "Proposed", "Approved", "DispatchReady"],
  );
  assert.deepEqual(result.externalEffects, []);
  assert.equal(result.lifecycle.history.some(
    ({ successorState }) => successorState === "Dispatched",
  ), false);
});

test("ambiguous routing returns a planning outcome without approval or lifecycle work", () => {
  const input = structuredClone(fixture.input);
  input.candidates.push({
    ...input.candidates[0],
    routeId: "route-code-alternate",
  });
  const result = runDispatchReadyDryRun(input);
  assert.equal(result.ok, true);
  assert.equal(result.disposition, "planning");
  assert.equal(result.outcome.outcome, "CLARIFICATION_REQUIRED");
  assert.equal(result.route, null);
  assert.equal(result.lifecycle, null);
  assert.deepEqual(result.evidence, []);
  assert.deepEqual(result.externalEffects, []);
});

test("no exact route returns a planning no-right-fit outcome", () => {
  const input = structuredClone(fixture.input);
  input.task.domain = "Data";
  const result = runDispatchReadyDryRun(input);
  assert.equal(result.ok, true);
  assert.equal(result.outcome.outcome, "NO_RIGHT_FIT");
  assert.equal(result.route, null);
});

test("approval must bind the exact route, task, correlation, and narrow scope", () => {
  const mutations = [
    ["routeId", "route-security-001"],
    ["taskId", "task-other"],
    ["correlationId", "correlation-other"],
    ["scope", "dispatch"],
  ];
  for (const [field, value] of mutations) {
    const input = structuredClone(fixture.input);
    input.approval[field] = value;
    assert.deepEqual(runDispatchReadyDryRun(input), {
      ok: false,
      code:
        field === "correlationId"
          ? "CORRELATION_MISMATCH"
          : "MISSING_OR_INVALID_APPROVAL",
    });
  }
});

test("host-private state is rejected at the dry-run boundary", () => {
  const input = structuredClone(fixture.input);
  input.request.sessionHistory = [];
  assert.deepEqual(runDispatchReadyDryRun(input), {
    ok: false,
    code: "HOST_PRIVATE_STATE_REJECTED",
  });
});

test("canonical transition table ends at dispatch-ready and has no terminal execution", () => {
  assert.deepEqual(LIFECYCLE_TRANSITIONS, [
    { predecessor: null, successor: "Prepared" },
    { predecessor: "Prepared", successor: "Proposed" },
    {
      predecessor: "Proposed",
      successor: "Approved",
      requiresApproval: true,
    },
    { predecessor: "Approved", successor: "DispatchReady" },
  ]);
  const event = structuredClone(runDispatchReadyDryRun(
    fixture.input,
  ).lifecycle.history.at(-1));
  event.eventId = "lifecycle-task-004";
  event.idempotencyKey = "transition-task-004";
  event.predecessorState = "DispatchReady";
  event.successorState = "Completed";
  assert.deepEqual(reduceLifecycleState(
    runDispatchReadyDryRun(fixture.input).lifecycle,
    event,
  ), {
    ok: false,
    code: "INVALID_PREDECESSOR",
  });
});

test("duplicate lifecycle delivery is an exact no-op", () => {
  const result = runDispatchReadyDryRun(fixture.input);
  const event = Object.fromEntries(
    Object.entries(result.lifecycle.history[0]).reverse(),
  );
  const first = reduceLifecycleState(null, event);
  assert.equal(first.ok, true);
  const duplicate = reduceLifecycleState(first.state, event);
  assert.equal(duplicate.ok, true);
  assert.equal(duplicate.duplicate, true);
  assert.equal(duplicate.state, first.state);
});

test("approval reducer rejects a route unrelated to the proposal", () => {
  const result = runDispatchReadyDryRun(fixture.input);
  const proposedState = result.lifecycle.history
    .slice(0, 2)
    .reduce(
      (state, event) => reduceLifecycleState(state, event).state,
      null,
    );
  const approvalEvent = structuredClone(result.lifecycle.history[2]);
  approvalEvent.approval.routeId = "route-unrelated";
  assert.deepEqual(reduceLifecycleState(proposedState, approvalEvent), {
    ok: false,
    code: "MISSING_OR_INVALID_APPROVAL",
  });
});

test("minimal contracts and outcome vocabulary validate independently", () => {
  assert.deepEqual(validateRequest(fixture.input.request), { ok: true });
  assert.deepEqual(validateTask(fixture.input.task), { ok: true });
  assert.deepEqual(validateApproval(fixture.input.approval), { ok: true });
  const result = runDispatchReadyDryRun(fixture.input);
  assert.deepEqual(validateOutcome(result.outcome), { ok: true });
  for (const evidence of result.evidence) {
    assert.deepEqual(validateEvidence(evidence), { ok: true });
  }
  assert.deepEqual(OUTCOMES, [
    "APPROVED",
    "REPLAN_REQUIRED",
    "CLARIFICATION_REQUIRED",
    "NO_RIGHT_FIT",
    "REJECTED",
  ]);
});

test("runtime UTC timestamps reject impossible calendar dates", () => {
  const impossible = "2027-02-30T00:00:00Z";
  const request = structuredClone(fixture.input.request);
  request.submittedAt = impossible;
  assert.deepEqual(validateRequest(request), {
    ok: false,
    code: "INVALID_CONTRACT",
  });

  const approval = structuredClone(fixture.input.approval);
  approval.approvedAt = impossible;
  assert.deepEqual(validateApproval(approval), {
    ok: false,
    code: "INVALID_CONTRACT",
  });

  const result = runDispatchReadyDryRun(fixture.input);
  const evidence = structuredClone(result.evidence[0]);
  evidence.observedAt = impossible;
  assert.deepEqual(validateEvidence(evidence), {
    ok: false,
    code: "INVALID_CONTRACT",
  });

  const outcome = structuredClone(result.outcome);
  outcome.observedAt = impossible;
  assert.deepEqual(validateOutcome(outcome), {
    ok: false,
    code: "INVALID_CONTRACT",
  });

  const event = structuredClone(result.lifecycle.history[0]);
  event.occurredAt = impossible;
  assert.deepEqual(reduceLifecycleState(null, event), {
    ok: false,
    code: "INVALID_CONTRACT",
  });
});

test("execution and quality evidence must be externally authoritative", () => {
  const evidence = runDispatchReadyDryRun(fixture.input).evidence[0];
  const execution = {
    ...evidence,
    kind: "execution",
    evidenceId: "evidence-execution-001",
  };
  assert.deepEqual(validateEvidence(execution), {
    ok: false,
    code: "UNAUTHORIZED_OWNER",
  });
  assert.deepEqual(validateEvidence({
    ...execution,
    authority: "external-authoritative",
  }), { ok: true });
});

test("canonical schema is strict and versioned", () => {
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
  assert.equal(schema.$schema, "https://json-schema.org/draft/2020-12/schema");
  assert.equal(schema.$defs.request.properties.schemaVersion.const, 1);
  assert.equal(schema.$defs.approval.additionalProperties, false);
  assert.deepEqual(
    schema.$defs.route.properties.state.enum,
    ["Prepared", "Proposed", "Approved", "DispatchReady"],
  );
});
