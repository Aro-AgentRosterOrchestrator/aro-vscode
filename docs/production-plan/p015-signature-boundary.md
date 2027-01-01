# P015 signature-boundary evidence record

| Field | Value |
| --- | --- |
| Artifact | `P015` exact-version signature-boundary evidence |
| Status | Uncommitted worktree boundary evidence; not accepted and Phase 3 gated; operational validation remains open |
| Approval | Requester review applies only to this evidence packet, not Phase 3 or production implementation |
| Exact boundaries | VS Code 1.151.1; AHP 1.0.0; `@microsoft/agent-host-protocol` 1.1.0 |
| Date | 2027-01-01 |

## Official evidence

The research used only the following official exact-version or pinned sources:

1. VS Code 1.151.1 `src/vscode-dts/vscode.d.ts`:
   [extension API 8331-8385](https://github.com/microsoft/vscode/blob/1.151.1/src/vscode-dts/vscode.d.ts#L8331-L8385),
   [extension API 17742-17762](https://github.com/microsoft/vscode/blob/1.151.1/src/vscode-dts/vscode.d.ts#L17742-L17762),
   [tools 21401-21425](https://github.com/microsoft/vscode/blob/1.151.1/src/vscode-dts/vscode.d.ts#L21401-L21425),
   [MCP 20700-20782](https://github.com/microsoft/vscode/blob/1.151.1/src/vscode-dts/vscode.d.ts#L20700-L20782),
   and [models 20516-20554](https://github.com/microsoft/vscode/blob/1.151.1/src/vscode-dts/vscode.d.ts#L20516-L20554).
2. AHP specification 1.0.0: the
   [official `spec/v1.0.0` schemas](https://github.com/microsoft/agent-host-protocol/tree/main/spec/v1.0.0),
   covering the root, session, MCP, and overview schemas.
3. VS Code extension runtime security documentation at the pinned
   [official `98fd20e` commit](https://github.com/microsoft/vscode-docs/commit/98fd20e).
4. Agent Host Protocol TypeScript client release metadata at the pinned
   [official `a501ea4` commit](https://github.com/microsoft/agent-host-protocol/commit/a501ea4).

## Negative-search coverage

The exact VS Code ranges and exact AHP 1.0.0 schemas above were reviewed for
per-artifact signing and verification terms and contracts, including
`signature`, `signed`, `verify`, `verification`, `checksum`, and `digest`.
No agent, skill, tool, MCP, or model verification operation, signature format,
verification result, signed/tampered fixture behavior, or exposed trust API was
found.

This is deliberate negative evidence for those exact public/versioned
boundaries, not a claim about private implementation, another release, another
protocol version, arbitrary extension/package internals, or installation
mechanisms outside the cited Marketplace path. The AHP client release metadata
proves client/protocol identity only; it does not add an artifact-signature
operation.

## Disposition

| Boundary/artifact | Exact-version disposition | Consequence |
| --- | --- | --- |
| Agent signature verification | **Unsupported** | Fail closed; retain signature as `not-provided` or `unverified`. |
| Skill signature verification | **Unsupported** | Fail closed; never infer publisher or content verification. |
| Tool signature verification | **Unsupported** | Availability or registration is not signature verification. |
| MCP server/artifact signature verification | **Unsupported** | Configuration or AHP/MCP existence is not signature verification. |
| Model signature verification | **Unsupported** | Host/model identity is not a verified signature. |
| Marketplace extension package install checking | **Supported, narrowly** | Applies to the official Marketplace extension-package install path documented at `98fd20e`; it is package-level install checking, not P013 per-artifact verification. |

The conclusion is limited to VS Code 1.151.1 and AHP 1.0.0 on the cited
official boundaries. Per-artifact signature verification for agent, skill,
tool, MCP, and model is exact-version **Unsupported**. Marketplace extension
package install checking is narrow **Supported**, but it is not exposed as a
P013 per-artifact verification result and must not be generalized to those
artifacts or to manually installed/local packages.

## P013 mapping

[P013](p013-artifact-identities.md) may record descriptive signature metadata
for each `agent`, `skill`, `tool`, `mcp`, and `model`:

| P013 `signature` | P015 rule |
| --- | --- |
| `not-provided` | Use when no signature fact is supplied or available. |
| `unverified` | Use when a signature is supplied or its presence is observed, but no supported verification operation proves it. |
| `verified` | Must be backed by separately authorized, exact-version verification evidence for the applicable artifact and format. P015 supplies none for these five artifact kinds. |

The Marketplace install check is not a source for a P013 artifact's
`signature: verified`. P013 source, digest, or review metadata cannot prove a
signature. Review approval is a separate policy fact and does not establish
`signature: verified`.

`verified` must never be inferred. Any absent, unsupported, failed, or
unobservable verification remains `not-provided` or `unverified` and fails
closed for signature-dependent use.

## Limitations and release evidence

No production schema or code is changed by this record. P015 does not define a
custom signing subsystem, parse a signature, call a host verifier, inspect
private APIs, verify VSIX/local/third-party extension packages, or prove
signature behavior for a runtime other than the pinned versions above.

VAL-017's
[exit criterion](../adr/validation-register.md#val-017-native-signature-verification)
requires signed, tampered, and unsigned operational fixtures for any supported
format. This evidence packet establishes the negative per-artifact boundary and
the narrow Marketplace package boundary only. It does not provide those
format-specific fixtures or operational proof. VAL-017 therefore remains open
for operational validation unless a separately approved proof is completed.

## Validation

Documentation-only review recorded the source/version pins, cited ranges,
negative-search scope, disposition matrix, P013 state mapping, and exact
limitations. No host, parser, install, signed, tampered, or unsigned-fixture
operational validation was run; that validation remains open.
