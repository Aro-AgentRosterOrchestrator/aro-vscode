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

2. Which agent and skill signature formats can the target host verify
    natively?

    **Suggestion:** Record `unsigned`, `signaturePresent`, and `verified`
    without requiring a fixed format. Add format-specific verification only
    when Copilot exposes it.

3. Which metrics are visible to the user, and which remain diagnostic?

    **Suggestion:** Show route, fallback, completion evidence, cost, and
    quality outcomes. Keep internal confidence, raw judge detail, and
    implementation timings diagnostic unless the user opens details.

Digest mismatch behavior is resolved in the decision log: stop new activation,
reconcile in-flight use, preserve history, and require review. Skills-over-MCP
remains excluded until native support is proven.
