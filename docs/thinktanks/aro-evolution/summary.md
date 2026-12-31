# Summary

Evolution detects repeated quality issues, prepares an evidence-backed
adjustment proposal, and requires human approval before changing an agent or
skill.

Routing may produce Evolution evidence, but it must not modify definitions.

## Proposed flow

1. Collect repeated quality events.
2. Classify the likely cause.
3. Group events by failure pattern.
4. Separate definition issues from judge or policy inconsistency.
5. Wait for the governed threshold.
6. Prepare an adjustment proposal.
7. Require explicit approval.
8. Apply the approved version.
9. Measure improvement or regression.

A one-off gap remains evidence only. The initial threshold is three comparable
skill-quality failures. A new-agent proposal requires five comparable gaps or
one explicit permission, model, tool, trust, or context-boundary gap.
Thresholds are event-based, not based on elapsed time.

## Capability Gap Log

The append-only log contains distinct agent and skill gaps.

An **agent gap** records a missing permission boundary, model requirement,
toolset, or isolation level. A **skill gap** records a missing procedure,
capability, or specialization.

Each gap retains the closest candidates, fallback, result quality, frequency,
recommended improvement, source request, and correlation identity.

Repeated gaps normally produce skill proposals. A new agent is proposed only
when trust, permission, model, tool, or context boundaries genuinely differ.

After approval, the user may choose manual or automatic application for
eligible exact change classes. Automatic application still binds one approved
versioned operation and digest; it does not grant blanket approval for future
changes.

