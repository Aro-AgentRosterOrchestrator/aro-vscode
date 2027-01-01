# ADR-0003: Quality evidence and controlled evolution

- **Status:** Approved
- **Date:** 2026-12-31

## Context

Dispatch success is not quality, and a judge or model must not silently modify
the system that routes it.

## Decision

Execution evidence and quality evidence are separate. Every substantive result
passes a read-only Quality Judge before mission completion.

The judge evaluates:

- objective completion;
- constraint compliance;
- verifiability;
- completeness; and
- unresolved risk.

Scores use a common 0–4 scale. Critical scope, permission, or safety failures
override numeric totals. Output templates supply type-specific evidence for
Architecture, Code, Research, and Plan results.

Execution evidence may be agent-attested, Copilot-reported, host-observed, or
postcondition-verified. Missing authoritative evidence remains
`outcome unknown`.

`REWORK_REQUIRED` returns to the same specialist. `REJECTED` invalidates the
attempt and triggers internal replanning or rerouting. A Synthesis specialist
combines accepted multi-agent outputs; the final synthesis also receives
quality review.

Conflicting verdicts, critical failures, score gaps greater than one rubric
point, materially unequal execution evidence, or mutual low confidence trigger
evidence-based resolution. A Calibration Judge may be used; consequential
unresolved disagreement escalates, otherwise Aro retains the disagreement and
chooses the safer outcome.

Judge and workflow metrics become actionable after 10 comparable executions
with a stable pattern across distinct sessions or contexts and no active
version change in the comparison. Critical safety evidence is an immediate
exception. Mission metrics remain visible while raw confidence, calibration,
and ranking detail stays diagnostic.

Metrics, benchmarks, and natural user feedback are advisory. They never
silently change trust, routing, models, agents, or skills.

Evolution applies to every agent and skill. It:

- records repeated quality and capability gaps;
- uses event-based thresholds;
- prepares a versioned digest-bound proposal;
- requires human approval;
- may apply an exact approved operation automatically when user policy allows;
- retains rollback evidence; and
- compensates through a separate guarded inverse operation.

The initial event-based threshold is three comparable failures for a skill
proposal. A new-agent proposal requires five comparable gaps or one explicit
permission, model, tool, trust, or context-boundary gap. One-off gaps are
evidence only.

Compensation restores an exact prior preimage only when the target still
matches the expected post-state and cannot overwrite later changes. Repeated
needs normally produce skill proposals. A new agent requires a materially
different permission, model, tool, context, or trust boundary.

Repeated structured failures or judged evidence may create a proposal without
prior human confirmation. Isolated natural-language feedback and ambiguous
judge evidence require confirmation. Approved versions are compared through
the same regression scenarios using route, quality, rework, latency, cost, and
fallback outcomes.

The proposing agent cannot be the sole creator, evaluator, and approver of its
own change. A separate evaluator, deterministic checks, or human-confirmed
ground truth must support the proposal.

## Consequences

- Completion is stronger than specialist self-attestation.
- Quality remains attributable and auditable.
- Judging, synthesis, and evidence collection add latency.
- Evolution is reversible rather than self-modifying.

## Validation

Human-fixture calibration remains a monitored experiment. Interruption cost,
false outcomes, override patterns, and latency determine whether the mechanism
continues unchanged. Evolution confidence, independence, and retention rules
also require bounded evidence. See [VAL-018](validation-register.md#val-018-judge-calibration-value),
[VAL-019](validation-register.md#val-019-evolution-confidence-promotion),
[VAL-020](validation-register.md#val-020-evaluation-independence), and
[VAL-021](validation-register.md#val-021-learning-class-retention).

## Decision sources

- Confirmed judging, scoring, disagreement, calibration, and metric policies:
  [Aro judging decision log](../thinktanks/aro-judging/decision-log.md#confirmed)
- Confirmed evolution governance, thresholds, and self-certification
  boundaries:
  [Aro Evolution decision log](../thinktanks/aro-evolution/decision-log.md#confirmed)

These sources support this **Approved** decision. Approval does not close its
runtime validation items.
