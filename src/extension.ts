import * as vscode from "vscode";

import type {
  ProbeIdentity,
  ProbeVersionManifest,
} from "./probe-contract";

const PROBE_EXTENSION_ID = "aro-agent-roster-orchestrator.aro-vscode";
const COPILOT_EXTENSION_ID = "GitHub.copilot-chat";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isVersionManifest(value: unknown): value is ProbeVersionManifest {
  if (!isRecord(value) || value.schemaVersion !== 1) {
    return false;
  }

  const probe = value.probe;
  const vscodeHost = value.vscode;
  const copilot = value.copilot;

  return (
    isRecord(probe) &&
    typeof probe.extensionId === "string" &&
    typeof probe.version === "string" &&
    isRecord(vscodeHost) &&
    typeof vscodeHost.product === "string" &&
    typeof vscodeHost.version === "string" &&
    isRecord(copilot) &&
    typeof copilot.extensionId === "string" &&
    typeof copilot.version === "string"
  );
}

async function readVersionManifest(
  context: vscode.ExtensionContext,
): Promise<ProbeVersionManifest> {
  const manifestUri = vscode.Uri.joinPath(
    context.extensionUri,
    "probe",
    "versions.json",
  );
  const manifestText = new TextDecoder().decode(
    await vscode.workspace.fs.readFile(manifestUri),
  );
  const manifest: unknown = JSON.parse(manifestText);

  if (!isVersionManifest(manifest)) {
    throw new Error(`Invalid probe version manifest: ${manifestUri.fsPath}`);
  }

  return manifest;
}

function extensionVersion(extension: vscode.Extension<unknown>): string {
  const packageJson = extension.packageJSON as Record<string, unknown>;
  const version = packageJson.version;

  if (typeof version !== "string") {
    throw new Error(`Extension ${extension.id} has no version`);
  }

  return version;
}

export function activate(context: vscode.ExtensionContext): void {
  const disposable = vscode.commands.registerCommand(
    "aro.probe.identity",
    async (): Promise<ProbeIdentity> => {
      const manifest = await readVersionManifest(context);
      const probeExtension = vscode.extensions.getExtension(
        manifest.probe.extensionId,
      );
      const copilotExtension = vscode.extensions.getExtension(
        manifest.copilot.extensionId,
      );

      if (probeExtension === undefined) {
        throw new Error(
          `Probe extension not found: ${manifest.probe.extensionId}`,
        );
      }

      if (copilotExtension === undefined) {
        throw new Error(
          `Pinned Copilot extension not installed: ${manifest.copilot.extensionId}`,
        );
      }

      const observed: ProbeIdentity = {
        probeExtensionId: probeExtension.id,
        probeVersion: extensionVersion(probeExtension),
        vscodeProduct: vscode.env.appName,
        vscodeVersion: vscode.version,
        copilotExtensionId: copilotExtension.id,
        copilotVersion: extensionVersion(copilotExtension),
        extensionHostKind:
          vscode.env.uiKind === vscode.UIKind.Desktop ? "desktop" : "web",
      };

      const mismatches: string[] = [];

      if (observed.probeExtensionId !== PROBE_EXTENSION_ID) {
        mismatches.push(
          `probe extension id ${observed.probeExtensionId} != ${PROBE_EXTENSION_ID}`,
        );
      }

      if (observed.probeVersion !== manifest.probe.version) {
        mismatches.push(
          `probe version ${observed.probeVersion} != ${manifest.probe.version}`,
        );
      }

      if (observed.vscodeProduct !== manifest.vscode.product) {
        mismatches.push(
          `VS Code product ${observed.vscodeProduct} != ${manifest.vscode.product}`,
        );
      }

      if (observed.vscodeVersion !== manifest.vscode.version) {
        mismatches.push(
          `VS Code version ${observed.vscodeVersion} != ${manifest.vscode.version}`,
        );
      }

      if (observed.copilotExtensionId !== COPILOT_EXTENSION_ID) {
        mismatches.push(
          `Copilot extension id ${observed.copilotExtensionId} != ${COPILOT_EXTENSION_ID}`,
        );
      }

      if (observed.copilotVersion !== manifest.copilot.version) {
        mismatches.push(
          `Copilot version ${observed.copilotVersion} != ${manifest.copilot.version}`,
        );
      }

      if (mismatches.length > 0) {
        throw new Error(`Probe version mismatch: ${mismatches.join("; ")}`);
      }

      return observed;
    },
  );

  context.subscriptions.push(disposable);
}
