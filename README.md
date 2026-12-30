# Aro for VS Code

> **Archived POC design record — not an approved or current implementation plan.**
> This detailed plan is preserved for a future spec-driven coding project and
> remains useful as requirements and validation input. Implementation must
> start from a separately approved spec and executable validation, not from
> this archive.

Aro is a proposed GUI-first VS Code extension for defining one agent roster,
routing work, recording decisions, and presenting approval and recovery
controls. This repository contains the documentation for a proof of concept
(POC); it intentionally contains no implementation code, dependencies, mocks,
or runtime assets.

The POC makes the GitHub Copilot SDK the first harness candidate, but it will
not treat SDK capabilities as proven until a real spike validates the
integration. If the spike passes, Copilot is authoritative for sessions, model
calls, and tool execution. Aro remains authoritative for the roster, routing,
approvals, user interface, and audit.

## Start here

- [POC plan and phase gates](docs/poc-plan.md)
- [Architecture and ownership boundaries](docs/architecture.md)
- [Copilot SDK integration spike](docs/copilot-integration-spike.md)
- [Contributing](CONTRIBUTING.md)
- [Security policy](SECURITY.md)

## MVP boundary

The first vertical slice is:

- one repository;
- one configured roster with one active Copilot-backed **Implementer** (an
  optional **Reviewer** is defined only for later phases and is inactive);
- one real, end-to-end flow: a Copilot SDK session changes one existing
  fixture file in a disposable workspace by adding the exact
  `pocMarker()` function described in the [POC plan](docs/poc-plan.md);
- visible routing, approval, execution, and recovery state; and
- a durable audit record of the decisions made.

The proposal and approval bind the disposable workspace, canonical relative
path, complete before and after content and SHA-256 hashes, operation kind,
authorized approver, expiry, and single-use permission. Execution uses an
idempotency key, a matching-hash precondition, and an atomic write. Compensation
is a separately approved inverse proposal; it restores the exact preimage only
when the file still has the forward proposal's after-hash. This POC therefore
does not promise generic rollback or overwrite subsequent user changes.

The GUI is the daily interaction surface. A CLI may support development,
diagnostics, and automation, but it is not the daily UI. The POC explicitly
does not use Copilot Chat command markers as an inter-agent bridge and does
not use `vscode.lm` as the orchestration harness.

## Status and future use

This is a preserved POC planning archive, not authorization to implement.
Before future use, convert the relevant material into an approved, testable
spec and establish executable validation for each requirement. No compatibility
commitment or production readiness is implied.

## Official references

- [GitHub Copilot SDK documentation](https://docs.github.com/copilot/how-tos/copilot-sdk)
- [GitHub Copilot SDK source](https://github.com/github/copilot-sdk)
- [VS Code Extension API](https://code.visualstudio.com/api)
