# Runtime architecture

## Current worktree boundary

`src/extension.ts` composes the existing host-evidence commands and the
`aro.controlPlane.dryRun` command. The dry run delegates only to
`runDispatchReadyDryRun` in `src/control-plane-lifecycle.ts`. That function
validates supplied data, performs one in-memory exact-domain route calculation,
requires narrow approval, and ends at `DispatchReady`. It has no host, dispatch,
persistence, network, model, tool, MCP, publication, UI, or external-effect
path.

The existing `aro.probe.*` commands retain the version-pinned no-operation
host-boundary evidence role. They are observations, not production
orchestration adapters.

The Phase 0 authorization record is bound to revision
`21020e3d02d83d999bb5e061c7438f3bea88aec1`. The current P009+ source and
documentation are uncommitted worktree changes and are not accepted as a Phase
2 gate. They remain ungated prototype/evidence work unless an exact-scope
acceptance record is added for a named revision.

## Future capability boundary

Phases 2–13 remain documented and gated in the
[production plan](production-plan/production-plan.md). There is no executable
capability registry, hidden gate-inspection command, or placeholder adapter.
Future work must enter through its named phase gate and the applicable Approved
ADR, rather than treating this dry run as general implementation authority.

## Dependency direction

```mermaid
flowchart LR
  Evidence["Existing Phase 1 host evidence"] --> DryRun["DispatchReady dry run (implemented)"]
  Plan["Production plan and ADR phase gates"] --> Gates["Future Phases 2–13 (blocked)"]
  Gates -. "must be explicitly authorized" .-> Future["Future implementation (absent)"]
```

The dotted future implementation is intentionally absent from this repository's
runtime.

## Phase 1 evidence portability

The ignored `test-results/` directory is required by the Phase 1 closure
verification paths and is intentionally preserved locally. It is generated
evidence rather than a portable tracked artifact, so closure verification in a
clean clone is blocked until that evidence is regenerated or sanitized and
archived in a tracked location.
