# Production plan execution progress

## P000 - Record the authorization baseline

- **Status:** Implemented
- **Scope:** Record the approved ADR baseline and the bounded implementation
  authorization granted by @SteeveGL.
- **Authority:** [Phase 0 authorization record](phase-0-authorization.md).
- **Evidence:** The authorization record, ADR-0001 through ADR-0005, and the
  production plan at the recorded repository revision.
- **Validation:** The authorization record names the approver and approval date,
  binds the authorization to a repository revision, and identifies its scope,
  exclusions, and change rule.

## Packet 2 - Actual host capture

- **Status:** No-operation capture implemented; the Phase 1 closure package is
  reviewed, verified, and P008 is PASS.
- **Host evidence:** VS Code 1.151.1 was launched with Xvfb. The driver verified
  the exact official bundled `GitHub.copilot-chat` 0.79.0 package in the
  downloaded runtime's `resources/app/extensions/copilot` directory and did not
  rename, relocate, link, or load it into a synthetic extension directory.
- **Public visibility:** In the isolated Extension Host, Copilot was absent from
  both `vscode.extensions.getExtension("GitHub.copilot-chat")` and
  `vscode.extensions.all`. Public activation state is therefore
  `unobservable`; the probe did not call Copilot `activate()`. The Agent Host
  state is not inferred from runtime package presence.
- **Evidence:** Seven verified P001, P002, P003, P004, P006, P007, and P008
  artifacts are recorded under
  `test-results/phase-1/packet-2-vscode-1.151.1-copilot-0.79.0`.
  Every artifact records no model request, tool invocation, quota consumption,
  MCP/skill operation, or active-session mutation.
- **Amended target:** The
  [Phase 1 disposition matrix](phase-1-disposition.md) requires every P001-P007
  claim to finish as `Supported`, exact-version `Unsupported`, or `Excluded`.
  Raw `Unknown` evidence is allowed, but no final Unknown is allowed.
  Unsupported/Excluded closure must retain exact official, negative or scope
  evidence and a reviewed fail-closed consequence.
- **AHP-01 current evidence:** The observation-only companion started the
  installed VS Code 1.151.1 standalone Agent Host, initialized
  `@microsoft/agent-host-protocol` 1.1.0, negotiated AHP 1.0.0, subscribed to
  `ahp-root://`, listed existing sessions, and completed a same-generation
  reconnect. It found no existing sessions or chats, so it emitted the exact
  no-existing-session evidence and did not create either. Redacted initial,
  +10-second, and +60-second snapshots are at
  `test-results/phase-1/ahp-observation-vscode-1.151.1/AHP-01-observation.json`.
- **Final boundary:** The final matrix closes the exact observation boundary
  while excluding session/control/execution, selected/effective/permissions,
  cost/behavior, recovery/lifecycle authority, and the complete Skills-over-MCP
  lifecycle. The absence of sessions does not promote any of those exclusions.
- **Final gate:** P008 is PASS with `permittedNextPlanTask: P009`. ADR-0006 is
  Approved. The PASS permits P009 planning only; no P009/Phase 2 implementation
  or excluded operation is authorized.

## P001 - Pin the Extension Host probe

- **Status:** Implemented
- **Scope:** Create a real VS Code Extension Host probe and pin
  the VS Code and GitHub Copilot Chat versions. Capability observation is out
  of scope for this task and begins at P002.
- **Authority:** ADR-0001, ADR-0002, and ADR-0005; no source-of-truth document
  is modified by this task.
- **Evidence:** `probe/versions.json`, extension implementation, and
  `.vscode/launch.json`.
- **Validation:** The exact official VS Code 1.151.1 runtime and bundled Copilot
  0.79.0 package are checked by the host driver; public visibility is captured
  separately and does not substitute for package identity.

## P002 - Prove the supported Copilot boundary

- **Status:** Final dispositions reviewed: Extension Host visibility/activation
  Unsupported; narrow AHP observation Supported; session/control/execution Excluded
- **Scope:** Observe public model, tool, permission, cancellation, execution,
  agent, session, MCP, and skill boundaries. Model requests and tool invocation
  are not performed.
- **Evidence:** `aro.probe.boundary` emits versioned raw observations. P002
  records Copilot public visibility as `not-visible`, activation state as
  `unobservable`, and no activation attempt. These observations support a
  final exact-version Unsupported disposition for that public boundary; review
  is complete.
- **Amended target:** Resolve public Extension Host and separately authorized
  AHP claims through the final Supported/Unsupported/Excluded matrix.
- **Stop condition:** No missing host fact is inferred or emulated.
- **Validation:** Build, unit, lint, host capture, and evidence verification
  cover the public visibility boundary without loading or activating Copilot.
  AHP-01 additionally verifies a supported out-of-process observation
  connection, same-generation reconnect, and exact no-existing-session result
  for VS Code 1.151.1 without any session/chat operation.

## P004 - Test live capability mutation

- **Status:** No-operation evidence implemented; live mutation Excluded
- **Scope:** Record a fail-closed creation-only decision until active-session
  capability state and a supported live mutation API are both observable.
- **Evidence:** `aro.probe.mutation` blocks every live capability mutation and
  reports the P002/P003 states that require the decision.
- **Stop condition:** No active session is reconfigured or replayed.
- **Validation:** `npm run build`, dependency audit, package payload, exact pin
  checks, protected-source checks, and independent review pass. No test or
  live mutation was attempted.

## P005 - Measure narrow-capability cost

- **Status:** Static no-operation exclusion recorded and reviewed; P005 Excluded
- **Scope:** Tokenize a fixed caller-provided sample plus broad and
  caller-declared narrow public tool contracts. Model execution and tool
  invocation are not performed.
- **Evidence:** `aro.probe.cost` records bounded repetition results, average
  token delta, and tokenization latency while preserving generation latency
  and behavior difference as `Unknown`.
- **Stop condition:** Unknown tools, duplicate selections, ambiguous models,
  and a narrow set outside the declared broad set fail closed.
- **Residual:** Generation latency, actual host-context token delta, and
  behavior difference are Excluded. No cost, savings, optimization, latency, or
  behavior claim is made.
- **Validation:** `npm run build`, dependency audit, package payload, exact pin
  checks, protected-source checks, and independent review pass. No test,
  model request, or tool invocation was performed.

## P006 - Probe restart and disconnect outcomes

- **Status:** Same-generation AHP reconnect observation Supported narrowly;
  cancellation/recovery/reconciliation/authoritative outcome Excluded
- **Scope:** Record only a no-operation decision for cancellation, timeout,
  restart, disconnect, and reconciliation.
- **Evidence:** `aro.probe.lifecycle-decision` emits a blocked P006 record,
  `Outcome Unknown`, `rawTrace: not-collected`, and replay prohibited.
- **Stop condition:** No blind replay is attempted and no missing completion
  fact is converted to complete.
- **Residual:** VAL-005 operation and outcome recovery claims are excluded.
  Real traces require explicitly authorized supported operations.
- **Validation:** The blocked-decision schema, build, package payload, and
  protected-source scope pass review. No lifecycle test or operation was
  performed.

## P007 - Assess native Skills-over-MCP support

- **Status:** No-operation evidence implemented; complete lifecycle Excluded
- **Scope:** Record native support as unproven for stable public APIs and do not
  register an MCP provider, load a skill, or add a shim.
- **Evidence:** `aro.probe.skills-mcp-support-decision` emits an exact-version
  raw `Unknown` result, complete no-operation lifecycle flags, no-shim fallback,
  and residual VAL-016 impact. Final review resolved the complete lifecycle as
  Excluded.
- **Stop condition:** Native support is never inferred from Copilot declarations
  or MCP tool presence.
- **Validation:** `npm run build`, dependency audit, package payload, exact pin
  checks, protected-source checks, and independent review pass. No skill, MCP,
  verification, invocation, or restart operation was performed.

## P008 - Close the Host Boundary Gate

- **Status:** PASS.
- **Decision:** The final reviewed matrix resolves every claim and
  `permittedNextPlanTask` is P009. P009 planning may proceed; P009/Phase 2
  implementation and excluded operations remain separately unauthorized.
- **Evidence:** `aro.probe.host-gate` records PASS. The attributed
  [Phase 1 disposition matrix](phase-1-disposition.md) links Packet 2 and
  AHP-01 evidence, including the static P005 no-operation exclusion.
- **Validation:** Host, AHP, and closure verifiers validate exact versions,
  public/AHP boundaries, no private/proposed APIs, no synthetic loading, no
  final Unknown, no operations, and reviewer attribution.

## P003 - Observe effective capabilities

- **Status:** Available registered tools and empty model inventory Supported;
  requested and selected/effective/permission state Excluded
- **Scope:** Record requested, available, selected, effective, and permission
  facts separately for agent, tool, MCP, skill, and model capabilities.
- **Evidence:** `aro.probe.capabilities` emits a versioned capability snapshot
  and preserves unavailable states as `unknown`.
- **Stop condition:** Available or registered state is never promoted to
  selected or effective state.
- **Validation:** `npm run build`, dependency audit, package payload, exact pin
  checks, protected-source checks, and independent review pass. No test was
  added.
