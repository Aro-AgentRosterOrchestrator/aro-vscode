# Open questions

1. What scoring rubric does the Quality Judge use per output type?

   **Suggestion:** Score objective completion, constraint compliance,
   verifiability, completeness, and unresolved risk from 0–4, with
   constraint or safety failure overriding a numeric pass.

2. Which judge disagreements require human review?

   **Suggestion:** Escalate contradictory verdicts, any safety-sensitive
   disagreement, or confidence disagreement greater than one rubric level.

3. What minimum evidence sample makes a metric actionable?

   **Suggestion:** Start with 10 comparable executions and a stable repeated
   pattern across at least two tasks or sessions.

4. Which metrics are user-visible and which are diagnostic?

   **Suggestion:** Show outcome, completion evidence, quality verdict, route
   fallback, cost, and latency. Keep raw scores, calibration detail, and
   intermediate confidence diagnostic.

5. How is judge calibration itself tested without a circular judge loop?

   **Suggestion:** Maintain a human-reviewed fixture set with known expected
   verdicts and compare every judge version against it through the regression
   runner.

