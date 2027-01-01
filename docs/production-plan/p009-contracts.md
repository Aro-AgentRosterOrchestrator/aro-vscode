# P009/P010/P012/P017a canonical control-plane slice

**Status:** Phase 2 Control-plane Gate **PASS**
under the [Phase 2 acceptance record](phase-2-acceptance.md).

`src/control-plane-lifecycle.ts` is the bounded runtime module for the strict
version-1 Request, Task, Route, Approval, Evidence, and Outcome contracts used
by the dispatch-ready dry run. The declarative DomainCatalog, code catalog,
Dependency, SpecialistPlan, JudgeResult, Completion, ownership, and Preflight
contracts and validators are gate-only support under `test/gates/`.
`schema/control-plane/lifecycle.v1.schema.json` remains the single strict
schema vocabulary; `test/gates/control-plane-phase2-gate.ts` is the
fixture-only verifier for the complete Phase 2 evidence packet.

The bounded executable transition model remains intentionally finite, with the
approval transition owned by the Human approver:

```text
Prepared -Aro-> Proposed -Human-> Approved -Aro-> DispatchReady
```

`runDispatchReadyDryRun` consumes supplied fixture data, selects one exact-domain
route, requires approval bound to that exact route/task/correlation and the
narrow `prepare-route-to-dispatch-ready` scope, and then stops at
`DispatchReady`. Zero or multiple eligible routes return a planning outcome
instead of choosing a route. The Phase 2 ownership fixture separately records every contract-only transition
for Aro, Planner, Human, Specialist, Copilot, Judges, and Synthesis. Each row
has exactly one owner and accepted predecessor. Only the four bounded
transitions above are enabled by the runtime reducer: Aro prepares and proposes,
Human approves, and Aro marks the route dispatch-ready. All other transitions
are declarative contract evidence and do not create an execution path.

Phase 6 adds in-memory routing, graph planning, and bounded recovery to this
dry-run boundary without enabling planner reasoning, specialist execution, or
dispatch. See the [Phase 6 acceptance record](phase-6-acceptance.md).

`Dispatched`, `Executing`, `Completed`, failure, and cancellation are absent.
Completed or any other terminal execution result cannot be created from this
module. Aro does not own terminal execution: authoritative external execution
evidence and authoritative external quality evidence would both be required
before any separately authorized implementation could consider one.

The module rejects host-private fields and exposes no persistence, planner,
Judge, model, tool, session, network, mutation, dispatch, cancellation, or
external-effect path. A lifecycle result is an in-memory calculation and is
not a durable ledger.

P010 contributes the machine-readable error, recovery, fallback, correlation,
ownership, and transition codes. P012 contributes the version-1 `APPROVED`,
`REPLAN_REQUIRED`, `CLARIFICATION_REQUIRED`, `NO_RIGHT_FIT`, and `REJECTED`
outcomes. The fixture has one deterministic transition for every outcome across
routing, Judge, recovery, and Synthesis consumers. These rows are contracts:
the runtime now coordinates P024-P026 planning and fallback transitions while
continuing to produce only in-memory coordination contracts; it does not invoke
a planner, Judge, specialist, host, or Synthesis operation.

P017a is the in-memory Request/Task transition reduction represented by this
module. It preserves exact history only in memory, rejects host-private fields,
and has no external Copilot reference or terminal execution state. P017 durable
storage is implemented separately by `src/durable-lifecycle-ledger.ts`: the
real extension dry-run now calls that ledger for an approved `DispatchReady`
calculation. The ledger persists only the current local snapshot and attempt
wrapper in single-workspace `workspaceState`; host-private state, `Dispatched`,
terminal states, recovery, reconciliation, retries, cancellation, external
correlation, and host operations remain outside the boundary. See the
[Phase 4 acceptance record](phase-4-acceptance.md).

## Fixture and tests

`test/fixtures/control-plane-dry-run.json` exercises the full supplied-Request
to explicit-boundary-stop slice. Normal Node tests in
`test/control-plane-lifecycle.test.cjs` cover the exact route, ambiguity,
approval binding, host-private rejection, dispatch-ready stop, duplicate
delivery, evidence authority, and terminal-state prohibition.

`test/fixtures/phase-2-gate.json`, `test/phase2-gate.test.cjs`, and
`npm run phase2:verify` prove the complete strict-contract inventory,
ownership, predecessor, code, version, P012 consumer, and bounded-runtime
criteria.
