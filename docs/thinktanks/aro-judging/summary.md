# Summary

Preflight and Quality Judges are separate read-only evaluators.

The **Preflight Judge** evaluates scope, decomposition, domains, dependencies,
permission fit, risk, and output verifiability. It returns a verdict, reasons,
risk level, required changes, and confidence.

The **Quality Judge** evaluates objective completion, output completeness,
constraints, evidence quality, risks, and rework needs.

Execution evidence and quality evidence remain separate:

- agent-attested
- Copilot-reported
- host-observed
- postcondition-verified

Every substantive task passes Quality judging before Aro presents
mission-complete. Missing authoritative execution evidence remains
`outcome unknown`.

## Metrics

Aro records routing, planning, preflight, replan, quality, rework, fallback,
capability-gap, completion-evidence, judge disagreement, latency, cost, and
regression metrics.

Performance is measured alongside quality. Metrics may prepare proposals, but
never silently alter routing, trust, or definitions.

