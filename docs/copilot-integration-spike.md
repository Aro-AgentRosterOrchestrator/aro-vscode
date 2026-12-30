# Archived Copilot SDK integration spike

> **Status: archived validation reference, not an approved or current
> implementation plan.** Preserve these questions for a future spec-driven
> project, but begin any spike only under a separately approved spec with
> executable validation.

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

Use exactly the flow specified in the [POC plan](poc-plan.md):

1. For every run, create a fresh disposable workspace containing an existing
   `fixtures/copilot-marker.ts` with the plan's exact preimage hash.
2. Route the request to the sole active roster member, `Implementer`. Do not
   invoke the inactive optional `Reviewer`.
3. Create an immutable proposal that contains the workspace identity, canonical
   relative path, complete before/after content and hashes,
   `replace-file-if-unchanged` operation kind, authorized local-user account
   identifier, absolute ten-minute expiry, and single-use approval with one
   idempotency key.
4. Present that proposal and wait. Wrong approver, expiry, rejection, and
   mutation must all prevent the side-effecting tool call.
5. Start a real Copilot SDK session and execute the approved file tool. Check
   the current hash equals the bound before-hash immediately before an atomic
   write, then verify the bound after-hash.
6. Capture structured lifecycle and tool events and reconcile them against the
   Aro audit state.
7. Exercise success, duplicate completion, rejection, wrong approver, expiry,
   cancellation, timeout, disconnect, extension restart, process restart,
   stale precondition, tool-side failure, and separately approved compensation.

The expected side effect is exactly one file changing to the exact
`pocMarker()` postimage in the plan; no other file may change.

No test should substitute `vscode.lm`, Chat command markers, a mock claiming to
be Copilot, or a local script with different failure semantics. Checkpoints
and Git are optional observational recovery aids and do not replace the
proposal contract.

## Retry and compensation experiment

After a normal completion, replay the same idempotency key and prove that no
tool executes again. For ambiguous failures, first re-read authoritative
session/tool state and the file:

- after-hash is `applied` and must not replay;
- before-hash may resume the same key while its approval remains valid;
- an unrelated hash is stale, rejects, and is never overwritten; and
- insufficient evidence remains `outcome unknown`.

To exercise compensation, create a distinct inverse proposal with a new
proposal ID and key. Its before side is the exact forward postimage and its
after side is the exact forward preimage. Require the same separate approval
and single-use rules. Run it once from the untouched postimage to prove exact
preimage restoration. Run it again from a manually changed postimage and prove
that stale detection preserves the subsequent change.

The spike must capture the state transition for every attempt, including
`proposed`, `awaiting approval`, `approved`, `applying`, `applied`,
`outcome unknown`, `stale`, and `compensated` as applicable.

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
- enforcement of the exact immutable proposal, including canonical path,
  complete content, both hashes, operation kind, approver, expiry, and single
  use;
- observable tool and terminal outcomes;
- an idempotency key that prevents replay after completion;
- atomic, hash-preconditioned apply and no write on stale input;
- reconciliation of an ambiguous result without unsafe repetition;
- a separately approved inverse that preserves subsequent user edits;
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
