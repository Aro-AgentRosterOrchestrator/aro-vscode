# Production plan execution progress

## P001 - Pin the Extension Host probe

- **Status:** Implemented
- **Scope:** Create a real VS Code Extension Host probe and pin
  the VS Code and GitHub Copilot Chat versions. Capability observation is out
  of scope for this task and begins at P002.
- **Authority:** ADR-0001, ADR-0002, and ADR-0005; no source-of-truth document
  is modified by this task.
- **Evidence:** `probe/versions.json`, extension implementation, and
  `.vscode/launch.json`.
- **Validation:** `npm run build` passes. No unit, integration, or end-to-end
  test is included.
