# P015 signature-boundary evidence record

| Field | Value |
| --- | --- |
| Artifact | `P015` exact-version signature-boundary evidence |
| Status | Implemented as a fail-closed boundary in the Artifact catalog catalog |
| Exact boundaries | VS Code 1.151.1; AHP 1.0.0; `@microsoft/agent-host-protocol` 1.1.0 |
| Date | 2027-01-01 |

## Preserved evidence

The research used only:

1. VS Code 1.151.1 `src/vscode-dts/vscode.d.ts`:
   [extension API 8331-8385](https://github.com/microsoft/vscode/blob/1.151.1/src/vscode-dts/vscode.d.ts#L8331-L8385),
   [extension API 17742-17762](https://github.com/microsoft/vscode/blob/1.151.1/src/vscode-dts/vscode.d.ts#L17742-L17762),
   [tools 21401-21425](https://github.com/microsoft/vscode/blob/1.151.1/src/vscode-dts/vscode.d.ts#L21401-L21425),
   [MCP 20700-20782](https://github.com/microsoft/vscode/blob/1.151.1/src/vscode-dts/vscode.d.ts#L20700-L20782),
   and [models 20516-20554](https://github.com/microsoft/vscode/blob/1.151.1/src/vscode-dts/vscode.d.ts#L20516-L20554).
2. The official AHP 1.0.0
   [root, session, MCP, and overview schemas](https://github.com/microsoft/agent-host-protocol/tree/main/spec/v1.0.0).
3. VS Code extension runtime security documentation at the pinned
   [official `98fd20e` commit](https://github.com/microsoft/vscode-docs/commit/98fd20e).
4. Agent Host Protocol TypeScript client release metadata at the pinned
   [official `a501ea4` commit](https://github.com/microsoft/agent-host-protocol/commit/a501ea4).

No per-artifact signing or verification operation, format, verifier, or result
was exposed for agent, skill, tool, MCP, or model at those exact boundaries.
Marketplace package install checking is narrowly supported package behavior,
not P013 per-artifact verification.

The negative search covered signature, signed, verify, verification, checksum,
and digest across those exact public/versioned ranges. It is not evidence about
private implementation, another release, another protocol, arbitrary package
internals, or installation paths outside the cited Marketplace flow.

## Enforced mapping

The Artifact catalog schema accepts only:

- `signatureState: not-provided` when no signature fact is supplied; or
- `signatureState: unverified` when a fact is supplied without supported
  verification.

`signatureVerificationSupport` is fixed to `unsupported` for this exact-version
boundary. `verified` is rejected rather than inferred, including for
approved/reviewed artifacts. Signature-dependent activation remains blocked.
The runtime defines no parser, custom verifier, host call, private API, or
signature-subsystem fallback.

VAL-017 operational signed/tampered/unsigned proof remains open. A later
separately authorized, exact-version artifact-format proof must precede any
future supported verifier. No host, parser, install, or fixture operation was
performed to close that operational validation.
