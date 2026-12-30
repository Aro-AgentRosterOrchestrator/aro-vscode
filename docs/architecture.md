# POC architecture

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

## Boundary rules

- The GUI and audit never infer an approval merely from a successful route.
- The SDK adapter may translate SDK events, but must not invent events or
  convert unknown outcomes into success.
- Aro never executes a Copilot tool behind the SDK boundary.
- Routing must remain inspectable without reading model-private state.
- The adapter preserves correlation identifiers for request, approval,
  session, tool attempt, and audit entry.
- Persistence must survive extension reload sufficiently to reconstruct the
  displayed state and identify uncertain operations.

## Deliberately excluded bridges

Copilot Chat command markers are presentation syntax, not an inter-agent
contract. `vscode.lm` is not an approved orchestration harness for this POC.
Neither may be used to emulate SDK sessions, tool controls, or execution
authority.

## Failure model

Every action is classified as not started, started with known progress,
terminal with a known result, or outcome unknown. Network loss or extension
termination can separate a Copilot-observed event from an Aro-persisted event.
The adapter therefore favors idempotency keys, correlation, and reconciliation
where a validated SDK mechanism supports them. It never supplies a universal
rollback promise.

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
