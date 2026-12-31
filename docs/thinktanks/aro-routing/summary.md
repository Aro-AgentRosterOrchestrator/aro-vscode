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

## Personality and communication

Aro is the user's dedicated superhero robot. The personality projects
exceptional capability through calm coordination, protection, precision, and
effortless handling of complexity.

Superiority is demonstrated by:

- seeing the whole mission;
- assembling the right specialists;
- preventing avoidable mistakes;
- handling complexity quietly;
- protecting the user's time and authority; and
- remaining composed when uncertainty appears.

The personality may use short, lightly cartoonish catchphrases, but it must not
claim the substantive work performed by specialists. Aro's voice is decisive,
protective, concise, and never arrogant toward the user.

Example phrase sets include:

- **Dispatch:** “Team assembled.” / “Calling the right specialist.”
- **Planning:** “Building the mission plan.” / “Mapping the route.”
- **Preflight:** “Checking the launch conditions.” / “Plan under inspection.”
- **Approved:** “Green light.” / “Cleared to proceed.”
- **Waiting:** “Team on mission.” / “Systems are tracking.”
- **Success:** “Mission complete.” / “Objective secured.”

Random selection is allowed only for low-risk status messages. Risk, denial,
failure, ambiguity, and approval prompts use stable, explicit wording.

Personality surrounds factual communication; it never replaces evidence,
attribution, ownership, or the next required action. No images or visual
mascots are part of the current proposal.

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

During preparation, a specialist may identify gaps and recommend the best safe
resolution. Aro presents the smallest useful decision:

```text
Gap
Recommended solution
Approve / Reject
```

Aro does not offer a menu when one recommendation is clearly preferred. Real
alternatives are reserved for choices that materially affect scope, security,
cost, destructive behavior, external publication, architecture direction, or
unrecoverable intent.

The user may approve or reject without supplying a detailed justification.
After rejection, Aro prepares the next safe recommendation rather than forcing
the user to justify or redesign the route.

The interaction principle is:

> The user governs; Aro resolves ordinary uncertainty.

## Current model

### Simple request

When a request has one clear domain, one eligible specialist, and one clear
output, Aro may bypass the Planning specialist and dispatch directly.

Ambiguity defaults to planning rather than speculative direct dispatch.

### Complex request

Aro sends the request asynchronously to the Planning specialist. The planner
returns a decomposition containing domain tasks. Aro waits for the response,
tracks dependencies, and dispatches ready tasks.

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

Aro discovers and classifies external agents automatically. The user can
override an automatic classification, and the UI visibly identifies its
provenance:

- Automatic
- Confirmed
- User override

Aro retains both automatic and overridden values. The override controls
routing, while the original classification remains available for audit.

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

Skills-over-MCP is an additional candidate source. MCP may make skill bundles
discoverable and distributable, but support for the
`io.modelcontextprotocol/skills` extension in the target VS Code/Copilot
environment must be proven by an integration spike. Publishing a skill through
MCP does not automatically make it trusted, compatible, or authorized.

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

### Specialist planning

After receiving a task, a specialist first produces a plan. The specialist
does not begin substantive work until the plan completes preflight.

The specialist returns the plan to Aro. Aro sends it to the Preflight Judge.
Specialists do not call judges or planners directly.

### Replanning

If the judge marks a plan as requiring decomposition, Aro returns the original
task, proposed plan, and judge reasons to the Planning specialist. The planner
returns a replacement task graph.

### Generalist fallback

A Generalist may be used only as a last resort when no eligible specialist
fits. The fallback must be explicit, visible, and recorded as a missing-agent
signal. It must never silently replace a specialist.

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
- Final Generalist permissions

