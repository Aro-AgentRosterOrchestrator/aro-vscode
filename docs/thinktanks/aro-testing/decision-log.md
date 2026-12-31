# Decision log

## Confirmed

### Regression is manually invoked

The runner is development and validation infrastructure, not part of normal
routing.

### Scenarios are repeatable

Fixtures, handoffs, identities, digests, models, scope, and policies are
recorded for before/after comparison.

### Production remains isolated

Tests cannot publish externally, mutate real user data, use production
secrets, or silently consume model quota.

### Tests produce evidence, not activation

Regression and benchmark results may recommend changes but never alter active
policy automatically.

