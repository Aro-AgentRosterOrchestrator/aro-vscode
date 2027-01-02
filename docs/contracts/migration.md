# P011 contract-version policy

**Status:** Lifecycle contract versioning is implemented and verified.

All Lifecycle contracts are schema version 1 and only version 1 is supported.
P011 therefore records policy but supplies no runtime migration engine:

- Every contract validator and JSON Schema fails unknown generations closed
  with `VERSION_MISMATCH`.
- A future version requires explicit ownership and separate approval.
- Migrations must be reviewed as ordinary application changes.
- No automatic discovery, transform, registry, rollback, downgrade, or
  persistence helper is inferred.
- No version-2 contract exists in this worktree.

`test/fixtures/lifecycle-contract.json` contains supported-v1 and rejected
unknown-generation cases. `npm run lifecycle:verify` proves that no migration path
or compatibility shim is present. A migration implementation is deferred until
a real v2 is proposed and its compatibility requirements are approved.

This policy closes compatibility handling without pretending that a migration
exists.
The first real v2 cannot be consumed until a separate migration fixture proves
source/target identity preservation and the approved rollback or fail-closed
policy.
