# Open questions

## P2 — After evidence

1. Does the monitored human-fixture calibration mechanism improve quality
   without adding unacceptable user interruption or latency?

   **Initial experiment:** Maintain a human-reviewed fixture set, compare
   every judge version through regression, and treat production overrides as
   explicit fixture candidates. Re-challenge the mechanism if monitoring
   shows harm to normal flow.

   **Proposed path:** [VAL-018](../../adr/validation-register.md#val-018-judge-calibration-value).
   **Owner:** TBD — Quality evidence owner.
   **Exit/evidence:** A sample-backed decision record approves continued use,
   revises it, or supersedes it based on agreement, false outcomes, overrides,
   interruptions, rework, and latency.

