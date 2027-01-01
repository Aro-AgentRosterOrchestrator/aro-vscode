# ADR-0006: VS Code 1.151.1 Copilot Agent Host boundary

- **Status:** Approved
- **Date:** 2027-01-01
- **Approved by:** @SteeveGL
- **Approval date:** 2027-01-01
- **Approved content SHA-256:** `d4e6758fc3c6e55fc2a416ba26fed036c922c9757ca0fc1ca23bb6db12dbe756`

## Context

Phase 1 requires the supported VS Code and GitHub Copilot host boundary to be
resolved before dependent planning and implementation can advance. The Packet
2 capture launched the exact official Visual Studio Code 1.151.1 desktop runtime.
The host driver also verified that this runtime bundled the exact
`GitHub.copilot-chat` 0.79.0 package under its official
`resources/app/extensions/copilot` location.

Package presence is not Extension Host visibility or activation. In the
isolated Extension Host, `GitHub.copilot-chat` was absent from both
`vscode.extensions.getExtension("GitHub.copilot-chat")` and
`vscode.extensions.all`. Its public visibility is therefore
`not-visible`, and its activation state is `unobservable`; no Copilot
activation was attempted. No public Extension Host model representing the
Copilot Agent Host, its session, or its active API boundary was exposed.

The public Extension Host exposed tool-discovery and tool-invocation surfaces,
including registered public tool identities. It exposed no Extension Host
models through public model discovery. Those surfaces do not establish a
selected or effective Copilot agent, tool, MCP server, skill, or model state.
No model request, tool invocation, quota consumption, Agent Host session
operation, active-session mutation, lifecycle operation, or MCP/skill operation
was performed. Consequently, model/tool behavior, generation cost, session
identity and control, cancellation/restart/disconnect/reconciliation, and
authoritative outcomes remain unproved.

This evidence is deliberately narrower than Phase 1's AHP observation and
disposition work. It records a real-host no-operation capture, not closure of
the Phase 1 host boundary gate. Under the amended
[Phase 1 disposition rules](../production-plan/phase-1-disposition.md), G1
remains pending until AHP observation (if selected) and final review convert
each exact claim to `Supported`, exact-version `Unsupported`, or `Excluded`.
No final `Unknown` is permitted.

The Extension Host result does not prohibit a separate, observation-only
client from using a supported Agent Host Protocol (AHP) boundary. A standalone
Agent Host can expose a JSON-RPC/WebSocket endpoint outside the VS Code process,
whereas the local VS Code Agent Host's MessagePort/private IPC is not a public
extension contract. AHP standardizes the host-facing state that an admitted
client may observe; by itself it does not prove provider-specific model
identity, actual token usage or generation cost, generation latency, or
provider behavior.

## Decision

Aro must fail closed at the boundary between
the public Extension Host and any Agent Host endpoint:

- Only version-attributable behavior on the public Extension Host or the
  explicitly supported AHP boundary below may establish a supported claim.
- Bundled package presence, declarations, registered inventory, or available
  public tools may not be promoted to Copilot visibility, activation, selection,
  effectiveness, authority, or execution evidence.
- Unknown Agent Host identity, activation, sessions, controls, selected or
  effective agents/tools/MCP/skills/models, permissions, and outcomes remain
  `Unknown` or `Unsupported`; no missing value may be inferred, scraped, or
  emulated.
- The only proposed Agent Host coupling is an out-of-process AHP
  client/companion connecting through the open
  `@microsoft/agent-host-protocol` client and its documented JSON-RPC/WebSocket
  transport. Its endpoint must be an explicitly registered standalone Agent
  Host started by `code agent host`, or an approved remote or tunnel endpoint.
  Discovery is explicit registration, not scanning, guessing, package
  inspection, or inference from a local VS Code process.
- The AHP path may close only exact claims supported by reproducible official
  protocol observations. If an expected supported boundary is absent at the
  exact versions, the reviewed Phase 1 result may close that claim as
  `Unsupported`; if it is outside the declared supported boundary, it may close
  `Excluded`. Such closure is fail-closed boundary resolution, not feature
  success and not implementation authority.
- The client must never attach to VS Code's local MessagePort/private IPC,
  import or use Copilot/VS Code private SDK internals, or rely on a private or
  proposed API. It must not call APIs described only in proposals, draft
  extensions, package internals, or declarations. It must not synthesize public
  visibility by renaming, relocating, linking, or loading the bundled Copilot
  package into another extension directory.
- Public model and tool surfaces establish only their explicitly observed
  public behavior. They do not authorize a model request, tool invocation,
  session operation, or any live mutation.
- The initial AHP proof is observation-only. It may initialize the AHP
  connection, subscribe to root/session/chat channels, mirror protocol
  snapshots/actions, and record that state. It must not create sessions, start
  turns, invoke tools, approve actions, cancel work, authenticate providers,
  or consume model quota. Unknown data remains `Unknown`; mirrored protocol
  state is not authority for an operation that the proof did not observe.
- Every mutating, provisioning, authenticating, model, tool, session,
  cancellation, or lifecycle operation is a separate work package requiring
  its own exact approval and evidence contract. That packet must name the
  endpoint, operation, authority, permitted inputs, expected state transition,
  redaction, quota treatment, and stop/recovery conditions. Observation-only
  AHP evidence is not approval for any such operation. This proposal supplies
  no such approval.
- Endpoint/session identity, control, live capability mutation, reconciliation,
  execution cost and behavior, and authoritative completion outcomes remain
  blocked or unsupported until a supported observation or separately approved
  operation establishes them.
- P009 may depend on a P008 PASS formed from complete reviewed `Supported`,
  exact-version `Unsupported`, or `Excluded` dispositions. Unsupported or
  excluded features remain fail-closed and separately gated; a passing boundary
  review does not make their behavior available or authorize implementation.
  Unknown execution remains `outcome unknown`, not complete.

### AHP companion endpoint and credential contract

- An endpoint registration records its transport URL, expected host identity,
  trust basis, approval scope, and environment (standalone local, approved
  remote, or approved tunnel). The observation client uses only that exact
  registration; endpoint or host-identity ambiguity is a hard stop, not a
  fallback to another endpoint.
- A connection token is discovered only from the explicitly documented
  registration or host-emitted startup channel for that endpoint. It must be
  supplied out-of-band, protected as a secret at rest and in transport, omitted
  from logs, command lines, artifacts, and snapshots, and never embedded in a
  committed URL. Persistent storage is limited to the approved OS credential
  store (or an explicitly encrypted, access-controlled companion store), with
  an endpoint-specific revocation/rotation procedure.
- A remote or tunnel endpoint is untrusted until its expected host identity and
  transport trust (including certificate/tunnel identity where applicable) are
  verified against the approved registration. An untrusted, newly redirected,
  downgraded, or differently identified remote host must not receive the
  connection token or AHP requests.
- OAuth/provider tokens remain inside the authenticating provider and Agent
  Host trust boundary. The observation companion must neither request,
  persist, copy, relay, decode, or record OAuth access/refresh tokens. Any
  required provider authentication belongs to a separately approved operation;
  an auth request or expiry is not permission to launch or improvise a sign-in
  flow.
- The companion keeps a persistent, installation-scoped `clientId` so the host
  can attribute and resume one client without treating reconnects as new
  principals. `clientId` is non-secret but must be recorded with the endpoint
  evidence and rotated only under a new, explicit endpoint/client generation.
- Reconnection first revalidates the registration, endpoint identity, token,
  and expected session generation. It re-initializes and obtains a fresh
  root/session/channel snapshot before continuing. A revision, generation,
  endpoint, host identity, session identifier, or authentication-owner mismatch
  invalidates the prior projection and triggers a safe stop; it must not be
  silently merged.
- Reconnection never blindly replays an action, request, turn, approval,
  cancellation, tool call, or message. The observation-only client replays no
  mutating command at all. It records gaps and resumes only from authoritative
  current snapshots plus subsequent actions accepted for the same generation.
- Stop immediately on endpoint ambiguity, unexpected redirect, host/auth
  boundary ambiguity, missing or invalid token, OAuth prompt, protocol
  incompatibility, generation discontinuity, or a channel whose authority
  cannot be determined. The evidence must state the stop reason without
  retaining secret material.

This decision grants authority only for the explicitly described
observation-first, out-of-process AHP boundary. It does not amend,
supersede, or reinterpret ADR-0001 through ADR-0005, the production plan, the
validation register, the execution gate, or the Phase 0 authorization. It does
not change or expand Phase 0's bound authorization.

Approval and supersession are explicit and separate:

1. @SteeveGL, the authority recorded by the Phase 0 authorization, must
   explicitly approve this exact record in a repository change that sets its
   status to `Approved` and records the approval date and bound revision.
2. Approval alone authorizes only the exact observation-first AHP boundary and
   fail-closed controls stated here. It does not authorize the blocked APIs,
   mutating/provisioning/authenticating operations, or downstream features.
3. If evidence later supports a broader boundary, a new or explicitly revised
   proposed ADR must identify the exact clauses of this record and any
   Approved ADR clauses it would supersede. An accepted successor must carry a
   new explicit approval, retain this record in history, and link both
   directions between successor and superseded record.
4. The approval recorded above completes step 1 for this exact content digest.
Rejection or withdrawal of a future successor leaves the approved evidence and
history intact without granting successor authority.

## Consequences

- Public Extension Host observations are useful evidence but cannot be
  substituted for Agent Host authority.
- A supported out-of-process AHP observation path can close public observability
  gaps only when the exact endpoint and protocol generation are attributable
  and the endpoint's session state and actions are authoritative, redacted,
  and reproducibly captured.
- The exact VS Code and bundled Copilot identities are reproducible without
  making Copilot visible or active to the isolated Extension Host.
- Routing that depends on selected/effective capability state remains unable
  to establish authoritative eligibility or permissions.
- A host-facing AHP projection does not, by itself, prove provider-specific
  model identity, token usage, generation latency, cost, quality, host-context
  impact, behavioral advantage, or an authoritative provider outcome.
- Live-session mutation, restart recovery, cancellation, reconciliation, and
  outcome determination require a separately approved, supported operation and
  cannot be inferred from an observation-only proof.
- Phase 1 remains pending until the AHP observation (if selected), evidence
  completion, and independent matrix review are complete. A later P008 PASS can
  accept reviewed Unsupported/Excluded claims; it must not claim unavailable
  features succeeded or authorize their implementation.
- Any future host-version change requires fresh exact-version evidence; this
  record cannot establish compatibility for another VS Code or Copilot version.

## Validation

Packet 2 is reproducible with `npm run test:host`. The seven generated
artifacts are intentionally ignored under `test-results/` and are not
committed, but the host runner and verifier must reproduce exactly:

1. [`P001-evidence.json`](../../test-results/phase-1/packet-2-vscode-1.151.1-copilot-0.79.0/P001-evidence.json)
2. [`P002-evidence.json`](../../test-results/phase-1/packet-2-vscode-1.151.1-copilot-0.79.0/P002-evidence.json)
3. [`P003-evidence.json`](../../test-results/phase-1/packet-2-vscode-1.151.1-copilot-0.79.0/P003-evidence.json)
4. [`P004-evidence.json`](../../test-results/phase-1/packet-2-vscode-1.151.1-copilot-0.79.0/P004-evidence.json)
5. [`P006-evidence.json`](../../test-results/phase-1/packet-2-vscode-1.151.1-copilot-0.79.0/P006-evidence.json)
6. [`P007-evidence.json`](../../test-results/phase-1/packet-2-vscode-1.151.1-copilot-0.79.0/P007-evidence.json)
7. [`P008-evidence.json`](../../test-results/phase-1/packet-2-vscode-1.151.1-copilot-0.79.0/P008-evidence.json)

Validation of this proposal requires all of the following:

- the official runtime identity is exactly VS Code 1.151.1;
- the bundled package identity is exactly `GitHub.copilot-chat` 0.79.0 and its
  official package remains unmodified and in place;
- Copilot public visibility is `not-visible` and activation is
  `unobservable`, with no activation attempt;
- public tool discovery may be observed, but no selected/effective
  agent/tool/MCP/skill/model state is claimed;
- every artifact records no model request, tool invocation, quota consumption,
  session operation, lifecycle operation, MCP/skill operation, or mutation;
- the current Packet 2 P008 record remains `Blocked` and G1 remains pending;
  the amended gate is not passed until the complete
  [Phase 1 matrix](../production-plan/phase-1-disposition.md) has reviewed
  dispositions and P009 remains dependent on that PASS;
- no private/proposed API, SDK import, or synthetic loading workaround is used;
- any AHP companion is out of process and connects only to the exact registered
  standalone `code agent host` or approved remote/tunnel endpoint through the
  open AHP client and documented JSON-RPC/WebSocket transport;
- no VS Code local MessagePort/private IPC or Copilot/VS Code private SDK
  internal is imported, probed, attached, or invoked;
- the initial AHP proof performs only initialize, root/session/chat
  subscription, snapshot/action mirroring, and recording, with no session
  creation, turn start, tool invocation, approval, cancellation, provider
  authentication, or quota consumption;
- endpoint, host, connection token, OAuth boundary, persistent `clientId`, and
  generation checks are attributable in redacted evidence; tokens are absent
  from artifacts, logs, command lines, and committed configuration;
- reconnect evidence demonstrates fresh snapshot establishment, generation
  continuity, no blind replay, and stop-on-auth/endpoint/authority ambiguity;
- an observability gap may close only when authoritative endpoint/session state
  and actions can be reproduced for the claimed generation; a failed,
  ambiguous, or sampled mirror cannot close it;
- AHP evidence alone cannot close cost or provider-behavior validation, including
  provider model identity, token usage, generation latency, cost, quality, or
  behavioral outcomes;
- a later Supported or Approved claim about a blocked behavior requires fresh,
  attributable supported runtime evidence plus the required exact authority
  and closure review.

An exact-version `Unsupported` or `Excluded` closure is sufficient only when it
includes official boundary evidence, repeatable negative or scope evidence,
affected versions, fail-closed consequence, and named review. It is not a
substitute for fresh evidence for a later Supported claim.

## Decision sources

- Packet 2 capture summary and current residual gate:
  [production plan execution progress](../production-plan/execution-progress.md#packet-2---actual-host-capture)
- Bound authorization and its approved approver:
  [Phase 0 authorization record](../production-plan/phase-0-authorization.md)
- Existing authority, capability, evidence, and testing decisions:
  [ADR-0001](0001-orchestration-lifecycle-and-authority.md),
  [ADR-0002](0002-domains-agents-skills-and-capability-scoping.md),
  [ADR-0003](0003-quality-evidence-and-controlled-evolution.md),
  [ADR-0004](0004-model-selection-policy.md), and
  [ADR-0005](0005-regression-and-testing-evidence.md)
- VS Code's Agent Host architecture:
  [VS Code Agent Host architecture](https://code.visualstudio.com/docs/agents/concepts/agent-host.md)
- Open Agent Host Protocol documentation:
  [Agent Host Protocol](https://microsoft.github.io/agent-host-protocol/draft/guide/what-is-ahp.html)
- Open TypeScript client:
  [AHP TypeScript client README](https://github.com/microsoft/agent-host-protocol/blob/main/clients/typescript/README.md)
- Protocol authentication requirements:
  [AHP authentication specification](https://microsoft.github.io/agent-host-protocol/specification/authentication)

These sources support this Approved observation-boundary decision. They do
not close the Phase 1 gate or authorize blocked behavior or any later
mutating/provisioning/authenticating operation. The observation proof itself
still requires its separately approved execution packet.
