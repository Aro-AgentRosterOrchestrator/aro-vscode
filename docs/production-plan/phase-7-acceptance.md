# Phase 7 acceptance record

- **Status:** Approved after independent audit
- **Approver/authorizer:** @SteeveGL
- **Authorization date:** 2027-01-01
- **Base repository revision:** `1ebcf59`
- **Acceptance boundary:** Fail-closed model-policy **contract gate only**

## Authorized scope

The authorized Phase 7 P027-P032 boundary is implemented only by the strict v1
schema, synthetic fixture, validator, focused tests, and verifier. It covers:

- exact precedence from hard global restriction through task, Workspace, User,
  learned/default, and Copilot fallback policy;
- hard-global blocking that lower scopes cannot override;
- separate requested, contract-resolved, and unobserved actual identities;
- host-observed availability as authoritative over declarations;
- fail-closed unknown compatibility;
- deterministic, attributable fallback reasons;
- evidence provenance, comparable host/model/agent/policy inputs, freshness,
  refresh triggers, accepted evidence, and revocation;
- weighting that never admits an ineligible candidate and never marks unknown
  quality as best;
- unvalidated learned-profile candidate thresholds that remain disabled; and
- model-family review independence with an explicit degraded fail-closed
  result.

The machine gate is:

```bash
npm run phase7:verify
```

The fixture is synthetic contract data, not real-host evidence. It makes no
quality, cost, latency, availability, or model-identity claim about a real
host.

## Validation disposition

The contract closes the authorized gate-only implementation boundary for
P027-P032. VAL-006 through VAL-010 remain unclosed for production evidence:
real-host fallback, comparable measurements, reviewed weighting, learned
threshold experiments, and independent review execution are not performed.
P030 and P031 therefore establish only non-runtime invariants; P028 establishes
evidence governance rather than proof of evidence freshness intervals.

## Exclusions

This record does **not** authorize or implement:

- host, Agent Host, AHP, session, selected/effective, permission, or actual-model
  observation;
- model availability calls, model selection, model invocation, or any review
  execution;
- production use of the gate code or integration into a dry run, lifecycle,
  dispatch, ledger, or package entry;
- cost, latency, token, behavior, quality, or benchmark measurements;
- fabricated real-host evidence;
- learned-policy activation or silent/implicit policy mutation;
- policy changes without attributable evidence and explicit human approval; or
- any dispatch, network, publication, tool, MCP, skill, UI, or external effect.

Every expected resolution is a contract assertion with `selectionPerformed`
and `hostCallPerformed` set to `false`; actual identity remains unobserved.
The gate is development-only, absent from the runtime payload, and does not
advance the Phase 1 exclusions.
