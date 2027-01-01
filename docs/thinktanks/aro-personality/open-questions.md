# Open questions

## P2 — After evidence

1. How often may low-risk catchphrases repeat before becoming distracting?

   **Suggestion:** Use at most one phrase per major state transition and never
   repeat the same phrase twice in one task.

   **Proposed path:** [VAL-022](../../adr/validation-register.md#val-022-personality-repetition).
   **Owner:** TBD — Host UX owner.
   **Exit/evidence:** Interaction evidence establishes an approved repetition
   limit and stable fallback without changing evidence or authority wording.

2. Which states allow personality to be disabled entirely?

   **Suggestion:** Disable personality for approvals, security warnings,
   failures, uncertainty, legal or policy blocks, and user-requested minimal
   mode.

   **Proposed path:** [VAL-023](../../adr/validation-register.md#val-023-personality-disable-states).
   **Owner:** TBD — Host UX owner.
   **Exit/evidence:** Accessibility and preference evidence identifies required
   disable states and proves factual state, risk, evidence, and action text
   remain intact.

3. How does Aro vary tone across user preferences without changing meaning?

   **Suggestion:** Offer `Heroic`, `Neutral`, and `Minimal` presentation
   profiles. Keep the underlying state, evidence, actions, and warning wording
   structurally identical.

   **Proposed path:** [VAL-024](../../adr/validation-register.md#val-024-tone-profiles).
   **Owner:** TBD — Host UX owner.
   **Exit/evidence:** Review proves semantic equivalence, attribution, stable
   safety wording, and reversibility across all profiles.

4. How many repeated observations are needed before a communication preference
   becomes a tentative User preference?

   **Suggestion:** Require two comparable explicit corrections or one strong
   “always” statement, while retaining an explicit opt-out.

   **Proposed path:** [VAL-025](../../adr/validation-register.md#val-025-communication-preference-threshold).
   **Owner:** TBD — Host UX owner.
   **Exit/evidence:** Fixtures prove threshold, scope, correction,
   deactivation, and non-expansion behavior for every preference state.

