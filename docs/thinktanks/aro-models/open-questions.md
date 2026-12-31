# Open questions

## P1 — During implementation

1. Which evidence is trusted and how is it refreshed?

   **Suggestion:** Prefer postcondition-verified execution plus Quality Judge
   evidence, then approved benchmarks, then explicit natural feedback. Refresh
   evidence after host, model, agent, or policy version changes.

2. What happens when the requested model is unavailable?

   **Suggestion:** Select the next compatible policy-allowed model, disclose
   requested versus resolved identity, and preserve the fallback reason in the
   audit record.

3. How is review-model independence enforced?

   **Suggestion:** Default the Quality Judge to a different compatible model
   family when policy permits; otherwise record that independence was not
   available.

## P2 — After evidence

1. How are cost, latency, and quality weighted?

   **Suggestion:** Use policy profiles: `Quality`, `Balanced`, and `Cost`.
   Default to Balanced; gate each model on minimum quality before optimizing
   cost or latency.

2. What sample and confidence thresholds establish a learned profile?

   **Suggestion:** Start with 10 comparable tasks, 70% minimum judge
   acceptance, and no critical safety failures. Report confidence as low
   until 30 samples.

