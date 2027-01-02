# Implementation-readiness triage

Open questions are classified by when unresolved work would become dangerous.

## P0 — Must resolve before implementation

No unresolved P0 questions remain.

The authority, artifact identity, tool-boundary, model-precedence, and
external compatibility contracts now have approved defaults.

## P1 — Resolve during implementation

These are required for the first usable slices but can be settled through
bounded implementation and integration evidence:

1. Trusted model evidence and refresh rules
   ([VAL-006](../adr/validation-register.md#val-006-trusted-model-evidence-refresh))
2. Requested-model fallback behavior
   ([VAL-007](../adr/validation-register.md#val-007-requested-model-fallback))
3. Review-model independence
   ([VAL-008](../adr/validation-register.md#val-008-review-model-independence))
4. Initial regression corpus
   ([VAL-011](../adr/validation-register.md#val-011-initial-regression-corpus))
5. Structured regression assertions
   ([VAL-012](../adr/validation-register.md#val-012-structured-regression-assertions))
6. Fixture-only isolation
   ([VAL-013](../adr/validation-register.md#val-013-fixture-only-isolation))
7. Supported Copilot extension-host API boundary
   ([VAL-001](../adr/validation-register.md#val-001-supported-host-control-and-observation))

## P2 — Resolve after evidence

These are tuning, host-evolution, or validation questions:

- Skills-over-MCP native support
  ([VAL-016](../adr/validation-register.md#val-016-skills-over-mcp-support))
- signature verification formats
  ([VAL-017](../adr/validation-register.md#val-017-native-signature-verification))
- token and latency impact of narrow tool/MCP sets
  ([VAL-004](../adr/validation-register.md#val-004-narrow-capability-context-cost))
- model weighting
  ([VAL-009](../adr/validation-register.md#val-009-model-weighting))
- learned-profile sample thresholds
  ([VAL-010](../adr/validation-register.md#val-010-learned-model-profile-thresholds))
- benchmark cost limits
  ([VAL-014](../adr/validation-register.md#val-014-benchmark-cost-control))
- statistical flakiness representation
  ([VAL-015](../adr/validation-register.md#val-015-statistical-flakiness))
- personality frequency and tone controls
  ([VAL-022](../adr/validation-register.md#val-022-personality-repetition)
  through
  [VAL-025](../adr/validation-register.md#val-025-communication-preference-threshold))
- judge calibration value
  ([VAL-018](../adr/validation-register.md#val-018-judge-calibration-value))

Each linked item supplies a proposed path, a TBD owner role, and an
exit/evidence criterion. The readiness categories do not imply acceptance.

## Closed or superseded

- Digest mismatch: stop new activation, reconcile, preserve history, review.
- Skills-over-MCP: excluded until Copilot natively supports it.
- Evolution thresholds: governed in the Evolution decisions.
- Metric visibility: governed in the Judging decisions.
- Permission precedence and runtime authority remain Copilot-owned.
- Per-agent tools, selected MCP tools, opt-in skills, and session agent
  selection are documented by Copilot. Runtime token impact and live-session
  reconfiguration remain evidence contracts, not P0 blockers.

