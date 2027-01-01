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
  HostBoundaryGate,
  LifecycleNoOperationDecision,
  LifecyclePhase,
  NonModelCapabilityKind,
  ModelObservation,
  MutationObservation,
  ProbeIdentity,
  ProbeVersionManifest,
  SkillsMcpObservation,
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
  const phases: readonly LifecyclePhase[] = [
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
    scenarios: phases.map((phase) => ({
      phase,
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

async function observeHostGate(
  context: vscode.ExtensionContext,
): Promise<HostBoundaryGate> {
  const identity = await observeIdentity(context);
  const manifest = await readVersionManifest(context);

  return {
    recordKind: "p008-host-boundary-gate",
    schemaVersion: 1,
    task: "P008",
    observedAt: new Date().toISOString(),
    identity,
    probeVersion: identity.probeVersion,
    apiTypes: {
      package: manifest.apiTypes.package,
      version: manifest.apiTypes.version,
      exactTargetMatch: manifest.apiTypes.version === manifest.vscode.version,
    },
    status: "Blocked",
    stopTheLine: true,
    permittedNextPlanTask: null,
    evidence: [
      {
        task: "P001",
        recordKind: "probe-version",
        validationId: null,
        status: "Implemented",
        artifactUri: null,
        artifactDigest: null,
        operationPerformed: false,
        result:
          "Pinned probe identity and Extension Host launch configuration exist; no gate artifact was captured.",
      },
      {
        task: "P002",
        recordKind: "boundary-observation",
        validationId: "VAL-001",
        status: "Partial",
        artifactUri: null,
        artifactDigest: null,
        operationPerformed: false,
        result:
          "Public model/tool surfaces are observable at code level; required exact-target facts remain unknown and no raw artifact was captured.",
      },
      {
        task: "P003",
        recordKind: "capability-observation",
        validationId: "VAL-003",
        status: "Partial",
        artifactUri: null,
        artifactDigest: null,
        operationPerformed: false,
        result:
          "Requested/available state is attributable, but selected/effective states remain unknown and no raw artifact was captured.",
      },
      {
        task: "P004",
        recordKind: "mutation-decision",
        validationId: "VAL-002",
        status: "Implemented",
        artifactUri: null,
        artifactDigest: null,
        operationPerformed: false,
        result:
          "Live capability mutation is fail-closed as creation-only; no mutation artifact was required or captured.",
      },
      {
        task: "P005",
        recordKind: "cost-observation",
        validationId: "VAL-004",
        status: "Partial",
        artifactUri: null,
        artifactDigest: null,
        operationPerformed: false,
        result:
          "A bounded tokenization proxy exists; generation latency, host-context delta, and behavior remain unknown with no captured run.",
      },
      {
        task: "P006",
        recordKind: "p006-no-operation-decision",
        validationId: "VAL-005",
        status: "Blocked",
        artifactUri: null,
        artifactDigest: null,
        operationPerformed: false,
        result:
          "No cancellation, restart, disconnect, or reconciliation operation was authorized, so no raw lifecycle trace exists.",
      },
      {
        task: "P007",
        recordKind: "p007-no-operation-support-decision",
        validationId: "VAL-016",
        status: "Blocked",
        artifactUri: null,
        artifactDigest: null,
        operationPerformed: false,
        result:
          "Native Skills-over-MCP support is unknown and VAL-016 remains open/excluded with no shim.",
      },
    ],
    blockers: [
      {
        task: "P002",
        validationId: "VAL-001",
        requiredEvidence:
          "Exact-target public API/type scope and supported API observations",
        requiredDecision: null,
        status: "Unknown",
        reason:
          "The VS Code 1.151.1 target is compiled against @types/vscode 1.150.0, and required host facts remain unknown.",
        releaseClass: "P1",
      },
      {
        task: "P003",
        validationId: "VAL-003",
        requiredEvidence:
          "Requested, available, selected, and effective capability observations",
        requiredDecision: null,
        status: "Unknown",
        reason:
          "Selected and effective agent, tool, MCP, skill, and model state are not observed.",
        releaseClass: "P1",
      },
      {
        task: "P005",
        validationId: "VAL-004",
        requiredEvidence:
          "Controlled token, generation-latency, and behavior measurements",
        requiredDecision: null,
        status: "Unknown",
        reason:
          "Only a public-tool-contract tokenization proxy is available; no authorized model execution occurred.",
        releaseClass: "P1",
      },
      {
        task: "P006",
        validationId: "VAL-005",
        requiredEvidence:
          "Correlated cancellation, timeout, restart, disconnect, and reconciliation traces",
        requiredDecision:
          "Explicit authorization for the required lifecycle operations",
        status: "Blocked",
        reason:
          "Lifecycle operation authorization and authoritative session identity are unavailable.",
        releaseClass: "P1",
      },
      {
        task: "P007",
        validationId: "VAL-016",
        requiredEvidence:
          "Native Skills-over-MCP support or accepted P2 fallback disposition",
        requiredDecision:
          "Approved VAL-016 release disposition for the exact target versions",
        status: "Unknown",
        reason:
          "Native support is unproven and VAL-016 remains open/excluded.",
        releaseClass: "P2",
      },
      {
        task: "P008",
        validationId: null,
        requiredEvidence:
          "Versioned raw command outputs, artifact URIs/digests, and independent closure review",
        requiredDecision: "Evidence closure record for every P1 and P2 gate",
        status: "Blocked",
        reason:
          "The repository contains probe implementations but no captured raw command outputs for gate closure.",
        releaseClass: "P1",
      },
    ],
    safety: {
      mocksUsed: false,
      privateApisUsed: false,
      unknownConvertedToSupported: false,
    },
    reason:
      "G1 is not closed. P009 and later plan tasks must not advance until required P1 evidence is produced and every P2 residual risk is explicitly dispositioned for the target versions.",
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
  const hostGateDisposable = vscode.commands.registerCommand(
    "aro.probe.host-gate",
    async (): Promise<HostBoundaryGate> => {
      const observation = await observeHostGate(context);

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
    costDisposable,
    lifecycleDisposable,
    skillsMcpDisposable,
    hostGateDisposable,
  );
}
