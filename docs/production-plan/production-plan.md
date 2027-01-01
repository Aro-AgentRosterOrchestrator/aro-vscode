# Aro VS Code — Production Plan

## Status and authority warning

> **Warning:** This plan is an execution aid, not implementation authority.
> ADR-0001 through ADR-0005 are marked **Approved** in their files, while this
> plan has not recorded named human decision owners or approvers accepting
> them for production implementation. The thinktanks remain **Exploring**.
> Named human acceptance, the supported host range, and the scoped
> implementation charter remain unresolved.

Documentation, bounded spikes, and validation work may proceed. Full
production implementation is blocked until Phase 0 assigns named human
decision owners and accepts, revises, or supersedes the governing decisions.
Where this plan and an accepted future ADR conflict, the accepted ADR governs.
Where host evidence disproves an assumption, stop and update the governing
decision rather than preserving a compatibility shim.

This is the full 14-phase plan. Phase 0 is an authority gate; Phase 13 is the
release-hardening gate. Phases may overlap only when their dependency gates
remain satisfied.

## Requirement classification

| Class | Meaning | Production treatment |
| --- | --- | --- |
| **Authority** | Defines who may decide, approve, execute, or claim truth. | Mandatory; cannot be weakened without human supersession of the governing decision. |
| **P0** | Dangerous before implementation if unresolved. | Must close before implementation of the affected surface. Phase 0 authority blockers are tracked below; they prevent production implementation even though the validation register lists no P0 items. |
| **P1** | Required for the first usable or production-safe slice, but can be resolved with bounded implementation evidence. | Must be proven and closed before production release. |
| **P2** | Evidence, tuning, host-evolution, or optional-policy work. | May remain open during implementation, but release requires closure or explicit owner acceptance and a recorded risk. |
| **Gate** | Executable evidence or approval required to enter the next phase. | Cannot be replaced by review of code or documentation alone. |
| **Non-goal** | Deliberately excluded behavior. | Must not be implemented by an alternate or compatibility path without a new approved decision. |

The current source hierarchy is:

1. accepted ADRs, once owners accept them;
2. documented human approvals and policy;
3. observed, version-pinned Copilot and VS Code host behavior;
4. executable regression evidence; and
5. exploratory thinktank proposals.

ADR status labels and exploratory material alone do not authorize production
implementation.

## Dependency map

```mermaid
flowchart TD
    P0["Phase 0: Authority"]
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
| Supported Copilot APIs for agent, tool, model, and session state | 1 | Produce a version-pinned compatibility table and executable observations. |
| Ambiguous outcomes after disconnect or restart | 4 | Reproduce restart/disconnect cases and preserve `outcome unknown` without blind replay. |
| Trusted model evidence and refresh rules | 7 | Define evidence provenance, freshness, and comparable refresh inputs. |
| Requested-model fallback behavior | 7 | Prove deterministic requested-to-resolved fallback using host observations. |
| Review-model independence | 7 and 8 | Prove independent review selection or explicitly fail closed. |
| Initial regression corpus and structured assertions | 11 | Version fixtures, expected-state schemas, and machine-readable assertions. |
| Fixture-only isolation | 11 | Prove that out-of-scope mutation, publication, secrets, and silent quota use are blocked. |

Every P1 item must have a reproducible evidence artifact linked to a product
decision. A code review, unit test alone, or document assertion is insufficient
for behavior dependent on the Extension Host.

### P2 — gather evidence and make an owner decision

P2 items may progress in parallel, but none may silently alter an active
authority boundary. At release:

- a P2 item is closed with evidence, or
- a named owner accepts the residual risk, affected versions, review date, and
  fallback behavior.

The planned P2 ownership is:

| P2 topic | Owning phase |
| --- | --- |
| Skills-over-MCP native support | 1 and 5 |
| Signature-verification formats | 3 |
| Narrow tool/MCP token and latency impact | 5 |
| Model weighting and learned-profile thresholds | 7 |
| Judge calibration value | 8 |
| Benchmark cost limits and statistical flakiness representation | 11 |
| Personality frequency, tone controls, and disable states | 10 |

## Phase 0 — Authority baseline

### Objective

Establish a human-owned, traceable implementation baseline before production
code is built.

### Basis

- ADR-0001 through ADR-0005 are marked Approved in their files, but no named
  human decision owners or approvers have accepted them for production
  implementation in the plan.
- Thinktank material and the implementation-readiness triage are exploratory.
- The ADR validation register has no unresolved P0 items.
- The ADR files' Approved labels do not identify a human approver or evidence
  production acceptance. The validation register conflicts with the plan's
  P1/P2 classification for VAL-004, VAL-009, VAL-010, VAL-014, and VAL-015.

### Deliverables

- Assign a named decision owner to each governing decision.
- Accept, revise, or supersede ADR-0001 through ADR-0005.
- Resolve or explicitly classify all open validation questions as P1 or P2.
- Trace each production requirement to accepted authority or an executable
  validation item.
- Publish a scoped Extension Host implementation charter covering supported
  VS Code and Copilot versions, least authority, and non-goals.
- Record release, security, privacy, operations, and support approvers.

### Acceptance criteria

- Every governing decision has a named human owner and Accepted/Rejected/
  Superseded disposition.
- No P0 item remains unowned or unresolved.
- The approved charter identifies boundaries, evidence expectations, and the
  stop conditions for unsupported host behavior.
- Requirement and validation records are bidirectionally traceable.

### Blockers and open decisions

- Named human owners and approvers for the governing decisions and release
  roles.
- Human dispositions for ADR-0001 through ADR-0005 and reconciliation of
  their recorded Approved status with the plan.
- Release scope and initial supported VS Code/Copilot version range.
- A scoped Extension Host implementation charter.
- Consistent P1/P2 classification of the open validation questions.
- Bidirectional production-requirement traceability to accepted authority or
  executable validation.

### Non-goals

- Implementing product behavior while the Phase 0 Authority Gate remains
  open.
- Treating silence or prior planning discussion as approval.
- Starting architecture decisions from an implementation convenience.

### Gate

**Authority Gate:** Named owners accept the implementation baseline and
authorize only the bounded Phase 1 spike.

## Phase 1 — Copilot Extension Host spike

### Objective

Prove the actual supported VS Code and Copilot Extension Host boundary.

### Basis

- ADR-0001: Copilot owns session, model, tool, permission, cancellation, and
  execution state.
- ADR-0002: runtime host observations override catalog declarations.
- ADR-0005: unsupported behavior is a blocker or documented gap, never a mock.
- P1 validation: supported API boundary.
- P2 validation: Skills-over-MCP native support.

### Deliverables

- Version-pinned Extension Host and Copilot integration.
- Agent, tool, MCP, skill, model, and session discovery.
- Effective permission and selected-tool observation.
- Session creation and durable correlation.
- Requested, resolved, and actual model observation.
- Cancellation, timeout, restart, disconnect, and reconciliation probes.
- Raw evidence plus a Supported / Unknown / Unsupported compatibility matrix.
- A stop-the-line report for any behavior requiring an emulation or private API.

### Acceptance criteria

- The probe runs inside the real Extension Host.
- Copilot is proven authoritative for sessions, models, tools, permissions,
  cancellation, and execution.
- Unsupported or unknown behavior remains blocked or unknown rather than
  emulated.
- Missing completion evidence remains `outcome unknown`.
- The supported boundary is reproducible for every declared host version.

### Blockers and open decisions

- Supported API coverage for all required observations.
- Copilot version and VS Code version selection.
- Whether effective tools and selected MCP tools are observable.
- Live-session mutability limits.
- P2 evidence for native Skills-over-MCP support.

### Non-goals

- Product UI.
- Standalone SDK-only proof.
- A mock host, `vscode.lm` shim, or private-API adapter.
- Chat command-marker integration.

### Gate

**Host Boundary Gate:** The selected versions have an executable, documented
supported boundary, with all unsupported assumptions removed or explicitly
blocked.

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

- Final task and route schema details based on Phase 1 observations.
- Persistence technology and migration strategy.
- Ownership of schema evolution.

### Non-goals

- End-user features or dispatch UI.
- Reimplementing Copilot state.
- Embedding agent intelligence in the coordinator.

### Gate

**Control-plane Gate:** Contract fixtures prove every lifecycle transition is
versioned, attributable, and owned by the intended component.

## Phase 3 — Catalog and artifact integrity

### Objective

Maintain attributable, digest-bound catalog identities and prevent unreviewed
or changed artifacts from activating.

### Basis

- ADR-0002 artifact identity, provenance, trust, and review rules.
- P2 validation: supported signature-verification formats.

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

- Catalog storage and invalidation mechanics.
- Artifact signature formats supported by the target host.
- Trust-policy ownership and external provenance sources.

### Non-goals

- Replacing the Copilot registry.
- Scraping or inferring a host fact that is explicitly observable as unknown.
- Signature verification through an unsupported custom subsystem.

### Gate

**Catalog Integrity Gate:** Changing any protected identity blocks new use and
produces the required review and reconciliation events.

## Phase 4 — Durable Request and Task lifecycle

### Objective

Make coordination recoverable across process restarts, disconnects, duplicate
delivery, and ambiguous outcomes without inventing execution truth.

### Basis

- ADR-0001 no-blind-replay, Copilot authority, and lifecycle rules.
- ADR-0005 requirement for reproducible execution evidence.
- P1 validation: ambiguous outcomes after restart.

### Deliverables

- Durable control-plane ledger.
- Idempotency keys, attempt identities, and attempt history.
- Prepared, proposed, approved, dispatched, executing, completed, failed,
  cancelled, stale, and `outcome unknown` states.
- Copilot session and execution references without private host-state copies.
- Append-only audit history and state migration.
- Restart, crash, disconnect, duplicate, and reconciliation logic.
- No-blind-replay checks for externally effective operations.

### Acceptance criteria

- Duplicate delivery cannot duplicate an external effect.
- Restart cannot manufacture completion.
- Missing authoritative evidence remains `outcome unknown`.
- Cancellation does not imply rollback.
- Recovery preserves exact approval scope and target identity.
- State transitions remain traceable after migration.

### Blockers and open decisions

- Host-observable reconciliation identifiers and outcome semantics.
- Recovery behavior for unavailable correlation.
- Durable storage retention and backup policy.

### Non-goals

- Replaying Copilot commands optimistically.
- Pretending local control-plane state is execution truth.
- Automatic rollback of arbitrary external effects.

### Gate

**Durability Gate:** Restart and disconnect scenarios prove idempotence and
cannot convert an unknown outcome into a completed or retry-safe claim.

## Phase 5 — Tools, MCP, session, and approval boundaries

### Objective

Construct least-privileged sessions and bind approval to exact, current,
side-effective scope.

### Basis

- ADR-0001 preparation, proposal, approval, and dispatch separation.
- ADR-0002 minimum compatible tool/MCP/skill/model selection.
- P2 validation: native Skills-over-MCP support and narrow-set token/latency
  impact.

### Deliverables

- Minimum-authority session construction.
- Explicit agent, tool, MCP, skill, and model selections.
- Effective-tool and permission observation.
- Approval classes for bounded read-only automation, task approval, side
  effects, and publication/installation.
- Exact target, digest, operation, scope, preconditions, and expiry.
- Stale-target and changed-digest detection.
- Host-denial handling and separate guarded compensation.
- Telemetry for tool-scope cost without authority changes.

### Acceptance criteria

- Prompt instructions never substitute for tool removal.
- Approval cannot be reused for a different target, digest, operation, scope,
  or effect.
- Routing and Judge success never grants approval.
- Host denial fails closed.
- Compensation requires its own scope, preconditions, and authority.
- Session construction uses only host-supported capability behavior.

### Blockers and open decisions

- Effective selected-MCP-tool observation.
- Approval persistence and renewal policy.
- P2 native Skills-over-MCP evidence.
- P2 cost/latency value of narrow selections.

### Non-goals

- Approval by route confidence.
- Broad reusable administrative consent.
- A prompt-enforced permission layer.
- Skills as a permission-grant mechanism.

### Gate

**Authority Boundary Gate:** Every tool and side effect is proven to be
available, scoped, approved, and current at dispatch time.

## Phase 6 — Routing, planning, and fallback

### Objective

Route conservatively, use Planning for ambiguity, and preserve least privilege
through all fallback and recovery paths.

### Basis

- ADR-0001 direct-routing eligibility, planning handoff, and recovery
  transitions.
- ADR-0002 domain, agent, skill, and trust classification.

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

### Blockers and open decisions

- Eligibility thresholds and cost accounting for direct routing.
- Replan and reroute attempt limits.
- User interruption policy for material recovery risk or cost.

### Non-goals

- A coordinator that performs planner reasoning.
- Bare refusal for `NO_RIGHT_FIT`.
- Silent fallback to a more privileged agent or tool set.

### Gate

**Routing Gate:** The scenario matrix proves deterministic, bounded, and
least-privileged routing and fallback across every required transition.

## Phase 7 — Model policy and evidence

### Objective

Select models from observed compatibility, availability, policy, and evidence
without claiming unsupported quality or mutating policy silently.

### Basis

- ADR-0004 policy precedence and model eligibility.
- ADR-0001 Copilot authority over resolved model state.
- P1 validations: evidence refresh, requested-model fallback, and review-model
  independence.
- P2 validations: weighting and learned-profile thresholds.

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
- P2 weighting and learned-profile sample/confidence thresholds.

### Non-goals

- A single permanently “best” model.
- Silent online model-policy learning.
- Treating declarations or silence as availability or quality evidence.

### Gate

**Model Policy Gate:** Every model decision is host-compatible, reproducible,
policy-compliant, and attributable with deterministic fallback.

## Phase 8 — Judges and Synthesis

### Objective

Separate execution truth from read-only quality evaluation and combine
accepted multi-specialist results without giving Aro substantive authority.

### Basis

- ADR-0003 judge criteria, critical-failure override, and evidence levels.
- ADR-0001 specialist, Judge, and Synthesis ownership.
- P1 validation: review-model independence.
- P2 validation: judge-calibration value.

### Deliverables

- Read-only Preflight Judge and Quality Judge.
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
- P2 validation: personality frequency, tone, and disable states.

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
  owners and mitigations.

### Blockers and open decisions

- Preference persistence and natural-language change surface.
- Diagnostic retention and export policy.
- Threat-model acceptance by security and privacy owners.
- P2 tone, repetition, accessibility, and disable-state experiments.

### Non-goals

- Personalized authority.
- Hidden behavioral adaptation.
- Shipping raw transcripts, secrets, or host-private state.
- Telemetry-driven routing or trust mutation.

### Gate

**Trust Gate:** Security, privacy, diagnostics, and preference-scope controls
are approved and tested; no personalization input can expand authority.

## Phase 11 — Regression and Extension Host E2E

### Objective

Prove the integrated contracts, safety boundaries, recovery behavior, and
supported Extension Host flows with isolated, reproducible evidence.

### Basis

- ADR-0005 regression infrastructure and evidence requirements.
- ADR validation register P1 scenarios and P2 statistical/tuning questions.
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
- P1 corpus, assertion schema, and isolation decisions are closed.
- All supported host versions pass their declared scenario matrix.
- Failures remain attributable to contract, host, or product behavior rather
  than hidden by a shim.

### Blockers and open decisions

- Initial regression-corpus scope and structured assertion schema.
- Stable fixtures and semantic-assertion boundary.
- Supported-host E2E infrastructure.
- P2 benchmark cost limits and statistical flakiness representation.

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
- Release owner and publication approval.

### Non-goals

- Publishing as part of the regression suite.
- Bundling unnecessary permissions or assets.
- Claiming unsupported compatibility, provenance, or security properties.

### Gate

**Distribution Gate:** A reproducible package, migration evidence, provenance,
support claims, and publication authorization are independently approved.

## Phase 13 — Production hardening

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
- Redacted operational telemetry and escalation ownership.

### Acceptance criteria

- Host failure cannot duplicate an external effect.
- Degradation fails closed or continues only within approved bounded behavior.
- Host drift is detected before unsupported execution.
- Backups restore without inventing outcomes or corrupting audit history.
- Rollback and downgrade are tested.
- Telemetry never silently changes routing, trust, agents, skills, models, or
  authority.
- Security, operations, privacy, performance, and support owners approve
  release.

### Blockers and open decisions

- Production SLO and resource limits.
- Incident severity and support escalation.
- Telemetry retention and opt-out policy.
- Maximum supported concurrency and quota.
- Disclosure and vulnerability-response ownership.

### Non-goals

- Unbounded background retries.
- Availability at the expense of authority or evidence.
- Telemetry-enforced policy.
- Recovery that overwrites a later authoritative state.

### Gate

**Production Gate:** Every readiness criterion below is evidenced and all named
release owners approve the supported production configuration.

## Final production-readiness criteria

Release is permitted only when all criteria are satisfied:

1. Governing ADRs are accepted by named human owners.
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
    and incident procedures are approved.
14. All P1 validations are closed with reproducible evidence.
15. Every open P2 risk has explicit owner acceptance, impact, fallback, and
    review date.
16. Production hardening proves safe failure, recovery, resource limits, and
    host-drift handling.
17. The final artifact and documentation accurately state support boundaries
    and limitations.

