# ADR validation register

This register tracks executable questions that do not change the current ADR
authority unless evidence disproves an assumption.

## P1 — Implementation gates

| Question | Linked decision | Required evidence |
| --- | --- | --- |
| Which Copilot APIs expose supported agent, tool, model, and session state? | ADR-0001, ADR-0002, ADR-0005 | Versioned host spike with effective observations |
| How are ambiguous outcomes reconciled after restart? | ADR-0001 | Repeatable disconnect and restart scenarios |
| Which model evidence is trusted and how is it refreshed? | ADR-0004 | Comparable result and evidence-version samples |
| How does requested-model fallback resolve? | ADR-0004 | Requested/resolved observations across unavailable-model cases |
| How is review-model independence applied? | ADR-0004 | Paired review experiments and documented fallback |
| How is the regression corpus represented? | ADR-0005 | Versioned fixtures and expected-state schemas |
| How does the runner enforce fixture-only scope? | ADR-0005 | Out-of-scope mutation failure tests |

## P2 — Evidence and tuning

| Question | Linked decision | Required evidence |
| --- | --- | --- |
| Do narrow tools measurably reduce token and latency cost? | ADR-0002 | Controlled sessions with identical tasks |
| Is Skills-over-MCP natively supported by Copilot? | ADR-0002 | Target-version host evidence; no shim assumption |
| Which signature formats can the host verify? | ADR-0002 | Supported API and artifact verification tests |
| What model weighting is effective? | ADR-0004 | Comparable quality/cost/latency samples |
| What establishes a learned model profile? | ADR-0004 | Sample, confidence, and regression thresholds |
| Does judge calibration improve normal flow? | ADR-0003 | Human-fixture agreement and interruption metrics |
| What benchmark cost limit is safe? | ADR-0005 | Quota and user-confirmation evidence |
| How is statistical flakiness reported? | ADR-0005 | Repeated-run variance data |
| How often can personality accents repeat without harming normal flow? | Personality thinktank | Interaction and interruption evidence |
| Which personality-disable states and tone profiles are necessary? | Personality thinktank | Accessibility and user-preference experiments |

## Acceptance rule

ADRs remain **Proposed** until a named decision owner accepts them. Evidence
may close a validation item, narrow an ADR, or trigger a superseding ADR.
