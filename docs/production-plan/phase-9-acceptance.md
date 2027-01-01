# Phase 9 acceptance record

- **Status:** Approved contract-only gate after independent audit
- **Base repository revision:** `bef04eb`
- **Acceptance boundary:** Strict gate-only synthetic Evolution evidence

## Authorized scope

P037-P040 are implemented only by the strict v1 schema, synthetic fixture,
pure gate evaluator, focused tests, and verifier. The gate:

- retains attributable capability gaps through an append-only, digest-bound
  ledger;
- requires three comparable skill failures, or five comparable agent gaps;
- admits one explicit permission, model, tool, trust, or context boundary gap
  for an agent proposal, while rejecting other one-off gaps as change evidence;
- creates versioned proposal, operation, and inverse identities using Phase 3
  artifact identity concepts;
- uses distinct synthetic proposer, deterministic evaluator, and simulated
  approver labels without claiming authenticated production role separation;
- binds approval to the proposal digest and exact approved operation;
- includes confidence, coverage, impact, risk, guarded reversibility, sample
  size, and independent-signal fields;
- reuses a Phase 8 Quality evaluation and records before/after route, quality,
  rework, latency, cost, and fallback regression scenarios;
- simulates exact application only when the preimage still matches;
- simulates guarded inverse compensation only when the expected post-state is
  still current, preventing overwrite of a later state; and
- gates a candidate, review-triggered learning-class retention policy without
  silent expiry and with immutable audit history.

The machine gate is:

```bash
npm run phase9:verify
```

## Validation disposition

This is synthetic contract evidence only. It proves the authorized
development-only gate behavior and does not close production Evolution
evidence. VAL-019 confidence promotion, VAL-020 evaluation independence, and
VAL-021 learning-class retention remain explicitly synthetic and P2-open.
No confidence promotion, production independence, retention treatment, or
policy activation is claimed.

## Exclusions

This record does not authorize or implement:

- a catalog write or artifact/repository mutation;
- activation, model selection, host access, model/tool/MCP/skill execution, or
  session construction/control;
- a real human approval or approval-policy change;
- network access, publication, an extension runtime call, or any external
  effect;
- a production Evolution runtime, automatic application, rollback, or
  compensation; or
- closure of VAL-019, VAL-020, or VAL-021.

Every operation counter is fixed at zero. Apply and compensation return
simulation-only results and the gate is absent from the runtime payload.
