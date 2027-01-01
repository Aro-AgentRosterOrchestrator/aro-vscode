# Phase 5 acceptance record

- **Status:** Approved after independent audit
- **Approver/authorizer:** @SteeveGL
- **Authorization date:** 2027-01-01
- **Base repository revision:** `80363d5`
- **Acceptance boundary:** Fail-closed authority **contract gate only**

## Authorized scope

@SteeveGL explicitly authorized completion of the gate-only Phase 5
Authority Boundary contract after audit. This record bounds P019-P023 to:

- a strict v1, non-runtime policy and fixture under `test/gates/`;
- separate requested, available, selected, effective, and permission states for
  agents, tools, MCPs, skills, and models;
- no promotion from declarations or inventory to selected, effective, or
  permission state;
- minimum-authority and exact-approval contract checks for target kind, target
  identifier, target digest, operation, effect, scope, preconditions, and expiry;
- stale target/digest, expiry, and host-denial fail-closed cases;
- a separate, exact-scope compensation approval that cannot imply rollback;
- explicit proof in the gate fixture that skills grant no MCP, tool, or
  authority;
- explicit `Excluded` disposition and no claims for cost/behavior measurement
  and the full Skills-over-MCP lifecycle.

The machine gate is:

```bash
npm run phase5:verify
```

PASS means only that the fail-closed authority policy contract validates.
Approval-contract validity is never execution authority. The policy is test
code, has no extension or lifecycle consumer, and is absent from the runtime
package.

## Exclusions

This record does **not** authorize or implement:

- host, Agent Host, AHP, or session observation, construction, control, or
  mutation;
- live selection/effective capability or permission observation;
- agent, tool, MCP, skill, or model selection, execution, or side effects;
- approval UI, approval persistence, dispatch, publication, installation,
  authentication, network, or quota use;
- cost, latency, token, or behavior measurement;
- any Skills-over-MCP lifecycle, native-support claim, shim, or authority path;
- compensation execution or an implication that rollback is possible.

Real session construction, capability observation, approval binding, tool/MCP
use, model use, compensation, cost/behavior claims, and every other external
effect remain `Excluded`. Each requires its own exact, future authorization and
separate pass gate; the Phase 5 policy-contract PASS does not authorize or
advance any of them.
