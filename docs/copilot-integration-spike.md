# Copilot SDK integration spike

## Purpose

Prove that the GitHub Copilot SDK can be the authoritative harness for one
Aro flow. Every statement below is a validation question or proposed contract
until the spike produces repeatable evidence.

The first spike should be an isolated, minimal experiment. This repository
remains docs-only until the phase gate is passed.

## Questions to validate

### Authentication and availability

- Which supported authentication methods are available to an interactive VS
  Code extension and to automated tests?
- How are account, entitlement, and environment failures differentiated?
- Can credentials remain in the supported host or secret store rather than
  repository files, prompts, logs, or audit records?
- What version and capability declaration can the adapter require
  deterministically?

### Sessions

- Can the spike create, correlate, observe, resume, and terminate a session
  using a documented SDK API?
- Which session state is durable across process loss, extension host restart,
  and host restart?
- Can lifecycle callbacks or streams be made loss-tolerant?
- Are session identifiers and model identity stable enough for audit purposes?

### Tools and approval

- Does the SDK expose a supported mechanism to register or constrain tools for
  the session?
- At what point can Aro pause a side-effecting tool call before execution?
- Does Aro receive the concrete tool name, arguments, and scope required to
  bind an approval?
- Can the decision distinguish approve, reject, cancel, timeout, and failure?
- Can post-start cancellation interrupt each tested tool, or only request
  cancellation?

### Execution and streaming

- Are progress events ordered for a session and resumable after interruption?
- Are partial model output, tool call, tool result, terminal result, and
  execution errors distinguishable?
- How does the SDK report an action that may have executed when the transport
  disconnects?
- Are timeouts configurable and bounded without mislabeling an unknown result
  as failure?

### Audit and recovery

- Which SDK identifiers can be persisted to correlate every attempt?
- Can idempotency be requested for the tested tool flow, and who enforces it?
- After restart, can the spike reconcile local state with authoritative SDK
  state?
- Can a completed side effect be identified and, where applicable, compensated
  through a specific operation?
- Does retry create a distinct attempt while retaining its causal link?

## Spike scenario

Use the single planned MVP flow:

1. Aro selects one roster member and records the routing reason.
2. Aro presents a concrete, side-effecting action and waits for approval.
3. A validated Copilot session executes that approved action.
4. The spike captures structured lifecycle and tool events.
5. The action is exercised across success, rejection, cancellation, timeout,
   disconnect, process restart, and a tool-side failure.
6. Evidence is reconciled against the Aro audit state.

No test should substitute `vscode.lm`, Chat command markers, a mock claiming to
be Copilot, or a local script with different failure semantics.

## Evidence

For each supported language/runtime considered, retain:

- exact SDK version;
- API calls and configuration used;
- authentication mode with secrets removed;
- event timeline with stable identifiers;
- observed outcomes for each scenario;
- recovery behavior and remaining ambiguity;
- references to the official documentation for each relied-on behavior; and
- a pass/fail decision against this repository's gate.

The resulting evidence should be repeatable by a fresh checkout in a supported
environment. Findings that contradict assumptions update the plan; they do not
turn into compatibility shims.

## Gate decision

Adopt the SDK as the POC harness only when the evidence shows:

- an authoritative session boundary;
- a pre-execution approval point with exact scope;
- observable tool and terminal outcomes;
- usable correlation and restart reconciliation;
- a supported authentication path; and
- honest representation of cancellation and uncertain outcomes.

Otherwise mark the gate failed and document the exact blocker and architectural
choice needed before proceeding.

## Official references

- [GitHub Copilot SDK documentation](https://docs.github.com/copilot/how-tos/copilot-sdk)
- [SDK custom-agent orchestration](https://docs.github.com/copilot/how-tos/copilot-sdk/use-copilot-sdk/custom-agents)
- [GitHub Copilot SDK source and releases](https://github.com/github/copilot-sdk)
- [VS Code Extension API](https://code.visualstudio.com/api)
