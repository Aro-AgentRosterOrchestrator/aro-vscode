# Open questions

## P1 — During implementation

1. Which handoff scenarios form the initial regression corpus?

   **Suggestion:** Cover direct route, planner split, preflight replan,
   `CLARIFICATION_REQUIRED`, `NO_RIGHT_FIT`, Miscellaneous fallback, restart
   reconciliation, digest mismatch, and multi-specialist synthesis.

2. How are expected artifacts compared without brittle text matching?

   **Suggestion:** Verify structured state, required claims, artifact hashes,
   constraints, tests, and forbidden outcomes; reserve semantic judgment for
   the Quality Judge.

3. How does the runner enforce fixture-only scope?

   **Suggestion:** Use a disposable workspace, deny network and publication by
   default, allow only fixture paths, and fail the run on any out-of-scope
   mutation.

4. Which Copilot extension-host APIs can be exercised by the runner?

   **Suggestion:** Test only versioned supported APIs selected through an
   integration spike. Treat unavailable APIs as explicit blockers, not
   emulated mocks.

## P2 — After evidence

1. What cost budget applies to a manual benchmark run?

   **Suggestion:** Require the user to choose a maximum run count and
   estimated cost before execution; stop automatically at the lower of that
   limit or a configured safety ceiling.

2. How are flaky agent results represented statistically?

   **Suggestion:** Run repeatable scenarios multiple times and report pass
   rate, verdict variance, latency distribution, and cost distribution.
   Distinguish consistent failure from intermittent instability.
