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
  readonly apiTypes: {
    readonly package: string;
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

export type BoundaryStatus = "Supported" | "Unknown" | "Unsupported";

export interface BoundaryEntry {
  readonly capability: string;
  readonly status: BoundaryStatus;
  readonly api: string;
  readonly reason: string;
}

export interface ModelObservation {
  readonly id: string;
  readonly name: string;
  readonly vendor: string;
  readonly family: string;
  readonly version: string;
  readonly maxInputTokens: number;
  readonly requestPermission: "allowed" | "denied" | "unknown";
  readonly sendRequestAvailable: boolean;
}

export interface ToolObservation {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: object | null;
  readonly tags: readonly string[];
}

export interface BoundaryObservation {
  readonly schemaVersion: 1;
  readonly task: "P002";
  readonly observedAt: string;
  readonly identity: ProbeIdentity;
  readonly matrix: readonly BoundaryEntry[];
  readonly raw: {
    readonly models: readonly ModelObservation[];
    readonly tools: readonly ToolObservation[];
    readonly apiTypesMatchTarget: boolean;
    readonly modelRequestPermissionObserved: boolean;
    readonly modelExecutionAvailable: boolean;
    readonly toolInvocationAvailable: boolean;
    readonly agentManagedWorkspace: boolean;
    readonly cancellationEventObserved: boolean;
  };
}
