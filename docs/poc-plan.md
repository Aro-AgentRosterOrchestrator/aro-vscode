# Archived Aro VS Code POC plan

> **Status: archived reference, not an approved or current implementation
> plan.** The complete design is preserved for a future spec-driven coding
> project. Start implementation only from a separately approved spec with
> executable validation; this document alone does not authorize any work.

## Goal

Deliver a GUI-first VS Code extension POC that proves one repository, one
roster, and one concrete, side-effecting flow can be orchestrated with exact
approvals, audit, idempotency, and compensation. The initial POC is not a
general agent platform, not a marketplace, and not a compatibility layer for
earlier Aro experiments.

## Agreed decisions

1. Use the Copilot SDK as the **first authoritative harness candidate**, after
   a real integration spike. The POC will depend on measured behavior, not
   assumed capability.
2. Aro owns roster configuration, routing decisions, approval policy and
   presentation, the VS Code UI, and audit records.
3. Copilot owns sessions, model interaction, and tool execution when the SDK
   has passed the spike.
4. Use one repository, one roster, and the single concrete flow below for the
   MVP.
5. The extension GUI is the daily interface. Any CLI is subordinate and exists
   only for diagnostics, development, or automation.
6. Do not build a Copilot Chat command-marker bridge. Do not use `vscode.lm`
   as the agent orchestration harness.

## The concrete POC flow

The spike operates in a disposable copy of a test repository. Its workspace
contains exactly one existing fixture target:

- canonical relative path: `fixtures/copilot-marker.ts`;
- precondition (before) SHA-256:
  `ec526a8756c7da0c2e64546f09d87c527e510942dda9bbb873a666d785c2007b`;
- operation: append one exact marker function to the existing file, after
  confirming the precondition hash; and
- postcondition (after) SHA-256:
  `c4c61208a3ff6cdda9b3b2b969beb3f62ee52b0bd4a70b9a364ebe989a41f120`.

The complete preimage is:

```ts
export function fixtureValue(): string {
  return "fixture-before";
}
```

The complete postimage is:

```ts
export function fixtureValue(): string {
  return "fixture-before";
}

export function pocMarker(): string {
  return "aro-copilot-poc-applied";
}
```

Each code sample has a final newline. The disposable workspace is canonicalized
before use. `fixtures/copilot-marker.ts` must resolve beneath that root,
contain a normal file at exactly that path, and have the stated precondition
hash. The test creates a fresh workspace for each run; it does not mutate this
documentation repository.

The roster has exactly one active member:

| Member | Role | Status |
| --- | --- | --- |
| `Implementer` | Copilot-backed session that proposes and executes the one file operation | Primary and only active member in the POC |
| `Reviewer` | Optional later review role | Not active and never routed to in this POC |

The MVP flow starts from a user request in the Aro UI, routes only to
`Implementer`, creates the immutable proposal, waits for exact-scope approval,
invokes a real Copilot SDK session, writes the postimage under an idempotency
key, verifies it, and records the complete decision trail.

## Scope

The POC must include visible states for:

- drafted;
- proposed;
- awaiting approval;
- approved or rejected;
- applying;
- applied or outcome unknown;
- failed, rejected, stale, expired, or cancelled;
- compensation proposed and awaiting approval;
- compensated; and
- reconciliation required or abandoned.

Out of scope are multiple rosters, cross-repository orchestration, distributed
execution, delegated billing policy, legacy Aro adapters, implementation
mocks, and a universal undo facility.

## Approval semantics

Aro evaluates policy before a side-effecting tool call and presents the
immutable proposal. An approval decision must bind, as one atomic record, to:

| Field | Required value |
| --- | --- |
| `proposalId` | A new immutable identifier that never changes after creation |
| `workspaceId` and canonical workspace root | The exact disposable workspace identity and root |
| `canonicalRelativePath` | `fixtures/copilot-marker.ts` and no path alias |
| `beforeHash` and `beforeContent` | The complete preimage and exact hash above |
| `afterHash` and `afterContent` | The complete postimage and exact hash above |
| `operationKind` | `replace-file-if-unchanged` |
| `authorizedApprover` | The stable, authenticated local user's account identifier |
| `expiresAt` | An absolute UTC timestamp set to ten minutes after proposal creation |
| `singleUse` | `true`; the approval authorizes one logical operation and is not reusable for a new proposal |
| `idempotencyKey` | One opaque key unique to this proposal and retained for reconciliation |

The displayed scope is derived from that same immutable record, not rebuilt at
execution time. Approval by anyone other than `authorizedApprover`, after
`expiresAt`, or for a changed proposal fails closed. Rejection, expiry, and
stale precondition are terminal for that proposal. Cancellation is best effort
once application starts and must never be reported as undo.

## Apply, retry, and reconciliation

The only side-effecting tool is a Copilot SDK-authorized file operation. Apply
must:

1. look up the idempotency key and return the durable completed result without
   re-running the tool when the proposal is already applied;
2. reject without writing if the proposal is not approved, has been consumed,
   or has expired;
3. re-read the target and require `beforeHash` immediately before the write;
4. atomically replace the file with `afterContent` and fsync through the
   supported local filesystem mechanism; and
5. re-read the target and persist `applied` only when `afterHash` matches.

No retry re-runs a completed tool execution. An ambiguous transport, process,
or extension failure transitions to `outcome unknown`; retry first re-reads the
file and any authoritative session/tool state, then reconciles:

- `afterHash`: the operation completed; record `applied` and do not invoke the
  tool again;
- `beforeHash`: no effect is observed; the same proposal and idempotency key may
  resume one not-yet-completed attempt if the original single-use approval has
  not expired;
- any other hash: the target changed outside the proposal; reject as stale and
  mark `reconciliation required`, with no write; and
- unavailable or contradictory evidence: retain `outcome unknown` until
  evidence is sufficient.

A stale precondition never triggers replacement. If a resumed write obtains a
new tool attempt after a clean, unobserved before-state, it retains the original
proposal, idempotency key, and causal chain. This is resumption of the same
single approved logical operation, not reuse of approval for another operation.

## Recovery semantics

Compensation for this POC is `restore the exact preimage`, not a generic undo.
It requires a **separate immutable inverse proposal** with a new
`proposalId` and idempotency key. That inverse binds the same workspace and
path, the forward `afterHash`/`afterContent` as `beforeHash`/`beforeContent`,
the forward `beforeHash`/`beforeContent` as `afterHash`/`afterContent`,
`operationKind: replace-file-if-unchanged`, the authorized approver, a new
expiry, and `singleUse: true`. Its pre-execution check requires the file still
to equal the forward after-hash. If a user or another process changed the file,
compensation rejects as stale and never overwrites that change.

Checkpoints and Git commits may be created by the test harness as independent,
optional recovery aids. They are not the approval, precondition, atomic apply,
idempotency, or compensation mechanism, and the POC does not depend on either
for correctness.

## State transitions

The normative transitions are:

1. `drafted -> proposed -> awaiting approval`;
2. `awaiting approval -> rejected`, `expired`, `cancelled`, or `approved`;
3. `approved -> applying`;
4. `applying -> applied`, `stale`, `failed`, or `outcome unknown`;
5. `outcome unknown -> applied` after an after-hash reconciliation, or
   `-> reconciliation required` for a stale/conflicting target, or back to
   `applying` for a provably unobserved before-state that may safely resume;
6. `applied -> compensation proposed -> awaiting approval`;
7. inverse `awaiting approval -> approved -> applying -> compensated`; and
8. inverse `applying -> stale` or `outcome unknown` when the target is not the
   exact expected after-state.

Every transition records the proposal ID, idempotency key, roster member,
approval state, session/tool attempt identifiers, target hash observed, and
UTC time.

## Phase gates

No phase may be skipped merely because an API appears sufficient in
documentation.

### Gate 0: spike evidence

Implement and test the questions in the
[Copilot integration spike](copilot-integration-spike.md) in an isolated
experiment outside this docs-only repository.

**Pass criteria:** sessions can be created and observed; the POC can receive
progress and terminal events; tool/approval boundaries are explicit; cancellation
is observable; credentials are handled by a supported flow; the exact apply
contract can be enforced; and completed, failed, and ambiguous outcomes can be
distinguished and reconciled by target hash.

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

**Acceptance criteria:** an unapproved, expired, wrong-approver, consumed, or
wrong-preimage action cannot write; one approved application produces exactly
the documented after-hash and changes no other file; session and tool results
surface in the GUI; and the audit links `Implementer`, policy, exact approval,
execution, and outcome.

### Gate 3: failure and recovery

Exercise failures before, during, and after side effects, plus cancellation and
extension reload.

**Acceptance criteria:** an ambiguous result never repeats a completed tool
call; a repeated idempotency key reconciles a before- or after-hash; a stale
precondition rejects without writing; compensation requires its own approval
and restores the preimage only from the exact forward after-state; subsequent
user edits are preserved; and a restart does not lose the audit or misrepresent
the execution state.

### Gate 4: POC review

Run the complete flow and compare evidence against the ownership and
acceptance criteria.

**Acceptance criteria:** the team can explain the harness boundary, repeat the
happy path and representative failures, trace every material action to an
audit event, and list validated limitations before any broader roadmap.

## Acceptance test sequence

1. Copy the existing fixture into a fresh disposable workspace and verify the
   canonical path and precondition hash.
2. Submit the change request; verify that only `Implementer` is selected and
   the GUI displays the complete immutable proposal.
3. Reject, expire, and submit with the wrong approver in separate runs; verify
   no Copilot tool call and no write.
4. Approve once; verify exactly one Copilot SDK session/tool path executes and
   only `fixtures/copilot-marker.ts` changes to the exact after-content.
5. Re-submit the completed idempotency key; verify completion is returned
   without another tool execution.
6. In separate ambiguous-failure runs, make reconciliation observe after-hash
   and before-hash; verify respectively `applied` without replay and safe
   resumption only for the unobserved before-state.
7. Change the fixture to a third valid content between proposal and apply, then
   retry; verify stale rejection and preservation of the changed content.
8. Apply and then approve a separate inverse proposal; verify exact preimage
   restoration. In another run, modify the forward postimage first and verify
   inverse stale rejection preserves the modification.
9. Reload the extension before and after application; verify durable state,
   ordered audit events, and truthful reconciliation.
10. Verify no test relies on Git or a checkpoint to satisfy apply, retry, or
    compensation correctness.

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
