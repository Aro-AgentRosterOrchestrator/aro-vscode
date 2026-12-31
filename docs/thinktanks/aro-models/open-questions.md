# Open questions

1. Which evidence is trusted and how is it refreshed?

   **Suggestion:** Prefer postcondition-verified execution plus Quality Judge
   evidence, then approved benchmarks, then explicit natural feedback. Refresh
   evidence after host, model, agent, or policy version changes.

2. How are cost, latency, and quality weighted?

   **Suggestion:** Use policy profiles: `Quality`, `Balanced`, and `Cost`.
   Default to Balanced; gate each model on minimum quality before optimizing
   cost or latency.

3. How do global, User, Workspace, and task policies combine exactly?

   **Suggestion:** Apply precedence `Task > Workspace > User > Global`, while
   global hard constraints such as blocked models cannot be overridden by a
   lower scope.

4. What happens when the requested model is unavailable?

   **Suggestion:** Select the next compatible policy-allowed model, disclose
   requested versus resolved identity, and preserve the fallback reason in the
   audit record.

5. Can an external agent declare a restrictive model compatibility set?

   **Suggestion:** Yes. Treat it as declared metadata, require host
   observation where possible, and fail closed if the effective support cannot
   be verified.

6. How is review-model independence enforced?

   **Suggestion:** Default the Quality Judge to a different compatible model
   family when policy permits; otherwise record that independence was not
   available.

7. What sample and confidence thresholds establish a learned profile?

   **Suggestion:** Start with 10 comparable tasks, 70% minimum judge
   acceptance, and no critical safety failures. Report confidence as low
   until 30 samples.

