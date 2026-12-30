# Contributing

The repository is in a docs-only POC phase. Contributions should sharpen the
scope, validate an SDK claim, or provide reproducible integration evidence.

## Guidelines

- Discuss a scope or architecture change in an issue before proposing it.
- Cite official GitHub or VS Code documentation for capability claims.
- Label experimental observations separately from documented guarantees.
- Keep proposals within the one-repository/one-roster/one-flow POC boundary.
- Do not add implementation code, dependencies, compatibility shims, mocks, or
  placeholder directories before the integration spike passes.
- Never include tokens, private prompts, private repository contents, or user
  data.

## Documentation changes

Check that:

- relative links resolve;
- ownership boundaries remain consistent across all documents;
- acceptance criteria are testable;
- failure and recovery claims avoid universal rollback language; and
- unsupported future behavior is phrased as a question or proposal.

## Evidence from the integration spike

Add a concise report that identifies the SDK version, supported environment,
official API references, scenario, observed event sequence, limitations, and
gate result. Redact credentials and private content. A spike result must not be
replaced by inferred behavior from another harness.

Commit messages should describe one coherent change. Pull requests should state
which POC gate or decision they affect.
