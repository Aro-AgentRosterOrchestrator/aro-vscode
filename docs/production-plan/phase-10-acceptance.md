# Phase 10 acceptance record

- **Status:** Contract-only Trust Gate approved after independent audit
- **Base repository revision:** `9055cf4`
- **Acceptance boundary:** Strict gate-only synthetic preference, diagnostic,
  security, and privacy evidence

## Authorized scope

P041-P043 are implemented only by a strict v1 schema, synthetic fixture, pure
gate evaluator, focused tests, verifier, and this record. The gate covers:

- Session, Workspace, User, and explicitly permanent preference scopes;
- tone, repetition, and accessibility presentation dimensions;
- active, inactive, and rejected states;
- simulated inspect, narrow, deactivate, and delete operations;
- immutable synthetic source metadata and reversible scope/state effects;
- the conservative tentative threshold of two comparable corrections or one
  strong `always` statement;
- VAL-022 repetition, VAL-023 disabled-state, VAL-024 semantic-equivalence,
  and VAL-025 threshold/deactivation studies;
- bounded, deterministic diagnostics restricted to correlation, route,
  agent, skill, model, evidence, approval, cost, fallback, and capability
  fields;
- secret, credential, private-path, raw-transcript, and host-private-state
  redaction with immutable source attribution and no external export; and
- trust boundaries for extension messages, webviews, tools, MCP, host APIs,
  network, filesystem, and external artifacts as a draft threat-model contract;
  P044 operational security/privacy evidence remains open.

The machine gate is:

```bash
npm run phase10:verify
```

## Authority and invariants

Every preference and simulated operation is presentation-only. The contract
fixes tools, permissions, trust, routing, model policy, approval, and
substantive behavior to unchanged. Catalog and diagnostic metadata are not
executable authority. Inspection and controls fail closed rather than infer or
create authority.

Reversibility here proves contract transitions only. It does not create a
preference store, migration, UI, natural-language control, or runtime
application.

## Synthetic study disposition

VAL-022 through VAL-025 are explicit synthetic studies, not real user
validation. They use a conservative disposition:

- repetition is one phrase per major transition and zero same-phrase repeats
  within one task;
- personality is disabled for approval, security-warning, failure,
  uncertainty, legal/policy-block, accessibility, and minimal-mode states;
- `Heroic`, `Neutral`, and `Minimal` fixtures retain identical semantic and
  warning digests;
- preference inference is tentative only after two comparable corrections or
  one strong `always`; and
- isolated evidence is rejected, while narrowing, deactivation, and deletion
  remain non-expanding.

These studies are `conservative-synthetic-P2-open`. They close no real-user
validation, policy, retention, or release decision.

## Threat, review, privacy, and incident controls

All trust-boundary inputs are treated as untrusted. Each boundary identifies
schema, size, source, capability, provenance, or redaction mitigations and
denied authority or disclosure outcomes. Network and external export are
denied, and external artifacts cannot make metadata executable.

The threat model defines least privilege, input validation, output allowlist,
secret scanning, authority non-expansion, fail-closed behavior, and the
required mitigation set for every trust surface. Security-owner review,
deletion, access controls, and incident controls are explicitly **unvalidated**
in this phase; the gate must not interpret self-asserted booleans or generic
mitigation strings as operational proof. Privacy controls deny production
retention acceptance, external export, and raw logs. No retention duration or
production incident capability is claimed.

No retention duration is accepted by this phase.

## Exclusions

This record does not authorize or implement:

- production preference persistence, storage, settings, UI, webview, or
  natural-language preference controls;
- telemetry, production diagnostics, network export, or external export;
- raw logs, raw transcripts, secrets, credentials, private paths, or
  host-private state;
- VS Code, MCP, tool, model, skill, or host operations;
- routing, trust, permission, approval, model-policy, or substantive behavior;
- accepted retention duration, real-user evidence, or activation; or
- any runtime or package payload change.

Every production operation counter is fixed at zero and all evidence remains
fixture-only.
