# P011 contract-version policy

**Status:** uncommitted worktree policy only; not accepted and Phase 2 gated.

All current production-plan worktree contracts remain schema version 1.
P011 therefore records policy but supplies no runtime migration engine:

- A future version requires explicit ownership and separate approval.
- Migrations must be reviewed as ordinary application changes.
- No automatic discovery, transform, registry, rollback, downgrade, or
  persistence helper is inferred.
- No version-2 contract exists in this worktree.

A migration implementation is deferred until a real v2 is proposed and its
compatibility requirements are known.
