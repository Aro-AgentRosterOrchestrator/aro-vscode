# Open questions

## P0 — Before implementation

## P1 — During implementation

No remaining P1 routing questions. Evolution thresholds are resolved in the
[Evolution decision log](../aro-evolution/decision-log.md).

## P2 — After evidence

1. Does Copilot later add native support for the MCP Skills extension in a
    target version?

    **Suggestion:** Track official supported capabilities and leave this
    disabled until a versioned integration spike proves discovery, verification,
    loading, and invocation. Do not add a shim.

   **Proposed path:** [VAL-016](../../adr/validation-register.md#val-016-skills-over-mcp-support).
   **Owner:** TBD — Copilot integration owner.
   **Exit/evidence:** A target-version spike proves the complete supported
   lifecycle, or the capability remains explicitly excluded.

2. Which agent and skill signature formats can the target host verify
    natively?

    **Suggestion:** Record `unsigned`, `signaturePresent`, and `verified`
    without requiring a fixed format. Add format-specific verification only
    when Copilot exposes it.

   **Proposed path:** [VAL-017](../../adr/validation-register.md#val-017-native-signature-verification).
   **Owner:** TBD — Artifact trust owner.
   **Exit/evidence:** Signed, tampered, and unsigned fixtures prove supported
   formats and failure behavior.

Digest mismatch behavior is resolved in the decision log: stop new activation,
reconcile in-flight use, preserve history, and require review. Skills-over-MCP
remains excluded until native support is proven.

Metric visibility is resolved in the
[Aro judging decision log](../aro-judging/decision-log.md#mission-metrics-separate-from-diagnostics):
mission facts are primary, while raw scores, confidence, ranking internals,
calibration, variance, and provenance conflicts remain diagnostic.
