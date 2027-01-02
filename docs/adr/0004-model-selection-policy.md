# ADR-0004: Model selection policy

- **Status:** Approved
- **Date:** 2026-12-31

## Context

No single model is best for every domain, role, or task. Initial quality is
unknown, while compatibility, availability, policy, and cost can be observed.

## Decision

A domain owns a model policy, not one permanent model.

Model eligibility is resolved after domain, role, task scope, agent, tools, and
skills. Selection is controlled by:

1. Copilot support
2. agent and task compatibility
3. required model constraints
4. effective policy
5. host-observed availability
6. available evidence
7. quality, cost, and latency policy

Policy precedence is:

```text
Hard global restrictions
→ Task policy
→ Workspace policy
→ User policy
→ Learned/default policy
→ Copilot fallback
```

Hard global restrictions cannot be overridden.

When quality is unknown, Aro uses the applicable default and known
compatibility, availability, and cost facts. It does not claim a “best” model.
Requested and resolved identities are recorded separately.

External agents may declare allowed or required models. The declaration is
metadata; Copilot observation remains authoritative for availability. If
effective compatibility cannot be verified, the agent is ineligible for that
model-sensitive route.

Benchmarks, production evidence, and unsolicited natural user feedback may
recommend policy changes. Active policy does not change silently.

Silence is not feedback. Feedback intensity may increase attention, but it
does not replace specific attribution or evidence.

## Consequences

- Different stages of the same mission may use different models.
- Copilot remains the authority for resolved model identity.
- Unknown compatibility fails closed for the affected candidate.
- Model learning starts conservative and becomes evidence-driven.

## Validation

Evidence refresh, weighting, review-model independence, and learned-profile
thresholds require implementation experiments and comparable samples.
Requested-model fallback behavior also requires executable proof. See
[VAL-006](validation-register.md#val-006-trusted-model-evidence-refresh)
through [VAL-010](validation-register.md#val-010-learned-model-profile-thresholds).

At base `1ebcf59`, the Model policy contract-only validation implements the policy
shape and fail-closed invariants without host or model operation. Synthetic
fixtures verify the contract only; they do not close VAL-006 through VAL-010
or authorize real-host fallback, selection, measurements, learned activation,
or review execution. Learned-profile thresholds remain unvalidated and
disabled.

## Decision sources

- Confirmed compatibility, precedence, availability, feedback, and change
  governance:
  [Aro model policy decision log](../thinktanks/aro-models/decision-log.md#confirmed)

These sources support this **Approved** decision. Approval does not close its
runtime validation items.
