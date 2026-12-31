# Summary

A stable domain owns a model policy, not one fixed model. Routing combines
domain, role, task scope, agent compatibility, required model characteristics,
availability, and policy.

The initial model selector uses:

1. Copilot support
2. agent and task compatibility
3. model constraints
4. user or workspace policy
5. availability
6. established evidence
7. quality
8. cost and latency

If quality is unknown, Aro uses compatibility, availability, the user default,
and cost policy. It does not call an unproven model “best.”

## Evidence and control

Model profiles are learned from judge results, rework, completion evidence,
latency, cost, benchmarks, and explicit natural user feedback. All evidence
remains advisory until a policy proposal is approved.

The user may override policy at task, Workspace, User, learned-default, or
Copilot-fallback scope. Requested, resolved, and actual outcome identities
remain separate.

Manual benchmarks are isolated and repeatable. They do not mutate active
policy.

