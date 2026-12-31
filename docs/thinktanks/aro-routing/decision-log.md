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

### Aro has a superhero-robot personality

**Decision:** Aro is presented as the user's dedicated superhero robot:
exceptional, calm, protective, concise, and slightly larger than life.

Aro may use short catchphrases in communication, including occasional
randomized alternatives for low-risk states such as dispatch, waiting, and
success.

Critical messages about risk, denial, failure, uncertainty, or approval use
stable wording and remain explicit. Personality never replaces evidence or
claims specialist work as Aro's own.

**Reason:** The voice gives Aro a recognizable identity while preserving
trust, operational clarity, and the user's authority.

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

### Gaps arrive with one recommendation

**Decision:** When preparation identifies a gap, Aro presents the gap, one
recommended solution, and a concise approve or reject action.

Aro avoids option menus unless the choice materially affects scope, security,
cost, destructive behavior, external publication, architecture direction, or
intent that cannot be inferred safely.

The user is not required to justify a rejection. Aro prepares another safe
recommendation.

**Reason:** Ordinary uncertainty should be resolved by the system, reserving
the user's attention for genuinely consequential decisions.

### Planning may be asynchronous

**Decision:** Aro may send request analysis to a Planning specialist
asynchronously and continue when the planner returns a correlated result.

**Reason:** Complex planning should not block unrelated coordinator work.

### Simple requests may bypass planning

**Decision:** Aro may dispatch directly only when the request has one clear
domain, one eligible specialist, and one clear output.

**Reason:** The system should avoid unnecessary planning overhead without
speculating through ambiguity.

### Planning is a dedicated responsibility

**Decision:** Complex request analysis and decomposition belong to a Planning
specialist, not Aro.

**Reason:** Decomposition is semantic work, not thin coordination.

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

**Reason:** Scope assessment belongs to the judge; decomposition belongs to the
planner.

### Generalist is a last resort

**Decision:** Aro may route to a Generalist only when no eligible domain
specialist fits.

The fallback must be explicit and create a missing-agent signal.

**Reason:** It preserves delivery while making capability gaps visible.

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

### Skills-over-MCP is a gated source

**Decision:** Aro may design for skills published through the MCP Skills
extension, but must not assume native support in the target VS Code and
Copilot environment.

Adoption requires executable evidence that the host can discover, retrieve,
verify, and load such skills.

**Reason:** MCP server support and the Skills-over-MCP extension are related
but distinct capabilities. Discovery through MCP does not grant trust or
authorization.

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

## Proposed, not confirmed

### Preflight for the Generalist

The Generalist will likely follow the same plan and preflight lifecycle as
domain specialists. This remains to be confirmed.

