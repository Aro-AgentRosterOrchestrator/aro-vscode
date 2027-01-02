# Aro VS Code — Production Plan

## Status and authority warning

> **Warning:** This plan is an execution aid, not implementation authority.
> ADR-0001 through ADR-0005 are **Approved**, and their approval is complete.
> Bounded implementation authority is defined by the
> [Phase 0 authorization record](phase-0-authorization.md).

Coding may begin for bounded work that follows the approved ADRs. Pin the
VS Code and Copilot versions relevant to each spike, validation run, package, or
release; that evidence requirement is not a global blocker on authoring code.
Where this plan and an Approved ADR conflict, the ADR governs.
Where host evidence disproves an assumption, stop and update the governing
decision rather than preserving a compatibility shim.

This is the full 14-phase plan. Phase 0 records authorization; Phase 13 is the
release-hardening gate. Phases may overlap only when their dependency gates
remain satisfied.

## Requirement classification

| Class | Meaning | Production treatment |
| --- | --- | --- |
| **Authority** | Defines who may decide, approve, execute, or claim truth. | Mandatory; cannot be weakened without human supersession of the governing decision. |
| **P0** | Dangerous before implementation if unresolved. | Must close before implementation of the affected surface. No unresolved P0 items are currently recorded. |
| **P1** | Required for the first usable or production-safe slice, but can be resolved with bounded implementation evidence. | Must be proven and closed before production release. |
| **P2** | Evidence, tuning, host-evolution, or optional-policy work. | May remain open during implementation, but release requires closure or a recorded release decision and risk. |
| **Gate** | Executable evidence or approval required to enter the next phase. | Cannot be replaced by review of code or documentation alone. |
| **Non-goal** | Deliberately excluded behavior. | Must not be implemented by an alternate or compatibility path without a new approved decision. |

The current source hierarchy is:

1. Approved ADRs;
2. observed, version-pinned Copilot and VS Code host behavior;
3. executable regression evidence; and
4. exploratory thinktank proposals.

Exploratory material may inform implementation but does not authorize it.

## Dependency map

```mermaid
flowchart TD
    P0["Phase 0: Authorization"]
    P1["Phase 1: Extension Host spike"]
    P2["Phase 2: Control plane"]
    P3["Phase 3: Catalog integrity"]
    P4["Phase 4: Durable lifecycle"]
    P5["Phase 5: Tools and approval"]
    P6["Phase 6: Routing and fallback"]
    P7["Phase 7: Models"]
    P8["Phase 8: Judges and synthesis"]
    P9["Phase 9: Evolution"]
    P10["Phase 10: Personalization and security"]
    P11["Phase 11: Regression and E2E"]
    P12["Phase 12: Packaging"]
    P13["Phase 13: Production hardening"]

    P0 --> P1
    P1 --> P2
    P2 --> P3
    P2 --> P4
    P2 --> P10
    P3 --> P5
    P4 --> P5
    P5 --> P6
    P5 --> P7
    P6 --> P8
    P7 --> P8
    P8 --> P9
    P8 --> P11
    P9 --> P11
    P10 --> P11
    P11 --> P12
    P12 --> P13
```

Phase 10 begins after Phase 2 and can run in parallel with Phases 3–9, but its
security and privacy controls must be complete before the Phase 11 gate.

## P1 and P2 treatment

### P1 — close with implementation evidence

| Validation | Owning phase | Required treatment |
| --- | --- | --- |
| VAL-001 — Supported Copilot API boundary | 1 | Produce a version-pinned compatibility table and executable observations. |
| VAL-002 — Live-session capability mutation | 1 | Prove a safe supported mutation boundary or record the explicit creation-only behavior. |
| VAL-003 — Effective capability observation | 1 | Prove stable requested, available, selected, and effective observations without inference. |
| VAL-004 — Narrow-capability cost impact | 1 and 5 | Measure broad-versus-narrow token and latency behavior with controlled versions and samples. |
| VAL-005 — Restart reconciliation | 1 and 4 | Reproduce restart/disconnect cases and preserve `outcome unknown` without blind replay. |
| VAL-006 — Trusted model evidence refresh | 7 | Define evidence provenance, freshness, and comparable refresh inputs. |
| VAL-007 — Requested-model fallback | 7 | Prove deterministic requested-to-resolved fallback using host observations. |
| VAL-008 — Review-model independence | 7 and 8 | Prove independent review selection or explicitly fail closed. |
| VAL-009 — Model weighting | 7 | Validate reviewed quality, cost, and latency profiles without weakening eligibility gates. |
| VAL-010 — Learned-profile thresholds | 7 | Validate sample and confidence thresholds, or replace them with evidence-backed values. |
| VAL-011 — Initial regression corpus | 11 | Version fixtures for every required lifecycle scenario. |
| VAL-012 — Structured regression assertions | 11 | Prove machine-readable assertions without brittle whole-text matching. |
| VAL-013 — Fixture-only isolation | 11 | Prove that out-of-scope mutation, publication, secrets, and silent quota use are blocked. |
| VAL-014 — Benchmark cost control | 11 | Prove pre-run disclosure, hard stopping, accounting, and no silent quota use. |
| VAL-015 — Statistical flakiness | 11 | Report repeated-run pass rates, verdict variance, and latency/cost distributions. |
| VAL-026 — Preflight outcome contract | 2, 6, and 8 | Prove exhaustive outcomes, transition behavior, versioning, and fixtures across consumers. |

P1 consists of **VAL-001 through VAL-015 plus VAL-026**. Every P1 item must have
a reproducible evidence artifact linked to a product decision. A code review,
unit test alone, or document assertion is insufficient for behavior dependent
on the Extension Host. Phase 1 host-boundary claims follow the
[Phase 1 disposition rules](phase-1-disposition.md): each scoped claim closes
as `Supported`, exact-version `Unsupported`, or `Excluded`. `Unsupported` is a
valid fail-closed boundary decision when its required exact evidence is
reviewed; `Unknown` must be replaced before the gate closes.

### P2 — gather evidence and make a release decision

P2 items may progress in parallel, but none may silently alter an active
authority boundary. At release:

- a P2 item is closed with evidence, or
- the release decision records the residual risk, affected versions, review
  date, and fallback behavior.

The planned P2 phase assignments are:

| P2 validation | Owning phase |
| --- | --- |
| VAL-016 — Skills-over-MCP native support | 1 and 5 |
| VAL-017 — Signature-verification formats | 3 |
| VAL-018 — Judge calibration value | 8 |
| VAL-019 — Evolution confidence promotion | 9 |
| VAL-020 — Evaluation independence | 9 |
| VAL-021 — Learning-class retention | 9 |
| VAL-022–VAL-025 — Personality and communication preferences | 10 |

P2 consists of **VAL-016 through VAL-025**; VAL-026 remains P1.

## Phase 0 — Authorization baseline

### Objective

Record the completed ADR approval and bounded implementation authorization.

### Basis

- ADR-0001 through ADR-0005 are Approved; approval is complete.
- @SteeveGL authorizes bounded implementation within the approved ADRs unless a
  later ADR says otherwise.
- The ADR validation register has no unresolved P0 items.

### Deliverables

- Record the Approved ADR baseline and @SteeveGL's authorization in the
  [Phase 0 authorization record](phase-0-authorization.md).
- Begin bounded implementation within those decisions; keep exploratory
  material non-authoritative.

### Acceptance criteria

- Every governing decision is Approved, and bounded implementation is
  authorized by @SteeveGL unless a later ADR says otherwise.
- No P0 item remains unresolved.
- Work stays within the approved ADR boundaries and stops or records a gap when
  host behavior is unsupported.

### Blockers and open decisions

- None before the Phase 1 spike. Version pinning happens for the applicable
  spike or release; operational policy and formal role assignment, if needed,
  are release-operations concerns.

### Non-goals

- Requiring a new charter, named board, or global target-version decision
  before bounded code may be authored.
- Treating an exploratory planning document as implementation authority.
- Starting architecture decisions from an implementation convenience.

### Gate

**Authorization Gate:** The
[Phase 0 authorization record](phase-0-authorization.md), Approved ADRs, and
@SteeveGL's bounded authorization allow implementation; each spike and release
pins the versions it validates.

## Phase 1 — Copilot Extension Host spike

### Objective

Establish a final, exact-version resolution for every declared VS Code and
Copilot host-boundary claim: `Supported` where a supported boundary is observed,
`Unsupported` where the exact version has no usable supported boundary, or
`Excluded` where the claim is outside the supported Phase 1 surface. Phase 1
closes the observation gate; it does not require unavailable features to
succeed. No claim may remain `Unknown` at gate review.

### Basis

- ADR-0001: Copilot owns session, model, tool, permission, cancellation, and
  execution state.
- ADR-0002: runtime host observations override catalog declarations.
- ADR-0005: unsupported behavior is a blocker or documented gap, never a mock.
- P1 validations: VAL-001 supported API boundary, VAL-002 live-session
  mutation, VAL-003 effective capability observation, VAL-004 narrow-capability
  cost impact, and VAL-005 restart reconciliation.
- P2 validation: Skills-over-MCP native support.
- The approved-by-user plan amendment and its
  [final disposition rules](phase-1-disposition.md).
- A separately observed AHP path is available only through an officially
  documented, out-of-process client boundary; it is not proof supplied by this
  amendment and does not authorize implementation.

### Deliverables

- Exact VS Code, GitHub Copilot package, protocol/client, and (when used)
  standalone Agent Host identities for every evidence set.
- A traceable claim inventory covering the P001–P008 questions and the
  VAL-001–VAL-005 and VAL-016 boundary questions.
- Raw evidence plus a reviewed `Supported` / exact-version `Unsupported` /
  `Excluded` final resolution matrix; every `Unsupported` or `Excluded` entry
  names the scope, exact version, evidence, consequence, and fallback.
- Supported-boundary observations for available public Extension Host or AHP
  surfaces, without model requests, tool calls, mutation, provider
  authentication, or quota use unless separately authorized.
- Exact negative evidence and official contract references for every supported
  boundary not exposed at the target version.
- A separately bounded observation packet under Approved
  [ADR-0006](../adr/0006-vscode-1511-copilot-agent-host-boundary.md); no
  implementation or operation is authorized by this Phase 1 result.
- A stop-the-line report for private, proposed, synthetic, or emulated APIs.

### Acceptance criteria

- Observations run through the real Extension Host or a separately approved,
  registered out-of-process AHP boundary; each boundary is independently
  attributable.
- Every Phase 1 claim is reviewed and assigned `Supported`, exact-version
  `Unsupported`, or `Excluded`; no final `Unknown` is permitted.
- `Supported` means the behavior and version are reproducibly observed through a
  public, officially documented supported boundary.
- `Unsupported` is valid closure only with exact-version evidence that the
  required interface is absent, unusable, or not exposed through a supported
  boundary, plus a documented fail-closed consequence. It is not a claim that
  the feature works.
- `Excluded` is valid only when the claim is demonstrated to be outside Phase 1
  or outside the declared supported product boundary; excluded behavior is not
  implemented by an alternate or compatibility path.
- Raw observations, official contract references, provenance, version scope,
  reviewer, and disposition are attributable in the final matrix.
- No private or proposed API, local MessagePort/private IPC, Copilot/VS Code
  private SDK, synthetic package loading, host emulation, or inferred missing
  fact is used.
- Missing completion evidence remains `outcome unknown`, but that fact must be
  represented by an explicit `Unsupported` or `Excluded` claim in the reviewed
  Phase 1 matrix rather than a final `Unknown` disposition.
- Phase 1 may close while affected downstream behavior remains fail-closed or
  separately gated; closure does not prove or authorize that behavior.

### Blockers and open decisions

- Complete and review the exact-version claim inventory and evidence.
- Independently review any AHP observation and its exact endpoint, protocol
  generation, authorization, redaction, and no-operation constraints.
- ADR-0006 is Approved and its observation-only boundary is reflected in the
  final Phase 1 matrix.
- Any mutating, provisioning, authenticating, model, tool, or lifecycle
  operation requires a separate exact approval and evidence packet.

### Non-goals

- Product UI.
- Standalone SDK-only proof.
- A mock host, `vscode.lm` shim, or private-API adapter.
- Chat command-marker integration.

### Gate

**Host Boundary Gate:** P008 passes when the complete P001–P007 claim set has
reviewed `Supported`, exact-version `Unsupported`, or `Excluded` dispositions,
each with required evidence, version scope, consequence, and reviewer. PASS
means the boundary is resolved and downstream dependencies consume the
fail-closed result; it does not require unavailable features to succeed or
authorize an AHP, host, model, tool, lifecycle, or mutating operation.

## Phase 2 — Domain and control-plane foundation

### Objective

Create the minimum durable contracts and state validation needed to coordinate
work without duplicating Copilot or performing substantive agent work.

### Basis

- ADR-0001 lifecycle, narrow Aro authority, and transition ownership.
- ADR-0002 static domains and agent/skill role boundaries.
- Phase 1 host compatibility evidence.

### Deliverables

- Versioned domain catalog.
- Request, Task, specialist plan, route, dependency, approval, evidence,
  judge-result, and completion schemas.
- State-transition validator.
- Machine-readable error, recovery, fallback, and correlation codes.
- Ownership boundaries for Aro, Planner, Specialists, Judges, Synthesis, and
  Copilot.
- Contract compatibility and migration policy.

### Acceptance criteria

- Every transition has one owner and an accepted predecessor state.
- Invalid or unauthorized transitions fail closed.
- Schemas are versioned and independently testable.
- Aro contains no substantive planning, implementation, review, judging, or
  synthesis logic.
- Host-private session state is not copied into control-plane contracts.

### Blockers and open decisions

- No blocker remains for the contract-only Control-plane Gate.
- Phase 2 created no persistence or migration engine; Phase 4 subsequently
  resolved the bounded local storage decision as single-workspace
  `workspaceState` with no migration.
- Any future contract generation requires a separately approved owner and
  compatibility decision under the P011 v1-only policy.

### Phase 2 compatibility amendment

Phase 2 closes with one supported contract generation: v1. Because no real v2
contract exists, inventing a migration fixture would create an unneeded
compatibility layer without a consumer. The Phase 2 gate instead requires every
v1 validator to reject unknown generations with a versioned error. Introduction
of a v2 contract is a new, separately approved change that must add an explicit
source-to-target migration fixture, identity-preservation checks, and rollback
or fail-closed policy before consumers use it.

This amendment resolves the otherwise circular P011 requirement for an
old-to-new migration when only one generation exists; it does not claim that a
migration is implemented.

### Non-goals

- End-user features or dispatch UI.
- Reimplementing Copilot state.
- Embedding agent intelligence in the coordinator.

### Gate

**Control-plane Gate:** Contract fixtures prove every lifecycle transition is
versioned, attributable, and owned by the intended component.

**Disposition:** **PASS under the**
[Phase 2 acceptance record](phase-2-acceptance.md).
`npm run phase2:verify` validates the v1 strict contract inventory, code
catalog, all Aro/Planner/Human/Specialist/Copilot/Judges/Synthesis ownership
rows, every accepted predecessor, fail-closed unknown generations, exhaustive
P012 consumer outcomes, and the DispatchReady-only runtime boundary. This gate
does not authorize Phase 3+ behavior or any dispatch, host, persistence,
planner, Judge, model, tool, MCP, session, publication, or external effect.

## Phase 3 — Catalog and artifact integrity

### Objective

Maintain attributable, digest-bound catalog identities and prevent unreviewed
or changed artifacts from activating.

### Basis

- ADR-0002 artifact identity, provenance, trust, and review rules.
- P2 validation: VAL-017 supported signature-verification formats.

### Deliverables

- Independent agent, skill, tool, MCP, and model records.
- Source, version, SHA-256 digest, provenance, trust state, and signature
  status.
- Declared, observed, inferred, verified, and user-override provenance.
- Automatic / Confirmed / User override routing provenance.
- Digest-change invalidation and in-flight reconciliation.
- External artifact compatibility and review state.
- Read-only catalog inspection and redacted export.

### Acceptance criteria

- Skills never grant tools, trust, or permissions.
- Only approved Aro origins are inherently trusted.
- Runtime observations override declarations.
- A digest change creates a new identity and stops new activation pending
  review.
- Historical identities and approvals remain intact and attributable.
- External artifacts are visible as reviewable without silent activation.

### Blockers and open decisions

- Durable catalog storage remains a Phase 4 concern.
- VAL-017 exact-format signed/tampered/unsigned operational proof remains open;
  Phase 3 therefore keeps per-artifact signature support `unsupported`.
- External provenance-source policy and approval criteria remain descriptive
  review policy; no discovery or external activation adapter exists.

### Non-goals

- Replacing the Copilot registry.
- Scraping or inferring a host fact that is explicitly observable as unknown.
- Signature verification through an unsupported custom subsystem.

### Gate

**Catalog Integrity Gate:** Changing any protected identity blocks new use and
produces the required review and reconciliation events.

**Disposition:** **PASS under the**
[Phase 3 acceptance record](phase-3-acceptance.md).
`npm run phase3:verify` validates strict v1 identities, Aro-only inherent trust,
unsupported signature handling, digest-change history/review blocking,
in-flight reconciliation, inspection, and allowlisted redacted export. This
gate is in-memory policy only and does not authorize host activation,
persistence, network, dispatch, model/tool/MCP/session operations, publication,
or any external effect.

## Phase 4 — Durable Request and Task lifecycle

### Objective

Make coordination recoverable across process restarts, disconnects, duplicate
delivery, and ambiguous outcomes without inventing execution truth.

### Basis

- ADR-0001 no-blind-replay, Copilot authority, and lifecycle rules.
- ADR-0005 requirement for reproducible execution evidence.
- P1 validation: VAL-005 ambiguous outcomes after restart.

### Deliverables

- Strict v1 local control-plane ledger in single-workspace VS Code
  `workspaceState`.
- Idempotency keys, attempt identities, identity binding, sequence numbers,
  checksums, integrity verification, and append-only audit history.
- Durable `DispatchReady` snapshots produced only from the current bounded
  calculation, with only `Prepared`, `Proposed`, `Approved`, and
  `DispatchReady` local states.
- Exact approval scope/route binding, stale-attempt rejection, duplicate
  exact-redelivery no-op, corruption failure, and unknown-version failure.
- P018 disposition fixtures that close missing correlation, missing
  authoritative evidence, cancellation, disconnect, and host recovery as
  `Excluded` with `outcome unknown` and no replay.
- No host-private session or execution state and no host operation.

### Acceptance criteria

- Duplicate local delivery is an exact no-op.
- Corrupt or unknown-version state fails closed and is never repaired in place.
- Missing host evidence remains `outcome unknown`; no externally effective work
  is replayed, recovered, cancelled, or reconciled.
- Exact approval scope and route/identity bindings survive workspace restart.
- Every persisted local event is append-only and integrity checked.
- Only the four pre-dispatch local states are generated.

### Blockers and open decisions

- Host cancellation, restart, disconnect, recovery, execution correlation,
  reconciliation, replay, and authoritative outcome remain Excluded by Phase 1.
- No migration exists until a real future persisted version is approved with a
  source-to-target migration contract.
- Host operation and terminal lifecycle behavior remain outside this gate.

### Gate

**Durability Gate:** `npm run phase4:verify` validates strict local
`workspaceState` persistence, integrity, concurrent instance serialization,
no-op redelivery, stale-attempt and corruption failure, fractional timestamp
compatibility, and Phase 3 compatibility. `npm run test:host` separately
validates the real dry-run command integration with VS Code `workspaceState`.

**Disposition:** **Implemented under the**
[Phase 4 acceptance record](phase-4-acceptance.md). P018 host reconciliation is
closed as `Excluded`, not implemented: missing evidence remains `outcome
unknown`, and no externally effective work is replayed.

Unavailable correlation is therefore a closed fail-closed disposition, not an
open recovery path. Workspace-state retention and backup are VS Code ownership
and remain bounded by later production-hardening requirements; Phase 4 neither
claims backup guarantees nor invents host recovery.

### Non-goals

- Replaying Copilot commands optimistically.
- Pretending local control-plane state is execution truth.
- Automatic rollback of arbitrary external effects.

## Phase 5 — Tools, MCP, session, and approval boundaries

### Objective

Define a strict, fail-closed minimum-authority and exact-approval contract.
The Phase 5 machine-gate completion is **contract-only**: it does not construct or
observe sessions and does not execute tools, MCPs, skills, models, approvals,
or side effects.

### Basis

- ADR-0001 preparation, proposal, approval, and dispatch separation.
- ADR-0002 minimum compatible tool/MCP/skill/model selection.
- P1 validation: VAL-004 narrow-set token/latency impact.
- P2 validation: VAL-016 native Skills-over-MCP support.

### Deliverables

- A gate-only minimum-authority policy for agent, tool, MCP, skill, and model
  states, keeping requested, available, selected, effective, and permission
  records separate.
- Explicit fail-closed rules that declarations and inventory cannot promote
  selected, effective, or permission state.
- A contract-only approval effect vocabulary that separates read-only,
  side-effect, and compensation operations; it grants no authority for any of
  them.
- Exact target kind/id, digest, operation, effect, scope, preconditions, and
  expiry.
- Stale-target, changed-digest, expiry, and host-denial detection.
- Host-denial handling and separate guarded compensation.
- Explicitly separate compensation scope that cannot imply rollback.
- Explicit `Excluded` treatment for cost/behavior measurement and the full
  Skills-over-MCP lifecycle.

### Acceptance criteria

- Prompt instructions never substitute for tool removal.
- Approval cannot be reused for a different target, digest, operation, scope,
  or effect.
- Routing and Judge success never grants approval.
- Host denial fails closed.
- Compensation requires its own scope, preconditions, and authority.
- The machine gate validates the authority contract but never authorizes
  execution.
- A contract-only PASS remains separate from real session construction or
  selection/effective/permission observation.

### Blockers and open decisions

- Real host/session/tool/MCP/skill/model behavior remains separately gated and
  Excluded.
- Effective selected/MCP-tool/permission observation remains Excluded.
- Approval persistence and renewal policy remain separately gated.
- P2 native Skills-over-MCP and P1 cost/behavior evidence remain Excluded.

### Non-goals

- Approval by route confidence.
- Broad reusable administrative consent.
- A prompt-enforced permission layer.
- Skills as a permission-grant mechanism.

### Gate

**Authority Boundary Gate:** PASS for the strict, test-only fail-closed
authority contract in the [Phase 5 acceptance record](phase-5-acceptance.md).
This PASS does not prove or authorize runtime availability, session
construction, selection/effective state observation, dispatch, any host/tool/
MCP/skill/model operation, compensation, or side effect. Each remains
`Excluded` and requires exact, future approval plus a separately passing gate.

## Phase 6 — Routing, planning, and fallback

### Objective

Route conservatively, use Planning for ambiguity, and preserve least privilege
through all fallback and recovery paths.

### Basis

- ADR-0001 direct-routing eligibility, planning handoff, and recovery
  transitions.
- ADR-0002 domain, agent, skill, and trust classification.
- P1 validation: VAL-026 stable Preflight outcome contract.

### Deliverables

- Conservative direct-routing eligibility checks.
- Planning handoff for ambiguity.
- Task graph and dependency scheduler.
- Specialist plan-before-execution contract.
- `REPLAN_REQUIRED`, `REWORK_REQUIRED`, `CLARIFICATION_REQUIRED`,
  `NO_RIGHT_FIT`, and `REJECTED` transitions.
- Least-privileged Reader / Writer / Operator / Publisher fallback.
- Missing-agent and missing-skill capability-gap evidence.
- Bounded recovery without unnecessary user interruption.

### Acceptance criteria

- Ambiguity defaults to Planning.
- Every fallback is visible and cannot broaden tools, trust, approval, or
  scope.
- `NO_RIGHT_FIT` produces the safest useful result and a prevention proposal.
- `CLARIFICATION_REQUIRED` reaches the user only when intent or authority is
  missing.
- Recovery cannot loop without bounded progress and cost controls.

### Blockers and exclusions

- Direct-routing thresholds are intentionally the conservative P024 structural
  checks, not semantic reasoning or cost measurement.
- Recovery is bounded at three attempts; material-risk or cost-driven user
  interruption remains outside this no-execution phase.
- Planner, specialist, host, Judge, and external execution authority remains
  Excluded.

### Non-goals

- A coordinator that performs planner reasoning.
- Bare refusal for `NO_RIGHT_FIT`.
- Silent fallback to a more privileged agent or tool set.

### Gate

**Disposition:** **PASS under the**
[Phase 6 acceptance record](phase-6-acceptance.md).
`npm run phase6:verify` proves conservative direct eligibility, deterministic
specialist-plan-gated scheduling, every required recovery transition, bounded
attempts, and least-privileged fallback without execution. The durable ledger
continues to store only resulting `DispatchReady` state. Host/session/model/
tool/MCP/skill execution, dispatch, and external effects remain Excluded.

## Phase 7 — Model policy and evidence

### Objective

Select models from observed compatibility, availability, policy, and evidence
without claiming unsupported quality or mutating policy silently.

### Basis

- ADR-0004 policy precedence and model eligibility.
- ADR-0001 Copilot authority over resolved model state.
- P1 validations: VAL-006 evidence refresh, VAL-007 requested-model fallback,
  VAL-008 review-model independence, VAL-009 weighting, and VAL-010
  learned-profile thresholds.

### Deliverables

- Global, task, Workspace, User, learned/default, and host-fallback policy
  resolution.
- Requested, resolved, and actual model records.
- Compatibility and availability checks.
- Deterministic fallback reason and policy trace.
- Separate production, benchmark, Judge, cost, latency, and explicit-feedback
  evidence.
- Evidence freshness, refresh, weighting, and revocation rules.
- Human-approved policy-change workflow.
- Review-model independence policy and diagnostics.

### Acceptance criteria

- Policy precedence is deterministic and hard global restrictions cannot be
  overridden.
- Unknown quality is not labeled “best model.”
- Host-observed availability overrides declarations.
- Ineligible or unknown model compatibility fails closed for the candidate.
- Every fallback identifies requested, resolved, and reason.
- Active policy does not change without attributable evidence and approval.
- Review-model independence is proven or the affected review fails closed.

### Blockers and open decisions

- Trusted evidence sources and refresh intervals.
- Requested-model fallback rules where the host selects a substitute.
- Review-model independence constraints.
- P1 weighting and learned-profile sample/confidence thresholds.

### Non-goals

- A single permanently “best” model.
- Silent online model-policy learning.
- Treating declarations or silence as availability or quality evidence.

### Gate

**Model Policy Gate:** Every model decision is host-compatible, reproducible,
policy-compliant, and attributable with deterministic fallback.

At base `1ebcf59`, the authorized contract-only slice passes
`npm run phase7:verify` under the
[Phase 7 acceptance record](phase-7-acceptance.md). P027-P032 strict synthetic
fixtures verify precedence, hard-global blocking, separate requested/resolved/
unobserved-actual identities, host-observed availability authority, unknown
compatibility failure, evidence provenance/freshness/revocation, weighting
eligibility, disabled unvalidated learned thresholds, and degraded review
fail-closed behavior. This slice performs no host call, model selection,
execution, measurement, or policy mutation. VAL-006 through VAL-010 and all
real model behavior remain open; contract fixtures are not real-host evidence.

## Phase 8 — Judges and Synthesis

At base `900189a`, the authorized P033-P036 slice is a development-only,
deterministic contract evaluator under the
[Phase 8 acceptance record](phase-8-acceptance.md), approved after independent
audit.
It evaluates supplied structured artifacts, does not call a Judge model or
host, and does not route, approve, dispatch, mutate, publish, or enter the
extension runtime. VAL-008, VAL-018, and VAL-026 remain open for production
evidence; the Phase 7 independence degradation is reused and calibration is
explicitly experimental, unvalidated, inactive, and P2-open.

### Objective

Separate execution truth from read-only quality evaluation and combine
accepted multi-specialist results without giving Aro substantive authority.

### Basis

- ADR-0003 judge criteria, critical-failure override, and evidence levels.
- ADR-0001 specialist, Judge, and Synthesis ownership.
- P1 validations: review-model independence and stable Preflight outcome
  contract.
- P2 validation: judge-calibration value.

### Deliverables

- Read-only deterministic Preflight and Quality evaluation of supplied
  artifacts.
- 0–4 rubric scoring for objective completion, constraint compliance,
  verifiability, completeness, and unresolved risk.
- Critical-failure override.
- Execution-evidence levels and missing-evidence semantics.
- Independent Synthesis specialist for accepted multi-agent outputs.
- Rework, rejection, disagreement, resolution, and calibration transitions.
- Type-specific evidence templates.

### Acceptance criteria

- Judges cannot modify artifacts, route work, approve authority, or activate
  policy.
- Execution truth and execution quality remain separate.
- `REWORK_REQUIRED` returns to the same specialist.
- `REJECTED` invalidates the attempt.
- A substantive final synthesis is produced only by the Synthesis specialist.
- Conflicting consequential verdicts are resolved from evidence or preserved
  as unresolved with the safer outcome.
- Critical scope, permission, or safety failure overrides numeric totals.

### Blockers and open decisions

- Calibration corpus and human-fixture agreement.
- Review-model independence implementation.
- Disagreement escalation thresholds and interruption cost.
- P2 continuation criteria for Calibration Judge use.

### Non-goals

- Aro synthesizing substantive output.
- Judge scoring as permission or routing authority.
- Numeric scores hiding critical failures.

### Gate

**Quality Gate:** Judges and Synthesis are read-only, attributable, and
independent, and all rework/rejection paths pass regression.

## Phase 9 — Controlled Evolution

### Objective

Turn repeated, attributable capability gaps into reversible, reviewed catalog
changes without permitting self-certification or silent activation.

### Basis

- ADR-0003 event thresholds, independent evaluation, approval, preimage, and
  compensation rules.
- ADR-0002 digest-bound artifact identities.
- P2 validations: VAL-019 evolution confidence promotion, VAL-020 evaluation
  independence, and VAL-021 learning-class retention.

### Deliverables

- Append-only capability-gap evidence.
- Skill threshold of three comparable failures.
- Agent threshold of five comparable gaps or one explicit boundary gap.
- Digest-bound, versioned proposals.
- Independent evaluator and human approval.
- Immutable preimage and post-state.
- Exact approved operation application.
- Before/after regression evidence.
- Guarded inverse compensation with post-state matching.
- Confidence, coverage, risk, reversibility, sample-size, and independent-signal
  fields.

### Acceptance criteria

- Proposer, evaluator, and approver separation is enforced.
- One-off gaps cannot modify definitions.
- Only exact approved operations apply.
- Compensation cannot overwrite later changes.
- No activation is silent or self-certified.
- Policy and user feedback remain advisory until attributable approval.
- Proposal and rollback identities are digest bound.

### Blockers and open decisions

- Proposal storage and review UX.
- Human approval policy for exact-operation application.
- Threshold normalization across sessions and contexts.

### Non-goals

- Autonomous self-modifying agents.
- Immediate reaction to isolated natural-language feedback.
- In-place artifact mutation without a new identity.

### Gate

**Evolution Gate:** A full propose, evaluate, approve, apply, regress, and
compensate cycle is proven for agents and skills with separated authority.

## Phase 10 — Personalization, diagnostics, security, and privacy

### Objective

Provide reversible presentation preferences and useful, redacted diagnostics
without allowing personalization or telemetry to expand authority.

### Basis

- ADR-0001 communication preferences cannot alter substantive behavior.
- ADR-0002 catalog metadata is not executable authority.
- ADR-0005 isolation and evidence rules.
- P2 validations: VAL-022 repetition, VAL-023 disable states, VAL-024 tone
  profiles, and VAL-025 communication-preference thresholds.

### Deliverables

- Session / Workspace / User preference scopes.
- Reversible communication and tone preferences.
- Stable approval, denial, failure, and uncertainty language.
- Route, agent, skill, model, evidence, approval, cost, fallback, and
  capability diagnostics.
- Correlation IDs and redacted diagnostic export.
- Secret, credential, and private-workspace-data exclusion.
- Retention, deletion, and access controls.
- Threat model for extension messages, webviews, tools, MCP, host APIs, and
  external artifacts.
- Security review criteria and incident privacy handling.

### Acceptance criteria

- Preferences never alter tools, permissions, trust, routing, model policy,
  approval, or substantive behavior.
- Users can inspect, deactivate, and narrow learned communication preferences.
- Logs explain outcomes without credentials or private workspace data.
- Catalog and diagnostic metadata cannot become executable authority.
- Diagnostic export is bounded, redacted, and attributable.
- Threats crossing extension, host, MCP, network, and filesystem boundaries have
  defined mitigations.

### Blockers and open decisions

- Preference persistence and natural-language change surface.
- Diagnostic retention and export policy.
- Threat-model review and mitigation evidence.
- P2 experiments for repetition, disable states, tone, accessibility, and
  communication-preference thresholds.

### Non-goals

- Personalized authority.
- Hidden behavioral adaptation.
- Shipping raw transcripts, secrets, or host-private state.
- Telemetry-driven routing or trust mutation.

### Gate

**Trust Gate:** Security, privacy, diagnostics, and preference-scope controls
are implemented and tested; no personalization input can expand authority.

**Disposition at `9055cf4`:** CONTRACT-ONLY PASS under the
[Phase 10 acceptance record](phase-10-acceptance.md). Strict synthetic
preferences, VAL-022-VAL-025 studies, bounded redacted diagnostics, and
the required threat-model contract is verified by `npm run phase10:verify`.
Production persistence, UI, telemetry, network, host, tool, MCP, model, and
runtime behavior remain Excluded. P044 security/privacy operation remains
draft/P2-open: owner review, retention, deletion, access, and incident controls
are unvalidated rather than asserted complete. Real-user studies also remain
P2-open.

## Phase 11 — Regression and Extension Host E2E

### Objective

Prove the integrated contracts, safety boundaries, recovery behavior, and
supported Extension Host flows with isolated, reproducible evidence.

### Current disposition

The P045-P049 fixture-only regression contract and harness are completed at
base `3ad4fb3`. The 14-scenario contract corpus, Phase 2-10 validator
integration, isolation controls, zero-cost budgets, and repeated-run evidence
pass `npm run phase11:verify`. P050 and the Regression Gate remain **P1-OPEN**:
required real host operations remain Unsupported or Excluded by the Phase 1,
4, and 5 boundaries and are classified `BLOCKED` or `EXCLUDED`, not passed.
No host emulation or mock compatibility is accepted as E2E evidence.

### Basis

- ADR-0005 regression infrastructure and evidence requirements.
- ADR validation register P1 scenarios, including VAL-011–VAL-015, and P2
  statistical/tuning questions.
- Phases 2–10 completed gates.

### Deliverables

- Contract, state-machine, persistence, catalog, routing, approval, recovery,
  model, Judge, Evolution, privacy, and security tests.
- Versioned fixtures and expected-state schemas.
- Disposable-workspace runner with fixture-only enforcement.
- Publication, real-data, secret, and silent-quota prohibition.
- Cost, quota, timeout, and concurrency limits.
- Human-readable and machine-readable evidence.
- Real Extension Host E2E matrix for every supported version.
- Statistical treatment of repeated runs and intermittent results.

Required scenarios:

- direct route and Planner split;
- preflight replan and clarification;
- `NO_RIGHT_FIT`;
- digest mismatch;
- model fallback;
- multi-specialist synthesis;
- rework and rejection;
- restart and disconnect;
- duplicate delivery;
- unknown outcome;
- cancellation;
- stale target;
- compensation success and refusal; and
- out-of-scope mutation.

### Acceptance criteria

- No mock substitutes for authoritative Copilot behavior.
- No real user data, publication, secret access, or silent external effect.
- Out-of-scope fixture mutation fails and is evidenced.
- P1 VAL-011–VAL-015 corpus, assertion, isolation, cost, and flakiness evidence
  is closed.
- All supported host versions pass their declared scenario matrix.
- Failures remain attributable to contract, host, or product behavior rather
  than hidden by a shim.

### Blockers and open decisions

- Supported-host E2E infrastructure.
- Separately authorized supported session, model, tool, cancellation,
  recovery, dispatch, publication, and authoritative-outcome operations.
- The exact supported-version P050 matrix and reviewed real-host evidence.

### Non-goals

- Production routing through a regression runner.
- Using production workspaces or secrets.
- Mock compatibility as a substitute for host evidence.
- Numeric success claims that erase intermittent outcomes.

### Gate

**Regression Gate:** P1 tests are closed and the complete real-host matrix
passes with reproducible, redacted, versioned evidence.

## Phase 12 — Packaging and distribution

### Objective

Produce a minimal, reproducible, supportable extension package whose shipped
capabilities and claims match the approved behavior.

### Basis

- Accepted implementation baseline.
- Phase 11 production regression evidence.
- Phase 10 security and privacy requirements.

### Deliverables

- Reproducible VSIX build.
- Minimal manifest permissions and activation events.
- Locked dependencies and software bill of materials.
- Version compatibility matrix.
- Signing and provenance where the distribution path supports it.
- Upgrade, downgrade, migration, and rollback process.
- Separate publication approval.
- Accurate privacy, support, compatibility, and product claims.
- Release artifact integrity and provenance evidence.

### Acceptance criteria

- The package contains no secrets or diagnostic dumps.
- Package capabilities are least privileged and match documentation.
- Released behavior matches the regression evidence and accepted ADRs.
- Upgrade and downgrade preserve or explicitly migrate state and configuration.
- Failed installation or upgrade leaves recoverable state.
- Signing/provenance limitations are documented honestly if unsupported.

### Blockers and open decisions

- Target marketplaces and signing capabilities.
- Support policy for VS Code and Copilot versions.
- State migration compatibility window.
- Release-operations policy and publication decision.

### Non-goals

- Publishing as part of the regression suite.
- Bundling unnecessary permissions or assets.
- Claiming unsupported compatibility, provenance, or security properties.

### Gate

**Distribution Gate:** A reproducible package, migration evidence, provenance,
support claims, and publication authorization are independently reviewed.

### Supported-scope disposition

At base `3fe89d8`, P051 and P053 have bounded supported-scope evidence under
the [Phase 12 acceptance record](phase-12-acceptance.md): reproducible exact
VSIX packaging, locked SBOM, manifest/payload verification, integrity and
provenance evidence, and claim reconciliation. P052 is bounded to successful
current-version install, uninstall, and reinstall evidence for VS Code
`1.151.1`; it remains **P1-OPEN** for ledger continuity, upgrade, downgrade,
migration, rollback, and failed-install recovery. Signing is unsupported and
unconfigured, and publication is not authorized.

P050 remains P1-open. Therefore the Distribution Gate remains **P1-OPEN** and
must not be marked PASS.

## Phase 13 — Production hardening

The local Phase 13 supported-scope record is tracked at acceptance base
`4c6b276` by [phase-13-acceptance.md](phase-13-acceptance.md). It does not close
P050, P052, P044, VAL-013, VAL-014, the Distribution Gate, or the Production
Gate. P054/P055 have local implementations, P056 has local load/soak evidence
only, P057 is draft/open, and P058-P061 are NOT PASS. Release remains forbidden.

### Objective

Prove safe operational behavior under failure, load, drift, corruption,
adversarial input, and partial host availability.

### Basis

- Phase 11 integrated evidence and Phase 12 packaging.
- All accepted security, privacy, operational, and authority requirements.

### Deliverables

- Startup, degraded, and recovery modes.
- Concurrency, queue, timeout, quota, and cost limits.
- Backpressure and safe overload behavior.
- Host-version drift detection and support blocking.
- State backup, integrity verification, corruption handling, and recovery.
- Load, soak, corruption, adversarial, and fault-injection testing.
- Incident, disclosure, rollback, and downgrade runbooks.
- Service objectives and compatibility/support notices.
- Redacted operational telemetry and escalation policy.

### Acceptance criteria

- Host failure cannot duplicate an external effect.
- Degradation fails closed or continues only within approved bounded behavior.
- Host drift is detected before unsupported execution.
- Backups restore without inventing outcomes or corrupting audit history.
- Rollback and downgrade are tested.
- Telemetry never silently changes routing, trust, agents, skills, models, or
  authority.
- Release evidence covers security, operations, privacy, performance, and
  support concerns.

### Blockers and open decisions

- Release-operations objectives and resource limits.
- Release-operations incident severity and support escalation.
- Telemetry retention and opt-out policy.
- Maximum supported concurrency and quota.
- Release-operations disclosure and vulnerability-response policy.

### Non-goals

- Unbounded background retries.
- Availability at the expense of authority or evidence.
- Telemetry-enforced policy.
- Recovery that overwrites a later authoritative state.

### Gate

**Production Gate:** Every readiness criterion below is evidenced, and the
release decision approves the supported production configuration.

## Final production-readiness criteria

Release is permitted only when all criteria are satisfied:

1. Governing ADRs are Approved, and @SteeveGL's bounded implementation
   authorization remains in effect unless a later ADR says otherwise.
2. The real Extension Host boundary is proven for every supported version.
3. No unsupported mock compatibility layer or private-API shim exists.
4. Aro remains a thin coordinator with no substantive agent behavior.
5. Every artifact has attributable identity, version, digest, provenance, and
   trust state.
6. Every externally effective action is exact-scope approved and
   preconditioned.
7. Restart, disconnect, and duplicate delivery cannot cause blind replay.
8. Routing, fallback, Judges, and Synthesis pass the versioned regression
   corpus.
9. Model selection and fallback are attributable, policy-compliant, and
   host-observed.
10. Evolution cannot self-certify, activate silently, or overwrite later state.
11. Personalization, diagnostics, and telemetry cannot expand authority or
    disclose protected data.
12. Real Extension Host E2E passes for all supported versions and configurations.
13. Packaging, provenance, migration, downgrade, rollback, security, privacy,
    and incident procedures have release evidence.
14. All P1 validations are closed with reproducible evidence.
15. Every open P2 risk has a recorded release decision, impact, affected
    versions, fallback, and review date.
16. Production hardening proves safe failure, recovery, resource limits, and
    host-drift handling.
17. The final artifact and documentation accurately state support boundaries
    and limitations.
