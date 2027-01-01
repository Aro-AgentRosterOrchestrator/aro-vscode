# Phase 8 acceptance record

- **Status:** Approved after independent audit
- **Base repository revision:** `900189a`
- **Acceptance boundary:** Read-only deterministic judging and synthesis
  **contract gate only**

## Authorized scope

The Phase 8 P033-P036 boundary is implemented only by the strict v1 schema,
synthetic fixture, deterministic test evaluator, focused tests, and verifier.
It covers:

- separate deterministic Preflight and Quality evaluation of supplied,
  structured artifacts;
- five 0-4 criteria, the four Architecture/Code/Research/Plan evidence
  templates, and immediate critical scope, permission, or safety failure;
- execution-evidence levels kept separate from quality, with missing
  authoritative evidence represented as `outcome-unknown`;
- same-specialist rework, invalidated rejected attempts, independently
  accepted multi-specialist inputs, separate Synthesis authorship, and an
  explicit degraded final-review contract when independence is unavailable;
- disagreement retention with the safer quality outcome, plus required
  escalation for consequential unresolved disagreement;
- Phase 7's strict review-model independence contract, including its degraded
  fail-closed result; and
- a synthetic human calibration baseline marked experimental, unvalidated,
  and P2-open.

The machine gate is:

```bash
npm run phase8:verify
```

## Validation disposition

This is contract evidence only. It implements the authorized gate-only
P033-P036 boundary but does not close VAL-008, VAL-018, or VAL-026 production
evidence. VAL-008 has no model-independence execution claim and fails closed.
VAL-018 explicitly remains open for real human fixtures and interruption,
false-outcome, override, and latency evidence. VAL-026 is versioned by fixture
but no real Judge consumer or model is exercised.

## Exclusions

This record does not authorize or implement:

- a Judge model call, model selection, extension runtime call, host call, or
  real AHP/Copilot behavior;
- dispatch, routing, approval, policy activation, or execution;
- artifact mutation, publication, network, MCP, skill, tool, or external
  effects;
- substantive synthesis by Aro;
- claimed production independence, quality, latency, cost, or calibration; or
- any runtime or package entry.

Every operation counter is fixed at zero and the fixture is synthetic. The gate
is development-only and is absent from the runtime payload.
