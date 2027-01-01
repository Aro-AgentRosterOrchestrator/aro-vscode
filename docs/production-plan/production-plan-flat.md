# Aro VS Code — Flat Production Plan

> **Status:** Execution aid only. ADR-0001–ADR-0005 approval is complete, and
> @SteeveGL authorizes bounded implementation within those decisions unless a
> later ADR says otherwise. Pin VS Code and Copilot versions per spike,
> validation run, package, or release; version pinning is evidence, not a global
> authoring blocker. Observed, version-pinned host evidence overrides
> assumptions.

**Release policy:** Close every **P1 blocker** with reproducible evidence.
Close every **P2 release-risk item** with evidence or record a release decision
covering affected versions, impact, fallback, and review date.
P1 is **VAL-001–VAL-015 plus VAL-026**; P2 is **VAL-016–VAL-025**. No
validation item is closed by ADR approval.

## Executable task list

1. [ ] **Phase 0 / Authorization Gate — record completed authorization.**
   - **Depends on:** Nothing.
   - **Do:** Record the completed approval of ADR-0001–ADR-0005 and
     @SteeveGL's bounded implementation authorization.
   - **Accept/evidence:** Approved ADR dispositions, no unresolved P0,
     and an understood stop for unsupported host behavior. Relevant
     VS Code/Copilot versions are pinned per spike or release; neither a
     named board nor a global target-version decision blocks coding.
   - **Gate:** Begin bounded implementation within the approved ADRs; a later
     ADR may narrow, supersede, or change that authorization.

2. [ ] **Phase 1 / Host Boundary Gate — prove the real Extension Host
   boundary.**
   - **Depends on:** Task 1 / Authorization Gate.
   - **Do:** Build a version-pinned probe for agent, tool, MCP, skill, model,
     session, permission, cancellation, timeout, restart, disconnect, and
     reconciliation observations; report Supported / Unknown / Unsupported.
   - **Accept/evidence:** Runs inside the real Extension Host; raw
     observations and a compatibility matrix reproduce for every supported
     version; unknown completion remains `outcome unknown`; private APIs,
     mocks, and emulation are blocked. **P1 blockers:** VAL-001 supported
     Copilot API coverage, VAL-002 live-session mutation, VAL-003 effective
     capability observation, and VAL-004 narrow-set cost evidence. **P2
     release risk:** VAL-016 native Skills-over-MCP support. VAL-005 restart
     reconciliation is also exercised here and closed across Phase 4 recovery.

3. [ ] **Phase 2 / Control-plane Gate — implement durable, owned contracts.**
   - **Depends on:** Task 2 / Host Boundary Gate.
   - **Do:** Version domain, request, task, plan, route, dependency, approval,
     evidence, Judge, and completion schemas; implement transition validation,
     correlation/error codes, ownership, compatibility, and migration policy.
   - **Accept/evidence:** Executable fixtures prove each transition has one
     owner and valid predecessor, unauthorized transitions fail closed, and
     Aro neither owns substantive agent behavior nor copies host-private
     state.

4. [ ] **Phase 3 / Catalog Integrity Gate — bind catalog identities and
   trust to evidence.**
   - **Depends on:** Task 3 / Control-plane Gate.
   - **Do:** Implement independently attributable agent, skill, tool, MCP, and
     model records with version, SHA-256 digest, provenance, trust, review,
     and signature state; invalidate changed digests and support redacted
     inspection/export.
   - **Accept/evidence:** A protected identity change blocks new activation and
     emits review/reconciliation events while preserving approval history;
     skills never grant authority and runtime observations override
     declarations. **P2 release risk:** supported signature formats.

5. [ ] **Phase 4 / Durability Gate — make lifecycle recovery evidence-safe.**
   - **Depends on:** Task 3 / Control-plane Gate.
   - **Do:** Implement the append-only ledger, idempotency and attempt
     identities, complete lifecycle including `outcome unknown`, migration,
     restart/disconnect/duplicate recovery, and no-blind-replay checks.
   - **Accept/evidence:** Executable crash/restart/disconnect tests prove no
     duplicate external effect, no manufactured completion, preserved exact
     approval scope, and traceable migration. **P1 blocker:** VAL-005 ambiguous
     outcomes after restart or disconnect.

6. [ ] **Phase 5 / Authority Boundary Gate — enforce exact least privilege at
   dispatch.**
   - **Depends on:** Tasks 4 and 5 / Catalog Integrity and Durability Gates.
   - **Do:** Construct minimum-authority sessions; bind approval to current
     target, digest, operation, scope, preconditions, and expiry; observe
     effective tools and permissions; handle stale targets, denial, and
     separately guarded compensation.
   - **Accept/evidence:** Real-host tests prove every tool/effect is
     available, current, scoped, and approved; prompts do not substitute for
     tool removal; route/Judge success never grants approval. **P1 blocker:**
     VAL-004 narrow-set token/latency impact. **P2 release risk:** VAL-016
     native Skills-over-MCP support.

7. [ ] **Phase 6 / Routing Gate — implement bounded, conservative routing and
   fallback.**
   - **Depends on:** Task 6 / Authority Boundary Gate.
   - **Do:** Implement direct-route eligibility, Planning handoff, dependency
     scheduling, specialist plan-before-execution, required recovery
     transitions, least-privileged fallback, capability-gap evidence, and
     bounded attempt/cost controls.
   - **Accept/evidence:** A scenario matrix proves deterministic transitions;
     ambiguity defaults to Planning; fallback cannot broaden authority;
     `NO_RIGHT_FIT` and clarification paths are safe, visible, and bounded.
     **P1 blocker:** VAL-026 stable Preflight outcome contract.

8. [ ] **Phase 7 / Model Policy Gate — make model choice reproducible and
   attributable.**
   - **Depends on:** Task 6 / Authority Boundary Gate.
   - **Do:** Resolve all policy scopes; record requested, resolved, and actual
     models; check host-observed compatibility/availability; enforce evidence
     freshness, fallback reasons, approved policy changes, and independent
     review selection.
   - **Accept/evidence:** Tests prove policy precedence, fail-closed
     incompatibility, deterministic fallback, no silent policy mutation, and
     independent review or review failure. **P1 blockers:** VAL-006 trusted
     evidence and refresh rules, VAL-007 requested-model fallback, VAL-008
     review-model independence, VAL-009 weighting, and VAL-010
     learned-profile thresholds.

9. [ ] **Phase 8 / Quality Gate — implement independent Judges and
   Synthesis.**
   - **Depends on:** Tasks 7 and 8 / Routing and Model Policy Gates.
   - **Do:** Add read-only Preflight and Quality Judges, rubric and
     critical-failure rules, execution-evidence semantics, independent
     Synthesis, and attributable rework/rejection/disagreement/calibration
     transitions.
   - **Accept/evidence:** Regression proves Judges cannot mutate, route, or
     approve; execution truth is separate from quality; rework returns to the
     same specialist; substantive synthesis is independently authored.
     **P1 blockers:** VAL-008 review-model independence and VAL-026 stable
     Preflight outcome contract. **P2 release risk:** VAL-018 Judge-calibration
     value.

10. [ ] **Phase 9 / Evolution Gate — prove controlled, reversible catalog
    change.**
    - **Depends on:** Task 9 / Quality Gate.
    - **Do:** Capture append-only gap evidence and thresholds; create
      digest-bound proposals; enforce separated proposer/evaluator/approver
      roles; apply exact approved operations; preserve pre/post state; gather
      before/after regression; apply guarded inverse compensation.
    - **Accept/evidence:** End-to-end propose/evaluate/approve/apply/regress/
      compensate tests cover agents and skills, prevent self-certification
      and silent activation, and never overwrite later state.
      **P2 release risks:** VAL-019 confidence promotion, VAL-020 evaluation
      independence, and VAL-021 learning-class retention.

11. [ ] **Phase 10 / Trust Gate — complete security, privacy,
    personalization, and diagnostics controls.**
    - **Depends on:** Task 3 / Control-plane Gate; may run in parallel with
      Tasks 4–10.
    - **Do:** Implement scoped reversible preferences, stable safety
      language, correlated/redacted diagnostics, secret and private-data
      exclusion, retention/access controls, threat model, and incident privacy
      handling.
    - **Accept/evidence:** Approved and tested threat/privacy controls;
      bounded redacted export; users can inspect/disable learned preferences;
      no preference or telemetry input changes tools, trust, routing, model
      policy, approval, or substantive behavior. **P2 release risks:**
      personality repetition (VAL-022), disable states (VAL-023), tone profiles
      (VAL-024), and communication-preference thresholds (VAL-025).

12. [ ] **Phase 11 / Regression Gate — run the isolated integrated and
    real-host matrix.**
    - **Depends on:** Tasks 4–11, including the Trust Gate.
    - **Do:** Version fixtures and expected-state assertions; add
      contract/state/catalog/routing/approval/recovery/model/Judge/Evolution/
      privacy/security tests; enforce a disposable fixture-only workspace;
      run every supported host version and scenario; limit cost, quota,
      timeout, and concurrency.
    - **Accept/evidence:** Reproducible redacted machine- and human-readable
      evidence covers every required scenario and host version; no mocks,
      real data, secrets, publication, silent effects, or out-of-scope
      mutation. **P1 blockers:** initial regression corpus, structured
      assertions (VAL-011–VAL-013), benchmark cost control (VAL-014), and
      statistical flakiness representation (VAL-015).

13. [ ] **Phase 12 / Distribution Gate — build and prepare a supportable
    package.**
    - **Depends on:** Task 12 / Regression Gate and Task 11 / Trust Gate.
    - **Do:** Produce a reproducible VSIX with minimal permissions, locked
      dependencies, SBOM, compatibility matrix, available signing/provenance,
      tested migration/downgrade/rollback, accurate claims, and separate
      publication approval.
    - **Accept/evidence:** Independently reviewed artifact integrity,
      provenance, support claims, state recovery, and release-time publication
      authorization; package contains no secrets, dumps, or unnecessary
      authority.

14. [ ] **Phase 13 / Production Gate — harden and approve production
    operation.**
    - **Depends on:** Tasks 12 and 13 / Regression and Distribution Gates.
    - **Do:** Prove startup/degraded/recovery modes, resource and cost limits,
      overload behavior, host-drift blocking, backups/integrity/corruption
      recovery, load/soak/adversarial/fault testing, rollback/downgrade,
      runbooks, objectives, support notices, telemetry, and escalations.
    - **Accept/evidence:** Release evidence covers security, operations,
      privacy, performance, and support concerns for a versioned production
      configuration; failure cannot duplicate effects, invent outcomes, broaden
      authority, or execute against unsupported host drift.

## Final production-release checklist

- [ ] ADR-0001–ADR-0005 remain Approved, and @SteeveGL's bounded implementation
  authorization remains in effect unless a later ADR says otherwise.
- [ ] Every supported host version has passing real Extension Host evidence;
  no mock/private-API compatibility layer exists.
- [ ] Aro remains a thin coordinator; all contracts and ownership boundaries
  pass the Control-plane Gate.
- [ ] Catalog identities, approvals, digests, trust, and lifecycle/recovery are
  attributable, durable, and non-replaying.
- [ ] Every external effect is exact-scope approved and preconditioned; Judges,
  routing, and personalization cannot grant authority.
- [ ] Model selection/fallback, independent review, Judges, Synthesis, and
  Evolution pass the versioned regression corpus.
- [ ] P1 evidence is closed for VAL-001–VAL-015 and VAL-026.
- [ ] Every remaining P2 item is closed with evidence or has a recorded
  release decision covering impact, affected versions, fallback, and review
  date.
- [ ] Real-host E2E, packaging, migration, downgrade, rollback, incident,
  security, privacy, support, and operational hardening evidence is complete.
- [ ] The release artifact and documentation accurately state compatibility,
  limitations, provenance, and support boundaries.
- [ ] The Production Gate and release decision approve the exact artifact,
  configuration, and supported host versions before publication.
