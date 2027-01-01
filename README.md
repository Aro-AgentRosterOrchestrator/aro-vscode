# Aro VS Code prototype

This repository currently contains two real runtime paths:

1. version-pinned, no-mutation Extension Host/AHP evidence collection; and
2. the in-memory Request-to-`DispatchReady` control-plane dry run.

The Phase 0 authorization is bound to revision
`21020e3d02d83d999bb5e061c7438f3bea88aec1`. It authorizes work only within
the recorded approved ADR boundary. All P009+ implementation and records in
the current worktree are uncommitted and are not accepted phase-gate work unless
and until a new, exact-scope acceptance record names the applicable revision,
scope, approver, and exclusions.

Everything else remains gated by the existing
[production plan](docs/production-plan/production-plan.md) and its documented
phase gates. Host, session, model, tool, MCP, dispatch, persistence, network,
publication, UI, and external-effect capabilities are not implemented here;
the absence of a runtime path is intentional, not a compatibility fallback.

## Development

```bash
npm ci
npm run lint
npm run build
npm test
```

`npm run test:host` runs the separately bounded host probe. See
[architecture](docs/architecture.md) and the
[production plan status](docs/production-plan/execution-progress.md).

The published npm/extension payload is an explicit runtime allowlist:
`package.json`, this README, compiled `out/**/*.js`, and
`probe/versions.json`. Source, scripts, schemas, configuration, TypeScript
configuration, editor settings, tests, and documentation are development-only.

## Portable Phase 1 evidence blocker

The Phase 1 verifiers currently require generated evidence under the ignored
`test-results/` directory. That evidence is preserved locally for verification,
but it is not portable to a clean clone. Until sanitized Phase 1 evidence is
retained at a tracked, documented location and the verifier paths are updated,
a clean clone must regenerate the evidence before closure verification can
complete.
