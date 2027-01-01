# Evidence archive

`phase-1/` contains the sanitized, repository-portable Phase 1 closure evidence
reviewed by the final matrix. It retains the exact generated observations and
digests while replacing machine-specific artifact file URIs with canonical
repository-relative `file:./...` URI references.

The Extension Host evidence is reproducible with `npm run test:host`; that
command verifies the fresh generated evidence against the tracked AHP evidence
and closure matrix. `npm run closure:verify` verifies the complete tracked
archive without requiring a host launch.

Tracked evidence does not authorize any model request, tool invocation, session
or chat creation, mutation, authentication, cancellation, recovery, quota use,
or downstream implementation.
