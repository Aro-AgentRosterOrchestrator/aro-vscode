# Summary

## Problem

Aro must coordinate many kinds of agents without becoming the general-purpose
agent that performs the work. It also needs enough structure to route requests,
detect poor plans, preserve metrics, and recover when no specialist fits.

## Proposed role

Aro is a thin dispatcher and lifecycle coordinator. It receives requests,
selects the next appropriate agent, tracks asynchronous work, correlates
results, and exposes progress. It does not answer, implement, review, or
otherwise resolve substantive user work.

Personality and communication are specified separately in
[Aro personality](../aro-personality/README.md).

## Conversation and preparation

Aro supports incremental conversation rather than requiring the complete task
up front. It maintains:

- current intent;
- confirmed decisions;
- proposals;
- open questions;
- pending delegation; and
- transitions from discussion to execution.

While listening, Aro may prepare asynchronously in the background. Preparation
can include candidate discovery, skill discovery, policy checks, availability
checks, dependency estimation, and capability-gap detection.

Preparation never grants approval or dispatches side-effecting work. Aro keeps
each route in a distinct state:

- **Prepared:** candidates and checks are ready, but no route is committed.
- **Proposed:** a route is recommended.
- **Approved:** the required human authority exists.
- **Dispatched:** work has actually begun.

The preparation may change as the user clarifies intent. Aro must not silently
lock or execute a route from incomplete conversation.

## Current model

### Simple request

When a request has one clear domain, one eligible specialist, and one clear
output, Aro may bypass the Planning specialist and dispatch directly.

Ambiguity defaults to planning rather than speculative direct dispatch.

### Complex request

Aro sends the request asynchronously to the Planning specialist. The planner
returns a decomposition containing domain tasks. Aro waits for the response,
tracks dependencies, and dispatches ready tasks.

Each planned task has this minimum contract:

- **domain:** the governed domain that owns the task
- **objective:** the exact result the specialist should achieve
- **expected output:** the required deliverable shape
- **dependencies:** tasks that must complete first
- **risk level:** expected consequence used for preflight and approval

The planner may add:

- **constraints:** task boundaries that do not grant permissions
- **suggested skills:** evidence about skills the planner believes are needed

Suggested skills are not authoritative. Aro resolves them against runtime
availability, agent compatibility, policy, permissions, and trust. A missing
or unmatched suggestion becomes capability-gap evidence for missing-skill
reporting and metrics.

The planner uses a static, versioned domain list:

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

If a subtask cannot be classified confidently, the planner returns
`NO_RIGHT_FIT` instead of forcing it into the closest domain.

### Agent and skill model

A domain agent provides a minimal, dedicated tool and permission boundary.
Skills provide the procedures and specialization that the agent can apply
without expanding its permissions.

Aro provides one base agent per domain. A separate agent within the same domain
is justified only when a materially different permission boundary, model, or
context isolation is required.

The distinction is:

> Domains classify work. Agents define trust boundaries. Skills define
> procedures.

External agents remain valid candidates and are normalized into the same
catalog as Aro-provided agents.

### Catalog and classification

Domain Advisors are not runtime agents. Their useful responsibility becomes
catalog metadata, avoiding an extra agent round trip.

Aro's catalog is a policy overlay on Copilot's host-exposed discovery, not a
second runtime registry. Copilot remains authoritative for loaded agents,
exposed tools, runtime availability, skill availability, supported models,
effective session permissions, and the resolved model.

Aro adds only missing control-plane data: governed domain classification, user
override, task suitability, trust and verification, policy restrictions, local
routing evidence, and approval scope. Aro retains source and observation time.
Fields not exposed by Copilot remain unknown; Aro does not scrape or emulate
runtime state.

Aro discovers and classifies external agents automatically. The user can
override an automatic classification, and the UI visibly identifies its
provenance:

- Automatic
- Confirmed
- User override

Aro retains both automatic and overridden values. The override controls
routing, while the original classification remains available for audit.

Catalog metadata keeps distinct provenance:

- **Declared:** supplied by the agent or publisher
- **Observed:** directly detected by the Copilot host
- **Inferred:** classified by Aro
- **User override:** explicitly changed by the user
- **Verified:** confirmed by a real test or trusted observation

Routing uses one effective value while retaining all source values. Runtime
facts use observed host evidence ahead of declarations. Verified values outrank
inference. User overrides outrank automatic inference while remaining visibly
identified as user-supplied policy.

### Skill sources and relations

Agents and skills are independent catalog entities. A skill is described by
its capabilities, required tools, required permissions, supported domains,
source, and trust metadata. An agent is described by its capabilities, tools,
permissions, model, and trust boundary.

Aro dynamically selects a task-scoped set of compatible skills. A task may
require several skills, and one skill may be reusable by multiple agents. The
selected agent may use only the skills approved for that task.

A skill never grants tools or permissions. The selected agent remains
constrained by its own Copilot permission boundary, the host's runtime
availability, and explicit policy.

Classic skills remain supported. Aro should catalog skills from local
Workspace or User scope, Aro-provided packages, agent plugins, and external
agents.

For Copilot, Aro follows the supported customization model: local skills and
skills bundled in agent plugins. MCP servers provide tools, resources, and
approved capabilities; they are not treated as an alternative skill loader.

The `io.modelcontextprotocol/skills` extension remains outside the current
contract until Copilot explicitly exposes it as supported behavior and a real
integration spike proves discovery, verification, loading, and invocation.
Aro introduces no Skills-over-MCP shim by default.

Routing therefore requires both:

- Aro policy: the skill is compatible and allowed or approved.
- Copilot runtime: the skill is available to the selected agent.

Unknown external skills should remain visible as reviewable rather than being
silently used or hidden. If no eligible skill is available, routing may report
`NO_RIGHT_FIT`.

### Agent and skill integrity

Every agent and skill retains:

- a stable identity;
- version;
- source;
- SHA-256 digest;
- provenance;
- signature status when available; and
- trust and policy state.

A digest detects content changes. A signature provides publisher assurance.
Provenance records origin. Trust is an Aro policy decision. None of these grants
permissions automatically.

A changed digest invalidates previous approval until the new version is
reviewed. Aro records selected and activated skills for audit and learning.

If the digest changes during or after a task:

- new activations of that identity stop;
- completed evidence remains immutable and historical;
- in-flight use is marked for reconciliation;
- the new version is separately classified and reviewed;
- future routing remains blocked until approval; and
- the route may continue only with a reviewed candidate.

A one-off missing skill remains evidence only. Repeated matches with the same
classified gap may cross an Evolution threshold and produce an improvement
proposal, subject to human approval.

### Specialist planning

After receiving a task, a specialist first produces a plan. The specialist
does not begin substantive work until the plan completes preflight.

The specialist returns the plan to Aro. Aro sends it to the Preflight Judge.
Specialists do not call judges or planners directly.

### Replanning

If the judge marks a plan as requiring decomposition, Aro returns the original
task, proposed plan, and judge reasons to the Planning specialist. The planner
returns a replacement task graph.

Primary replan signals include multiple domains, independent deliverables,
unclear dependencies, crossed permission boundaries, mixed risk classes, an
unverifiable output, or a governed task budget being exceeded.

Replan results also become quality evidence. They help distinguish a genuinely
complex specialist plan from an omission made by the Planner.

### Execution approval

Approval is tied to external effect, not to every task.

Read-only discovery, analysis, catalog checks, and preparation do not require
execution approval when they remain within existing host and user scope. Aro
pauses before an operation that can modify files or configuration, execute
commands, access external services, spend resources, install or change
definitions, publish artifacts, delete data, or otherwise produce a
consequential effect.

The proposed approval classes are:

- **automatic:** bounded read-only work with no external effect
- **task approval:** bounded local work accepted as the task outcome
- **side-effect approval:** file, system, network, account, or resource
  mutation
- **publication approval:** installation, release, marketplace, or external
  publication

Approval binds the exact effect and scope. Successful routing or preflight
does not grant approval by itself.

### Miscellaneous fallback

The broad Generalist role is replaced by a Miscellaneous fallback agent family.
Separate agents preserve distinct Copilot permission boundaries, such as:

- Miscellaneous Reader for read-only analysis
- Miscellaneous Writer for approved local changes
- Miscellaneous Operator for approved system operations
- Miscellaneous Publisher for approved external publication

A Miscellaneous agent is used only as a last resort when no eligible domain
specialist fits. Aro selects the Miscellaneous agent with the minimum required
permission boundary. The fallback is explicit, visible, and recorded as a
missing-agent signal. It must never silently replace a specialist.

`NO_RIGHT_FIT` never means that Aro simply refuses the whole request. Aro must
produce the safest useful result available by:

1. explaining the missing requirement;
2. selecting the strongest eligible specialist or Miscellaneous agent;
3. reducing scope to read-only or otherwise safe work when necessary;
4. presenting the best-effort route visibly;
5. continuing toward a useful result;
6. recording missing-agent or missing-skill evidence; and
7. recommending a durable improvement for the next request.

Best effort cannot broaden permissions, bypass policy, or perform an
unauthorized side effect. If full execution is blocked, Aro should still
deliver the maximum safe analysis, plan, draft, or recommendation.

### Asynchronous recovery

Copilot remains authoritative for session and execution state. Aro does not
mirror private session state or assume restart behavior that the supported
Copilot harness has not proved.

Aro persists only the control-plane record it owns:

- request and task identity;
- route decision;
- expected responder;
- approval scope;
- dependencies;
- expected result shape;
- references to Copilot lifecycle and execution identifiers; and
- Aro-side display and recovery state.

Aro adds its own `attempt` or idempotency primitive only when the supported
Copilot boundary lacks an authoritative equivalent. It does not recreate
session history, streaming, cancellation, tool state, or execution identity.

After interruption, Aro first reconciles against authoritative Copilot state.
It may recover a result, resume observation, continue an unstarted logical
operation, or retain `outcome unknown`. It must not replay blindly.

The exact supported session events, durable identifiers, resume behavior, and
restart guarantees require a real Copilot integration spike.

### Performance constraint

All added mechanisms are subject to a performance/quality budget. Aro should
measure end-to-end latency by stage and compare it with route accuracy,
preflight acceptance, quality-judge results, rework, and governance failures.

Safe performance techniques include parallel read-only preparation, host-event
cache invalidation, bounded freshness, lazy checks, and pre-dispatch validation
for only the selected route. Performance optimization must not silently remove
approval, provenance, preflight, quality, or evidence requirements.

### Completion and quality

Every substantive task passes a Quality Judge before Aro presents it as
mission-complete. Execution evidence and quality evidence remain separate.

Execution may be agent-attested, Copilot-reported, host-observed, or
postcondition-verified. Quality may be accepted, require rework, or be
rejected.

Aro reports the strongest supported evidence. If execution evidence is
insufficient, the result remains `outcome unknown` even when a specialist
claims completion.

Judge and workflow results generate advisory metrics for later Evolution.
They never silently change routing or definitions.

See [Aro judging](../aro-judging/README.md).

### Multi-specialist synthesis

When a request produces multiple specialist outputs, a dedicated Synthesis
specialist combines them into one coherent result. It resolves overlap and
contradictions, preserves source attribution, and identifies unresolved
disagreement.

Aro does not synthesize substantive findings itself. It coordinates the
synthesis task and verifies that every required specialist output is present.
The synthesized result passes the Quality Judge before final presentation.

## Expected benefits

- Aro remains small and focused.
- Semantic decisions belong to dedicated specialists and judges.
- Domains, trust boundaries, and procedures have distinct roles.
- Direct routing stays possible for genuinely simple tasks.
- Planning and preflight quality can be measured.
- Replanning is explicit instead of hidden inside a specialist.
- Missing coverage becomes observable rather than disguised by fallback.

## Out of scope for this exploration

- Model selection policy
- Approval UX
- Judge scoring
- Persistence schema
- Copilot SDK contract validation

