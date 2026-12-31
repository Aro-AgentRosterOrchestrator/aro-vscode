# Aro routing and dispatch

- **Status:** Exploring
- **Decision owner:** Unassigned
- **Last updated:** 2026-12-31

## Intent

Design Aro as a thin, asynchronous dispatcher. Aro coordinates request
analysis, task dispatch, judging, replanning, and completion. It never resolves
the user's request itself and should expose the minimum tools required to
coordinate that lifecycle.

## Documents

- [Summary](summary.md) — the current proposal in one page
- [Routing flow](routing-flow.md) — the confirmed workflow and boundaries
- [Decision log](decision-log.md) — confirmed decisions and rationale
- [Open questions](open-questions.md) — unresolved choices

## Current conclusion

Simple requests may be dispatched directly when one domain, one specialist, and
one expected output are clear. Complex or ambiguous requests are sent
asynchronously to a dedicated Planning specialist. Every selected specialist
then plans before substantive work, and Aro coordinates Preflight Judge review
and any required replanning.

