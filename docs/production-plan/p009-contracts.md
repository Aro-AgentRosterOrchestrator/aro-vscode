# P009/P010/P012/P017a canonical control-plane slice

**Status:** uncommitted worktree prototype; not accepted and not Phase 2 gated.

`src/control-plane-lifecycle.ts` is the canonical module for the minimum
Request, Task, Route, Approval, Evidence, and Outcome model. The one strict
schema is `schema/control-plane/lifecycle.v1.schema.json`.

The Aro-owned transition model is intentionally finite:

```text
Prepared -> Proposed -> Approved -> DispatchReady
```

`runDispatchReadyDryRun` consumes supplied fixture data, selects one exact-domain
route, requires approval bound to that exact route/task/correlation and the
narrow `prepare-route-to-dispatch-ready` scope, and then stops at
`DispatchReady`. Zero or multiple eligible routes return a planning outcome
instead of choosing a route. The five P012 outcome values are only a vocabulary;
there is no future consumer, recovery, Judge, or planner policy.

`Dispatched`, `Executing`, `Completed`, failure, and cancellation are absent.
Completed or any other terminal execution result cannot be created from this
module. Aro does not own terminal execution: authoritative external execution
evidence and authoritative external quality evidence would both be required
before any separately authorized implementation could consider one.

The module rejects host-private fields and exposes no persistence, planner,
Judge, model, tool, session, network, mutation, dispatch, cancellation, or
external-effect path. A lifecycle result is an in-memory calculation and is
not a durable ledger.

P010 contributes only this finite owned-transition validation. P012 contributes
the version-1 `APPROVED`, `REPLAN_REQUIRED`, `CLARIFICATION_REQUIRED`,
`NO_RIGHT_FIT`, and `REJECTED` outcome vocabulary. The dry run uses `APPROVED`
for the exact dispatch-ready path and `CLARIFICATION_REQUIRED` or
`NO_RIGHT_FIT` for planning handoff; it implements no future consumer,
recovery, fallback, planner, Judge, or Synthesis policy.

P017a is the in-memory Request/Task transition reduction represented by this
module. It preserves exact history only in memory, rejects host-private fields,
and has no external Copilot reference or terminal execution state. P017 durable
storage is not implemented: idempotency, state, evidence, audit history,
`Dispatched`, recovery, reconciliation, retries, cancellation, and external
correlation remain outside this boundary.

## Fixture and tests

`test/fixtures/control-plane-dry-run.json` exercises the full supplied-Request
to explicit-boundary-stop slice. Normal Node tests in
`test/control-plane-lifecycle.test.cjs` cover the exact route, ambiguity,
approval binding, host-private rejection, dispatch-ready stop, duplicate
delivery, evidence authority, and terminal-state prohibition.

Run with `npm test`.
