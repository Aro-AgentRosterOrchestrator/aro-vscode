# P013 minimal artifact identity

**Status:** uncommitted worktree proposal; not accepted and Phase 3 gated.

The minimum future identity requires an artifact identifier, kind, source
identifier, version, SHA-256 digest, review state, and descriptive signature
state. It must not carry grants, trust, provenance, locators, activation,
catalog, discovery, or runtime policy.

Implementation is deferred until a catalog consumer requires this contract.
Signature state remains descriptive; P015 does not prove a `verified`
per-artifact signature.
