# Open questions

## P1 — During implementation

1. Which evidence is trusted and how is it refreshed?

   **Suggestion:** Prefer postcondition-verified execution plus Quality Judge
   evidence, then approved benchmarks, then explicit natural feedback. Refresh
   evidence after host, model, agent, or policy version changes.

   **Proposed path:** [VAL-006](../../adr/validation-register.md#val-006-trusted-model-evidence-refresh).
   **Owner:** TBD — Model policy owner.
   **Exit/evidence:** A documented hierarchy and refresh trigger pass
   comparable samples across host, model, agent, and policy version changes.

2. What happens when the requested model is unavailable?

   **Suggestion:** Select the next compatible policy-allowed model, disclose
   requested versus resolved identity, and preserve the fallback reason in the
   audit record.

   **Proposed path:** [VAL-007](../../adr/validation-register.md#val-007-requested-model-fallback).
   **Owner:** TBD — Model policy owner.
   **Exit/evidence:** Unavailable-model fixtures show no unsupported selection
   and preserve requested, resolved, and fallback identities.

3. How is review-model independence enforced?

   **Suggestion:** Default the Quality Judge to a different compatible model
   family when policy permits; otherwise record that independence was not
   available.

   **Proposed path:** [VAL-008](../../adr/validation-register.md#val-008-review-model-independence).
   **Owner:** TBD — Model policy owner.
   **Exit/evidence:** Paired experiments verify independent selection or the
   explicit degraded path without a false independence claim.

## P2 — After evidence

1. How are cost, latency, and quality weighted?

   **Suggestion:** Use policy profiles: `Quality`, `Balanced`, and `Cost`.
   Default to Balanced; contract each model on minimum quality before optimizing
   cost or latency.

   **Proposed path:** [VAL-009](../../adr/validation-register.md#val-009-model-weighting).
   **Owner:** TBD — Model policy owner.
   **Exit/evidence:** Comparable samples yield a reviewed proposal with
   thresholds, tradeoffs, regressions, and rollback evidence.

2. What sample and confidence thresholds establish a learned profile?

   **Suggestion:** Start with 10 comparable tasks, 70% minimum judge
   acceptance, and no critical safety failures. Report confidence as low
   until 30 samples.

   **Proposed path:** [VAL-010](../../adr/validation-register.md#val-010-learned-model-profile-thresholds).
   **Owner:** TBD — Model policy owner.
   **Exit/evidence:** An experiment validates or replaces the candidate
   thresholds using stable-version false-positive and false-negative data.

