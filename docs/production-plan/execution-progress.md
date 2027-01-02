# Production plan execution progress

## Current authority boundary

The Phase 0 authorization is historical and bound to repository revision
`21020e3d02d83d999bb5e061c7438f3bea88aec1`. The Phase 2 implementation is
accepted by the separate [Phase 2 acceptance record](phase-2-acceptance.md).
Phase 3 completion is separately bounded by the
[Phase 3 acceptance record](phase-3-acceptance.md) at base revision
`1e8d4b7`.
Phase 4 local durability is recorded by the
[Phase 4 acceptance record](phase-4-acceptance.md) at base revision
`94da96c3c36eec7035bcab351794a5a43c79cc4d`.
Phase 5 is a contract-only PASS recorded by the
[Phase 5 acceptance record](phase-5-acceptance.md) at base revision `80363d5`.
Phase 6 in-memory routing, scheduling, and fallback is recorded by the
[Phase 6 acceptance record](phase-6-acceptance.md) at base revision `82246a1`.
Phase 7 model-policy, Phase 8 judging, and Phase 9 Evolution behavior are
bounded by their separate acceptance records as development-only,
contract-gate evidence; none adds a runtime authority or external operation.
No host, dispatch, planner, Judge, model, tool, MCP, skill, session, publication,
or external-effect behavior is authorized. Phase 4 authorizes only local
`DispatchReady` workspaceState persistence, Phase 5 only its non-runtime
authority contract, and Phase 6 only in-memory coordination and planning
contracts with explicit no-execution evidence.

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
  artifacts are archived under
  `evidence/phase-1/packet-2-vscode-1.151.1-copilot-0.79.0`.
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
  `evidence/phase-1/ahp-observation-vscode-1.151.1/AHP-01-observation.json`.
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
- **Subsequent authority:** The later
  [Phase 2 acceptance record](phase-2-acceptance.md) accepts only the bounded
  P009-P012 contract implementation and does not change Phase 1's host-operation
  exclusions.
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

## Current repository boundary

| Disposition | Scope |
| --- | --- |
| Implemented historical evidence | Existing Phase 1 host evidence. |
| Phase 2 accepted | P009-P012 strict contracts and fixtures under the exact-scope acceptance record; final independent audit complete. |
| Gated | Every remaining Phase 2–13 capability remains governed by the [production plan](production-plan.md), its named gates, dependencies, owners, and the Approved ADRs. |

There is deliberately no executable capability registry or hidden gate
introspection command. The production plan remains the non-runtime source for
future gate information; absent capabilities fail closed because no adapter,
service, command, mock, fallback, or alternate path exists.

The future gate sequence and its required evidence remain:

| Phase | Gate | Current disposition |
| --- | --- | --- |
| 2 | Control-plane Gate | PASS under the Phase 2 acceptance record: strict contracts, ownership, versions, Preflight consumers, and DispatchReady-only runtime evidence pass `npm run phase2:verify`. |
| 3 | Catalog Integrity Gate | PASS under the Phase 3 acceptance record: strict in-memory artifact identity, trust, signatures, invalidation, reconciliation, inspection, and redacted export pass `npm run phase3:verify`. |
| 4 | Durability Gate | PASS under the Phase 4 acceptance record: strict local workspaceState durability, integrity, duplicate/stale/corruption handling, Phase 3 compatibility, and excluded no-replay host recovery pass `npm run phase4:verify`. |
| 5 | Authority Boundary Gate | PASS for the fail-closed `test/gates` authority contract only. Real session construction, selection/effective/permission observation, approval persistence, tool/MCP/skill/model execution, compensation, cost/behavior, Skills-over-MCP, and side effects remain Excluded pending exact future approval. |
| 6 | Routing Gate | PASS under the Phase 6 acceptance record: conservative eligibility, deterministic specialist-plan-gated scheduling, exhaustive bounded fallback, visible gaps, and no execution pass `npm run phase6:verify`. |
| 7 | Model Policy Gate | CONTRACT-ONLY PASS at base `1ebcf59`: strict synthetic policy, precedence, fallback, evidence, weighting, learned-policy, and independent-review gates pass `npm run phase7:verify`; host observation, selection, execution, real evidence, and policy mutation remain Excluded. |
| 8 | Quality Gate | CONTRACT-ONLY PASS under the Phase 8 acceptance record: deterministic supplied-artifact Preflight/Quality evaluation, recovery, Synthesis, disagreement, Phase 7 independence degradation, and experimental calibration pass `npm run phase8:verify`; all model, host, runtime, route, approval, mutation, dispatch, publication, and production-evidence behavior remains Excluded. |
| 9 | Evolution Gate | CONTRACT-ONLY PASS under the Phase 9 acceptance record: append-only thresholds, digest-bound proposals, synthetic role labels, exact simulation, regression, guarded compensation, and retention gates pass `npm run phase9:verify`; all catalog, artifact, activation, host, model, tool, session, network, publication, runtime, and policy effects remain Excluded, and VAL-019/020/021 remain synthetic P2-open. |
| 10 | Trust Gate | CONTRACT-ONLY PASS at base `9055cf4`: reversible presentation-only preference, VAL-022-025 synthetic-study, bounded local redacted diagnostic, and threat/privacy contracts pass `npm run phase10:verify`; persistence, UI, telemetry, network, host/tool/MCP/model/runtime behavior, real-user validation, and retention policy remain Excluded or P2-open. |
| 11 | Regression Gate | Fixture-only contract/harness completed under the Phase 11 acceptance record: Phase 2-10 validators, 14 semantic scenarios, isolation, zero-cost budgets, and repeated-run statistics pass `npm run phase11:verify`; the complete real-host P050 matrix remains P1-OPEN and all unsupported host operations are BLOCKED or EXCLUDED, never passed. |
| 12 | Distribution Gate | P051 and P053 are supported-scope complete under the Phase 12 acceptance record; P052 remains P1-OPEN with only VS Code 1.151.1 current-version install/uninstall/reinstall evidenced, signing unsupported, and publication forbidden. P050 keeps the Distribution Gate P1-OPEN. |
| 13 | Production Hardening Gate | Degraded runtime, drift/integrity/recovery, and operational readiness remain gated. |

## P009 - Define versioned control-plane schemas

- **Status:** PASS under the
  [Phase 2 acceptance record](phase-2-acceptance.md).
- **Evidence:** [P009/P010/P012/P017a canonical slice](p009-contracts.md)
  and `test/fixtures/phase-2-gate.json` cover DomainCatalog, code catalog,
  Request, Task, Dependency, SpecialistPlan, Route, Approval, Evidence,
  Outcome, JudgeResult, Completion, transitions, and the fixture-only dry run.
- **Boundary:** Aro owns preparation and routing only through `DispatchReady`.
  It does not dispatch, persist, run a planner/Judge, or access a host.

## P010 - Enforce owned state transitions

- **Status:** PASS under the
  [Phase 2 acceptance record](phase-2-acceptance.md).
- **Evidence:** Every Aro, Planner, Human, Specialist, Copilot, Judges, and
  Synthesis transition has one owner and accepted predecessor in the Phase 2
  fixture. Runtime reduction still permits only `Prepared -> Proposed ->
  Approved -> DispatchReady`.

## P011 - Define contract migration policy

- **Status:** PASS under the
  [Phase 2 acceptance record](phase-2-acceptance.md).
- **Evidence:** [P011 policy](p011-contract-migration.md) retains all current
  contracts at v1; unknown generations return `VERSION_MISMATCH`, and no
  migration engine or compatibility shim exists.

## P012 - Define the Preflight outcome contract

- **Status:** PASS under the
  [Phase 2 acceptance record](phase-2-acceptance.md).
- **Evidence:** The [consolidated Phase 2 record](p009-contracts.md) and gate
  fixture contain every one of the five outcomes for routing, Judge, recovery,
  and Synthesis consumers. The matrix is declarative; no consumer runtime exists.

## P013 - Implement artifact identity records

- **Status:** Implemented as a strict in-memory v1 catalog policy.
- **Evidence:** [P013 record](p013-artifact-identities.md), TypeScript runtime,
  schema, and Phase 3 fixture cover all five artifact kinds, provenance, trust,
  review, compatibility, and signature metadata.
- **Boundary:** The catalog is not discovery, host registry replacement,
  persistence, activation, or capability granting.

## P014 - Enforce digest-change invalidation

- **Status:** Implemented as in-memory exact-identity policy.
- **Evidence:** [P014 record](p014-digest-invalidation.md) and tests prove that
  changed identities are pending review, old identities remain historical, and
  tracked in-flight references receive reconciliation events.
- **Validation:** Duplicate delivery is idempotent; conflicts and historical
  activation fail closed.

## P015 - Validate signature-verification formats

- **Status:** Exact-version unsupported boundary is preserved and enforced.
- **Evidence:** [P015 signature-boundary evidence](p015-signature-boundary.md)
  records per-artifact verification as Unsupported for VS Code 1.151.1/AHP
  1.0.0 and the narrow Marketplace package-install exception.
- **Residual:** VAL-017 signed/tampered/unsigned operational proof remains open;
  `verified` must never be inferred from this boundary evidence.

## P016 - Add catalog inspection and export

- **Status:** Implemented as deterministic read-only inspection and redacted
  in-memory export.
- **Evidence:** [P016 record](p016-catalog-inspection.md), strict export schema,
  and tests enforce the allowlist and absence of raw source identifiers,
  reviewer metadata, definitions, and private paths.

## P017a - Add the pure Request and Task lifecycle calculation

- **Status:** PASS for the bounded in-memory calculation; Phase 4 now persists
  only the approved `DispatchReady` snapshot from that calculation.
- **Evidence:** [The consolidated P009/P010/P012/P017a record](p009-contracts.md)
  ends at `DispatchReady` and excludes dispatch, terminal execution, external
  references, persistence, and recovery.

## P017 - Implement the durable lifecycle ledger

- **Status:** Implemented as strict v1 local workspaceState durability.
- **Evidence:** `src/durable-lifecycle-ledger.ts`,
  `schema/control-plane/durable-lifecycle.v1.schema.json`, Phase 4 fixtures,
  tests, verifier, and the real `aro.controlPlane.dryRun` integration.
- **Boundary:** The ledger stores only the current `DispatchReady` calculation,
  exact approval/route identity, attempt metadata, local lifecycle history,
  sequence/checksum integrity, and no external effects. It has no host-private
  state, operation, terminal state, or migration.
- **Validation:** Restart reconstruction, exact duplicate no-op, stale attempt,
  idempotency conflict, corruption, unknown version, strict schema, and
  host-private rejection are exercised without host operations.

## P018 - Close ambiguity-safe host recovery

- **Status:** `Excluded` under the Phase 1 boundary; no host recovery runtime
  is implemented.
- **Evidence:** `test/fixtures/phase-4-gate.json` and Phase 4 gate tests model
  missing correlation, missing authoritative evidence, cancellation,
  disconnect, and host recovery.
- **Disposition:** Each case remains `outcome unknown`, has replay prohibited,
  and cannot be converted into completion, retry-safe, cancellation, rollback,
  or authoritative outcome. The local ledger performs no operation
  reconciliation and never replays externally effective work.

## P019-P023 - Phase 5 authority boundary contract

- **Status:** Contract-only PASS under the
  [Phase 5 acceptance record](phase-5-acceptance.md).
- **Evidence:** `test/gates/control-plane-phase5-gate.ts`,
  `test/fixtures/phase-5-gate.json`,
  `schema/control-plane/authority-gate.v1.schema.json`, focused tests, and
  `npm run phase5:verify`.
- **Policy:** requested, available, selected, effective, and permission are
  separate for every capability kind; declarations/inventory never promote
  selection; exact approval binds target kind/id, digest, operation, effect,
  scope, preconditions, and expiry; stale state and host denial fail closed.
- **Compensation:** A separate exact approval and scope is required and cannot
  imply rollback.
- **Skills:** Skills grant no MCP, tool, or authority.
- **Excluded:** Session construction/control, selected/effective/permission
  observation, tool/MCP/skill/model execution, external effects, cost/behavior
  measurement, and the complete Skills-over-MCP lifecycle remain `Excluded`.
- **Boundary:** Contract-valid is never execution-authorized. All excluded real
  behavior requires exact future authorization and a separately passing gate.

## P024-P026 - Phase 6 routing, planning, and fallback

- **Status:** Implemented and PASS under the
  [Phase 6 acceptance record](phase-6-acceptance.md).
- **Evidence:** `src/routing-planner.ts`, the `aro.controlPlane.dryRun`
  integration, strict Phase 6 schema/fixture/gate, focused tests, and
  `npm run phase6:verify`.
- **P024:** direct routes require one clear task/domain/specialist/output,
  complete skill fit, the minimum role, no dependencies, and no unapproved
  external effect; all ambiguity produces Planning.
- **P025:** a deterministic dependency scheduler emits plan-before-execution
  entries only after accepting correlated specialist plans, and never
  performs execution.
- **P026:** all five recovery signals are bounded; fallback stays at or below
  the authorized role, is selected least-privileged-first, and records visible
  missing-agent/missing-skill prevention evidence.
- **Durability:** only the unchanged Phase 4 `DispatchReady` snapshot is
  persisted. Planning, schedules, transitions, and capability gaps remain
  in-memory and are excluded from the durable ledger.
- **Excluded:** host/session/model/tool/MCP/skill execution, dispatch,
  substantive reasoning, terminal state, replay, and external effects remain
  unavailable.

## P027-P032 - Phase 7 model policy contracts

- **Status:** Contract-only implementation PASS under the
  [Phase 7 acceptance record](phase-7-acceptance.md), pending the parent
  independent audit.
- **Evidence:** `test/gates/control-plane-phase7-gate.ts`,
  `test/fixtures/phase-7-gate.json`,
  `schema/control-plane/model-policy-gate.v1.schema.json`, focused tests, and
  `npm run phase7:verify`.
- **P027:** deterministic hard global → task → Workspace → User →
  learned/default → Copilot fallback precedence is verified; no lower scope can
  override a hard-global block, and host-observed availability defeats
  declarations.
- **P028:** evidence records require provenance, comparable version inputs,
  freshness, refresh triggers, and revocation; stale or revoked evidence is not
  accepted.
- **P029:** requested, contract-resolved, and actual identities are separate;
  deterministic fallback reasons are fixture-verified and actual remains
  unobserved. No host call or model selection occurs.
- **P030:** synthetic weighting retains eligibility gates, and unknown quality
  cannot be labeled best. No cost, latency, or quality measurement is claimed.
- **P031:** the 10-comparable-task / 70% / zero-critical / 30-confidence
  candidate thresholds remain unvalidated and disabled.
- **P032:** if no independently eligible, available model family exists, the
  review contract fails closed without claiming an independent review.
- **Excluded:** real host availability, selection, actual identity, execution,
  measured evidence, policy activation/mutation, and all external effects.

## P033-P036 - Phase 8 judging and synthesis contracts

- **Status:** Contract-only implementation PASS under the
  [Phase 8 acceptance record](phase-8-acceptance.md).
- **Evidence:** `test/gates/control-plane-phase8-gate.ts`,
  `test/fixtures/phase-8-gate.json`,
  `schema/control-plane/judging-gate.v1.schema.json`, focused tests, and
  `npm run phase8:verify`.
- **P033:** supplied structured artifacts receive deterministic Preflight or
  Quality results across five 0-4 criteria and all four output templates;
  critical scope, permission, or safety failure overrides the scores.
- **P034:** rework preserves the original specialist; rejection invalidates
  the attempt; only independently accepted specialist outputs are synthesized,
  never substantively by Aro; the final review contract is represented but
  remains unperformed/rejected when Phase 7 independence fails closed.
- **P035:** all stable outcomes are fixture-checked, disagreements retain the
  safer result and mark consequential unresolved cases for escalation, and the
  Phase 7 review-independence contract degrades/fails closed without claiming a
  review.
- **P036:** calibration is compared only with a synthetic human baseline and
  is explicitly experimental, unvalidated, inactive, and P2-open.
- **Excluded:** Judge/model/host/extension calls, selection, dispatch,
  routing, approval, policy activation, artifact mutation, publication, and
  all production or real-human calibration evidence. VAL-008, VAL-018, and
  VAL-026 remain open for production evidence.

## P037-P040 - Phase 9 controlled Evolution contracts

- **Status:** Contract-only implementation PASS under the
  [Phase 9 acceptance record](phase-9-acceptance.md).
- **Evidence:** `test/gates/control-plane-phase9-gate.ts`,
  `test/fixtures/phase-9-gate.json`,
  `schema/control-plane/evolution-gate.v1.schema.json`, focused tests, and
  `npm run phase9:verify`.
- **P037:** capability gaps are attributable and append-only, with three
  comparable skill failures and five comparable agent gaps; one explicit agent
  permission/model/tool/trust/context boundary gap is separately recognized.
- **P038:** versioned proposals reuse Phase 3 digest-bound artifact identity,
  bind the proposal and exact approved operation by digest, and reject a
  proposer/evaluator/human-approver role collision.
- **P039:** Phase 8-approved quality evidence feeds simulated skill and agent
  cycles with immutable pre/post identities, before/after regression, exact
  simulated application, and a guarded inverse that refuses a later current
  state.
- **P040:** confidence, role separation, and learning-class retention are
  bounded synthetic studies with immutable audit history and no silent expiry;
  none can activate policy.
- **Excluded:** all real or synthetic catalog/repository/artifact mutation,
  activation, human approval persistence, host/model/tool/session/network/
  publication/runtime effects, and production Evolution authority. VAL-019,
  VAL-020, and VAL-021 remain synthetic and P2-open.

## P045-P050 - Phase 11 fixture-only regression and excluded host matrix

- **Status:** P045-P049 contract/harness completed under the
  [Phase 11 acceptance record](phase-11-acceptance.md); Regression Gate remains
  P1-open for P050.
- **Evidence:** `test/gates/control-plane-phase11-gate.ts`,
  `test/fixtures/phase-11-gate.json`, strict regression/evidence schemas,
  `scripts/regression/run-fixture-regression.mjs`, focused tests, and
  `npm run phase11:verify`.
- **P045:** a disposable fixture-copy runner executes the existing
  Phase 2-10 validators sequentially with hard timeout, concurrency, run,
  and synthetic zero-cost/zero-quota limits; process sandboxing remains
  P1-open.
- **P046:** all 14 required scenarios use versioned fixtures, structured
  path/value assertions, and explicit forbidden outcomes rather than
  whole-text matching.
- **P047:** network, publication, secrets, real data, quota, real-host
  dispatch, out-of-scope mutation, and external effects are represented as
  blocked boundaries; actual process-level denial remains P1-open.
- **P048:** all synthetic benchmark budget counters remain zero, but real
  pre-run disclosure, selected limits, accounting, and excess cancellation are
  not claimed. VAL-014 remains P1-open.
- **P049:** three repeated runs preserve individual verdicts and report pass
  rates, verdict variance, intermittent status, and latency/cost
  distributions.
- **P050:** the complete real-host matrix is not run or passed. Exact host
  operations unsupported or excluded by Phases 1/4/5 are classified only as
  BLOCKED or EXCLUDED, and the production Regression Gate remains
  P1-OPEN.

## P051-P053 - Phase 12 bounded package and claim evidence

- **Status:** P051 and P053 are supported-scope complete under the
  [Phase 12 acceptance record](phase-12-acceptance.md). P052 and the
  Distribution Gate remain P1-open because P050 and the unsupported package
  state transitions are not closed.
- **Evidence:** `npm run phase12:verify`, strict distribution/evidence schemas,
  `scripts/phase12/`, the Phase 12 fixture and focused tests, and tracked
  artifacts under `evidence/phase-12/`.
- **P051:** two `@vscode/vsce@4.1.1` builds are byte-identical under a fixed
  source date. The exact nine-file runtime allowlist, command-only activation,
  absent permissions/authority fields, zero runtime npm dependencies,
  `package-lock.json` hash, normalized CycloneDX SBOM, artifact SHA-256, and
  unsupported/unconfigured signing state are verified.
- **P052:** isolated official VS Code 1.151.1 current-version installation,
  uninstall, and same-version reinstallation pass. Upgrade, downgrade,
  migration, rollback, failed-install recovery, and uninstall/reinstall ledger
  continuity are NOT_EVIDENCED and remain P1-open.
- **P053:** compatibility is limited to the exact observed VS Code current
  installation; support, privacy, security, and provenance claims are
  explicitly limited. Unsigned status and forbidden publication are recorded
  without broader release claims.
- **Distribution Gate:** remains **P1-OPEN** while P050, P052 residual package
  state evidence, broader trust controls, and separate publication
  authorization remain incomplete.

## P054-P061 - Phase 13 local hardening and open Production Gate

- **Status:** local supported scope is recorded under the
  [Phase 13 acceptance record](phase-13-acceptance.md) at base `4c6b276`;
  P1/P2 and release remain open, and the Production Gate is forbidden.
- **P054/P055:** exact-host startup blocking, a bounded one-concurrency/four-
  queue local gate, zero quota/cost/retries, and checksum-bound non-overwriting
  ledger backup/restore are implemented. Fault, timeout, drift, corruption, and
  adversarial tests pass locally.
- **P056:** local load/soak tests pass. Rollback and downgrade remain
  `NOT_EVIDENCED`; local tests do not close P050 or P052.
- **P057:** incident, disclosure, vulnerability, escalation, support,
  objectives, rollback, and downgrade runbooks are draft/open.
- **P058-P061:** P1 and P2 evidence audits, production configuration, and
  release readiness are `NOT PASS`. P050, P052, P044 operational evidence,
  VAL-013, VAL-014, and the Distribution Gate remain open. Production telemetry
  is not implemented and publication is forbidden.

## Portable Phase 1 evidence

Closure verification uses the sanitized archive tracked under `evidence/phase-1/`
and canonical repository-relative artifact URI references. It no longer depends
on ignored local output. `npm run test:host` still regenerates host evidence
under `test-results/` and verifies that fresh output; this reproduction path
remains separately pinned to the approved no-operation boundary. ADR-0006's
approved capture-time validation text remains immutable and historical;
current closure and reproduction commands use the archived paths recorded here
and by the final matrix.
