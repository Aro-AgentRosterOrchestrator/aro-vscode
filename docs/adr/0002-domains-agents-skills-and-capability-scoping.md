# ADR-0002: Domains, agents, skills, and capability scoping

- **Status:** Approved
- **Date:** 2026-12-31

## Context

Aro needs stable classification without loading every tool, MCP server, and
skill into every session. Broad definitions waste context and create
permission ambiguity.

## Decision

Domains are static and versioned for a product release:

- Product
- Experience
- Architecture
- Code
- Infrastructure
- Data
- AI
- Security
- Research
- Content
- Coordination

Domains classify work. Agents define trust boundaries. Skills define repeatable
procedures. Aro normally provides one base agent per domain. Additional agents
require a materially different permission, model, tool, context, or trust
boundary.

Agent permissions and role profiles are maximum ceilings. The task receives
only the minimum compatible tool, MCP, skill, and model subset beneath that
ceiling. Skills never expand tools or permissions.

Copilot remains authoritative for runtime agent, tool, MCP, skill, model, and
effective permission availability. Aro narrows a supported set and does not
grant unavailable authority. A newly discovered MCP server is unreviewed and
inactive until classification and approval.

The catalog is an Aro policy overlay, not a replacement Copilot registry.
Metadata distinguishes declared, observed, inferred, user-overridden, and
verified values. Unsupported host facts remain unknown rather than scraped or
emulated.

Skills are independent catalog entities. A stable skill identity consists of:

```text
sourceType
sourceId
skillName
version
sha256
```

Host IDs and source URIs are additional provenance. A digest change creates a
new version and invalidates prior approval.

Only Aro-owned `aro-agents` and `aro-skills` extension or plugin origins are
inherently trusted. Other artifacts require verification and policy.

Agent and skill records preserve version, source, SHA-256 digest, provenance,
signature status, and trust state. A changed agent or skill digest stops new
activation, marks in-flight use for reconciliation, preserves history, and
blocks future routing of that identity until the new version is reviewed.

Copilot-supported local and agent-plugin skill sources are authoritative. MCP
servers provide tools and resources; Aro does not assume the Skills-over-MCP
extension or introduce a shim.

External agents remain eligible candidates after normalization, compatibility
checking, and trust evaluation. Domain Advisors are catalog metadata, not
runtime agents.

External-agent classification is automatic by default. The catalog retains
the original and effective values and shows `Automatic`, `Confirmed`, or
`User override` provenance. A user override controls routing without deleting
the automatic observation.

An external skill that may be useful but is unreviewed remains visible as a
reviewable capability. It is neither activated silently nor hidden as an
ordinary absence.

Performance optimization may use caching, event invalidation, parallel
read-only preparation, lazy loading, and bounded relevance. No optimization
may remove authority, provenance, approval, preflight, quality, or evidence
requirements.

## Consequences

- The same domain can use different role and skill combinations.
- Irrelevant tools and skill instructions can be omitted.
- New capabilities normally become skills rather than agents.
- External customizations remain usable without being trusted by default.
- Effective context savings require runtime measurement.

## Validation

The Copilot integration spike must confirm effective-tool observation, selected
MCP tool behavior, live-session mutability limits, restart behavior, and token
or latency impact. See [VAL-002](validation-register.md#val-002-live-session-capability-mutation),
[VAL-003](validation-register.md#val-003-effective-capability-observation),
[VAL-004](validation-register.md#val-004-narrow-capability-context-cost),
[VAL-016](validation-register.md#val-016-skills-over-mcp-support), and
[VAL-017](validation-register.md#val-017-native-signature-verification).

## Decision sources

- Confirmed domain, agent, skill, provenance, integrity, and authority
  boundaries:
  [Aro routing and dispatch decision log](../thinktanks/aro-routing/decision-log.md#confirmed)
- Documentation-only host findings and explicit executable gaps:
  [Copilot tool-scope evidence](../thinktanks/aro-testing/copilot-tool-scope-evidence.md)

These sources support this **Approved** decision. Approval does not close its
runtime validation items.
