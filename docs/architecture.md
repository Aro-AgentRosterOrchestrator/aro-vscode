# Runtime architecture

## Implemented boundary

`src/extension.ts` composes version-pinned host-observation commands and
`aro.controlPlane.dryRun`. The dry run hands off to
`runDispatchReadyDryRun` in `src/control-plane-lifecycle.ts`, persists an
approved `DispatchReady` result through `src/durable-lifecycle-ledger.ts`, and
stops before dispatch.

The contributed `aro.routeReadiness` Explorer webview is a read-only
presentation adapter for that same command. It accepts one JSON fixture
through VS Code's file picker and sends only an allowlisted message to the
extension. The extension performs no UI-side dry-run calculation: it invokes
`aro.controlPlane.dryRun`, maps the returned result for presentation, and keeps
the strict persistence path unchanged. The webview uses a content-security
policy, per-instance nonce, no remote resources, and the VS Code theme.

`src/routing-planner.ts` performs conservative in-memory eligibility, graph
planning, specialist-plan calculation, and bounded fallback. The route is
direct only under exact structured checks; otherwise the result remains
planning-only.

The ledger stores local identity, attempt, idempotency, route/approval binding,
lifecycle history, and append-only checksum metadata. It writes only the
resulting strict `DispatchReady` snapshot to VS Code `workspaceState`. It
fails closed on corruption, stale attempts, conflicts, and unknown versions.
Host-private state, migration, cancellation, recovery, reconciliation, replay,
and external operations are excluded.

## Contracts and tests

Contract validators live under `test/contracts/` and compile into
`.task-temp/contract-out/`. Fixtures live under `test/fixtures/`. They cover:

- lifecycle ownership and transitions;
- artifact identity and digest invalidation;
- durable lifecycle behavior;
- authority and approval checks;
- routing and fallback;
- model-policy selection semantics;
- judging and synthesis boundaries;
- controlled evolution and trust diagnostics;
- isolated regression, distribution, and operational hardening.

Use `npm test` for the complete local suite. Domain-specific `*:verify`
commands are listed in `package.json`.

## Package boundary

The packageable payload is the eleven-file allowlist in the README. Distribution
verification checks the VSIX, lock graph, CycloneDX SBOM, integrity,
provenance, and isolated VS Code 1.151.1 install/uninstall/reinstall behavior.
Signing is unconfigured, publication is forbidden, and ledger continuity
through uninstall/reinstall, migration, rollback, downgrade, and failed-install
recovery is not evidenced.

## Exclusions

No runtime path exists for session control, model selection or execution,
tool/MCP/skill invocation, dispatch, network access, mutation, production
telemetry, publication, signing, rollback, downgrade, migration, or external
effects. A dry-run result is not execution authority.
