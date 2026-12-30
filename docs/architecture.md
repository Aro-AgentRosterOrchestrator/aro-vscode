# Archived POC architecture

> **Status: archived design reference, not an approved or current implementation
> plan.** Any future implementation must derive from a separately approved spec
> and executable validation, while retaining only applicable requirements.

## Design principle

Aro is the policy and workflow authority visible to the user. Copilot is the
execution authority behind a validated SDK boundary. VS Code hosts the GUI.
This is a boundary of responsibility, not a promise that the underlying SDK
already supports every desired operation.

```mermaid
flowchart LR
    User --> UI[Aro VS Code UI]
    UI --> Roster[Roster and routing policy]
    UI --> Approvals[Approval decisions]
    UI --> Audit[Append-only audit record]
    Roster --> Flow[POC flow coordinator]
    Approvals --> Flow
    Flow --> SDK[Copilot SDK adapter]
    SDK --> Runtime[Copilot sessions, models, and tools]
    Runtime --> Events[Lifecycle and tool events]
    Events --> Flow
    Flow --> UI
```

## Ownership

| Concern | Authority | Responsibility |
| --- | --- | --- |
| Roster definitions | Aro | Store, validate, display, and select roster members |
| Routing | Aro | Explain why a request maps to a roster member |
| Approval policy | Aro | Define policy and bind decisions to concrete scope |
| Approval UX | Aro | Show scope, risk, decision, cancellation, and recovery |
| Audit | Aro | Persist an ordered, attributable decision and event trail |
| VS Code UI | Aro | Provide the daily interface and state visualization |
| Sessions | Copilot | Create, resume, inspect, and terminate session behavior as supported |
| Models | Copilot | Perform model calls for an active session |
| Tool execution | Copilot | Invoke and report tools within session controls |

For the POC roster, `Implementer` is the sole primary, active, Copilot-backed
member. `Reviewer` is an optional future member and is not selected, invoked,
or approval-authoritative during this flow.

## Boundary rules

- The GUI and audit never infer an approval merely from a successful route.
- The SDK adapter may translate SDK events, but must not invent events or
  convert unknown outcomes into success.
- Aro never executes a Copilot tool behind the SDK boundary.
- Routing must remain inspectable without reading model-private state.
- The adapter preserves correlation identifiers for request, approval,
  session, tool attempt, and audit entry.
- The approved file proposal is immutable and binds the disposable workspace,
  canonical relative path, before/after hashes and content, operation kind,
  authorized approver, expiry, idempotency key, and single use.
- The adapter invokes the approved operation only after the current file hash
  equals the bound before-hash; the write is atomic and followed by
  postcondition verification.
- A completed idempotency key returns its result and cannot dispatch another
  tool execution. An ambiguous attempt is reconciled by authoritative state
  and target hash.
- Persistence must survive extension reload sufficiently to reconstruct the
  displayed state and identify uncertain operations.

## Deliberately excluded bridges

Copilot Chat command markers are presentation syntax, not an inter-agent
contract. `vscode.lm` is not an approved orchestration harness for this POC.
Neither may be used to emulate SDK sessions, tool controls, or execution
authority.

## Failure model

Every proposal is classified as proposed, awaiting approval, approved/rejected
or expired, applying, applied, failed/stale, or outcome unknown. Network loss or
extension termination can separate a Copilot-observed event from an
Aro-persisted event. Reconciliation reads authoritative session/tool state
where available and the target bytes. An after-hash means completed; a
before-hash means no observed effect and may permit resumption of the same
single-use operation only before expiry; any other hash is stale and is never
overwritten.

The concrete flow changes only `fixtures/copilot-marker.ts` in a fresh
disposable workspace. Compensation is a separately approved inverse proposal
that atomically restores the exact preimage only if the file still equals the
forward postimage. It cannot overwrite later user changes. Checkpoints and Git
are independent optional aids, not the correctness mechanism for apply,
retry, or compensation. See the [POC plan](poc-plan.md) for exact content and
state transitions.

## Security posture

The spike must validate supported authentication and secret-storage patterns.
Prompts and tool payloads are data, not instructions for Aro's own controller.
The audit is designed to record scope and decisions without persisting secrets;
where content is necessary for recovery, the design must define redaction and
retention before implementation.

## Official references

- [GitHub Copilot SDK documentation](https://docs.github.com/copilot/how-tos/copilot-sdk)
- [Copilot SDK custom agents](https://docs.github.com/copilot/how-tos/copilot-sdk/use-copilot-sdk/custom-agents)
- [VS Code Extension API](https://code.visualstudio.com/api)
