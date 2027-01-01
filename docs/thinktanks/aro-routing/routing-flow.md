# Routing flow

## Core flow

```mermaid
sequenceDiagram
    participant User
    participant Aro
    participant Planner as Planning specialist
    participant Specialist as Domain specialist
    participant Judge as Preflight Judge

    User->>Aro: Submit request
    Aro->>Aro: Check direct-routing conditions

    alt Request is simple
        Aro->>Specialist: Dispatch task
    else Request is complex or ambiguous
        Aro->>Planner: Request decomposition asynchronously
        Planner-->>Aro: Return task graph
        Aro->>Specialist: Dispatch task
    end

    Specialist-->>Aro: Return plan
    Aro->>Judge: Submit plan for preflight
    Judge-->>Aro: Return verdict and reasons

    alt Plan approved
        Aro->>Specialist: Authorize planned work
        Specialist-->>Aro: Return result
    else Replan required
        Aro->>Planner: Send task, plan, and judge reasons
        Planner-->>Aro: Return revised task graph
        Aro->>Specialist: Dispatch revised task
    end
```

Every transition between specialists passes through Aro. In particular,
replanning follows:

**Specialist → Aro → Preflight Judge → Aro → Planning specialist**

The revised task graph then returns from the Planning specialist to Aro before
any specialist is dispatched again.

## Direct routing conditions

Direct routing is permitted only when all are true:

- the request belongs to one clear domain;
- one eligible specialist is evident;
- one expected output is evident; and
- no ambiguity requires decomposition.

If any condition is uncertain, Aro sends the request to the Planning
specialist.

## Judge outcome

The Preflight Judge evaluates a plan and returns a structured outcome. The
current outcome vocabulary is proposed as:

- `APPROVED`
- `REPLAN_REQUIRED`
- `CLARIFICATION_REQUIRED`
- `NO_RIGHT_FIT`
- `REJECTED`

This vocabulary is a local design proposal, not an accepted host or product
contract. Consumers must not assume it is stable until
[VAL-026](../../adr/validation-register.md#val-026-preflight-outcome-contract)
closes with a reviewed, fixture-verified contract.

**Owner:** TBD — Orchestration contract owner.
**Exit/evidence:** The transition contract is exhaustive, versioned, and
verified across planner, judge, coordinator, and recovery consumers.

## Authority boundary

- The Planning specialist owns request decomposition.
- The specialist owns its proposed plan.
- The Preflight Judge owns preflight evaluation.
- Aro owns routing, correlation, state transitions, and observation.
- Aro does not interpret plan quality or perform substantive work.

## Asynchronous behavior

Planning and specialist work may continue asynchronously. Aro records a
pending operation and presents progress. It continues a workflow only after
receiving the expected correlated result.

