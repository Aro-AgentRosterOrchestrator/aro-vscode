# P016 catalog inspection and redacted export

**Status:** Implemented as bounded, read-only in-memory Artifact catalog behavior.

Inspection returns defensive copies of strict current and historical entries,
events, and in-flight reference states. It does not expose mutable catalog
storage and does not activate or operate artifacts.

Export is deterministic and allowlisted. It includes identity kind, source type,
hashed source identifier, public name/version/digest, policy provenance, trust,
review and signature states, compatibility state, host boundary, and current or
history linkage. It excludes:

- raw source identifiers and private paths;
- review notes and reviewer data;
- raw definitions, prompts, configurations, and locators;
- secrets, credentials, host-private state, and session data.

No generalized truncation, host discovery, persistence, network request, or
external export destination exists. The contract rejects unsupported signatures and
verifies that fixture source paths are absent from exported JSON.
