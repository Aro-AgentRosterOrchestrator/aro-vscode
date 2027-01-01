# Production plan execution progress

## P001 - Pin the Extension Host probe

- **Status:** Implemented
- **Scope:** Create a real VS Code Extension Host probe and pin
  the VS Code and GitHub Copilot Chat versions. Capability observation is out
  of scope for this task and begins at P002.
- **Authority:** ADR-0001, ADR-0002, and ADR-0005; no source-of-truth document
  is modified by this task.
- **Evidence:** `probe/versions.json`, extension implementation, and
  `.vscode/launch.json`.
- **Validation:** `npm run build` passes. No unit, integration, or end-to-end
  test is included.

## P002 - Prove the supported Copilot boundary

- **Status:** Implemented
- **Scope:** Observe public model, tool, permission, cancellation, execution,
  agent, session, MCP, and skill boundaries. Model requests and tool invocation
  are not performed.
- **Evidence:** `aro.probe.boundary` emits versioned raw observations and a
  `Supported` / `Unknown` / `Unsupported` matrix to the Aro Host Probe output.
- **Stop condition:** No missing host fact is inferred or emulated.
- **Validation:** `npm run build`, dependency audit, package payload, exact pin
  checks, protected-source checks, and independent review pass. No test was
  added.

## P004 - Test live capability mutation

- **Status:** Implemented
- **Scope:** Record a fail-closed creation-only decision until active-session
  capability state and a supported live mutation API are both observable.
- **Evidence:** `aro.probe.mutation` blocks every live capability mutation and
  reports the P002/P003 states that require the decision.
- **Stop condition:** No active session is reconfigured or replayed.
- **Validation:** `npm run build`, dependency audit, package payload, exact pin
  checks, protected-source checks, and independent review pass. No test or
  live mutation was attempted.

## P005 - Measure narrow-capability cost

- **Status:** Implemented with residual evidence
- **Scope:** Tokenize a fixed caller-provided sample plus broad and
  caller-declared narrow public tool contracts. Model execution and tool
  invocation are not performed.
- **Evidence:** `aro.probe.cost` records bounded repetition results, average
  token delta, and tokenization latency while preserving generation latency
  and behavior difference as `Unknown`.
- **Stop condition:** Unknown tools, duplicate selections, ambiguous models,
  and a narrow set outside the declared broad set fail closed.
- **Residual:** Generation latency, actual host-context token delta, and
  behavior difference remain `Unknown` because no model request or tool
  invocation is authorized.
- **Validation:** `npm run build`, dependency audit, package payload, exact pin
  checks, protected-source checks, and independent review pass. No test,
  model request, or tool invocation was performed.

## P006 - Probe restart and disconnect outcomes

- **Status:** Blocked - awaiting lifecycle-operation authorization
- **Scope:** Record only a no-operation decision for cancellation, timeout,
  restart, disconnect, and reconciliation.
- **Evidence:** `aro.probe.lifecycle-decision` emits a blocked P006 record,
  `Outcome Unknown`, `rawTrace: not-collected`, and replay prohibited.
- **Stop condition:** No blind replay is attempted and no missing completion
  fact is converted to complete.
- **Residual:** VAL-005 remains open; real lifecycle traces require an
  explicitly authorized host/session operation.
- **Validation:** The blocked-decision schema, build, package payload, and
  protected-source scope pass review. No lifecycle test or operation was
  performed.

## P007 - Assess native Skills-over-MCP support

- **Status:** Implemented as a P2 risk decision
- **Scope:** Record native support as unproven for stable public APIs and do not
  register an MCP provider, load a skill, or add a shim.
- **Evidence:** `aro.probe.skills-mcp-support-decision` emits the exact-version
  `Unknown` result, complete no-operation lifecycle flags, no-shim fallback,
  and residual VAL-016 impact.
- **Stop condition:** Native support is never inferred from Copilot declarations
  or MCP tool presence.
- **Validation:** `npm run build`, dependency audit, package payload, exact pin
  checks, protected-source checks, and independent review pass. No skill, MCP,
  verification, invocation, or restart operation was performed.

## P008 - Close the Host Boundary Gate

- **Status:** Blocked
- **Decision:** Stop the line. No P009 or later plan task is permitted.
- **Evidence:** `aro.probe.host-gate` consolidates P001-P007, names each P1/P2
  blocker, and sets `permittedNextPlanTask: null`.
- **Blockers:** Exact 1.151.1 API/type evidence, model execution cost and
  behavior evidence, authorized lifecycle traces, and a VAL-016 disposition.
- **Validation:** The blocked gate builds, packages, passes audit and review, and
  does not claim missing artifacts or downstream authorization. No test,
  model request, lifecycle operation, or P009 work was performed.

## P003 - Observe effective capabilities

- **Status:** Implemented
- **Scope:** Record requested, available, selected, effective, and permission
  facts separately for agent, tool, MCP, skill, and model capabilities.
- **Evidence:** `aro.probe.capabilities` emits a versioned capability snapshot
  and preserves unavailable states as `unknown`.
- **Stop condition:** Available or registered state is never promoted to
  selected or effective state.
- **Validation:** `npm run build`, dependency audit, package payload, exact pin
  checks, protected-source checks, and independent review pass. No test was
  added.
