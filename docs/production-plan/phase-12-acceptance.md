# Phase 12 acceptance record

- **Status:** P051 and P053 supported-scope complete; P052 bounded scope
  P1-open; Distribution Gate P1-open
- **Acceptance base revision:** `3fe89d8`
- **Acceptance boundary:** local reproducible packaging, locked dependency
  evidence, exact current-version installation transitions, and reconciled
  claims; no P050 host-matrix closure

## Completed supported scope

P051 is complete within the supported package boundary. `npm run
phase12:verify` builds the VSIX twice with `SOURCE_DATE_EPOCH=1704067200` and
`@vscode/vsce@4.1.1`; the two archives are byte-identical. The package has
exactly nine runtime files. The manifest pins VS Code `1.151.1`, activates only
the eleven approved commands, and declares no runtime npm dependency,
extension dependency/pack, API proposal, authentication, view, or other
additional capability field. The builder scans the archive for credential
material and fails on any payload difference.

The locked `package-lock.json` is represented by a normalized CycloneDX 1.5
SBOM for all locked build/development dependencies. The shipped VSIX contains
no npm runtime dependency. The artifact manifest records the VSIX SHA-256,
size, package-lock hash, SBOM hash, package contents, package identity, source
revision, build environment, signing status, and publication status.

P053 is complete within this same evidence boundary. The claim report states
only exact VS Code 1.151.1 installation compatibility, no production support
or SLA, and limited privacy, security, and provenance claims. It identifies
the unsigned package as local reproducible evidence rather than a trusted
publisher attestation.

## Bounded P052 evidence

The official cached VS Code 1.151.1 CLI installs the generated VSIX in an
isolated extensions/user-data directory, confirms extension
`aro-agent-roster-orchestrator.aro-vscode@0.8.0`, uninstalls it, confirms it is
absent, and reinstalls the same version. These three current-version package
transitions pass.

P052 remains **P1-OPEN**. No upgrade, downgrade, migration, rollback, or
failed-install recovery is exercised. Ledger continuity across uninstall and
reinstall is **NOT_EVIDENCED** and is not claimed. The package smoke does not
claim that future state survives those unsupported paths.

## Signing and publication

Signing is unsupported and unconfigured. The VSIX is unsigned, and no signing
identity, certificate, or trusted attestation is claimed.

Publication is not authorized. This work does not publish to a marketplace,
registry, repository release, or other external target. The Distribution Gate
must not be marked PASS.

## Evidence

Tracked evidence is under `evidence/phase-12/`:

- `artifact-manifest.json`;
- `sbom.cdx.json`;
- `installation-state-report.json`; and
- `acceptance-evidence.json`, including claim-to-evidence reconciliation.

The generated VSIX remains ignored development output. The recorded artifact
for this acceptance base has SHA-256
`23c9480d76c134bd6129456888c9bd6bf96bd4af2ec8e22dfe8fa9ff5b0632dc` and is
recreated by `npm run package:vsix` or `npm run phase12:verify`.

## Gate and exclusions

P050 remains P1-open, so the Phase 12 Distribution Gate remains **P1-OPEN**.
Nothing in this record closes the Phase 11 Regression Gate, closes P052 for
unsupported transitions, or authorizes a release.

The supported-scope verifier performs no Agent Host operation and consumes no
model, tool, or quota unit. It does not contact a network distribution target,
sign an artifact, access secrets, invoke real host orchestration, or execute
model/tool capabilities.
