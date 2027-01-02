# Copilot tool-scope evidence

- **Status:** Documentation verified; executable behavior unverified
- **Date:** 2026-12-31

## Question

Can Aro define a narrow, task-appropriate custom-agent session with restricted
tools and MCP capabilities while preserving Copilot as the permission authority?

## Documented findings

Copilot custom agents support:

- a per-agent `tools` list;
- named MCP tools through `server/tool`;
- all tools from one MCP server through `server/*`;
- an empty list to disable tools;
- a per-agent model;
- opt-in per-agent skills;
- custom agent and tool configuration at session creation; and
- preselection of one custom agent for the session.

The Copilot SDK supports `customAgents`, individual agent tool restrictions,
per-agent MCP server configuration, agent `model`, and session-level `agent`
selection. Sub-agents run in isolated contexts with their own prompts and tool
sets.

VS Code custom-agent files also support restricted tools. The host
documentation states that tool restrictions are the permission boundary and
that a prompt saying “do not use a tool” is not equivalent to removing it.

Copilot skills are opt-in through the SDK `skills` list. Their full content is
eagerly injected at startup, so unnecessary skills can increase context cost.

## Architectural implication

Aro does not need one maximally enabled agent that dynamically gains broad
tools.

For SDK-created sessions, Aro can prepare a custom-agent configuration with:

- a domain identity and role;
- the minimum supported tool names;
- only required MCP server tools;
- only required skills;
- an eligible model; and
- an explicit preselected agent.

The effective ceiling is still owned by Copilot. Aro narrows the requested
set; it does not add unavailable authority.

## Gaps still requiring executable evidence

Official documentation does not yet prove for this target environment:

- whether a running VS Code-hosted Copilot session can be reconfigured with
  different tools after creation;
- whether all tool schemas are excluded from context when omitted;
- the measured token and latency effect of narrower tool lists;
- which MCP discovery identities Aro can inspect before session creation;
- how effective tools and MCP availability are exposed for audit;
- restart and reconciliation behavior; and
- how newly installed MCP servers pass from discovered to approved and eligible.

Until those checks pass:

- select tools at session/agent creation;
- do not assume safe mutation of a running session;
- do not claim a quantified token saving; and
- treat Copilot-host-observed availability as authoritative.

### Gap resolution paths

| Gap | Proposed path | Owner | Exit/evidence criterion |
| --- | --- | --- | --- |
| Running-session tool reconfiguration | [VAL-002](../../adr/validation-register.md#val-002-live-session-capability-mutation) | TBD — Copilot integration owner | A target-version test proves safe mutation and reconciliation, or records a creation-only boundary. |
| Omitted-tool schema exclusion from context | [VAL-004](../../adr/validation-register.md#val-004-narrow-capability-context-cost) and a host-schema observation addition to the VAL-001 spike | TBD — Copilot integration owner | Host observations and controlled measurements prove schema presence or absence for omitted tools. |
| Token and latency effect of narrower lists | [VAL-004](../../adr/validation-register.md#val-004-narrow-capability-context-cost) | TBD — Performance evidence owner | A controlled versioned report includes sample design, raw measurements, variance, and result. |
| Discoverable MCP identities before session creation | [VAL-003](../../adr/validation-register.md#val-003-effective-capability-observation) | TBD — Copilot integration owner | Target-version fixtures show discoverable identities with timestamps or preserve each unavailable field as unknown. |
| Effective tool and MCP availability for audit | [VAL-003](../../adr/validation-register.md#val-003-effective-capability-observation) | TBD — Copilot integration owner | Samples attribute requested, available, selected, and effective values without inferred host facts. |
| Restart and reconciliation behavior | [VAL-005](../../adr/validation-register.md#val-005-restart-reconciliation) | TBD — Recovery owner | Disconnect and restart fixtures prove correlation, recovery action, and `outcome unknown` behavior without blind replay. |
| Discovery-to-approved-to-eligible MCP lifecycle | [VAL-017](../../adr/validation-register.md#val-017-native-signature-verification) plus the capability governance path in ADR-0002 | TBD — Artifact trust owner | Fixtures prove classification, verification, approval, digest binding, and eligibility while failing closed on each missing contract. |

## Sources

- [Copilot SDK custom agents and sub-agent orchestration](https://docs.github.com/copilot/how-tos/copilot-sdk/features/custom-agents)
- [Custom agents configuration](https://docs.github.com/copilot/reference/custom-agents-configuration)
- [Custom agents in VS Code](https://code.visualstudio.com/docs/agent-customization/custom-agents)
- [Integrate MCP servers with Copilot](https://code.visualstudio.com/api/extension-guides/ai/mcp)
