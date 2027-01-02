# P014 digest-change review block

**Status:** Implemented within the bounded in-memory Artifact catalog catalog.

Registering a changed digest or version creates a different exact identity. The
old identity remains immutable historical state. The new identity is forcibly
`pending-review` even if a caller supplies approval, and remains ineligible for
policy activation until that exact identity receives an explicit compatible
review.

The reducer emits deterministic events for:

- new-identity review requirements;
- replacement of the logical current identity;
- reconciliation of every tracked in-flight reference to the old identity.

Exact duplicate registration is idempotent. Conflicting metadata for the same
identity, conflicting reference reuse, or a missing identity fails closed.
Historical approval is never copied or rewritten.

This reconciliation is in-memory policy bookkeeping only. It does not contact a
host, persist, dispatch, cancel, or mutate a session, model, tool, MCP server,
skill, or agent.
