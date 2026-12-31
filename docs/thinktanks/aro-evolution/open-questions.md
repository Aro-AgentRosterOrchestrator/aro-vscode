# Open questions

1. What evidence threshold applies to each proposal type?

   **Suggestion:** Require three repeated comparable failures for skill
   improvements, and five or an explicit permission-boundary gap for new
   agents.

2. How long is the observation window?

   **Suggestion:** Start with a 30-day rolling window, with manual reset for
   major model, host, agent, or policy changes.

3. Which changes can be applied automatically after approval?

   **Suggestion:** No definition change is automatic. Approval authorizes one
   exact versioned installation operation, which may then execute normally.

4. How are approved updates compensated or reverted?

   **Suggestion:** Retain the exact previous digest and preimage, then create
   a separate approved inverse operation guarded by the expected post-state.

5. How are agent and skill versions compared?

   **Suggestion:** Run the same regression scenarios and compare route,
   quality, rework, latency, cost, and fallback metrics by immutable digest.

6. Which quality signals require human confirmation before proposal?

   **Suggestion:** Require confirmation for isolated natural-language feedback
   or ambiguous judge evidence. Repeated structured failures can create a
   proposal without a prior confirmation prompt.

