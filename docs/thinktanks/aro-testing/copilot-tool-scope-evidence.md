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

## Sources

- [Copilot SDK custom agents and sub-agent orchestration](https://docs.github.com/copilot/how-tos/copilot-sdk/features/custom-agents)
- [Custom agents configuration](https://docs.github.com/copilot/reference/custom-agents-configuration)
- [Custom agents in VS Code](https://code.visualstudio.com/docs/agent-customization/custom-agents)
- [Integrate MCP servers with Copilot](https://code.visualstudio.com/api/extension-guides/ai/mcp)
