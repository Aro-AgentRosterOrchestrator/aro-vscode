const assert = require("node:assert/strict");
const test = require("node:test");

const {
  createRouteReadinessErrorViewModel,
  createRouteReadinessViewModel,
  routeReadinessSections,
} = require("../out/route-readiness-model");
const fixture = require("./fixtures/control-plane-dry-run.json");
const { runDispatchReadyDryRun } = require("../out/control-plane-lifecycle");

test("approved dry-run model includes route, lifecycle, receipt, and no-dispatch notice", () => {
  const result = {
    ...runDispatchReadyDryRun(fixture.input),
    persistence: {
      schema: "aro-durable-lifecycle-append",
      duplicate: false,
      eventId: "event-001",
      sequence: 4,
      attemptId: "attempt-001",
      attemptNumber: 1,
      idempotencyKey: "key-001",
    },
  };
  const model = createRouteReadinessViewModel(
    fixture.input,
    result,
    "approved.json",
  );

  assert.equal(model.status, "approved");
  assert.equal(model.headline, "Route ready");
  assert.equal(model.outcome, "APPROVED");
  assert.equal(model.request.id, fixture.input.request.requestId);
  assert.equal(model.task.domain, fixture.input.task.domain);
  assert.equal(model.route.id, fixture.input.candidates[0].routeId);
  assert.deepEqual(model.lifecycle, [
    "Prepared",
    "Proposed",
    "Approved",
    "DispatchReady",
  ]);
  assert.equal(model.persistence.eventId, "event-001");
  assert.equal(model.dispatchNotice, "Nothing was dispatched");
  assert.deepEqual(routeReadinessSections(model), [
    { id: "overview", label: "Overview" },
    { id: "input", label: "Input" },
    { id: "route", label: "Route" },
    { id: "planning", label: "Planning" },
    { id: "lifecycle", label: "Lifecycle" },
    { id: "receipt", label: "Receipt" },
  ]);
});

test("planning model exposes reason and capability gaps without a route", () => {
  const input = structuredClone(fixture.input);
  input.task.suggestedSkills = ["unavailable-skill"];
  input.candidates.push({
    ...input.candidates[0],
    routeId: "route-code-alternate",
  });
  const model = createRouteReadinessViewModel(
    input,
    runDispatchReadyDryRun(input),
    "planning.json",
  );

  assert.equal(model.status, "planning");
  assert.equal(model.outcome, "CLARIFICATION_REQUIRED");
  assert.equal(model.route, null);
  assert.equal(model.lifecycle.length, 0);
  assert.equal(model.persistence, null);
  assert.equal(model.capabilityGaps.length, 1);
  assert.equal(model.capabilityGaps[0].kind, "missing-skill");
  assert.equal(model.dispatchNotice, "Nothing was dispatched");
  assert.deepEqual(routeReadinessSections(model), [
    { id: "overview", label: "Overview" },
    { id: "input", label: "Input" },
    { id: "planning", label: "Planning" },
    { id: "lifecycle", label: "Lifecycle" },
  ]);
});

test("backend and file errors remain explicit without fabricating readiness", () => {
  const backend = createRouteReadinessViewModel(
    fixture.input,
    { ok: false, code: "MISSING_OR_INVALID_APPROVAL" },
    "invalid-contract.json",
  );
  const file = createRouteReadinessErrorViewModel(
    "broken.json",
    "INVALID_JSON",
    "Aro could not read the selected JSON: unexpected end of input",
  );

  assert.equal(backend.status, "error");
  assert.equal(backend.errorCode, "MISSING_OR_INVALID_APPROVAL");
  assert.equal(backend.route, null);
  assert.equal(file.status, "error");
  assert.equal(file.errorCode, "INVALID_JSON");
  assert.equal(file.dispatchNotice, "Nothing was dispatched");
  assert.deepEqual(routeReadinessSections(file), [
    { id: "overview", label: "Overview" },
  ]);
  assert.deepEqual(routeReadinessSections(backend), [
    { id: "overview", label: "Overview" },
    { id: "input", label: "Input" },
  ]);
});
