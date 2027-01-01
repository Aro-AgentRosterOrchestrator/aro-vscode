import * as vscode from "vscode";

import type {
  BoundaryObservation,
  CapabilityFact,
  CapabilityKind,
  CapabilityObservation,
  CapabilityProbeInput,
  CapabilityState,
  NonModelCapabilityKind,
  ModelObservation,
  MutationObservation,
  ProbeIdentity,
  ProbeVersionManifest,
  ToolObservation,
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
    typeof apiTypes.version === "string"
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
  const apiTypesMatchTarget =
    manifest.apiTypes.version === manifest.vscode.version;
  const compiledApiTypesVersion = developmentDependencyVersion(
    context.extension,
    manifest.apiTypes.package,
  );

  if (compiledApiTypesVersion !== manifest.apiTypes.version) {
    throw new Error(
      `API type pin mismatch: manifest ${manifest.apiTypes.version}, compiled dependency ${compiledApiTypesVersion}`,
    );
  }

  const modelRequestPermissionObserved = models.length > 0;

  return {
    schemaVersion: 1,
    task: "P002",
    observedAt: new Date().toISOString(),
    identity,
    matrix: [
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
        status: apiTypesMatchTarget ? "Supported" : "Unknown",
        api: `${manifest.apiTypes.package} ${manifest.apiTypes.version}`,
        reason: apiTypesMatchTarget
          ? "The public type declaration version matches the target host."
          : "No exact 1.151.1 type package is available; negative 1.151.1 conclusions remain Unknown.",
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

export function activate(context: vscode.ExtensionContext): void {
  const output = vscode.window.createOutputChannel("Aro Host Probe");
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

  context.subscriptions.push(
    output,
    identityDisposable,
    boundaryDisposable,
    capabilitiesDisposable,
    mutationDisposable,
  );
}
