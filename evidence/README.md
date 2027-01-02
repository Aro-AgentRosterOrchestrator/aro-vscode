# Evidence archive

`host-observation/` contains the sanitized, repository-portable Host observation closure evidence
reviewed by the final matrix. It retains the exact generated observations and
digests while replacing machine-specific artifact file URIs with canonical
repository-relative `file:./...` URI references.

The Extension Host evidence is reproducible with `npm run test:host`; that
command verifies the fresh generated evidence against the tracked AHP evidence
and closure matrix. `npm run host:verify` verifies the complete tracked
archive without requiring a host launch.

`package/` records the current reproducible local VSIX, exact payload, SBOM,
integrity, provenance, and install/uninstall/reinstall transitions.
`hardening/` records local operational checks and limitations.
`regression/` documents the reproducible fixture-only regression output.

Tracked evidence does not authorize any model request, tool invocation, session
or chat creation, mutation, authentication, cancellation, recovery, quota use,
or downstream implementation.
