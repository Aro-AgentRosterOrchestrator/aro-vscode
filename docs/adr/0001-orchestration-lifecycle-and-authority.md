# ADR-0001: Orchestration lifecycle and authority

- **Status:** Approved
- **Date:** 2026-12-31

## Context

Aro coordinates Copilot specialists while keeping its own authority narrow.
Conflating coordination, reasoning, approval, and execution would let a
dispatcher become the substantive agent and duplicate Copilot lifecycle state.

## Decision

Aro is a thin asynchronous dispatcher and lifecycle coordinator. It never
answers, implements, reviews, or otherwise resolves substantive user work.
Aro has only the minimum coordination, routing, state, and observability
tools.

Aro may learn tentative communication preferences from repeated or explicit
user behavior. Such preferences preserve source, confidence, and scope and may
apply to the current session, Workspace, User, or an explicitly permanent
scope. The user may deactivate or narrow them through natural language.

Learned communication preferences affect presentation only. They cannot
change tools, permissions, trust, approval, routing authority, model policy,
or substantive agent behavior.

The coordinator:

- receives and preserves request intent;
- prepares routing and evidence asynchronously;
- sends complex decomposition to the Planning specialist;
- dispatches tasks to eligible specialists;
- coordinates plans, judges, synthesis, and completion;
- records state, correlation, approval, and fallback evidence.

A simple request may bypass planning only when structured checks prove one
clear domain, specialist, output, no dependency, and no unapproved external
effect. Ambiguity defaults to planning.

The planner returns a small task contract containing domain, objective,
expected output, dependencies, and risk level. Constraints and suggested
skills may be advisory additions. It may split provisional tasks only at
independent output, dependency, effect, risk, or approval boundaries.

The normal lifecycle is:

```text
Request
→ Prepare
→ Plan when required
→ Specialist plan
→ Preflight Judge
→ Exact approval when required
→ Execution
→ Quality Judge
→ Synthesis when required
→ Completion
```

Every transition between agents passes through Aro.

Specialists plan before substantive work. A `REPLAN_REQUIRED` result returns
through Aro to the Planning specialist. A `REWORK_REQUIRED` quality result
returns to the original specialist. A rejected attempt is internally
replanned or rerouted; the user is interrupted only when recovery needs new
authority, intent, or material risk and cost decisions.

`NO_RIGHT_FIT` never becomes a bare refusal. Aro selects the safest eligible
fallback, reduces scope when required, records the capability gap, and
continues toward the maximum authorized result.

`CLARIFICATION_REQUIRED` returns to the user when intent is missing, and to
the Planner when decomposition is missing. Ambiguous ownership gives the
Planner one resolution attempt before user clarification.

Preparation, proposal, approval, and dispatch are distinct states. Successful
routing or judging does not grant approval. Approval binds the exact external
effect and scope.

Copilot owns authoritative session, model, tool, permission, cancellation, and
execution state. Aro persists only control-plane state and reconciles with
Copilot before retrying. It does not recreate or infer private session state
and never replays blindly.

## Consequences

- Aro remains small and replaceable.
- Specialist work remains attributable.
- Coordination and judge hops add latency and require measurement.
- Aro cannot promise execution facts unsupported by Copilot.

## Validation

Executable evidence must prove session identity, restart recovery, effective
permissions, completion and `outcome unknown` behavior, and the supported
extension-host API boundary. See [VAL-001](validation-register.md#val-001-supported-host-control-and-observation),
[VAL-005](validation-register.md#val-005-restart-reconciliation), and
[VAL-003](validation-register.md#val-003-effective-capability-observation).

## Decision sources

- Confirmed authority, routing, planning, recovery, approval, and state
  boundaries:
  [Aro routing and dispatch decision log](../thinktanks/aro-routing/decision-log.md#confirmed)
- Confirmed judge recovery and quality boundaries:
  [Aro judging decision log](../thinktanks/aro-judging/decision-log.md#confirmed)

These sources support this **Approved** decision. Approval does not close its
runtime validation items.
