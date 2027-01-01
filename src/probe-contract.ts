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

export type CapabilityFact =
  | {
      readonly state: "declared" | "observed";
      readonly values: readonly string[];
      readonly source: string;
      readonly reason: null;
    }
  | {
      readonly state: "unknown";
      readonly values: null;
      readonly source: string | null;
      readonly reason: string;
    };

export type CapabilityKind = "agent" | "tool" | "mcp" | "skill" | "model";
export type NonModelCapabilityKind = Exclude<CapabilityKind, "model">;

export interface CapabilityProbeInput {
  readonly requested?: Partial<
    Record<CapabilityKind, readonly string[]>
  >;
}

interface CapabilityStateBase {
  readonly requested: CapabilityFact;
  readonly available: CapabilityFact;
  readonly selected: CapabilityFact;
  readonly effective: CapabilityFact;
  readonly effectiveCapabilityPermission: CapabilityFact;
}

export type CapabilityState =
  | (CapabilityStateBase & {
      readonly capability: NonModelCapabilityKind;
      readonly requestPermission?: never;
    })
  | (CapabilityStateBase & {
      readonly capability: "model";
      readonly requestPermission: CapabilityFact;
    });

export interface CapabilityObservation {
  readonly schemaVersion: 1;
  readonly task: "P003";
  readonly observedAt: string;
  readonly identity: ProbeIdentity;
  readonly boundarySchemaVersion: 1;
  readonly capabilities: readonly CapabilityState[];
}

export interface MutationCapabilityDecision {
  readonly capability: CapabilityKind;
  readonly selectedState: "observed" | "unknown";
  readonly effectiveState: "observed" | "unknown";
  readonly liveMutation: "blocked";
  readonly reason: string;
}

export interface MutationBlocker {
  readonly capability: CapabilityKind | "active-session";
  readonly requiredFact:
    | "active-session-identity"
    | "selected-state"
    | "effective-state"
    | "supported-mutation-api"
    | "reconciliation";
  readonly status: "Unknown";
  readonly reason: string;
}

export interface MutationObservation {
  readonly schemaVersion: 1;
  readonly task: "P004";
  readonly observedAt: string;
  readonly identity: ProbeIdentity;
  readonly boundarySchemaVersion: 1;
  readonly capabilitySchemaVersion: 1;
  readonly decision: "creation-only";
  readonly mutationDisposition: "blocked";
  readonly liveMutationSupport: "Unknown";
  readonly activeSessionObservation: "Unknown";
  readonly selectedSelectionObservation: "Unknown";
  readonly effectiveSelectionObservation: "Unknown";
  readonly liveMutationAttempted: false;
  readonly activeSessionChanged: false;
  readonly privateApiUsed: false;
  readonly proposedApiUsed: false;
  readonly capabilities: readonly MutationCapabilityDecision[];
  readonly capabilityStates: readonly CapabilityState[];
  readonly blockers: readonly MutationBlocker[];
  readonly reason: string;
}
