# Summary

Preflight and Quality Judges are separate read-only evaluators.

The **Preflight Judge** evaluates scope, decomposition, domains, dependencies,
permission fit, risk, and output verifiability. It returns a verdict, reasons,
risk level, required changes, and confidence.

The **Quality Judge** evaluates objective completion, output completeness,
constraints, evidence quality, risks, and rework needs.

Each output type supplies a small contract template rather than a separate
large scoring rubric. Initial templates include:

- **Architecture:** requirements, constraints, alternatives, tradeoffs,
  selected decision, risks, and assumptions
- **Code:** in-scope files, forbidden changes, expected behavior, tests,
  verification, and compatibility constraints
- **Research:** question, source requirements, time relevance, fact versus
  uncertainty, and citations
- **Plan:** objective, dependencies, ordered steps, acceptance criteria, risks,
  and recovery

These fields supply evidence to the five common criteria. The Judge checks
fitness for known requirements; it does not claim universal correctness.
When an output lacks an approved template, it uses the common rubric and marks
confidence lower.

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

Judge calibration is initially an experimental, monitored mechanism. Human
reviewers approve a fixture baseline; each judge version is compared with that
baseline in the regression runner. Production overrides may become fixture
candidates only through explicit review.

Monitoring watches user interruptions, judge agreement, false acceptance,
false rejection, repeated override patterns, rework rate, and latency. If the
mechanism harms normal flow, it can be re-challenged without treating its
current behavior as permanent.

Execution evidence and quality evidence remain separate:

- agent-attested
- Copilot-reported
- host-observed
- postcondition-verified

Every substantive task passes Quality judging before Aro presents
mission-complete. Missing authoritative execution evidence remains
`outcome unknown`.

Quality outcomes drive recovery:

- `REWORK_REQUIRED` returns to the same specialist for revision.
- `REJECTED` invalidates the current attempt and triggers internal replanning
  or rerouting.
- repeated internal failure may change agent, skill, or eligible model.
- `NO_RIGHT_FIT` continues with the safest visible fallback.

The user is not interrupted for routine internal rejection. User involvement
occurs only when recovery requires new approval, intent cannot be inferred, no
safe route remains, or material cost, time, or risk changes.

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

