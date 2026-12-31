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
2. Requested-model fallback behavior
3. Review-model independence
4. Initial regression corpus
5. Structured regression assertions
6. Fixture-only isolation
7. Supported Copilot extension-host API boundary

## P2 — Resolve after evidence

These are tuning, host-evolution, or validation questions:

- Skills-over-MCP native support
- signature verification formats
- token and latency impact of narrow tool/MCP sets
- model weighting
- learned-profile sample thresholds
- benchmark cost limits
- statistical flakiness representation
- personality frequency and tone controls
- judge calibration value

## Closed or superseded

- Digest mismatch: stop new activation, reconcile, preserve history, review.
- Skills-over-MCP: excluded until Copilot natively supports it.
- Evolution thresholds: governed in the Evolution decisions.
- Metric visibility: governed in the Judging decisions.
- Permission precedence and runtime authority remain Copilot-owned.
- Per-agent tools, selected MCP tools, opt-in skills, and session agent
  selection are documented by Copilot. Runtime token impact and live-session
  reconfiguration remain evidence gates, not P0 blockers.

