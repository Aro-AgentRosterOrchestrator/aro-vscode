# Phase 4 acceptance record

- **Status:** Approved after independent audit
- **Approver/authorizer:** @SteeveGL
- **Authorization date:** 2027-01-01
- **Base repository revision:** `94da96c3c36eec7035bcab351794a5a43c79cc4d`

## Authorized scope

@SteeveGL explicitly authorized completion of the production Phase 4 Durability
Gate after audit. This record bounds P017/P018 implementation to:

- a strict v1 durable local control-plane ledger in one VS Code Extension Host
  process for a single workspace's `workspaceState`;
- snapshots generated only from the real `runDispatchReadyDryRun` calculation
  when it reaches `DispatchReady`;
- identity, attempt, idempotency, sequence, previous-checksum, and head-integrity
  fields;
- append-only logical event history, exact approval/route binding, stale-attempt
  rejection, exact duplicate no-op, and fail-closed corruption;
- unknown persisted versions failing closed without migration or repair;
- P018 fixtures classifying missing correlation/evidence, cancellation,
  disconnect, and host recovery as `Excluded`, `outcome unknown`, and
  no-replay;
- runtime packaging, a strict schema, verifier, focused tests, and documentation.

The machine gate is:

```bash
npm run phase4:verify
```

The real `aro.controlPlane.dryRun` command calls the ledger only after the
current pure calculation returns an approved `DispatchReady` result.

## Exclusions

This authorization does not permit or imply:

- cancellation, restart, disconnect, recovery, reconciliation, replay, retry, or
  cancellation of any host/Copilot operation;
- an Agent Host/AHP operation, session/control, model request, tool invocation,
  skill/MCP use, approval UI, dispatch, external effect, network use, quota use,
  publication, or authentication;
- persistence of host-private session, turn, execution, tool, model, quota, or
  authentication state;
- `Dispatched`, `Executing`, `Completed`, `Failed`, `Cancelled`, or any
  generated terminal/outcome-unknown lifecycle state;
- conversion of missing authoritative evidence into complete, failed,
  cancelled, rollback-safe, or retry-safe;
- state migration until a real future persisted version has a separately
  approved source-to-target migration fixture;
- multi-workspace/global persistence, cross-process write coordination, or
  host reconciliation.

## Evidence and supersession

The implementation remains bound to the stated base revision and the Phase 1
Excluded host-operation dispositions. Passing local durability evidence does
not supersede those exclusions or authorize Phase 5+ behavior.
