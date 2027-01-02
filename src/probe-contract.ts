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
    readonly typeCoverage: "OlderCompatibleSubset";
    readonly exactTargetVersionUnavailable: true;
    readonly prohibitedClaims: readonly string[];
  };
}

export interface ProbeIdentity {
  readonly probeExtensionId: string;
  readonly probeVersion: string;
  readonly vscodeProduct: string;
  readonly vscodeVersion: string;
  readonly copilot: {
    readonly configured: {
      readonly extensionId: string;
      readonly version: string;
    };
    readonly runtimePackage:
      | {
          readonly presence: "present";
          readonly extensionId: string;
          readonly version: string;
          readonly observedBy: "host-test-driver";
          readonly source: "official-vscode-bundled-package";
        }
      | {
          readonly presence: "unobserved";
          readonly extensionId: null;
          readonly version: null;
          readonly observedBy: null;
          readonly source: null;
        };
    readonly publicExtension: {
      readonly visibility: "visible" | "not-visible" | "unobservable";
      readonly extensionId: string | null;
      readonly version: string | null;
      readonly isActive: boolean | null;
      readonly activationState: "active" | "inactive" | "unobservable";
      readonly activationAttempted: false;
    };
  };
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
    readonly copilotPublicVisibility:
      ProbeIdentity["copilot"]["publicExtension"]["visibility"];
    readonly copilotPublicActivationState:
      ProbeIdentity["copilot"]["publicExtension"]["activationState"];
    readonly copilotPublicActivationAttempted: false;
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

export interface CostProbeInput {
  readonly schemaVersion: 1;
  readonly model: {
    readonly id: string;
    readonly vendor: string;
    readonly version: string;
  };
  readonly sample: {
    readonly id: string;
    readonly text: string;
  };
  readonly broadSelection: {
    readonly capability: "tool";
    readonly names: readonly string[];
  };
  readonly minimumCompatibleSelection: {
    readonly capability: "tool";
    readonly names: readonly string[];
    readonly compatibility: {
      readonly status: "declared-by-caller";
      readonly basis: string;
    };
  };
  readonly repetitions: number;
}

export interface CostSample {
  readonly repetition: number;
  readonly order: "broad-first" | "minimum-first";
  readonly sampleTokens: number;
  readonly broadTokens: number;
  readonly minimumCompatibleTokens: number;
  readonly tokenDelta: number;
  readonly sampleTokenizationLatencyMs: number;
  readonly broadTokenizationLatencyMs: number;
  readonly minimumTokenizationLatencyMs: number;
}

export interface UnknownEvidence {
  readonly status: "Unknown";
  readonly reason: string;
}

export interface CostObservation {
  readonly schemaVersion: 1;
  readonly task: "P005";
  readonly observedAt: string;
  readonly identity: ProbeIdentity;
  readonly measurementKind: "public-tool-contract-tokenization-proxy";
  readonly model: CostProbeInput["model"];
  readonly sampleId: string;
  readonly broadToolNames: readonly string[];
  readonly minimumCompatibleToolNames: readonly string[];
  readonly compatibility: CostProbeInput["minimumCompatibleSelection"]["compatibility"];
  readonly payloadDigests: {
    readonly sample: string;
    readonly broad: string;
    readonly minimumCompatible: string;
    readonly compatibility: string;
  };
  readonly samples: readonly CostSample[];
  readonly summary: {
    readonly broadTokenAverage: number;
    readonly minimumCompatibleTokenAverage: number;
    readonly tokenDeltaAverage: number;
    readonly latencyMinMs: number;
    readonly latencyMedianMs: number;
    readonly latencyMaxMs: number;
  };
  readonly modelRequestPerformed: false;
  readonly toolInvocationPerformed: false;
  readonly activeSessionChanged: false;
  readonly capabilityCompatibilityInferred: false;
  readonly hostContextTokenDelta: UnknownEvidence;
  readonly generationLatency: UnknownEvidence;
  readonly behaviorDifference: UnknownEvidence;
}

export type LifecycleStage =
  | "cancellation"
  | "timeout"
  | "restart"
  | "disconnect"
  | "reconciliation";

export interface LifecycleStageDecision {
  readonly stage: LifecycleStage;
  readonly status: "Blocked";
  readonly operationAttempted: false;
  readonly authoritativeCorrelationId: null;
  readonly completionEvidence: "missing";
  readonly rawTrace: "not-collected";
  readonly replayAttempted: false;
  readonly replayDecision: "blocked";
}

export interface LifecycleBlocker {
  readonly requiredFact: string;
  readonly status: "Unknown";
  readonly reason: string;
}

export interface LifecycleNoOperationDecision {
  readonly recordKind: "p006-no-operation-decision";
  readonly schemaVersion: 1;
  readonly task: "P006";
  readonly observedAt: string;
  readonly identity: ProbeIdentity;
  readonly status: "Blocked";
  readonly operationAttempted: false;
  readonly modelOrSessionOperationAttempted: false;
  readonly cancellationTokenCreated: false;
  readonly authoritativeSessionIdentity: null;
  readonly completionOutcome: "Outcome Unknown";
  readonly authoritativeCompletionObserved: false;
  readonly rawTrace: "not-collected";
  readonly blindReplayAttempted: false;
  readonly blindReplayPermitted: false;
  readonly blockers: readonly LifecycleBlocker[];
  readonly scenarios: readonly LifecycleStageDecision[];
}

export interface SkillsMcpObservation {
  readonly recordKind: "p007-no-operation-support-decision";
  readonly schemaVersion: 1;
  readonly task: "P007";
  readonly observedAt: string;
  readonly identity: ProbeIdentity;
  readonly status: "Blocked";
  readonly nativeSupport: "Unknown";
  readonly releaseRisk: {
    readonly id: "VAL-016";
    readonly priority: "P2";
    readonly disposition: "open-excluded";
  };
  readonly operation: {
    readonly mcpProviderRegistrationAttempted: false;
    readonly mcpInventoryAttempted: false;
    readonly skillDiscoveryAttempted: false;
    readonly skillVerificationAttempted: false;
    readonly skillLoadAttempted: false;
    readonly skillInvocationAttempted: false;
    readonly restartAttempted: false;
    readonly inferredNativeSupport: false;
    readonly shimImplemented: false;
  };
  readonly fallback: {
    readonly decision: "no-shim";
    readonly supportedSources: readonly [
      "local",
      "workspace",
      "user",
      "aro-provided",
      "agent-plugin",
    ];
    readonly impact: string;
  };
  readonly blocker: string;
}

export interface HostBoundaryEvidence {
  readonly task: "P001" | "P002" | "P003" | "P004" | "P005" | "P006" | "P007";
  readonly recordKind: string;
  readonly validationId:
    | "VAL-001"
    | "VAL-002"
    | "VAL-003"
    | "VAL-004"
    | "VAL-005"
    | "VAL-016"
    | null;
  readonly status: "Resolved";
  readonly artifactUri: null;
  readonly artifactDigest: null;
  readonly operationPerformed: boolean;
  readonly result: string;
}

export interface HostBoundaryBlocker {
  readonly task: "P002" | "P003" | "P005" | "P006" | "P007" | "P008";
  readonly validationId: "VAL-001" | "VAL-003" | "VAL-004" | "VAL-005" | "VAL-016" | null;
  readonly requiredEvidence: string;
  readonly requiredDecision: string | null;
  readonly status: "Unknown" | "Blocked";
  readonly reason: string;
  readonly releaseClass: "P1" | "P2";
}

export interface HostBoundaryObservation {
  readonly recordKind: "p008-host-boundary";
  readonly schemaVersion: 1;
  readonly task: "P008";
  readonly observedAt: string;
  readonly identity: ProbeIdentity;
  readonly probeVersion: string;
  readonly apiTypes: {
    readonly package: string;
    readonly version: string;
    readonly typeCoverage: "OlderCompatibleSubset";
    readonly exactTargetMatch: false;
  };
  readonly status: "PASS";
  readonly closure: {
    readonly status: "COMPLETE";
    readonly scope: "NO_OPERATION_OBSERVATION";
  };
  readonly evidence: readonly HostBoundaryEvidence[];
  readonly blockers: readonly HostBoundaryBlocker[];
  readonly safety: {
    readonly mocksUsed: false;
    readonly privateApisUsed: false;
    readonly unknownConvertedToSupported: false;
  };
  readonly reason: string;
}
