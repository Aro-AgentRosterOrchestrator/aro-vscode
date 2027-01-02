# Aro VS Code prototype

A VS Code extension with three supported local paths:

1. Exact-version, no-mutation Extension Host and Agent Host observations.
2. A Request-to-`DispatchReady` control-plane dry run.
3. Integrity-checked `workspaceState` persistence for approved dry-run
   snapshots.

The extension does not dispatch work or invoke a model, tool, MCP server,
skill, session, network operation, publication path, or external side effect.
Persistence is limited to the local pre-dispatch lifecycle ledger.

The implementation includes strict lifecycle, artifact, authority, routing,
model-policy, judging, evolution, trust, regression, distribution, and
operational-hardening contracts. Contract tests are development-only and are
not included in the extension payload.

## Development

```bash
npm ci
npm run lint
npm run build
npm test
npm run regression:verify
npm run distribution:verify
npm run hardening:verify
```

`npm run test:host` reproduces the bounded host observation. Domain-specific
checks include `lifecycle:verify`, `catalog:verify`, `ledger:verify`,
`authority:verify`, `routing:verify`, `policy:verify`, `quality:verify`,
`evolution:verify`, and `trust:verify`.

`npm run package:vsix` produces the reproducible, unsigned local VSIX under
`.task-temp/distribution/`. `npm run distribution:verify` validates the
exact payload, lock graph, CycloneDX SBOM, integrity and provenance, and VS Code
1.151.1 install/uninstall/reinstall behavior.

Operational limits, backup and restore behavior, load tests, and draft
procedures are covered by `hardening:verify` and
[the operations runbooks](docs/operations/runbooks.md). Production rollback,
downgrade, migration, signing, publication, telemetry, support commitments,
and distribution readiness are not claimed.

The extension payload is explicitly limited to:

- `package.json`
- `README.md`
- `out/extension.js`
- `out/control-plane-lifecycle.js`
- `out/durable-lifecycle-ledger.js`
- `out/evidence.js`
- `out/probe-contract.js`
- `out/routing-planner.js`
- `probe/versions.json`

See [architecture](docs/architecture.md) for runtime boundaries and
[evidence](evidence/README.md) for reproducible records.
