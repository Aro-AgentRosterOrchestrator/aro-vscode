# ADR-0005: Regression and testing evidence

- **Status:** Approved
- **Date:** 2026-12-31

## Context

Aro's contracts include asynchronous handoff, routing, judging, Copilot
authority, model resolution, and fallback. Documentation alone cannot prove
those behaviors.

## Decision

Regression is manually invoked validation infrastructure, not production
routing.

Every scenario records:

- request and handoff inputs;
- route and task graph;
- agent, skill, model, and digest identities;
- requested and resolved model;
- approval and exact scope;
- stage timings and cost;
- judge verdicts;
- execution-evidence level;
- final result; and
- regression classification.

Tests are isolated from production secrets, real user data, publication, and
silent quota use.

The regression design may compare structured state, required claims, hashes,
constraints, verification evidence, and forbidden outcomes. The exact
assertion schema remains an implementation-contract decision. Semantic judgment
may use the Quality Judge after that boundary is validated.

Regression and benchmark results produce evidence, not activation. Unsupported
Copilot behavior is a blocker or documented gap, not a mock compatibility
shim.

The initial corpus is to be defined during implementation.

## Consequences

- Runtime claims remain versioned and reproducible.
- No POC substitutes a mock for authoritative Copilot behavior.
- Benchmark cost and scope require explicit user control.

## Validation

The runner must prove fixture-only isolation, define structured assertion
schemas, select repeatable scenarios, use only supported Copilot APIs, and
represent intermittent results statistically. See
[VAL-011](validation-register.md#val-011-initial-regression-corpus) through
[VAL-015](validation-register.md#val-015-statistical-flakiness), plus
[VAL-001](validation-register.md#val-001-supported-host-control-and-observation)
for the host API boundary.

## Decision sources

- Confirmed invocation, repeatability, isolation, and evidence-only boundaries:
  [Aro testing and regression decision log](../thinktanks/aro-testing/decision-log.md#confirmed)
- Host behavior that is documented but not executable-verified:
  [Copilot tool-scope evidence](../thinktanks/aro-testing/copilot-tool-scope-evidence.md)

These sources support this **Approved** decision. Approval does not close its
runtime validation items.
