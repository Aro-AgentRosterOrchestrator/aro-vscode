# Phase 12 packaging evidence

The tracked artifacts record the reviewed supported scope at base `3fe89d8`:

- `artifact-manifest.json`: exact runtime payload, hashes, reproducibility,
  build inputs, and unsigned/unpublished provenance;
- `sbom.cdx.json`: normalized CycloneDX 1.5 inventory from the exact package
  lock;
- `installation-state-report.json`: isolated VS Code 1.151.1 current-version
  install, uninstall, and reinstall evidence; and
- `acceptance-evidence.json`: strict gate outcome and claim reconciliation.

P051 and P053 are supported-scope complete. P052 remains P1-open: upgrade,
downgrade, migration, rollback, failed-install recovery, and uninstall/reinstall
ledger continuity are not evidenced. P050 remains P1-open, so the Distribution
Gate is not passed. The package is unsigned and publication is not authorized.

Rebuild and verify with:

```bash
npm run phase12:verify
```
