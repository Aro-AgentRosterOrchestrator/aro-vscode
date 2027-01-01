# P014 digest-change review block

**Status:** uncommitted worktree proposal; not accepted and Phase 3 gated.

When a concrete catalog consumer exists, a supplied old/new identity event must
block activation of the new digest until the exact identity is reviewed.
Approval makes the identity eligible; rejection remains blocked.

No digest is currently discovered or computed. There is no catalog,
persistence, in-flight reconciliation, activation implementation, host
mutation, or execution outcome. Runtime implementation remains separate from
the identity contract.
