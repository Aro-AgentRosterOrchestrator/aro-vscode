# Aro VS Code prototype

This repository currently contains three real runtime paths:

1. version-pinned, no-mutation Extension Host/AHP evidence collection; and
2. the Request-to-`DispatchReady` control-plane dry run; and
3. strict local `workspaceState` persistence of that `DispatchReady`
   calculation through an integrity-checked lifecycle ledger.

The Phase 0 authorization is bound to revision
`21020e3d02d83d999bb5e061c7438f3bea88aec1`. It authorizes work only within
the recorded approved ADR boundary. Phase 2 is accepted separately by the
[Phase 2 acceptance record](docs/production-plan/phase-2-acceptance.md), which
names the applicable base revision, scope, approver, and exclusions.
Phase 4 local durability is recorded separately by the
[Phase 4 acceptance record](docs/production-plan/phase-4-acceptance.md).
The Phase 5 authority contract is a test-only fail-closed PASS, separately
bounded by the
[Phase 5 acceptance record](docs/production-plan/phase-5-acceptance.md); it
adds no runtime or package authority.
Phase 6 adds in-memory conservative routing, deterministic plan-before-
execution scheduling, and bounded least-privileged fallback through
[the Phase 6 acceptance record](docs/production-plan/phase-6-acceptance.md).
It performs no dispatch or external operation and persists only the resulting
Phase 4 `DispatchReady` snapshot.
Phase 7 adds a test-only strict model-policy contract under
[the Phase 7 acceptance record](docs/production-plan/phase-7-acceptance.md).
It uses synthetic fixtures to verify precedence, fallback, evidence, weighting,
disabled learned policy, and review-independence invariants without a host
call, model selection, execution, or package entry.
Phase 8 adds a pending-audit, test-only strict judging and Synthesis evaluator
under [the Phase 8 acceptance record](docs/production-plan/phase-8-acceptance.md).
It deterministically evaluates supplied artifacts and keeps execution truth,
quality, recovery, independence, and experimental calibration separate. It
has no Judge model, host, runtime, dispatch, mutation, approval, routing,
policy-activation, or publication path.

Everything else remains gated by the existing
[production plan](docs/production-plan/production-plan.md) and its documented
phase gates. Persistence is limited to the local pre-dispatch ledger. Host,
session, model, tool, MCP, skill, dispatch, network, publication, UI, and
external-effect capabilities are not implemented here; the absence of a
runtime path is intentional, not a compatibility fallback.

## Development

```bash
npm ci
npm run lint
npm run build
npm test
npm run phase7:verify
npm run phase8:verify
npm run phase11:verify
npm run phase12:verify
npm run phase13:verify
```

`npm run test:host` runs the separately bounded host probe. See
[architecture](docs/architecture.md) and the
[production plan status](docs/production-plan/execution-progress.md).
The Phase 11 command verifies only fixture-only contracts and emits redacted
evidence; the real-host Regression Gate remains open.

`npm run package:vsix` produces the byte-reproducible, unsigned local VSIX
under `.task-temp/phase12/`. `npm run phase12:verify` additionally validates the
exact payload and manifest boundary, locked CycloneDX SBOM, integrity and
provenance manifest, release-claim evidence, and isolated VS Code 1.151.1
install/uninstall/reinstall transitions. P052 remains P1-open for ledger
continuity and all version migration/recovery paths; signing is unsupported and
publication is not authorized. The Phase 12 Distribution Gate therefore
remains P1-open even though P051 and P053 supported scope is complete.

Phase 13 adds a local exact-version startup guard, bounded zero-cost dry-run
gate, and checksum-bound non-overwriting ledger backup/restore. Fault, timeout,
corruption, drift, adversarial, load, and soak behavior is tested locally. The
[Phase 13 acceptance record](docs/production-plan/phase-13-acceptance.md)
remains P1/P2-open: rollback, downgrade, P044 operational validation, P050,
P052, VAL-013, VAL-014, and the production gate are not proven. Operational
documents are [draft/open runbooks](docs/operations/phase-13-runbooks.md).
No production telemetry, support commitment, or production release is
claimed.

The published npm/extension payload is an explicit runtime allowlist:
`package.json`, this README, `out/extension.js`,
`out/control-plane-lifecycle.js`, `out/durable-lifecycle-ledger.js`,
`out/evidence.js`, `out/probe-contract.js`, and `probe/versions.json`. Source,
scripts, schemas, configuration, TypeScript configuration, editor settings,
tests, and documentation are development-only.

## Portable Phase 1 evidence

The reviewed Phase 1 archive is tracked under `evidence/phase-1/` with sanitized
repository-relative artifact references. `npm run closure:verify` works from a
clean clone. `npm run test:host` separately reproduces the host capture and
checks that fresh output against the closure matrix and tracked AHP evidence.
