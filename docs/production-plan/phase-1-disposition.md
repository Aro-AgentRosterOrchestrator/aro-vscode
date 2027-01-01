# Phase 1 host-boundary disposition

## Purpose

This is the final Phase 1 closure record for the
[production plan](production-plan.md#phase-1--copilot-extension-host-spike).
It records the approved authority in
[ADR-0006](../adr/0006-vscode-1511-copilot-agent-host-boundary.md) and the
exact reviewed boundary. It does not authorize blocked operations.

Phase 1 resolves claims; it does not promise that every requested host feature
is available. Each scoped claim must finish as:

- `Supported`: reproducibly observed through a public, officially documented
  supported boundary for the exact versions;
- exact-version `Unsupported`: no usable supported boundary is exposed for the
  exact versions and the claim has a reviewed fail-closed consequence; or
- `Excluded`: the behavior is outside the declared Phase 1 or supported product
  boundary and has an explicit consequence.

`Unknown` may describe a raw observation before resolution, but it is prohibited
as a final matrix disposition. `Unsupported` closes the boundary question and
is not a statement that unavailable behavior succeeded.

## Final reviewed resolution matrix

- **Phase 1 Evidence Reviewer:** Copilot
- **Review date:** 2027-01-01
- **Review basis:** independent review of exact-version Extension Host evidence,
  AHP-01 localhost observation/replay evidence, ADR-0006, no-operation records,
  and the declared Phase 1 evidence boundary.
- **Machine artifact:** [phase-1-final-matrix.json](phase-1-final-matrix.json)

| Claim / source | Exact final scope | Disposition | Evidence and fail-closed consequence |
| --- | --- | --- | --- |
| P001: real-host identity | VS Code 1.151.1; `GitHub.copilot-chat` 0.79.0; official package remains unmodified and in place | **Supported** | P001 Packet 2 evidence establishes identity only; it does not establish visibility, activation, or Agent Host authority. |
| P002 / VAL-001: public Extension Host Copilot visibility and activation | VS Code 1.151.1 / Copilot 0.79.0 isolated public Extension Host | **Unsupported** | Packet 2 recorded `not-visible` and `unobservable`. Fail closed to exact AHP observation; do not infer visibility, activation, or downstream authority. |
| P002 / VAL-001: AHP observation/replay boundary | Agent Host 1.151.1, AHP 1.0.0, client 1.1.0, one registered localhost endpoint; observation, replay, and snapshots only | **Supported** | AHP-01 initialized, listed no sessions/chats, produced three snapshots, and completed same-generation reconnect. Scope excludes every operation. |
| P002 / VAL-001: Agent Host session/control/execution authority | Session, control, turns, tools, approvals, authentication, and mutation | **Excluded** | No operation is authorized or performed; each remains separately gated. |
| P003 / VAL-003: requested capability state | Requested agent, tool, MCP, skill, and model state | **Excluded** | Request-state authority and eligibility are not established. |
| P003 / VAL-003: available capability inventory | Extension Host registered public tools and the exact empty public model inventory | **Supported** | P003 Packet 2 evidence supports only that observed inventory, not selection, effectiveness, permissions, or execution. |
| P003 / VAL-003: selected/effective/permissions | Selected, effective, or permitted agent, tool, MCP, skill, and model state | **Excluded** | Inventory must never be promoted to selection, effectiveness, eligibility, or permission. |
| P004 / VAL-002: live capability mutation | Any live session or capability mutation | **Excluded** | No mutation was performed and no downstream mutation is authorized. |
| P005 / VAL-004: cost and behavior | Actual token use, generation latency, cost, quality, host-context impact, and behavior difference | **Excluded** | The static P005 exclusion is no-operation: no model request, tool call, mutation, lifecycle operation, authentication, or quota. No cost/behavior claim. |
| P006 / VAL-005: AHP disconnect/reconnect observation | Same-generation localhost disconnect/reconnect with fresh snapshots and no blind operation replay | **Supported** | AHP-01 supports observation/replay narrowly only; it does not recover a session or operation. |
| P006 / VAL-005: cancellation/restart/disconnect recovery/reconciliation/authoritative outcome | Cancellation, recovery, reconciliation, replay of operations, and completion outcome | **Excluded** | No lifecycle operation ran; authoritative outcome remains unavailable and blind replay is prohibited. |
| P007 / VAL-016: native Skills-over-MCP lifecycle | Complete discovery, verification, loading, invocation, restart, and persistence | **Excluded** | No complete lifecycle is claimed; no shim is added and dependent workflows remain separately gated. |

## Evidence rules

Every final row must retain all of the following:

1. **Exact version scope:** VS Code, Copilot, host/protocol/client, endpoint
   generation, and model/provider where applicable. No result is global.
2. **Claim boundary:** the particular state, operation, or capability resolved;
   adjacent behavior is not included by implication.
3. **Raw evidence:** command/capture output, snapshot/action trace, or fixture
   with provenance and redactions sufficient to reproduce the result.
4. **Official contract evidence:** exact published documentation for the asserted
   supported boundary or for the negative boundary search. Vendor declarations,
   package presence, registered inventory, or inferred behavior are not enough.
5. **Negative-evidence rigor:** `Unsupported` requires the searched supported
   interfaces, exact target version, attempted public discovery, no private or
   proposed fallback, repeatable result, and reviewer explanation. It must not
   be used merely because an operation was inconvenient or unauthorized.
6. **Excluded scope:** `Excluded` identifies why the claim is outside Phase 1 or
   the supported product boundary, who/what owns it, and whether a later
   approval packet could change the scope.
7. **Consequence:** each Unsupported/Excluded row names the blocked downstream
   behavior, fail-closed treatment, fallback (if any), and whether it remains
   separately gated.
8. **Authority separation:** disposition review does not authorize model
   requests, tool calls, session mutation, provider authentication, lifecycle
   operation, quota use, or downstream feature work.
9. **Review:** the named reviewer confirms the version, evidence, disposition,
   consequence, and no-private-API/no-emulation checks. P008 passes only after
   the complete matrix is reviewed.
10. **No inference:** Copilot package presence, available public tools, MCP/skill
    declarations, protocol snapshots, or AHP connectivity cannot establish an
    unobserved selection, effective state, operation, outcome, cost, or behavior.
11. **No durable Unknown:** unresolved raw `unknown` must be converted to a
    supported observation, exact-version `Unsupported`, or `Excluded` before
    the gate can pass.

## AHP amendment rationale

The existing no-operation Extension Host evidence proves an exact bundled
package and public-host observations, but no local Copilot Agent Host control
or selected/effective state. Closing Phase 1 by documentation alone would
either overclaim that evidence or leave the plan blocked indefinitely.

The amendment therefore permits a bounded, supported observation path through
an explicitly registered, out-of-process Agent Host Protocol endpoint. Official
VS Code architecture separates the local Agent Host's MessagePort/private IPC
from a standalone Agent Host endpoint, while the open AHP client documents a
JSON-RPC/WebSocket client boundary. If an approved observation packet verifies
that boundary, protocol state may support exact observability claims. If it
cannot, the exact claim can close `Unsupported` or `Excluded` with a documented
fail-closed consequence. This path does not permit private or proposed APIs and
does not turn protocol snapshots into authorization for operations.

Official sources already cited by the proposed decision:

- [VS Code Agent Host architecture](https://code.visualstudio.com/docs/agents/concepts/agent-host.md)
- [Agent Host Protocol guide](https://microsoft.github.io/agent-host-protocol/draft/guide/what-is-ahp.html)
- [AHP TypeScript client](https://github.com/microsoft/agent-host-protocol/blob/main/clients/typescript/README.md)
- [AHP authentication specification](https://microsoft.github.io/agent-host-protocol/specification/authentication)

## Gate and authority

P008 PASS means the closure verifier validated the complete reviewed matrix and
linked host/AHP evidence. It does **not**
approve ADR-0006, mark Phase 1 behavior as implemented, establish unsupported
features, or authorize P009 implementation. P009 depends on the reviewed P008
gate but remains subject to all Approved ADR authority and any separate
implementation authorization required for its work.

The resulting P008 evidence and permitted next planning task are recorded in
[execution progress](execution-progress.md).
