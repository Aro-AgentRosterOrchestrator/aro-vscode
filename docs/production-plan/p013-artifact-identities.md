# P013 artifact identity catalog

**Status:** Implemented and accepted as a bounded in-memory Phase 3 policy slice
under [phase-3-acceptance.md](phase-3-acceptance.md).

The v1 catalog has independent `agent`, `skill`, `tool`, `mcp`, and `model`
records. Every exact identity contains:

- `sourceType`, `sourceId`, `name`, `version`, and lower-case SHA-256;
- declared, observed, inferred, verified, or user-override provenance;
- automatic, confirmed, or user-override routing provenance;
- trust, compatibility, review, and descriptive signature metadata.

The identity key is deterministic and derived from kind, source, name, version,
and digest. Exact identity fields are immutable. Review is separate mutable
policy metadata on that exact identity. Compatibility also carries independent
provenance, so an explicit observed compatibility state replaces an older
declaration without changing the exact identity.

Only Aro-owned `aro-agents` agent origins and `aro-skills` skill origins may be
`inherently-trusted`. All other origins are reviewable or blocked. The strict
contract admits no tool, permission, trust-grant, raw-definition, activation,
or runtime-operation fields for skills or any other catalog record.

Implementation: `test/support/artifact-catalog.ts`,
`schema/control-plane/artifact-catalog.v1.schema.json`, and the Phase 3 gate
fixture. This is gate-only policy evidence in memory; it is not compiled into or
packaged with the extension runtime and does not replace or access a host
registry.
