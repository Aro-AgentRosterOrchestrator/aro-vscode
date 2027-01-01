# Open questions

## P1 — During implementation

1. Which handoff scenarios form the initial regression corpus?

   **Suggestion:** Cover direct route, planner split, preflight replan,
   `CLARIFICATION_REQUIRED`, `NO_RIGHT_FIT`, Miscellaneous fallback, restart
   reconciliation, digest mismatch, and multi-specialist synthesis.

   **Proposed path:** [VAL-011](../../adr/validation-register.md#val-011-initial-regression-corpus).
   **Owner:** TBD — Regression owner.
   **Exit/evidence:** Every required lifecycle scenario has versioned
   fixtures, expected constraints, and a repeatable result or explicit blocked
   case.

2. How are expected artifacts compared without brittle text matching?

   **Suggestion:** Verify structured state, required claims, artifact hashes,
   constraints, tests, and forbidden outcomes; reserve semantic judgment for
   the Quality Judge.

   **Proposed path:** [VAL-012](../../adr/validation-register.md#val-012-structured-regression-assertions).
   **Owner:** TBD — Regression owner.
   **Exit/evidence:** A versioned schema rejects representative regressions
   and accepts stable equivalent artifacts without whole-text equality.

3. How does the runner enforce fixture-only scope?

   **Suggestion:** Use a disposable workspace, deny network and publication by
   default, allow only fixture paths, and fail the run on any out-of-scope
   mutation.

   **Proposed path:** [VAL-013](../../adr/validation-register.md#val-013-fixture-only-isolation).
   **Owner:** TBD — Regression owner.
   **Exit/evidence:** Valid fixtures pass, while external, secret, quota,
   real-data, publication, and out-of-scope mutation attempts fail closed.

4. Which Copilot extension-host APIs can be exercised by the runner?

   **Suggestion:** Test only versioned supported APIs selected through an
   integration spike. Treat unavailable APIs as explicit blockers, not
   emulated mocks.

   **Proposed path:** [VAL-001](../../adr/validation-register.md#val-001-supported-host-control-and-observation).
   **Owner:** TBD — Copilot integration owner.
   **Exit/evidence:** A repeatable spike records supported and unsupported
   operations, target versions, effective observations, and fallback behavior.

## P2 — After evidence

1. What cost budget applies to a manual benchmark run?

   **Suggestion:** Require the user to choose a maximum run count and
   estimated cost before execution; stop automatically at the lower of that
   limit or a configured safety ceiling.

   **Proposed path:** [VAL-014](../../adr/validation-register.md#val-014-benchmark-cost-control).
   **Owner:** TBD — Regression owner.
   **Exit/evidence:** A benchmark proves pre-run disclosure, hard stopping,
   accounting, and no silent quota use.

2. How are flaky agent results represented statistically?

   **Suggestion:** Run repeatable scenarios multiple times and report pass
   rate, verdict variance, latency distribution, and cost distribution.
   Distinguish consistent failure from intermittent instability.

   **Proposed path:** [VAL-015](../../adr/validation-register.md#val-015-statistical-flakiness).
   **Owner:** TBD — Regression owner.
   **Exit/evidence:** Repeated runs produce a versioned report that
   distinguishes consistent signal from intermittent instability.
