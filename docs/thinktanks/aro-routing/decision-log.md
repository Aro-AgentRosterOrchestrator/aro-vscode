# Decision log

## Confirmed

### Aro never resolves the request

**Decision:** Aro must not answer, implement, review, or otherwise resolve the
substantive request.

**Reason:** Aro must remain a coordinator, not evolve into a general-purpose
agent.

### Aro has minimal tools

**Decision:** Aro receives only the tools required for coordination, routing,
state, and observability.

**Reason:** Tool access should reflect responsibility. Substantive tools belong
to specialists.

### Aro listens while preparing

**Decision:** Aro supports incremental conversation and may prepare
asynchronously while the user is still explaining the request.

Preparation may discover candidates, skills, policy, availability,
dependencies, and capability gaps. It is non-side-effecting and must remain
separate from proposal, approval, and dispatch.

**Prepared**, **Proposed**, **Approved**, and **Dispatched** are distinct
states. Preparation changes with clarification and cannot silently become
dispatch.

**Reason:** Aro remains responsive and useful without acting before the
intent and required authority are clear.

### Planning may be asynchronous

**Decision:** Aro may send request analysis to a Planning specialist
asynchronously and continue when the planner returns a correlated result.

**Reason:** Complex planning should not block unrelated coordinator work.

### Simple requests may bypass planning

**Decision:** Aro may dispatch directly only when the request has one clear
domain, one eligible specialist, and one clear output.

Direct routing is additionally limited to requests with no unresolved
dependencies, decomposition need, or unapproved side effects. The decision
uses structured request and catalog checks only. If any condition is uncertain,
Aro uses the Planning specialist.

**Reason:** The system should avoid unnecessary planning overhead without
speculating through ambiguity. Direct routing is a conservative optimization,
not a semantic shortcut.

### Planning is a dedicated responsibility

**Decision:** Complex request analysis and decomposition belong to a Planning
specialist, not Aro.

**Reason:** Decomposition is semantic work, not thin coordination.

### Planner output is intentionally small

**Decision:** Each planned task contains five required fields:

- domain
- objective
- expected output
- dependencies
- risk level

Constraints may be added when non-obvious. The planner may also suggest skills.

Suggested skills are advisory evidence for catalog resolution, missing-skill
detection, and metrics. They do not select, authorize, or grant skills to an
agent.

**Reason:** The contract is sufficient for deterministic coordination without
duplicating the specialist's implementation plan.

### Provisional task splitting

**Decision:** The Planning specialist may split a request before assigning
final domains when it identifies independent outputs, sequential dependencies,
different effect boundaries, different risk levels, separate artifacts, or
distinct approval needs.

Every provisional task receives a governed domain before dispatch. An
unclassified task returns `NO_RIGHT_FIT`. The planner does not split merely to
make tasks smaller.

**Reason:** Splitting should reflect route and governance boundaries, not
arbitrary task size.

### Specialists plan before substantive work

**Decision:** Every selected specialist first returns a plan.

**Reason:** Planning creates a reviewable contract and enables preflight
evaluation before execution.

### Aro coordinates agents

**Decision:** Agent-to-judge and agent-to-planner transitions pass through Aro:

**Specialist → Aro → Preflight Judge → Aro → Planning specialist**

**Reason:** Aro can enforce correlation, state transitions, approval, and
metrics without interpreting substantive decisions.

### Replanning is judge-triggered

**Decision:** If the Preflight Judge determines that a plan is too complex, Aro
returns it to the Planning specialist with the original task and judge reasons.

The primary replan signals are:

- the plan spans multiple distinct domains;
- it produces independent sub-deliverables;
- dependency order is unclear;
- required tools or permissions cross the specialist's boundary;
- risky and non-risky operations are combined;
- the result cannot be verified as one expected output; or
- a governed task budget is exceeded.

The result is also classified as routing-quality evidence so Aro can
distinguish a difficult specialist plan from an avoidable planner omission.

**Reason:** Scope assessment belongs to the judge; decomposition belongs to the
planner.

### Clarification is routed by ownership

**Decision:** A `CLARIFICATION_REQUIRED` result concerning user intent is
sent to the user. A gap concerning decomposition returns to the Planning
specialist. If ownership is ambiguous, the planner receives one attempt to
resolve it before Aro asks the user.

**Reason:** The user should not be interrupted for uncertainty the planner can
safely resolve.

### Approval is bound to external effect

**Decision:** Read-only preparation does not require execution approval when
it remains inside existing host and user scope. Operations with consequential
external effects do.

Four classes govern the lifecycle:

- automatic read-only work;
- task approval for a bounded accepted outcome;
- side-effect approval for mutations; and
- publication approval for installation or external release.

Approval binds exact scope and does not follow automatically from successful
routing or preflight.

**Reason:** Approval should protect user authority without blocking ordinary
analysis and coordination.

### Miscellaneous agents are the last-resort family

**Decision:** A broad Generalist is replaced by Miscellaneous agents separated
by trust boundary, such as reader, writer, operator, and publisher roles.

Aro may use one only when no eligible domain specialist fits, selecting the
Miscellaneous agent with the minimum required permissions. The fallback must be
explicit and create a missing-agent signal.

Copilot remains authoritative for runtime permissions; Aro records the
effective boundary and must not represent unavailable permissions as usable.

**Reason:** Best-effort delivery remains available without creating one
privileged escape-hatch agent.

### `NO_RIGHT_FIT` requires best-effort recovery

**Decision:** `NO_RIGHT_FIT` must not end in a bare refusal. Aro explains the
gap, selects the strongest safe fallback, reduces scope when required, and
continues toward the most useful authorized result.

The fallback must be visible and produce a missing-agent or missing-skill
signal. Aro recommends a durable improvement for the next occurrence.

Best effort never broadens permissions, bypasses policy, or authorizes a side
effect. A blocked mutation may become analysis, planning, or a draft.

**Reason:** The user requested a result and should receive maximum safe value,
not merely a refusal.

### Missing capabilities require repeated evidence for Evolution

**Decision:** One missing agent or skill is recorded as evidence, not
immediately converted into an update proposal.

Repeated gaps with the same classified pattern may cross a governed threshold
and create an Evolution proposal requiring human approval.

**Reason:** One-off anomalies should improve the catalog without causing
continuous definition churn.

### Aro owns routing state; Copilot owns execution state

**Decision:** Aro persists request, task, route, dependency, approval,
expected-output, and display-recovery state. It references Copilot lifecycle
and execution identities rather than duplicating them.

Aro adds an attempt or idempotency primitive only when the supported Copilot
boundary has no authoritative equivalent. It does not recreate session
history, streaming, cancellation, tool state, or execution identity.

After interruption, Aro reconciles against Copilot before retrying. It may
recover completion, resume observation, continue an unstarted logical
operation, or retain `outcome unknown`. It never replays blindly.

Exact restart and event guarantees remain subject to approval by executable Copilot harness
evidence through
[VAL-005](../../adr/validation-register.md#val-005-restart-reconciliation).
The Recovery owner placeholder is TBD; this contract closes only when repeatable
disconnect and restart scenarios prove the selected recovery action,
correlation identity, and `outcome unknown` behavior without blind replay.

**Reason:** Aro needs recoverability without mirroring private or unsupported
Copilot state.

### Quality is judged separately from execution

**Decision:** Every substantive task passes a read-only Quality Judge before
Aro presents mission completion. Execution evidence and quality evidence are
reported separately.

Execution may be agent-attested, Copilot-reported, host-observed, or
postcondition-verified. Quality may be accepted, require rework, be rejected,
or return `NO_RIGHT_FIT`.

Judge and workflow events produce advisory metrics for later Evolution. They
do not silently alter trust, routing, agents, or skills.

**Reason:** A completed operation can still be poor, while an uncertain
execution can still produce an independently verified artifact.

### Metrics influence proposals, not active policy

**Decision:** Aro collects routing, replan, judge, fallback, completion,
and capability-gap metrics for recommendations.

Metrics do not silently change active ranking, trust, agents, or skills.
Changing ranking requires a governed policy update. Changing a definition
requires an approved Evolution proposal. Subsequent metrics compare the new
and previous versions.

**Reason:** Learning must be observable, reversible, and attributable rather
than becoming hidden self-modification.

### Performance is a monitored trade-off

**Decision:** Aro measures latency and quality together. Performance work may
propose safe caching, event-driven invalidation, parallel read-only
preparation, lazy loading, or bounded reconciliation.

No optimization silently removes authority, provenance, preflight, quality, or
evidence requirements.

**Reason:** Routing correctness must remain governed, while added mechanisms
must justify their cost.

### Multi-specialist results use a Synthesis specialist

**Decision:** A dedicated Synthesis specialist combines accepted outputs from
multiple specialists into one attributable result. Aro only coordinates the
synthesis and checks completeness.

The synthesized result passes the Quality Judge before presentation.

This role begins as an experiment and is subject to quality and latency
metrics.

**Reason:** Aro must not become the substantive aggregator simply because it
coordinated the work.

### Static, versioned domains

**Decision:** The planner classifies tasks using a static, versioned domain
list:

- Product
- Experience
- Architecture
- Code
- Infrastructure
- Data
- AI
- Security
- Research
- Content
- Coordination

**Reason:** Agents loaded in Copilot can be preclassified, giving Aro a
governed first routing filter without runtime semantic classification.

The list is stable for a product version. New specialties normally become
skills. A new domain requires a distinct, recurring policy, agent, trust, or
metric boundary rather than merely a new subject area.

### `NO_RIGHT_FIT`

**Decision:** The planner returns `NO_RIGHT_FIT` when a subtask cannot be
classified confidently. Aro also reports `NO_RIGHT_FIT` when no eligible
specialist can be selected.

**Reason:** A close but unsupported domain assignment is less trustworthy than
an explicit capability gap.

### One base agent per domain

**Decision:** Aro provides one base agent per domain. Skills provide
specialization inside that domain.

**Reason:** It keeps the stable catalog aligned with the static domain list.

### Agents represent trust boundaries

**Decision:** Create a separate agent when tools, permissions, model, or
context isolation materially differ. Create a skill when only repeatable
procedure or domain knowledge differs.

Skills cannot expand an agent's permissions.

**Reason:** This minimizes context, enforces least privilege, and prevents
instruction conflicts.

### Domain Advisors become metadata

**Decision:** Domain Advisors are not runtime agents. Their selection
knowledge is represented as precomputed agent and domain catalog metadata.

**Reason:** Runtime advisors add round trips without owning a distinct
execution boundary.

### External agents are cataloged

**Decision:** All loaded agents, including external agents, are normalized
into the same routing catalog.

**Reason:** Aro must route across the agents actually available to Copilot,
not only Aro-provided agents.

### Automatic classification with user override

**Decision:** Aro classifies discovered external agents automatically. The
user may override the classification.

The UI must show whether the value is Automatic, Confirmed, or User override.
An override controls routing, while the automatic value remains retained for
audit.

**Reason:** Automatic discovery keeps onboarding inexpensive, while user
review corrects imperfect inference.

### Catalog metadata preserves provenance

**Decision:** Catalog values distinguish declared, observed, inferred,
user-overridden, and verified metadata. Aro retains every source value and
selects one visible effective value for routing.

Host-observed evidence has precedence for runtime facts. Verified values
outrank inference. User overrides outrank automatic inference for governed
classification.

**Reason:** Routing can remain explainable without collapsing publisher claims,
host facts, automatic inference, and user policy into one undifferentiated
claim.

### Domain agents use role baselines, not broad tool loading

Reader, Writer, Operator, and Publisher remain permission-role baselines.
They do not imply that every compatible tool or MCP server is loaded.

Copilot remains authoritative for runtime tool and MCP availability. Aro
prepares a task-scoped eligible capability set and relies on the host to load
only what the selected route requires. A newly discovered server does not
automatically become eligible or active for any agent.

Tool and MCP context cost is measured. Lazy preparation, capability narrowing,
and bounded relevance limits are preferred over globally enabling all
capabilities.

Current documentation supports defining the tool restriction, MCP tool
selection, skills, model, and agent selection when a custom-agent session is
created. It does not prove that an already running session can be safely
reconfigured or that narrower tools produce a specific token saving.

### The catalog overlays Copilot discovery

**Decision:** Copilot remains authoritative for loaded runtime objects,
available tools and skills, supported models, effective permissions, and
resolved identity. Aro records references to exposed metadata and timestamps.

Aro adds only governed domain classification, user override, task suitability,
trust, verification, policy, routing evidence, and approval data. Unsupported
fields remain unknown rather than being scraped or emulated.

**Reason:** Aro must not create a replacement Copilot registry.

### Agents and skills are independent catalog entities

**Decision:** Skills are not permanently embedded in or allowlisted by an
agent. Aro dynamically selects task-scoped skills from independent skill
metadata.

The agent and task must be compatible with the skill's required capabilities,
tools, and permissions. The task may require multiple skills, and a skill may
be compatible with multiple agents.

The selected agent may use only the approved task-scoped skill set. Skill
activation never grants tools or permissions.

**Reason:** Dynamic compatibility supports external and MCP-hosted skills
without duplicating skill lists across agents, while task scoping prevents
unrelated skill selection.

### Classic skills remain available

**Decision:** Local Workspace and User skills, Aro-provided skills,
agent-packaged skills, and agent-plugin skills remain supported sources.

**Reason:** Skills-over-MCP is additive and must not require existing skill
definitions to be replaced.

### Copilot owns skill distribution

**Decision:** Aro follows Copilot's supported skill sources: local skills and
skills bundled in agent plugins. MCP servers are cataloged as tool and
capability providers, not assumed to be skill loaders.

The `io.modelcontextprotocol/skills` extension is excluded from the current
contract until Copilot explicitly supports it and an integration spike proves
the full lifecycle. Aro introduces no shim.

**Reason:** The design should use the host's supported customization path
instead of duplicating or emulating it.

### Unreviewed skills remain visible

**Decision:** External skills that may be useful but are not yet approved
remain visible as reviewable. Aro does not activate or silently hide them.

**Reason:** Fail-closed policy should not conceal potential capability gaps.

### Agent and skill integrity is verified

**Decision:** Every agent and skill record preserves identity, version, source,
SHA-256 digest, provenance, signature status when available, and trust state.

A changed digest invalidates prior approval until the new version is reviewed.
Signatures and provenance provide evidence but do not grant permissions or
automatic trust.

**Reason:** Routing must bind to the exact artifact that was reviewed, not only
its display name or version label.

### Skill identity is stable across sources

A skill is identified by:

```text
sourceType
sourceId
skillName
version
sha256
```

Host-native IDs and source URIs remain provenance. A digest change creates a
new identity version and invalidates previous approval.

Only Aro-owned `aro-agents` and `aro-skills` extension or plugin origins are
inherently trusted. User, Workspace, marketplace, and third-party artifacts
remain untrusted or become trusted through explicit verification and policy.

### Digest changes revoke future use

**Decision:** A changed agent or skill digest immediately stops new activation
of that identity. Historical evidence remains preserved.

In-flight use is reconciled, the new digest is separately classified, and
future routing remains blocked until the new version is reviewed and approved.
Aro may continue the route only with another eligible reviewed candidate.

**Reason:** Trust is bound to reviewed bytes, while historical audit must
remain immutable and attributable.

### Miscellaneous agents follow normal preflight

**Decision:** Miscellaneous fallback agents use the same specialist-plan,
Preflight Judge, approval, and Quality Judge lifecycle as domain specialists.
Last-resort priority changes neither governance nor verification requirements.

**Reason:** A fallback route must not become a control bypass.

