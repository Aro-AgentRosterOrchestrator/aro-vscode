import * as vscode from "vscode";

import type {
  BoundaryObservation,
  CapabilityFact,
  CapabilityKind,
  CapabilityObservation,
  CapabilityProbeInput,
  CapabilityState,
  CostObservation,
  CostProbeInput,
  CostSample,
  HostBoundaryObservation,
  LifecycleNoOperationDecision,
  LifecycleStage,
  NonModelCapabilityKind,
  ModelObservation,
  MutationObservation,
  ProbeIdentity,
  ProbeVersionManifest,
  SkillsMcpObservation,
  ToolObservation,
} from "./probe-contract";
import {
  canonicalJson,
  HOST_OBSERVATION_REQUIRED_TASKS,
  HOST_OBSERVATION_TASK_COMMANDS,
  sha256Hex,
  validateEvidenceEnvelope,
  validateVersionIdentities,
} from "./evidence";
import type {
  EvidenceEnvelope,
  HostObservationTask,
  ProbeTask,
  RedactionClass,
} from "./evidence";
import {
  OperationalGuard,
  runDispatchReadyDryRun,
  validateSupportedHostVersion,
  type DispatchReadyDryRunResult,
  type OperationalHardeningErrorCode,
} from "./control-plane-lifecycle";
import {
  DurableLifecycleLedger,
  type DispatchReadyAttempt,
  type DurableLifecycleErrorCode,
} from "./durable-lifecycle-ledger";
import {
  RouteReadinessViewProvider,
  type RouteReadinessRunResult,
} from "./route-readiness-view";

const PROBE_EXTENSION_ID = "aro-agent-roster-orchestrator.aro-vscode";
const COPILOT_EXTENSION_ID = "GitHub.copilot-chat";

type DurableDispatchReadyDryRunResult =
  | DispatchReadyDryRunResult
  | (Extract<DispatchReadyDryRunResult, { readonly ok: true }> & {
      readonly persistence: {
        readonly schema: "aro-durable-lifecycle-append";
        readonly duplicate: boolean;
        readonly eventId: string;
        readonly sequence: number;
        readonly attemptId: string;
        readonly attemptNumber: number;
        readonly idempotencyKey: string;
      };
    })
  | {
      readonly ok: false;
      readonly code: DurableLifecycleErrorCode;
    }
  | {
      readonly ok: false;
      readonly code: OperationalHardeningErrorCode;
      readonly retryCount: 0;
      readonly costUnits: 0;
      readonly quotaUnits: 0;
    };

type DispatchReadyFixtureSelection =
  | {
      readonly ok: true;
      readonly input: unknown;
      readonly commandArgument: unknown;
      readonly fileName: string;
    }
  | {
      readonly ok: false;
      readonly fileName: string;
      readonly reason: string;
    }
  | null;

async function selectDispatchReadyFixture():
  Promise<DispatchReadyFixtureSelection> {
  const selection = await vscode.window.showOpenDialog({
    canSelectFiles: true,
    canSelectFolders: false,
    canSelectMany: false,
    filters: { JSON: ["json"] },
    title: "Select Aro dispatch-ready input",
  });
  const file = selection?.[0];
  if (file === undefined) return null;
  const fileName = file.path.split("/").at(-1) ?? file.toString();
  try {
    const document = new TextDecoder().decode(
      await vscode.workspace.fs.readFile(file),
    );
    const parsed: unknown = JSON.parse(document);
    if (
      isRecord(parsed) &&
      Object.hasOwn(parsed, "input") &&
      Object.hasOwn(parsed, "attempt") &&
      isRecord(parsed.attempt)
    ) {
      return {
        ok: true,
        input: parsed.input,
        commandArgument: {
          input: parsed.input,
          attempt: parsed.attempt,
        },
        fileName,
      };
    }
    const input =
      isRecord(parsed) && "input" in parsed ? parsed.input : parsed;
    return {
      ok: true,
      input,
      commandArgument: input,
      fileName,
    };
  } catch (error: unknown) {
    return {
      ok: false,
      fileName,
      reason: error instanceof Error ? error.message : "Unknown file error",
    };
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isVersionManifest(value: unknown): value is ProbeVersionManifest {
  if (!isRecord(value) || !validateVersionIdentities(value).ok) {
    return false;
  }

  const probe = value.probe;
  const vscodeHost = value.vscode;
  const copilot = value.copilot;
  const apiTypes = value.apiTypes;

  return (
    isRecord(probe) &&
    typeof probe.extensionId === "string" &&
    typeof probe.version === "string" &&
    isRecord(vscodeHost) &&
    typeof vscodeHost.product === "string" &&
    typeof vscodeHost.version === "string" &&
    isRecord(copilot) &&
    typeof copilot.extensionId === "string" &&
    typeof copilot.version === "string" &&
    isRecord(apiTypes) &&
    typeof apiTypes.package === "string" &&
    typeof apiTypes.version === "string" &&
    apiTypes.typeCoverage === "OlderCompatibleSubset" &&
    apiTypes.exactTargetVersionUnavailable === true &&
    Array.isArray(apiTypes.prohibitedClaims) &&
    apiTypes.prohibitedClaims.every((claim) => typeof claim === "string")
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

function developmentDependencyVersion(
  extension: vscode.Extension<unknown>,
  packageName: string,
): string {
  const packageJson = extension.packageJSON as Record<string, unknown>;
  const devDependencies = packageJson.devDependencies;

  if (!isRecord(devDependencies)) {
    throw new Error(`Extension ${extension.id} has no development dependencies`);
  }

  const version = devDependencies[packageName];

  if (typeof version !== "string") {
    throw new Error(
      `Extension ${extension.id} has no development dependency ${packageName}`,
    );
  }

  return version;
}

function extensionRuntimeTargetVersion(
  extension: vscode.Extension<unknown>,
): string {
  const packageJson = extension.packageJSON as Record<string, unknown>;
  const engines = packageJson.engines;

  if (!isRecord(engines) || typeof engines.vscode !== "string") {
    throw new Error(`Extension ${extension.id} has no VS Code engine pin`);
  }

  return engines.vscode;
}

let runtimePackageIdentity:
  | ProbeIdentity["copilot"]["runtimePackage"]
  | undefined;

function configuredRuntimePackageIdentity(
): ProbeIdentity["copilot"]["runtimePackage"] {
  return (
    runtimePackageIdentity ?? {
      presence: "unobserved",
      extensionId: null,
      version: null,
      observedBy: null,
      source: null,
    }
  );
}

async function observeIdentity(
  context: vscode.ExtensionContext,
): Promise<ProbeIdentity> {
  const manifest = await readVersionManifest(context);
  const probeExtension = vscode.extensions.getExtension(
    manifest.probe.extensionId,
  );
  const copilotExtension = vscode.extensions.getExtension(
    manifest.copilot.extensionId,
  );

  if (probeExtension === undefined) {
    throw new Error(`Probe extension not found: ${manifest.probe.extensionId}`);
  }

  const compiledApiTypesVersion = developmentDependencyVersion(
    probeExtension,
    manifest.apiTypes.package,
  );
  const configuredRuntimeVersion = extensionRuntimeTargetVersion(
    probeExtension,
  );

  if (configuredRuntimeVersion !== manifest.vscode.version) {
    throw new Error(
      `VS Code engine pin mismatch: manifest ${manifest.vscode.version}, package ${configuredRuntimeVersion}`,
    );
  }
  if (compiledApiTypesVersion !== manifest.apiTypes.version) {
    throw new Error(
      `API type pin mismatch: manifest ${manifest.apiTypes.version}, compiled dependency ${compiledApiTypesVersion}`,
    );
  }

  const allCopilotMatches = vscode.extensions.all.filter(
    (extension) =>
      extension.id.toLowerCase() === manifest.copilot.extensionId.toLowerCase(),
  );
  const publicExtension = copilotExtension ?? allCopilotMatches[0];
  const publicVisibility = publicExtension
    ? "visible"
    : copilotExtension === undefined && allCopilotMatches.length === 0
      ? "not-visible"
      : "unobservable";
  const publicExtensionVersion =
    publicExtension === undefined ? null : extensionVersion(publicExtension);
  const observed: ProbeIdentity = {
    probeExtensionId: probeExtension.id,
    probeVersion: extensionVersion(probeExtension),
    vscodeProduct: vscode.env.appName,
    vscodeVersion: vscode.version,
    copilot: {
      configured: {
        extensionId: manifest.copilot.extensionId,
        version: manifest.copilot.version,
      },
      runtimePackage: configuredRuntimePackageIdentity(),
      publicExtension: {
        visibility: publicVisibility,
        extensionId: publicExtension?.id ?? null,
        version: publicExtensionVersion,
        isActive: publicExtension?.isActive ?? null,
        activationState: publicExtension
          ? publicExtension.isActive
            ? "active"
            : "inactive"
          : "unobservable",
        activationAttempted: false,
      },
    },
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

  if (observed.copilot.configured.extensionId !== COPILOT_EXTENSION_ID) {
    mismatches.push(
      `configured Copilot extension id ${observed.copilot.configured.extensionId} != ${COPILOT_EXTENSION_ID}`,
    );
  }

  if (observed.copilot.configured.version !== manifest.copilot.version) {
    mismatches.push(
      `configured Copilot version ${observed.copilot.configured.version} != ${manifest.copilot.version}`,
    );
  }

  if (
    publicExtension !== undefined &&
    (publicExtension.id !== manifest.copilot.extensionId ||
      publicExtensionVersion !== manifest.copilot.version)
  ) {
    mismatches.push(
      "publicly visible Copilot identity does not match the configured exact version",
    );
  }

  if (mismatches.length > 0) {
    throw new Error(`Probe version mismatch: ${mismatches.join("; ")}`);
  }

  return observed;
}

function observeCancellationPrimitive(): boolean {
  const source = new vscode.CancellationTokenSource();
  let eventObserved = false;
  const subscription = source.token.onCancellationRequested(() => {
    eventObserved = true;
  });

  source.cancel();
  subscription.dispose();
  source.dispose();

  return eventObserved;
}

async function observeBoundary(
  context: vscode.ExtensionContext,
): Promise<BoundaryObservation> {
  const identity = await observeIdentity(context);
  const chatModels = await vscode.lm.selectChatModels();
  const models: ModelObservation[] = chatModels.map((model) => {
    const permission =
      context.languageModelAccessInformation.canSendRequest(model);

    return {
      id: model.id,
      name: model.name,
      vendor: model.vendor,
      family: model.family,
      version: model.version,
      maxInputTokens: model.maxInputTokens,
      requestPermission:
        permission === true
          ? "allowed"
          : permission === false
            ? "denied"
            : "unknown",
      sendRequestAvailable: typeof model.sendRequest === "function",
    };
  });
  const tools: ToolObservation[] = vscode.lm.tools.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema ?? null,
    tags: [...tool.tags],
  }));
  const modelExecutionAvailable =
    models.length > 0 && models.every((model) => model.sendRequestAvailable);
  const toolInvocationAvailable = typeof vscode.lm.invokeTool === "function";
  const cancellationEventObserved = observeCancellationPrimitive();
  const manifest = await readVersionManifest(context);
  const apiTypesMatchTarget = false;

  const modelRequestPermissionObserved = models.length > 0;

  return {
    schemaVersion: 1,
    task: "P002",
    observedAt: new Date().toISOString(),
    identity,
    matrix: [
      {
        capability: "copilot.public-extension-visibility",
        status:
          identity.copilot.publicExtension.visibility === "unobservable"
            ? "Unknown"
            : "Supported",
        api: "vscode.extensions.getExtension / vscode.extensions.all",
        reason:
          identity.copilot.publicExtension.visibility === "not-visible"
            ? "The exact configured Copilot identity is not publicly visible from this isolated Extension Host."
            : "Public visibility and inactivity are reported without attributing Agent Host state.",
      },
      {
        capability: "copilot.public-activation-state",
        status:
          identity.copilot.publicExtension.activationState === "unobservable"
            ? "Unknown"
            : "Supported",
        api: "vscode.Extension.isActive",
        reason:
          "Bundled package presence does not establish activation in the isolated Extension Host or Agent Host.",
      },
      {
        capability: "model.discovery",
        status: "Supported",
        api: "vscode.lm.selectChatModels",
        reason: "vscode.lm.selectChatModels exposes runtime model identities.",
      },
      {
        capability: "model.request-permission",
        status: modelRequestPermissionObserved ? "Supported" : "Unknown",
        api: "ExtensionContext.languageModelAccessInformation.canSendRequest",
        reason:
          "languageModelAccessInformation.canSendRequest exposes persisted permission state per model.",
      },
      {
        capability: "model.execution-api",
        status: modelExecutionAvailable
          ? "Supported"
          : models.length === 0
            ? "Unknown"
            : "Unsupported",
        api: "LanguageModelChat.sendRequest",
        reason:
          "LanguageModelChat exposes sendRequest and cancellation input; no request is executed by P002.",
      },
      {
        capability: "tool.discovery",
        status: "Supported",
        api: "vscode.lm.tools",
        reason:
          "vscode.lm.tools exposes registered tool names and declared tags.",
      },
      {
        capability: "tool.invocation-api",
        status: toolInvocationAvailable ? "Supported" : "Unsupported",
        api: "vscode.lm.invokeTool",
        reason:
          "vscode.lm.invokeTool exposes public invocation with validation and cancellation; P002 does not invoke tools.",
      },
      {
        capability: "cancellation.api",
        status: cancellationEventObserved ? "Supported" : "Unsupported",
        api: "CancellationTokenSource",
        reason:
          "The public cancellation-token primitive emits a cancellation event; operation behavior is deferred to later lifecycle validation.",
      },
      {
        capability: "cancellation.remote-effect",
        status: "Unknown",
        api: "none executed",
        reason:
          "P002 does not execute an operation, so authoritative cancellation or rollback behavior is not observed.",
      },
      {
        capability: "agent-managed-workspace",
        status: "Supported",
        api: "workspace.isAgentManaged",
        reason:
          "workspace.isAgentManaged exposes whether the workspace is managed for agent sessions.",
      },
      {
        capability: "public-api-type-scope",
        status: "Unknown",
        api: `${manifest.apiTypes.package} ${manifest.apiTypes.version}`,
        reason:
          "The declarations cover the approved older-compatible public subset; they do not establish or disprove 1.151.1-only behavior.",
      },
      {
        capability: "agent.inventory",
        status: "Unknown",
        api: "not established for target version",
        reason:
          "The available public typings do not establish agent inventory for the exact target host.",
      },
      {
        capability: "session.inventory-or-identity",
        status: "Unknown",
        api: "not established for target version",
        reason:
          "The available public typings do not establish session inventory or identity for the exact target host.",
      },
      {
        capability: "mcp.inventory",
        status: "Unknown",
        api: "registration observed; enumeration not established",
        reason:
          "Registration is declared by available public typings, but exact-target enumeration is not established.",
      },
      {
        capability: "skill.inventory",
        status: "Unknown",
        api: "not established for target version",
        reason:
          "The available public typings do not establish skill inventory or lifecycle for the exact target host.",
      },
      {
        capability: "effective-permissions",
        status: "Unknown",
        api: "per-model permission only; unified state not established",
        reason:
          "Per-model request permission is observable, but target-host effective agent, tool, MCP, skill, and session permissions are not established.",
      },
      {
        capability: "execution.authoritative-outcome",
        status: "Unknown",
        api: "none executed",
        reason:
          "P002 does not submit a model or agent execution, so authoritative completion is not observed.",
      },
    ],
    raw: {
      copilotPublicVisibility: identity.copilot.publicExtension.visibility,
      copilotPublicActivationState:
        identity.copilot.publicExtension.activationState,
      copilotPublicActivationAttempted: false,
      models,
      tools,
      apiTypesMatchTarget,
      modelRequestPermissionObserved,
      modelExecutionAvailable,
      toolInvocationAvailable,
      agentManagedWorkspace: vscode.workspace.isAgentManaged,
      cancellationEventObserved,
    },
  };
}

function observedFact(
  values: readonly string[],
  source: string,
): CapabilityFact {
  return {
    state: "observed",
    values: [...values],
    source,
    reason: null,
  };
}

function unknownFact(source: string, reason: string): CapabilityFact {
  return {
    state: "unknown",
    values: null,
    source,
    reason,
  };
}

function declaredFact(values: readonly string[]): CapabilityFact {
  return {
    state: "declared",
    values: [...values],
    source: "command-input",
    reason: null,
  };
}

function isCapabilityProbeInput(
  value: unknown,
): value is CapabilityProbeInput {
  if (value === undefined) {
    return true;
  }

  if (!isRecord(value)) {
    return false;
  }

  const requested = value.requested;

  if (requested === undefined) {
    return true;
  }

  if (!isRecord(requested)) {
    return false;
  }

  const allowedKinds = new Set<CapabilityKind>([
    "agent",
    "tool",
    "mcp",
    "skill",
    "model",
  ]);

  return Object.entries(requested).every(
    ([kind, values]) =>
      allowedKinds.has(kind as CapabilityKind) &&
      Array.isArray(values) &&
      values.every((item) => typeof item === "string"),
  );
}

function isStringArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        typeof item === "string" && item.length > 0 && item.length <= 256,
    )
  );
}

function isCostProbeInput(value: unknown): value is CostProbeInput {
  if (
    !isRecord(value) ||
    value.schemaVersion !== 1 ||
    !isRecord(value.model) ||
    !isRecord(value.sample) ||
    !isRecord(value.broadSelection) ||
    !isRecord(value.minimumCompatibleSelection) ||
    !isRecord(value.minimumCompatibleSelection.compatibility)
  ) {
    return false;
  }

  return (
    typeof value.model.id === "string" &&
    value.model.id.length > 0 &&
    value.model.id.length <= 256 &&
    typeof value.model.vendor === "string" &&
    value.model.vendor.length > 0 &&
    value.model.vendor.length <= 256 &&
    typeof value.model.version === "string" &&
    value.model.version.length > 0 &&
    value.model.version.length <= 256 &&
    typeof value.sample.id === "string" &&
    value.sample.id.length > 0 &&
    value.sample.id.length <= 256 &&
    typeof value.sample.text === "string" &&
    value.sample.text.length > 0 &&
    new TextEncoder().encode(value.sample.text).byteLength <= 20_000 &&
    value.broadSelection.capability === "tool" &&
    isStringArray(value.broadSelection.names) &&
    value.broadSelection.names.length <= 100 &&
    value.minimumCompatibleSelection.capability === "tool" &&
    isStringArray(value.minimumCompatibleSelection.names) &&
    value.minimumCompatibleSelection.names.length <= 100 &&
    value.minimumCompatibleSelection.compatibility.status ===
      "declared-by-caller" &&
    typeof value.minimumCompatibleSelection.compatibility.basis ===
      "string" &&
    value.minimumCompatibleSelection.compatibility.basis.length > 0 &&
    new TextEncoder().encode(
      value.minimumCompatibleSelection.compatibility.basis,
    ).byteLength <= 4_000 &&
    typeof value.repetitions === "number" &&
    Number.isInteger(value.repetitions) &&
    value.repetitions >= 1 &&
    value.repetitions <= 10
  );
}

function unknownCapabilityState(
  capability: NonModelCapabilityKind,
  requested: CapabilityFact,
  reason: string,
): CapabilityState {
  return {
    capability,
    requested,
    available: unknownFact("none", reason),
    selected: unknownFact("none", reason),
    effective: unknownFact("none", reason),
    effectiveCapabilityPermission: unknownFact("none", reason),
  };
}

function requestedFact(
  capability: CapabilityKind,
  input: CapabilityProbeInput | undefined,
): CapabilityFact {
  const requested = input?.requested?.[capability];

  return requested === undefined
    ? unknownFact(
        "none",
        `No requested ${capability} identities were declared for this probe.`,
      )
    : declaredFact(requested);
}

function capabilityObservationFromBoundary(
  boundary: BoundaryObservation,
  input: CapabilityProbeInput | undefined,
): CapabilityObservation {
  const models = boundary.raw.models;
  const modelIdentities = models.map(
    (model) => `${model.vendor}/${model.id}@${model.version}`,
  );
  const toolNames = boundary.raw.tools.map((tool) => tool.name);
  const modelPermissions = models.map(
    (model) =>
      `${model.vendor}/${model.id}@${model.version}=${model.requestPermission}`,
  );
  const unavailableReason =
    "No stable public Extension API exposes this capability state.";

  return {
    schemaVersion: 1,
    task: "P003",
    observedAt: new Date().toISOString(),
    identity: boundary.identity,
    boundarySchemaVersion: boundary.schemaVersion,
    capabilities: [
      unknownCapabilityState(
        "agent",
        requestedFact("agent", input),
        unavailableReason,
      ),
      {
        capability: "tool",
        requested: requestedFact("tool", input),
        available: observedFact(toolNames, "vscode.lm.tools"),
        selected: unknownFact(
          "none",
          "Registered tools do not reveal tools selected for a Copilot request.",
        ),
        effective: unknownFact(
          "none",
          "Registered tools do not reveal effective agent or session tools.",
        ),
        effectiveCapabilityPermission: unknownFact(
          "none",
          "Tool registration metadata does not reveal effective agent or session invocation permission.",
        ),
      },
      unknownCapabilityState(
        "mcp",
        requestedFact("mcp", input),
        unavailableReason,
      ),
      unknownCapabilityState(
        "skill",
        requestedFact("skill", input),
        unavailableReason,
      ),
      {
        capability: "model",
        requested: requestedFact("model", input),
        available: observedFact(modelIdentities, "vscode.lm.selectChatModels"),
        selected: unknownFact(
          "none",
          "No active ChatRequest is inspected by this command.",
        ),
        effective: unknownFact(
          "none",
          "Model availability does not reveal the model effective for a Copilot session.",
        ),
        effectiveCapabilityPermission: unknownFact(
          "none",
          "Per-model request access does not reveal effective Copilot session permission.",
        ),
        requestPermission:
          boundary.raw.modelRequestPermissionObserved
            ? observedFact(
                modelPermissions,
                "ExtensionContext.languageModelAccessInformation.canSendRequest",
              )
            : unknownFact(
                "ExtensionContext.languageModelAccessInformation.canSendRequest",
                "No model was available for a permission observation.",
              ),
      },
    ],
  };
}

async function observeCapabilities(
  context: vscode.ExtensionContext,
  input: CapabilityProbeInput | undefined,
): Promise<CapabilityObservation> {
  return capabilityObservationFromBoundary(
    await observeBoundary(context),
    input,
  );
}

async function observeMutation(
  context: vscode.ExtensionContext,
): Promise<MutationObservation> {
  const boundary = await observeBoundary(context);
  const snapshot = capabilityObservationFromBoundary(boundary, undefined);
  const sessionBoundary = boundary.matrix.find(
    (entry) => entry.capability === "session.inventory-or-identity",
  );

  if (sessionBoundary === undefined) {
    throw new Error("P004 requires the P002 session boundary observation");
  }

  return {
    schemaVersion: 1,
    task: "P004",
    observedAt: new Date().toISOString(),
    identity: boundary.identity,
    boundarySchemaVersion: boundary.schemaVersion,
    capabilitySchemaVersion: snapshot.schemaVersion,
    decision: "creation-only",
    mutationDisposition: "blocked",
    liveMutationSupport: "Unknown",
    activeSessionObservation: "Unknown",
    selectedSelectionObservation: "Unknown",
    effectiveSelectionObservation: "Unknown",
    liveMutationAttempted: false,
    activeSessionChanged: false,
    privateApiUsed: false,
    proposedApiUsed: false,
    capabilities: snapshot.capabilities.map((capability) => ({
      capability: capability.capability,
      selectedState:
        capability.selected.state === "observed" ? "observed" : "unknown",
      effectiveState:
        capability.effective.state === "observed" ? "observed" : "unknown",
      liveMutation: "blocked",
      reason:
        `P002 session state is ${sessionBoundary.status}; active ${capability.capability} selection and effective state cannot authorize live reconfiguration.`,
    })),
    capabilityStates: snapshot.capabilities,
    blockers: [
      {
        capability: "active-session",
        requiredFact: "active-session-identity",
        status: "Unknown",
        reason: "The exact target host has no observed active-session identity.",
      },
      ...snapshot.capabilities.map((capability) => ({
        capability: capability.capability,
        requiredFact: "selected-state" as const,
        status: "Unknown" as const,
        reason: `Selected ${capability.capability} state is not observed.`,
      })),
      ...snapshot.capabilities.map((capability) => ({
        capability: capability.capability,
        requiredFact: "effective-state" as const,
        status: "Unknown" as const,
        reason: `Effective ${capability.capability} state is not observed.`,
      })),
      {
        capability: "active-session",
        requiredFact: "supported-mutation-api",
        status: "Unknown",
        reason:
          "No supported live capability mutation boundary is established for the exact target host.",
      },
      {
        capability: "active-session",
        requiredFact: "reconciliation",
        status: "Unknown",
        reason:
          "No post-mutation reconciliation boundary is established for the exact target host.",
      },
    ],
    reason:
      "Active-session capability mutation is blocked until authoritative session state, selected and effective capability state, a supported mutation API, and reconciliation are proven. New work must select capabilities only at an authoritative creation/request boundary.",
  };
}

function assertUniqueToolNames(names: readonly string[], label: string): void {
  const unique = new Set(names);

  if (unique.size !== names.length) {
    throw new Error(`${label} contains duplicate tool names`);
  }
}

async function observeCost(
  context: vscode.ExtensionContext,
  input: CostProbeInput,
): Promise<CostObservation> {
  const commandDeadline = performance.now() + 60_000;
  const withCommandDeadline = async <T>(
    operation: PromiseLike<T>,
    label: string,
  ): Promise<T> => {
    const remainingMs = commandDeadline - performance.now();

    if (remainingMs <= 0) {
      throw new Error(`Cost probe exceeded its 60 second deadline: ${label}`);
    }

    let timeout: ReturnType<typeof setTimeout> | undefined;
    const deadline = new Promise<never>((_, reject) => {
      timeout = setTimeout(
        () =>
          reject(
            new Error(`Cost probe exceeded its 60 second deadline: ${label}`),
          ),
        remainingMs,
      );
    });

    try {
      return await Promise.race([operation, deadline]);
    } finally {
      if (timeout !== undefined) {
        clearTimeout(timeout);
      }
    }
  };
  const identity = await withCommandDeadline(
    observeIdentity(context),
    "host identity",
  );
  const models = await withCommandDeadline(
    vscode.lm.selectChatModels({
      id: input.model.id,
      vendor: input.model.vendor,
      version: input.model.version,
    }),
    "model resolution",
  );

  if (models.length !== 1) {
    throw new Error(
      `Cost model selection must resolve exactly once; resolved ${models.length}`,
    );
  }

  const model = models[0];

  if (model === undefined) {
    throw new Error("Cost model disappeared after exact selection");
  }

  const toolsByName = new Map(vscode.lm.tools.map((tool) => [tool.name, tool]));

  assertUniqueToolNames(input.broadSelection.names, "broadSelection.names");
  assertUniqueToolNames(
    input.minimumCompatibleSelection.names,
    "minimumCompatibleSelection.names",
  );

  for (const name of input.broadSelection.names) {
    if (!toolsByName.has(name)) {
      throw new Error(`Broad selection contains unavailable tool: ${name}`);
    }
  }

  for (const name of input.minimumCompatibleSelection.names) {
    if (!input.broadSelection.names.includes(name)) {
      throw new Error(
        `Minimum-compatible selection contains tool outside broad set: ${name}`,
      );
    }
  }

  const canonicalize = (value: unknown): unknown => {
    if (value === null || typeof value !== "object") {
      return value;
    }

    if (Array.isArray(value)) {
      return value.map(canonicalize);
    }

    const record = value as Record<string, unknown>;

    return Object.fromEntries(
      Object.keys(record)
        .sort()
        .map((key) => [key, canonicalize(record[key])]),
    );
  };
  const serializeSelection = (names: readonly string[]): string =>
    JSON.stringify(
      canonicalize({
        sample: input.sample.text,
        tools: names.map((name) => {
          const tool = toolsByName.get(name);

          if (tool === undefined) {
            throw new Error(`Unavailable tool during serialization: ${name}`);
          }

          return {
            name: tool.name,
            description: tool.description,
            inputSchema: tool.inputSchema ?? null,
          };
        }),
      }),
    );
  const digest = async (value: string): Promise<string> => {
    const bytes = new TextEncoder().encode(value);
    const hash = await crypto.subtle.digest("SHA-256", bytes);

    return Array.from(new Uint8Array(hash), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
  };
  const countTokensBounded = async (
    text: string,
  ): Promise<{ readonly tokens: number; readonly latencyMs: number }> => {
    const source = new vscode.CancellationTokenSource();
    const startedAt = performance.now();
    const remainingMs = commandDeadline - startedAt;

    if (remainingMs <= 0) {
      source.dispose();
      throw new Error("Cost probe exceeded the 60 second command deadline");
    }

    let timeout: ReturnType<typeof setTimeout> | undefined;
    const deadline = new Promise<never>((_, reject) => {
      timeout = setTimeout(() => {
        source.cancel();
        reject(new Error("Cost tokenization exceeded the 5000 ms deadline"));
      }, Math.min(5_000, remainingMs));
    });

    try {
      const tokens = await Promise.race([
        model.countTokens(text, source.token),
        deadline,
      ]);

      return {
        tokens,
        latencyMs: performance.now() - startedAt,
      };
    } finally {
      if (timeout !== undefined) {
        clearTimeout(timeout);
      }

      source.dispose();
    }
  };
  const samplePayload = input.sample.text;
  const broadPayload = serializeSelection(input.broadSelection.names);
  const minimumCompatiblePayload = serializeSelection(
    input.minimumCompatibleSelection.names,
  );
  const maximumPayloadBytes = 1_000_000;

  for (const [label, payload] of [
    ["broad", broadPayload],
    ["minimum-compatible", minimumCompatiblePayload],
  ] as const) {
    if (new TextEncoder().encode(payload).byteLength > maximumPayloadBytes) {
      throw new Error(`${label} tokenization payload exceeds 1 MB`);
    }
  }

  const samples: CostSample[] = [];

  for (let repetition = 1; repetition <= input.repetitions; repetition += 1) {
    const broadFirst = repetition % 2 === 1;
    const sampleMeasurement = await countTokensBounded(samplePayload);
    const firstMeasurement = broadFirst
      ? await countTokensBounded(broadPayload)
      : await countTokensBounded(minimumCompatiblePayload);
    const secondMeasurement = broadFirst
      ? await countTokensBounded(minimumCompatiblePayload)
      : await countTokensBounded(broadPayload);
    const broadMeasurement = broadFirst
      ? firstMeasurement
      : secondMeasurement;
    const minimumCompatibleMeasurement = broadFirst
      ? secondMeasurement
      : firstMeasurement;

    samples.push({
      repetition,
      order: broadFirst ? "broad-first" : "minimum-first",
      sampleTokens: sampleMeasurement.tokens,
      broadTokens: broadMeasurement.tokens,
      minimumCompatibleTokens: minimumCompatibleMeasurement.tokens,
      tokenDelta:
        broadMeasurement.tokens - minimumCompatibleMeasurement.tokens,
      sampleTokenizationLatencyMs: sampleMeasurement.latencyMs,
      broadTokenizationLatencyMs: broadMeasurement.latencyMs,
      minimumTokenizationLatencyMs: minimumCompatibleMeasurement.latencyMs,
    });
  }

  const broadTokenAverage =
    samples.reduce((total, sample) => total + sample.broadTokens, 0) /
    samples.length;
  const minimumCompatibleTokenAverage =
    samples.reduce(
      (total, sample) => total + sample.minimumCompatibleTokens,
      0,
    ) / samples.length;
  const tokenDeltaAverage =
    broadTokenAverage - minimumCompatibleTokenAverage;
  const latencies = samples
    .flatMap((sample) => [
      sample.sampleTokenizationLatencyMs,
      sample.broadTokenizationLatencyMs,
      sample.minimumTokenizationLatencyMs,
    ])
    .sort((left, right) => left - right);
  const medianIndex = Math.floor(latencies.length / 2);
  const latencyMedianMs =
    latencies.length % 2 === 0
      ? ((latencies[medianIndex - 1] ?? 0) +
          (latencies[medianIndex] ?? 0)) /
        2
      : (latencies[medianIndex] ?? 0);

  return {
    schemaVersion: 1,
    task: "P005",
    observedAt: new Date().toISOString(),
    identity,
    measurementKind: "public-tool-contract-tokenization-proxy",
    model: {
      id: model.id,
      vendor: model.vendor,
      version: model.version,
    },
    sampleId: input.sample.id,
    broadToolNames: [...input.broadSelection.names],
    minimumCompatibleToolNames: [
      ...input.minimumCompatibleSelection.names,
    ],
    compatibility: {
      ...input.minimumCompatibleSelection.compatibility,
    },
    payloadDigests: {
      sample: await withCommandDeadline(digest(samplePayload), "sample digest"),
      broad: await withCommandDeadline(digest(broadPayload), "broad digest"),
      minimumCompatible: await withCommandDeadline(
        digest(minimumCompatiblePayload),
        "minimum-compatible digest",
      ),
      compatibility: await withCommandDeadline(
        digest(
          JSON.stringify(
            canonicalize(input.minimumCompatibleSelection.compatibility),
          ),
        ),
        "compatibility digest",
      ),
    },
    samples,
    summary: {
      broadTokenAverage,
      minimumCompatibleTokenAverage,
      tokenDeltaAverage,
      latencyMinMs: latencies[0] ?? 0,
      latencyMedianMs,
      latencyMaxMs: latencies[latencies.length - 1] ?? 0,
    },
    modelRequestPerformed: false,
    toolInvocationPerformed: false,
    activeSessionChanged: false,
    capabilityCompatibilityInferred: false,
    hostContextTokenDelta: {
      status: "Unknown",
      reason:
        "The public API does not expose VS Code Copilot's actual tool-context serialization.",
    },
    generationLatency: {
      status: "Unknown",
      reason: "P005 does not submit a language-model request.",
    },
    behaviorDifference: {
      status: "Unknown",
      reason:
        "P005 does not execute the task through either capability selection.",
    },
  };
}

async function recordLifecycleDecision(
  context: vscode.ExtensionContext,
): Promise<LifecycleNoOperationDecision> {
  const identity = await observeIdentity(context);
  const stages: readonly LifecycleStage[] = [
    "cancellation",
    "timeout",
    "restart",
    "disconnect",
    "reconciliation",
  ];

  return {
    recordKind: "p006-no-operation-decision",
    schemaVersion: 1,
    task: "P006",
    observedAt: new Date().toISOString(),
    identity,
    status: "Blocked",
    operationAttempted: false,
    modelOrSessionOperationAttempted: false,
    cancellationTokenCreated: false,
    authoritativeSessionIdentity: null,
    completionOutcome: "Outcome Unknown",
    authoritativeCompletionObserved: false,
    rawTrace: "not-collected",
    blindReplayAttempted: false,
    blindReplayPermitted: false,
    blockers: [
      {
        requiredFact: "authoritative-session-identity",
        status: "Unknown",
        reason: "No stable public session identity observation is established.",
      },
      {
        requiredFact: "authorized-lifecycle-operation",
        status: "Unknown",
        reason:
          "Cancellation, timeout, restart, disconnect, and reconciliation operations are not authorized.",
      },
      {
        requiredFact: "authoritative-completion",
        status: "Unknown",
        reason:
          "No operation ran, so no completion or outcome evidence was produced.",
      },
    ],
    scenarios: stages.map((stage) => ({
      stage,
      status: "Blocked",
      operationAttempted: false,
      authoritativeCorrelationId: null,
      completionEvidence: "missing",
      rawTrace: "not-collected",
      replayAttempted: false,
      replayDecision: "blocked",
    })),
  };
}

async function observeSkillsMcp(
  context: vscode.ExtensionContext,
): Promise<SkillsMcpObservation> {
  const identity = await observeIdentity(context);

  return {
    recordKind: "p007-no-operation-support-decision",
    schemaVersion: 1,
    task: "P007",
    observedAt: new Date().toISOString(),
    identity,
    status: "Blocked",
    nativeSupport: "Unknown",
    releaseRisk: {
      id: "VAL-016",
      priority: "P2",
      disposition: "open-excluded",
    },
    operation: {
      mcpProviderRegistrationAttempted: false,
      mcpInventoryAttempted: false,
      skillDiscoveryAttempted: false,
      skillVerificationAttempted: false,
      skillLoadAttempted: false,
      skillInvocationAttempted: false,
      restartAttempted: false,
      inferredNativeSupport: false,
      shimImplemented: false,
    },
    fallback: {
      decision: "no-shim",
      supportedSources: [
        "local",
        "workspace",
        "user",
        "aro-provided",
        "agent-plugin",
      ],
      impact:
        "Skills remain unavailable through MCP. MCP remains limited to independently supported tool and resource roles, and Skills-over-MCP-dependent workflows remain unavailable.",
    },
    blocker:
      "No stable public API establishes native skill discovery or the existing MCP inventory for the exact target versions.",
  };
}

async function observeHostBoundary(
  context: vscode.ExtensionContext,
): Promise<HostBoundaryObservation> {
  const identity = await observeIdentity(context);
  const manifest = await readVersionManifest(context);

  return {
    recordKind: "p008-host-boundary",
    schemaVersion: 1,
    task: "P008",
    observedAt: new Date().toISOString(),
    identity,
    probeVersion: identity.probeVersion,
    apiTypes: {
      package: manifest.apiTypes.package,
      version: manifest.apiTypes.version,
      typeCoverage: manifest.apiTypes.typeCoverage,
      exactTargetMatch: false,
    },
    status: "PASS",
    closure: {
      status: "COMPLETE",
      scope: "NO_OPERATION_OBSERVATION",
    },
    evidence: [
      {
        task: "P001",
        recordKind: "probe-version",
        validationId: null,
        status: "Resolved",
        artifactUri: null,
        artifactDigest: null,
        operationPerformed: false,
        result:
          "Supported: the driver verified the exact official VS Code bundled package identity; this does not establish public visibility or activation.",
      },
      {
        task: "P002",
        recordKind: "boundary-observation",
        validationId: "VAL-001",
        status: "Resolved",
        artifactUri: null,
        artifactDigest: null,
        operationPerformed: false,
        result:
          "Exact-version Unsupported in the public Extension Host; fail closed to the separately verified, observation-only AHP 1.0.0 localhost boundary.",
      },
      {
        task: "P003",
        recordKind: "capability-observation",
        validationId: "VAL-003",
        status: "Resolved",
        artifactUri: null,
        artifactDigest: null,
        operationPerformed: false,
        result:
          "Requested and selected/effective/permission state are Excluded; only Extension Host registered tools and an empty model inventory are Supported.",
      },
      {
        task: "P004",
        recordKind: "mutation-decision",
        validationId: "VAL-002",
        status: "Resolved",
        artifactUri: null,
        artifactDigest: null,
        operationPerformed: false,
        result:
          "Live capability mutation is Excluded; no mutation was attempted.",
      },
      {
        task: "P005",
        recordKind: "cost-observation",
        validationId: "VAL-004",
        status: "Resolved",
        artifactUri: null,
        artifactDigest: null,
        operationPerformed: false,
        result:
          "P005 cost and behavior are Excluded by the final static no-operation record; no model request, tool call, or quota was used.",
      },
      {
        task: "P006",
        recordKind: "p006-no-operation-decision",
        validationId: "VAL-005",
        status: "Resolved",
        artifactUri: null,
        artifactDigest: null,
        operationPerformed: false,
        result:
          "Same-generation AHP disconnect/reconnect observation is narrowly Supported; cancellation, recovery, reconciliation, and authoritative outcome are Excluded.",
      },
      {
        task: "P007",
        recordKind: "p007-no-operation-support-decision",
        validationId: "VAL-016",
        status: "Resolved",
        artifactUri: null,
        artifactDigest: null,
        operationPerformed: false,
        result:
          "The complete Skills-over-MCP lifecycle is Excluded; no shim, skill, MCP, or lifecycle operation was performed.",
      },
    ],
    blockers: [],
    safety: {
      mocksUsed: false,
      privateApisUsed: false,
      unknownConvertedToSupported: false,
    },
    reason:
      "The complete attributed host observation matrix resolves every scoped claim as Supported, exact-version Unsupported, or Excluded. This closure authorizes no blocked behavior or downstream implementation.",
  };
}

interface CaptureEvidenceInput {
  readonly task: ProbeTask;
  readonly command: string;
  readonly input: unknown;
  readonly model: EvidenceEnvelope["identities"]["model"];
  readonly tool: EvidenceEnvelope["identities"]["tool"];
  readonly observedAt: string;
  readonly operation: EvidenceEnvelope["operation"];
  readonly quota: EvidenceEnvelope["quota"];
  readonly rawResult: unknown;
  readonly redaction: RedactionClass;
  readonly artifactUri: string;
}

function isCaptureEvidenceInput(
  value: unknown,
): value is CaptureEvidenceInput {
  if (!isRecord(value) || !isRecord(value.model) || !isRecord(value.tool)) {
    return false;
  }

  return (
    typeof value.task === "string" &&
    /^P00[1-8]$/.test(value.task) &&
    typeof value.command === "string" &&
    typeof value.observedAt === "string" &&
    typeof value.model.id === "string" &&
    typeof value.model.vendor === "string" &&
    typeof value.model.version === "string" &&
    typeof value.tool.name === "string" &&
    typeof value.tool.extensionId === "string" &&
    isRecord(value.operation) &&
    isRecord(value.quota) &&
    typeof value.artifactUri === "string" &&
    typeof value.redaction === "string"
  );
}

async function captureEvidenceToFile(
  context: vscode.ExtensionContext,
  input: CaptureEvidenceInput,
): Promise<EvidenceEnvelope> {
  const envelope = await createEvidenceEnvelope(context, input);
  const artifactUri = vscode.Uri.parse(input.artifactUri);

  await vscode.workspace.fs.writeFile(
    artifactUri,
    new TextEncoder().encode(`${JSON.stringify(envelope, null, 2)}\n`),
  );

  return envelope;
}

async function createEvidenceEnvelope(
  context: vscode.ExtensionContext,
  input: CaptureEvidenceInput,
): Promise<EvidenceEnvelope> {
  const identity = await observeIdentity(context);
  const manifest = await readVersionManifest(context);
  const rawResultText = canonicalJson(input.rawResult);
  const artifactUri = vscode.Uri.parse(input.artifactUri);
  const runtimePackage = identity.copilot.runtimePackage;

  if (artifactUri.scheme !== "file") {
    throw new Error("Evidence capture requires a file URI");
  }
  if (runtimePackage.presence !== "present") {
    throw new Error(
      "Evidence capture requires an exact driver-observed bundled Copilot package identity",
    );
  }

  const envelope: EvidenceEnvelope = {
    schema: "aro-evidence",
    schemaVersion: 1,
    task: input.task,
    command: input.command,
    inputDigest: await sha256Hex(canonicalJson(input.input)),
    identities: {
      host: {
        product: identity.vscodeProduct,
        version: identity.vscodeVersion,
        kind: identity.extensionHostKind,
      },
      probe: {
        extensionId: identity.probeExtensionId,
        version: identity.probeVersion,
      },
      copilot: {
        configured: identity.copilot.configured,
        runtimePackage,
        publicExtension: identity.copilot.publicExtension,
      },
      apiTypes: {
        package: manifest.apiTypes.package,
        version: manifest.apiTypes.version,
        coverage: manifest.apiTypes.typeCoverage,
      },
      model: input.model,
      tool: input.tool,
    },
    observedAt: input.observedAt,
    operation: input.operation,
    quota: input.quota,
    rawResult: input.rawResult,
    rawDigest: await sha256Hex(rawResultText),
    redaction: {
      class: input.redaction,
    },
    artifactUri: artifactUri.toString(),
  };
  const validation = await validateEvidenceEnvelope(envelope);

  if (!validation.ok) {
    throw new Error(`Evidence capture blocked: ${validation.errors.join("; ")}`);
  }

  return envelope;
}

interface HostObservationBatchInput {
  readonly evidenceDirectory: string;
  readonly runId: string;
  readonly runtimePackage: Extract<
    ProbeIdentity["copilot"]["runtimePackage"],
    { readonly presence: "present" }
  >;
}

function isHostObservationBatchInput(
  value: unknown,
): value is HostObservationBatchInput {
  return (
    isRecord(value) &&
    typeof value.evidenceDirectory === "string" &&
    /^(\/|[A-Za-z]:[\\/]|\\\\)/.test(value.evidenceDirectory) &&
    typeof value.runId === "string" &&
    /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(value.runId) &&
    isRecord(value.runtimePackage) &&
    value.runtimePackage.presence === "present" &&
    value.runtimePackage.extensionId === COPILOT_EXTENSION_ID &&
    value.runtimePackage.version === "0.79.0" &&
    value.runtimePackage.observedBy === "host-test-driver" &&
    value.runtimePackage.source === "official-vscode-bundled-package"
  );
}

async function captureHostObservationBatch(
  context: vscode.ExtensionContext,
  input: HostObservationBatchInput,
): Promise<readonly EvidenceEnvelope[]> {
  const baseUri = vscode.Uri.file(input.evidenceDirectory);
  const runUri = vscode.Uri.joinPath(
    baseUri,
    "host-observation",
    input.runId,
  );
  const pending: Array<{
    readonly artifactUri: vscode.Uri;
    readonly envelope: EvidenceEnvelope;
  }> = [];
  const commandOutputs = new Map<HostObservationTask, unknown>();
  const manifest = await readVersionManifest(context);
  runtimePackageIdentity = input.runtimePackage;

  try {
    for (const task of HOST_OBSERVATION_REQUIRED_TASKS) {
      const command = HOST_OBSERVATION_TASK_COMMANDS[task];
      const output = await vscode.commands.executeCommand(command);

      if (output === undefined) {
        throw new Error(`Host observation command returned no evidence: ${command}`);
      }

      commandOutputs.set(
        task,
        task === "P001"
          ? {
              schemaVersion: 1,
              versions: {
                manifest,
                observed: output,
              },
            }
          : output,
      );
    }

    for (const task of HOST_OBSERVATION_REQUIRED_TASKS) {
      const command = HOST_OBSERVATION_TASK_COMMANDS[task];
      const rawResult = commandOutputs.get(task);
      const observedAt =
        isRecord(rawResult) && typeof rawResult.observedAt === "string"
          ? rawResult.observedAt
          : new Date().toISOString();
      const artifactUri = vscode.Uri.joinPath(
        runUri,
        `${task}-evidence.json`,
      );
      const envelope = await createEvidenceEnvelope(context, {
        task,
        command,
        input: null,
        model: {
          id: "not-requested",
          vendor: "none",
          version: "not-applicable",
        },
        tool: {
          name: "not-invoked",
          extensionId: PROBE_EXTENSION_ID,
        },
        observedAt,
        operation: {
          performed: false,
          mutating: false,
          modelRequest: false,
          toolInvocation: false,
        },
        quota: {
          consumed: false,
          units: 0,
        },
        rawResult,
        redaction: "none",
        artifactUri: artifactUri.toString(),
      });

      pending.push({ artifactUri, envelope });
    }

    await vscode.workspace.fs.createDirectory(runUri);
    for (const item of pending) {
      await vscode.workspace.fs.writeFile(
        item.artifactUri,
        new TextEncoder().encode(
          `${JSON.stringify(item.envelope, null, 2)}\n`,
        ),
      );
    }

    return pending.map(({ envelope }) => envelope);
  } finally {
    runtimePackageIdentity = undefined;
  }
}

export function activate(context: vscode.ExtensionContext): void {
  const startupCheck = validateSupportedHostVersion(vscode.version);
  if (!startupCheck.ok) {
    throw new Error(
      `Aro activation is blocked: VS Code ${vscode.version} is unsupported; exactly 1.151.1 is required`,
    );
  }
  const output = vscode.window.createOutputChannel("Aro Host Probe");
  const operationalGuard = new OperationalGuard(vscode.version);
  const durableLifecycleLedger = new DurableLifecycleLedger(
    context.workspaceState,
  );
  const controlPlaneDryRunDisposable = vscode.commands.registerCommand(
    "aro.controlPlane.dryRun",
    async (
      input?: unknown,
    ): Promise<DurableDispatchReadyDryRunResult> => {
      let commandInput = input;
      let suppliedAttempt: DispatchReadyAttempt | undefined;
      if (
        isRecord(commandInput) &&
        Object.hasOwn(commandInput, "input") &&
        Object.hasOwn(commandInput, "attempt") &&
        isRecord(commandInput.attempt)
      ) {
        suppliedAttempt =
          commandInput.attempt as unknown as DispatchReadyAttempt;
        commandInput = commandInput.input;
      }
      if (commandInput === undefined) {
        const selected = await selectDispatchReadyFixture();
        if (selected === null) {
          return { ok: false, code: "INVALID_CONTRACT" };
        }
        if (!selected.ok) {
          void vscode.window.showErrorMessage(
            `Aro could not read the selected JSON: ${selected.reason}`,
          );
          return { ok: false, code: "INVALID_CONTRACT" };
        }
        commandInput = selected.input;
        if (
          isRecord(selected.commandArgument) &&
          Object.hasOwn(selected.commandArgument, "attempt")
        ) {
          suppliedAttempt =
            selected.commandArgument.attempt as unknown as DispatchReadyAttempt;
        }
      }

      const guarded = await operationalGuard.execute((signal) => {
        if (signal.aborted) throw new Error("Operation cancelled");
        return runDispatchReadyDryRun(commandInput);
      });
      if (!guarded.ok) return guarded;
      const result = guarded.value;
      let persistence:
        | {
            readonly schema: "aro-durable-lifecycle-append";
            readonly duplicate: boolean;
            readonly eventId: string;
            readonly sequence: number;
            readonly attemptId: string;
            readonly attemptNumber: number;
            readonly idempotencyKey: string;
          }
        | undefined;
      if (
        result.ok &&
        result.disposition === "approved"
      ) {
        const persisted = await durableLifecycleLedger.append(
          commandInput,
          result,
          suppliedAttempt,
        );
        output.appendLine(
          JSON.stringify(
            persisted.ok
              ? {
                  ledger: "durable-lifecycle",
                  duplicate: persisted.duplicate,
                  eventId: persisted.event.eventId,
                  sequence: persisted.event.sequence,
                }
              : persisted,
            null,
            2,
          ),
        );
        if (!persisted.ok) {
          output.show(true);
          void vscode.window.showErrorMessage(
            `Aro route check failed closed while persisting the dispatch-ready snapshot: ${persisted.code}`,
          );
          return persisted;
        }
        persistence = {
          schema: "aro-durable-lifecycle-append",
          duplicate: persisted.duplicate,
          eventId: persisted.event.eventId,
          sequence: persisted.event.sequence,
          attemptId: persisted.event.attempt.attemptId,
          attemptNumber: persisted.event.attempt.attemptNumber,
          idempotencyKey: persisted.event.attempt.idempotencyKey,
        };
      }

      output.appendLine(JSON.stringify(result, null, 2));
      output.show(true);
      if (!result.ok) {
        void vscode.window.showErrorMessage(
          `Aro route check failed: ${result.code}`,
        );
      } else if (result.disposition === "planning") {
        void vscode.window.showInformationMessage(
          `Aro requires planning: ${result.recoverySignal ?? result.outcome.outcome}`,
        );
      } else {
        void vscode.window.showInformationMessage(
          "Aro route is ready at the dispatch boundary. Nothing was dispatched.",
        );
      }

      if (persistence !== undefined && result.ok) {
        return {
          ...result,
          persistence,
        };
      }
      return result;
    },
  );
  const routeReadinessProvider = new RouteReadinessViewProvider(
    async (): Promise<RouteReadinessRunResult> => {
      const selected = await selectDispatchReadyFixture();
      if (selected === null) return { kind: "cancelled" };
      if (!selected.ok) {
        return {
          kind: "error",
          fileName: selected.fileName,
          code: "INVALID_JSON",
          detail: `Aro could not read the selected JSON: ${selected.reason}`,
        };
      }
      const result =
        await vscode.commands.executeCommand<DurableDispatchReadyDryRunResult>(
          "aro.controlPlane.dryRun",
          selected.commandArgument,
        );
      return {
        kind: "result",
        input: selected.input,
        result,
        fileName: selected.fileName,
      };
    },
  );
  const routeReadinessProviderDisposable =
    vscode.window.registerWebviewViewProvider(
      RouteReadinessViewProvider.viewType,
      routeReadinessProvider,
    );
  const routeReadinessOpenDisposable = vscode.commands.registerCommand(
    "aro.routeReadiness.open",
    async (): Promise<void> => {
      await vscode.commands.executeCommand("workbench.view.explorer");
      await vscode.commands.executeCommand(
        `${RouteReadinessViewProvider.viewType}.focus`,
      );
    },
  );
  const identityDisposable = vscode.commands.registerCommand(
    "aro.probe.identity",
    (): Promise<ProbeIdentity> => observeIdentity(context),
  );
  const boundaryDisposable = vscode.commands.registerCommand(
    "aro.probe.boundary",
    async (): Promise<BoundaryObservation> => {
      const observation = await observeBoundary(context);

      output.appendLine(JSON.stringify(observation, null, 2));
      output.show(true);

      return observation;
    },
  );
  const capabilitiesDisposable = vscode.commands.registerCommand(
    "aro.probe.capabilities",
    async (input?: unknown): Promise<CapabilityObservation> => {
      if (!isCapabilityProbeInput(input)) {
        throw new Error(
          "Invalid capability probe input: requested values must be string arrays keyed by capability.",
        );
      }

      const observation = await observeCapabilities(context, input);

      output.appendLine(JSON.stringify(observation, null, 2));
      output.show(true);

      return observation;
    },
  );
  const mutationDisposable = vscode.commands.registerCommand(
    "aro.probe.mutation",
    async (): Promise<MutationObservation> => {
      const observation = await observeMutation(context);

      output.appendLine(JSON.stringify(observation, null, 2));
      output.show(true);

      return observation;
    },
  );
  const costDisposable = vscode.commands.registerCommand(
    "aro.probe.cost",
    async (input?: unknown): Promise<CostObservation> => {
      if (!isCostProbeInput(input)) {
        throw new Error(
          "Invalid cost probe input: provide schema 1, exact model identity, broad and minimum-compatible tool selections with compatibility basis, sample, and 1-10 repetitions.",
        );
      }

      const observation = await observeCost(context, input);

      output.appendLine(JSON.stringify(observation, null, 2));
      output.show(true);

      return observation;
    },
  );
  const lifecycleDisposable = vscode.commands.registerCommand(
    "aro.probe.lifecycle-decision",
    async (): Promise<LifecycleNoOperationDecision> => {
      const observation = await recordLifecycleDecision(context);

      output.appendLine(JSON.stringify(observation, null, 2));
      output.show(true);

      return observation;
    },
  );
  const skillsMcpDisposable = vscode.commands.registerCommand(
    "aro.probe.skills-mcp-support-decision",
    async (): Promise<SkillsMcpObservation> => {
      const observation = await observeSkillsMcp(context);

      output.appendLine(JSON.stringify(observation, null, 2));
      output.show(true);

      return observation;
    },
  );
  const hostBoundaryDisposable = vscode.commands.registerCommand(
    "aro.probe.host-boundary",
    async (): Promise<HostBoundaryObservation> => {
      const observation = await observeHostBoundary(context);

      output.appendLine(JSON.stringify(observation, null, 2));
      output.show(true);

      return observation;
    },
  );
  const captureDisposable = vscode.commands.registerCommand(
    "aro.probe.capture-evidence",
    async (input?: unknown): Promise<EvidenceEnvelope> => {
      if (!isCaptureEvidenceInput(input)) {
        throw new Error(
          "Invalid evidence capture input: exact task, command, identities, operation/quota flags, raw result, and file artifact URI are required.",
        );
      }

      return captureEvidenceToFile(context, input);
    },
  );
  const hostObservationCaptureDisposable = vscode.commands.registerCommand(
    "aro.probe.capture-host-observation-evidence",
    async (
      input?: unknown,
    ): Promise<readonly EvidenceEnvelope[]> => {
      if (!isHostObservationBatchInput(input)) {
        throw new Error(
          "Invalid Host observation batch input: provide an absolute evidenceDirectory, safe runId, and exact driver-observed bundled Copilot package identity.",
        );
      }

      return captureHostObservationBatch(context, input);
    },
  );

  context.subscriptions.push(
    output,
    controlPlaneDryRunDisposable,
    routeReadinessProviderDisposable,
    routeReadinessOpenDisposable,
    identityDisposable,
    boundaryDisposable,
    capabilitiesDisposable,
    mutationDisposable,
    costDisposable,
    lifecycleDisposable,
    skillsMcpDisposable,
    hostBoundaryDisposable,
    captureDisposable,
    hostObservationCaptureDisposable,
  );
}
