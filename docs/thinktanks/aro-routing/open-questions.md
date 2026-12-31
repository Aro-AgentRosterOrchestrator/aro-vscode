# Open questions

1. What is the standard permission profile for each Aro base domain agent?

    **Suggestion:** Start with Reader, Writer, Operator, and Publisher
    capability profiles. Assign the least-privileged normal profile per domain
    and require a separate agent variant for elevated operations.

2. Does Copilot later add native support for the MCP Skills extension in a
    target version?

    **Suggestion:** Track official supported capabilities and leave this
    disabled until a versioned integration spike proves discovery, verification,
    loading, and invocation. Do not add a shim.

3. What identity, version, and digest fields uniquely identify a skill across
    local, plugin, agent, and MCP sources?

    **Suggestion:** Use `{sourceType, sourceId, skillName, version, sha256}` as
    the stable catalog identity. Preserve host-native IDs as additional
    provenance.

4. Which agent and skill signature formats can the target host verify
    natively?

    **Suggestion:** Record `unsigned`, `signaturePresent`, and `verified`
    without requiring a fixed format. Add format-specific verification only
    when Copilot exposes it.

5. How should Aro respond when a Copilot-observed artifact digest differs
    from the catalog-approved digest?

    **Suggestion:** Stop new routing, mark active use for reconciliation,
    preserve historical evidence, and require review of the newly observed
    digest before reuse.

6. What exact numeric or evidence threshold activates each Evolution proposal?

    **Suggestion:** Start with three comparable occurrences in a 30-day
    window, plus one Quality Judge or user-feedback confirmation. Tune later
    using measured false-positive cost.

7. Which metrics are visible to the user, and which remain diagnostic?

    **Suggestion:** Show route, fallback, completion evidence, cost, and
    quality outcomes. Keep internal confidence, raw judge detail, and
    implementation timings diagnostic unless the user opens details.
