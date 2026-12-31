# ADR-0005: Regression and testing evidence

- **Status:** Proposed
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
assertion schema remains an implementation-gate decision. Semantic judgment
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
represent intermittent results statistically.
