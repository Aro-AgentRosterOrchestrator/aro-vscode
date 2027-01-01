# Phase 6 acceptance record

- **Status:** Accepted for the Phase 6 routing boundary
- **Approver/authorizer:** @SteeveGL
- **Authorization date:** 2027-01-01
- **Base repository revision:** `82246a1`
- **Acceptance boundary:** In-memory routing, planning, scheduling, and fallback
  only; all execution remains excluded

## Authorized scope

Phase 6 P024-P026 is implemented by `src/routing-planner.ts` and integrated
with `runDispatchReadyDryRun`:

- conservative direct routing requires one task, one clear domain, one
  domain specialist, one output, no dependency, complete requested skills, the
  minimum role, and no unapproved external effect;
- ambiguity, dependency work, recovery, and missing fit return Planning rather
  than inventing a direct route;
- task graphs receive deterministic dependency order and require an accepted
  specialist plan before any future execution contract;
- all `REPLAN_REQUIRED`, `REWORK_REQUIRED`, `CLARIFICATION_REQUIRED`,
  `NO_RIGHT_FIT`, and `REJECTED` transitions are exhaustive and bounded;
- Reader / Writer / Operator / Publisher fallback selects the least privileged
  role within the stated authority ceiling and exposes missing-agent or
  missing-skill evidence; and
- no transition broadens authority, tools, trust, approval, scope, or effect.

The machine gate is:

```bash
npm run phase6:verify
```

Only an approved direct result reaches the existing `DispatchReady` lifecycle
and durable ledger. The ledger continues to store only the Phase 4
`DispatchReady` snapshot and does not persist the Phase 6 planning/scheduling
material.

## Exclusions

This record does **not** authorize or implement:

- host, Agent Host, AHP, or session construction, observation, control, or
  mutation;
- agent, specialist, model, tool, MCP, or skill selection, invocation, or
  execution;
- dispatch, terminal execution state, cancellation, retry, rollback, or
  external reconciliation;
- network, publication, installation, filesystem mutation, approval UI, or
  any other external side effect; or
- a substantive planner, specialist, Judge, Synthesis, or coordinator answer.

Every scheduler entry explicitly records that no execution was performed.
Where Phase 5 leaves real authority unavailable, Phase 6 emits only Planning
or a `DispatchReady` contract and never dispatches.
