export interface ProbeVersionManifest {
  readonly schemaVersion: 1;
  readonly probe: {
    readonly extensionId: string;
    readonly version: string;
  };
  readonly vscode: {
    readonly product: string;
    readonly version: string;
  };
  readonly copilot: {
    readonly extensionId: string;
    readonly version: string;
  };
}

export interface ProbeIdentity {
  readonly probeExtensionId: string;
  readonly probeVersion: string;
  readonly vscodeProduct: string;
  readonly vscodeVersion: string;
  readonly copilotExtensionId: string;
  readonly copilotVersion: string;
  readonly extensionHostKind: "desktop" | "web";
}
