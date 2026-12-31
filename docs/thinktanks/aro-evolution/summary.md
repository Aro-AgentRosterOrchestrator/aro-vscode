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

## Proposal confidence

Every Evolution proposal includes:

- evidence strength;
- evaluation coverage;
- expected impact;
- risk;
- reversibility;
- sample size; and
- independent verification signals.

A frequent weak signal may recommend investigation, but it is not sufficient
to justify changing a definition.

## Learning classes

Learned information has a limited authority level:

- **Context learning:** clarified intent and decisions scoped to the mission.
- **Experience evidence:** observations used only for future recommendations.
- **Provenance learning:** catalog classification and compatibility updates.
- **Policy learning:** proposed ranking, threshold, or approval-policy changes.
- **Definition Evolution:** proposed changes to an agent or skill.

Moving from a lower authority class to a higher class requires stronger
evidence and the corresponding governance.

## No self-certification

The proposing agent cannot be the sole creator, evaluator, and approver of its
own change. A separate evaluator, deterministic checks, or human-confirmed
ground truth must support the proposal before approval.

The governed loop is:

```text
Observation
→ Evidence
→ Proposal
→ Independent evaluation
→ Human approval
→ Versioned change
→ Regression
→ Continue, compensate, or reject
```

After approval, the user may choose manual or automatic application for
eligible exact change classes. Automatic application still binds one approved
versioned operation and digest; it does not grant blanket approval for future
changes.

