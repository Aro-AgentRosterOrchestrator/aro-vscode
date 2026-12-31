# Decision log

## Confirmed

### Judges are read-only

Judges produce evidence. They do not authorize execution, modify artifacts, or
select the final route.

### Execution and quality are independent

A completed operation may be poor. A result with uncertain execution may still
contain a verified artifact.

### Every substantive task receives quality review

No task is presented as mission-complete until the Quality Judge accepts it.

### Quality scoring is criteria-specific

The Quality Judge reports separate scores for objective completion,
constraint compliance, verifiability, completeness, and unresolved risk.
Critical constraint or safety failures override numeric totals.

A normalized aggregate may support metrics only; it is never the authoritative
decision. Comparisons remain limited to equivalent output type, domain, role,
and task class.

The criteria use a common 0–4 anchor: absent or contradicted, materially
incomplete, usable with important gaps, complete for intended scope, and
complete and independently verifiable.

### Judge disagreements escalate by evidence

Conflicting verdicts, critical failures, score gaps greater than one point,
materially unequal execution evidence, or mutual low confidence trigger
resolution.

Aro compares rubric evidence, may invoke a Calibration Judge, escalates only
consequential unresolved decisions, and otherwise retains the disagreement
while selecting the safer outcome.

### Metrics cannot mutate policy

Metrics inform proposals. Active routing, trust, agents, skills, and model
policy require governed changes.

Metrics become actionable after 10 comparable executions with stable patterns
across at least two sessions or contexts and no active version change in the
comparison. Critical safety evidence remains an immediate exception.

### Performance remains a measured constraint

Caching, event invalidation, parallel preparation, and lazy checks may reduce
latency, but cannot remove authority, provenance, preflight, quality, or
evidence requirements.

### Mission metrics separate from diagnostics

The primary chat and host view shows route, agent, model, stage, approval,
elapsed time, cost, completion evidence, quality verdict, fallback, and
missing capability.

Raw scores, judge confidence, ranking internals, cache timing, calibration
data, statistical variance, and provenance conflicts remain in an explicit
diagnostics view.

