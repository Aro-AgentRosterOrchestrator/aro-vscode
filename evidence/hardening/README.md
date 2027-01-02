# Operational hardening local evidence

`acceptance-evidence.json` records the verifier outcome for the local supported
scope. It is not production-readiness evidence.
Reproduce it with `npm run hardening:verify`.

The record intentionally leaves P050, P052, P044, VAL-013, VAL-014, rollback,
downgrade, P1/P2 closure, operational release decisions, and the Distribution
and release readiness open. Release and publication are forbidden.

`../package/` is a hash-derived package evidence set for the clean implementation
revision. It proves only
the exact current VSIX, exact payload, lock graph, reproducibility, and the
bounded install/uninstall/reinstall smoke; it does not close distribution,
rollback, downgrade, migration, signing, or publication.
