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

### Model policy uses explicit precedence

The effective order is:

```text
hard global restrictions
→ task policy
→ Workspace policy
→ User policy
→ learned/default policy
→ Copilot fallback
```

Hard global restrictions cannot be overridden by a lower scope. The effective
value and source remain in the audit record.

### External-agent model compatibility can restrict eligibility

An external agent may declare allowed or required models. The declaration is
metadata, while Copilot host observation remains authoritative for runtime
availability.

Aro intersects agent compatibility, Copilot availability, task policy, and
user policy. If effective compatibility cannot be verified, that agent is
ineligible for the model-sensitive route and Aro selects another candidate.

An agent without a declared restriction follows normal model policy.

### Feedback is natural, not solicited

Aro does not request ratings. Explicit user comments become candidate evidence.
Silence is not feedback, and intensity does not replace attribution.

### Policy changes remain human-controlled

Benchmarks, production evidence, and feedback may recommend a model-policy
change, but never apply it silently.

