# Decision log

## Confirmed

### Domains own model policy, not a model

One domain may use different model profiles for discovery, deep design,
execution, review, or documentation.

### Compatibility precedes quality

Copilot support, agent compatibility, required constraints, availability,
and policy must pass before ranking.

### Initial quality is unknown

Without enough evidence, Aro uses the user or Workspace default and records
the resolved model. Cost is a known input; quality remains unknown.

### User policy is authoritative

Task, Workspace, and User overrides may define preferred, fallback, blocked,
cost, and latency policy without forcing an unsupported model.

### Feedback is natural, not solicited

Aro does not request ratings. Explicit user comments become candidate evidence.
Silence is not feedback, and intensity does not replace attribution.

### Policy changes remain human-gated

Benchmarks, production evidence, and feedback may recommend a model-policy
change, but never apply it silently.

