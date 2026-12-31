# Summary

Preflight and Quality Judges are separate read-only evaluators.

The **Preflight Judge** evaluates scope, decomposition, domains, dependencies,
permission fit, risk, and output verifiability. It returns a verdict, reasons,
risk level, required changes, and confidence.

The **Quality Judge** evaluates objective completion, output completeness,
constraints, evidence quality, risks, and rework needs.

The rubric returns criteria-specific scores rather than one authoritative
global score. Critical safety or constraint failures override numeric scoring
and can reject a result immediately.

The default scale is:

- **0:** absent or contradicted
- **1:** materially incomplete
- **2:** usable with important gaps
- **3:** complete for intended scope
- **4:** complete and independently verifiable

An optional normalized aggregate may be derived for like-for-like metrics, but
comparisons remain segmented by output type, domain, role, and task class.

Judge disagreement requires resolution when verdicts conflict, a critical
failure is reported, criterion scores differ by more than one point, one
judge has materially stronger execution evidence, or confidence is low on both
sides.

Resolution compares rubric evidence first. If needed, an independent
Calibration Judge evaluates the same artifact. A consequential unresolved
disagreement escalates to the user; otherwise Aro retains the disagreement and
selects the safer outcome.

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

A metric becomes actionable after at least 10 comparable executions across
the same domain, role, and task class, with a stable repeated pattern and no
active version change within the comparison set. Before that, it is diagnostic.
Critical safety evidence may trigger immediate review without waiting for the
sample threshold.

Performance is measured alongside quality. Metrics may prepare proposals, but
never silently alter routing, trust, or definitions.

