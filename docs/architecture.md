# Runtime architecture

## Current worktree boundary

`src/extension.ts` composes the existing host-evidence commands and the
`aro.controlPlane.dryRun` command. The dry run delegates to
`runDispatchReadyDryRun` in `src/control-plane-lifecycle.ts`, then persists an
approved `DispatchReady` result through `src/durable-lifecycle-ledger.ts`.
`src/routing-planner.ts` performs the Phase 6 in-memory eligibility, graph,
specialist-plan, and bounded fallback calculation before that boundary. The
calculation selects a direct route only under conservative structured checks;
otherwise it returns Planning. The ledger is the only persistence path and
writes only the resulting strict, integrity-checked `DispatchReady` snapshot
to single-workspace VS Code `workspaceState`. Planning schedules and recovery
evidence remain in memory. Neither module has a host, dispatch, network, model,
tool, MCP, skill, publication, or external-effect path.

The ledger stores local identity, attempt, idempotency, route/approval binding,
four-state lifecycle history, and append-only sequence/checksum metadata. It
fails closed on corruption, stale attempts, conflicts, and unknown versions.
It does not store host-private state and does not implement migration,
cancellation, recovery, reconciliation, or replay.

The existing `aro.probe.*` commands retain the version-pinned no-operation
host-boundary evidence role. They are observations, not production
orchestration adapters.

The Phase 0 authorization record is bound to revision
`21020e3d02d83d999bb5e061c7438f3bea88aec1`. P009-P012 Phase 2 source is now
accepted by the separate
[Phase 2 acceptance record](production-plan/phase-2-acceptance.md) and
machine-validated by `npm run phase2:verify`. The PASS is limited to v1
contracts, ownership declarations, transition fixtures, code catalogs, Preflight
outcome consumers, and the existing DispatchReady-only reducer. Declarative
Phase 2 and Phase 3 gate contracts and validators live under `test/gates/`
and compile only into the ignored gate-output directory; they are not extension
runtime or package code. Phase 4 is separately bounded by the
[Phase 4 acceptance record](production-plan/phase-4-acceptance.md) and
`npm run phase4:verify`. The Phase 5 authority policy is likewise gate-only
under the [Phase 5 acceptance record](production-plan/phase-5-acceptance.md)
and `npm run phase5:verify`; it creates no runtime path or package entry.
Phase 6 runtime coordination is bounded by the
[Phase 6 acceptance record](production-plan/phase-6-acceptance.md) and
`npm run phase6:verify`. Phase 7 is a development-only contract boundary under
the [Phase 7 acceptance record](production-plan/phase-7-acceptance.md) and
`npm run phase7:verify`; it creates no runtime path, model host path, model
selection path, or package entry.

The package payload is explicitly limited to `out/extension.js`,
`out/control-plane-lifecycle.js`, `out/durable-lifecycle-ledger.js`,
`out/routing-planner.js`, `out/evidence.js`, and `out/probe-contract.js`, plus
package metadata, this README, and the approved version manifest. Phase 12
verifies that exact nine-file allowlist in a reproducible unsigned VSIX,
alongside a locked CycloneDX dependency SBOM and hash/provenance manifest.
Package evidence is local only; signing is unconfigured and publication is not
authorized. Isolated VS Code 1.151.1 install, uninstall, and same-version
reinstall are supported-scope evidence, while ledger continuity across
uninstall/reinstall, version migration, rollback, and failed-install recovery
are not evidenced.

## Future capability boundary

Phase 3 and Phase 4 runtime boundaries are accepted only as documented above.
Phase 5 has a contract-only gate PASS; its real host/runtime behavior remains
Excluded. Phase 6 has an in-memory no-execution Routing Gate PASS. Phase 7 has a
test-only Model Policy Gate PASS bounded to synthetic contracts; actual model
availability, selection, execution, learned activation, measurement, and review
remain Excluded. Phases 8–13 remain documented and gated in the
[production plan](production-plan/production-plan.md). There is no executable
capability registry, hidden gate-inspection command, or placeholder adapter.
Future work must enter through its named phase gate and the applicable Approved
ADR, rather than treating this dry run as general implementation authority.

## Dependency direction

```mermaid
flowchart LR
  Evidence["Existing Phase 1 host evidence"] --> DryRun["DispatchReady dry run (implemented)"]
  DryRun --> Ledger["Local workspaceState ledger (implemented)"]
  Plan["Production plan and ADR phase gates"] --> Gates["Phase 5 runtime Excluded; Phase 6 Planning only; Phases 7–13 blocked"]
  Gates -. "must be explicitly authorized" .-> Future["Future implementation (absent)"]
```

The dotted future implementation is intentionally absent from this repository's
runtime.

## Phase 1 evidence portability

The reviewed, sanitized archive under `evidence/phase-1/` supplies the default
inputs to Phase 1 closure verification and works in a clean clone. The ignored
`test-results/` directory remains the output of fresh host reproduction; the
host test checks freshly generated output through the same closure verifier.
