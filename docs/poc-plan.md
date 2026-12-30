# Aro VS Code POC plan

## Goal

Deliver a GUI-first VS Code extension POC that proves one repository, one
roster, and one real flow can be orchestrated with clear ownership, approvals,
audit, and recoverable state. The initial POC is not a general agent platform,
not a marketplace, and not a compatibility layer for earlier Aro experiments.

## Agreed decisions

1. Use the Copilot SDK as the **first authoritative harness candidate**, after
   a real integration spike. The POC will depend on measured behavior, not
   assumed capability.
2. Aro owns roster configuration, routing decisions, approval policy and
   presentation, the VS Code UI, and audit records.
3. Copilot owns sessions, model interaction, and tool execution when the SDK
   has passed the spike.
4. Use one repository, one roster, and one end-to-end flow for the MVP.
5. The extension GUI is the daily interface. Any CLI is subordinate and exists
   only for diagnostics, development, or automation.
6. Do not build a Copilot Chat command-marker bridge. Do not use `vscode.lm`
   as the agent orchestration harness.

## Scope

The MVP flow starts from a user request in the Aro UI, selects a roster member,
applies the approval policy, invokes the Copilot-owned execution path, shows
progress and result, and records the complete decision trail.

The POC must include visible states for:

- drafted;
- awaiting approval;
- approved or rejected;
- running;
- completed, failed, or cancelled;
- recovery required; and
- recovered, retried, or abandoned.

Out of scope are multiple rosters, cross-repository orchestration, distributed
execution, delegated billing policy, legacy Aro adapters, implementation
mocks, and a universal undo facility.

## Approval semantics

Aro evaluates the policy before a side-effecting step and presents its exact
scope to the user. Approval binds to a concrete request and must be treated as
single-use unless the UI and audit explicitly identify a reusable scope.

- A rejection prevents the associated action and is terminal for that attempt.
- A change in request, target, or tool scope invalidates prior approval.
- Cancellation is best effort after execution starts; the audit must retain
  what was requested, accepted, started, and observed.
- The harness may report more granular tool-permission events. The spike must
  verify how those events map to Aro's policy before exposing them in the MVP.
- A time-stamped policy and user decision must be retained even if execution
  later fails.

## Recovery semantics

The POC must not claim universal rollback. Recovery is action-specific:

1. Aro records the last durable state and the intended next action.
2. The user is shown what completed, what is uncertain, and what can safely be
   retried.
3. A retry receives a new identifier and approval when its side effects or
   inputs are not provably equivalent to an approved idempotent operation.
4. Read-only or explicitly idempotent operations may be retried automatically
   only after the spike demonstrates the required guarantees.
5. Completed external side effects are compensated only when a concrete
   inverse exists and is itself understood and approved. Otherwise the result
   is marked for manual reconciliation.

## Phase gates

No phase may be skipped merely because an API appears sufficient in
documentation.

### Gate 0: spike evidence

Implement and test the questions in the
[Copilot integration spike](copilot-integration-spike.md) in an isolated
experiment outside this docs-only repository.

**Pass criteria:** sessions can be created and observed; the POC can receive
progress and terminal events; tool/approval boundaries are explicit; cancellation
is observable; credentials are handled by a supported flow; and failures are
distinguishable from ambiguous outcomes.

**Stop/fallback criterion:** if the required integration is unavailable or its
semantics are not usable for the single flow, document the finding and revisit
the harness decision. Do not silently substitute `vscode.lm` or Chat markers.

### Gate 1: GUI vertical slice

Build the extension shell, roster editor, request view, state view, and
append-only audit view.

**Acceptance criteria:** a user can configure the one roster, launch the one
flow, inspect the routing reason, and observe every lifecycle state without a
CLI.

### Gate 2: approval and execution

Connect the validated harness to the selected flow.

**Acceptance criteria:** an unapproved action cannot start; an approved action
binds to the displayed scope; session and tool results surface in the GUI; and
the audit links roster choice, policy, approval, execution, and outcome.

### Gate 3: failure and recovery

Exercise failures before, during, and after side effects, plus cancellation and
extension reload.

**Acceptance criteria:** uncertain outcomes are labeled as uncertain; no
rollback is claimed without an operation-specific inverse; safe retry and
abandonment are available; and a restart does not lose the audit or
misrepresent the execution state.

### Gate 4: POC review

Run the complete flow and compare evidence against the ownership and
acceptance criteria.

**Acceptance criteria:** the team can explain the harness boundary, repeat the
happy path and representative failures, trace every material action to an
audit event, and list validated limitations before any broader roadmap.

## Lessons from prior `aro-evolution` work

The POC carries forward these guardrails:

- do not conflate a Chat transport with an authoritative orchestration API;
- do not implement broad abstractions before one real flow is proven;
- do not conceal unknown execution outcomes behind a generic “success” or
  “rollback” label;
- do not treat UI, routing policy, and model execution as one responsibility;
- do not create legacy bridges or compatibility shims ahead of demonstrated
  need; and
- separate claims validated by experiments from roadmap aspirations.

Failure to honor a gate is a POC failure, not technical debt to normalize.
