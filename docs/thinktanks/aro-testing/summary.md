# Summary

The manual regression runner compares repeatable handoff scenarios across
before/after versions of code, agents, skills, policy, and models.

It records request and handoff inputs, task graph, routes, identities and
digests, requested and resolved models, approvals, timings, cost, judge
verdicts, execution evidence, final result, and regression classification.

The runner is isolated from production:

- fixed fixtures and expected constraints
- no destructive external effects
- controlled quota and credentials
- no real user data or production secrets
- human-readable and machine-readable evidence

Manual model benchmarks use the same representative task across selected
models and remain separate from production evidence.

