# Aro VS Code prototype

A VS Code extension with three supported local paths:

1. Exact-version, no-mutation Extension Host and Agent Host observations.
2. A Request-to-`DispatchReady` control-plane dry run.
3. Integrity-checked `workspaceState` persistence for approved dry-run
   snapshots.

The **Aro: Open Route Readiness** command opens a read-only Explorer panel.
Use **Choose JSON fixture** to select a dry-run request fixture. The panel uses
the existing `aro.controlPlane.dryRun` command and displays its approved or
planning outcome, request and task summary, route reason or capability gaps,
lifecycle progress, and the local persistence receipt when one is applicable.
Validation and backend errors are shown in place.

The extension does not dispatch work or invoke a model, tool, MCP server,
skill, session, network operation, publication path, or external side effect.
Persistence is limited to the local pre-dispatch lifecycle ledger.
Every panel result explicitly states **Nothing was dispatched**.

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

To run the extension in a real browser-accessible VS Code instance, select
**Aro: Browser Preview** in **Run and Debug** and press **F5** once. No chat
request or other assistant action is involved. F5 builds the current
development output, installs that VSIX only in the isolated
`.preview-serve-web/extensions` server extension directory, waits for the
`serve-web` readiness endpoint, and then opens the page in the existing VS Code
window. It starts a new server when port 8000 is unavailable and reuses a
healthy server otherwise. The long-running server is explicitly recognized as
a ready background task.

A short-lived Node debug process prints the encoded preview URL. The launch
configuration uses VS Code 1.151.1's built-in `serverReadyAction` with its
documented `openIntegratedBrowser` action. The built-in Server Ready Action
extension matches that output and executes
`workbench.action.browser.open` through the existing workbench command service,
which opens the Simple Browser in the Windows parent even though the debug
program is running in the Linux Remote SSH extension host.

This path does not invoke a remote `code` CLI, `--open-url`, a Windows
executable, an external URI opener, or a custom browser-helper extension. The
preview VSIX is installed only in the isolated web server's extension
directory; nothing is installed in the parent. Consequently the launch does
not require an Extension Development Host or a second desktop window.

The preview packaging task uses `vsce --skip-license` so the local development
VSIX does not pause for confirmation about the intentionally unlicensed,
private package.
In the browser instance, open the Explorer and use **Aro: Open Route
Readiness** from the Command Palette (`Ctrl+Shift+P`) to activate the Route
Readiness panel. Reload the browser window after changing extension code so
the reused server loads the newly installed development build.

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
- `out/route-readiness-model.js`
- `out/route-readiness-view.js`
- `out/routing-planner.js`
- `probe/versions.json`

See [architecture](docs/architecture.md) for runtime boundaries and
[evidence](evidence/README.md) for reproducible records.
