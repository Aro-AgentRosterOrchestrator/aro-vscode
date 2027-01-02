# Phase 13 local evidence

`acceptance-evidence.json` records the verifier outcome for the local supported
scope at acceptance base `4c6b276`. It is not production-readiness evidence.
Reproduce it with `npm run phase13:verify`.

The record intentionally leaves P050, P052, P044, VAL-013, VAL-014, rollback,
downgrade, P1/P2 closure, operational release decisions, and the Distribution
and Production Gates open. Release and publication are forbidden.

`package-acceptance/` is a separate, hash-derived post-Phase-12 package
evidence set for the clean Phase 13 implementation revision. It does not
replace or mutate the historical Phase 12 acceptance evidence. It proves only
the exact current VSIX, exact payload, lock graph, reproducibility, and the
bounded install/uninstall/reinstall smoke; it does not close distribution,
rollback, downgrade, migration, signing, or publication.
