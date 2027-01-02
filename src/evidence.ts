export const APPROVED_VERSIONS = {
  schemaVersion: 1,
  probeExtensionId: "aro-agent-roster-orchestrator.aro-vscode",
  probeVersion: "0.8.0",
  vscodeProduct: "Visual Studio Code",
  vscodeRuntime: "1.151.1",
  copilotExtensionId: "GitHub.copilot-chat",
  copilotVersion: "0.79.0",
  apiTypesPackage: "@types/vscode",
  apiTypesVersion: "1.150.0",
  typeCoverage: "OlderCompatibleSubset",
  prohibitedClaims: [
    "1.151.1-only public API behavior",
    "exact 1.151.1 type coverage",
  ],
} as const;

export type ProbeTask =
  | "P001"
  | "P002"
  | "P003"
  | "P004"
  | "P005"
  | "P006"
  | "P007"
  | "P008";

export const HOST_OBSERVATION_TASK_COMMANDS = {
  P001: "aro.probe.identity",
  P002: "aro.probe.boundary",
  P003: "aro.probe.capabilities",
  P004: "aro.probe.mutation",
  P006: "aro.probe.lifecycle-decision",
  P007: "aro.probe.skills-mcp-support-decision",
  P008: "aro.probe.host-boundary",
} as const;

export type HostObservationTask = keyof typeof HOST_OBSERVATION_TASK_COMMANDS;

export const HOST_OBSERVATION_REQUIRED_TASKS = Object.freeze(
  Object.keys(HOST_OBSERVATION_TASK_COMMANDS) as HostObservationTask[],
);

export type BoundaryStatus = "Supported" | "Unknown" | "Unsupported";
export type RedactionClass =
  | "none"
  | "metadata-only"
  | "content-redacted"
  | "restricted";

export interface EvidenceEnvelope {
  readonly schema: "aro-evidence";
  readonly schemaVersion: 1;
  readonly task: ProbeTask;
  readonly command: string;
  readonly inputDigest: string;
  readonly identities: {
    readonly host: {
      readonly product: string;
      readonly version: string;
      readonly kind: "desktop" | "web";
    };
    readonly probe: {
      readonly extensionId: string;
      readonly version: string;
    };
    readonly copilot: {
      readonly configured: {
        readonly extensionId: string;
        readonly version: string;
      };
      readonly runtimePackage: {
        readonly presence: "present";
        readonly extensionId: string;
        readonly version: string;
        readonly observedBy: "host-test-driver";
        readonly source: "official-vscode-bundled-package";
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
    readonly apiTypes: {
      readonly package: string;
      readonly version: string;
      readonly coverage: "OlderCompatibleSubset";
    };
    readonly model: {
      readonly id: string;
      readonly vendor: string;
      readonly version: string;
    };
    readonly tool: {
      readonly name: string;
      readonly extensionId: string;
    };
  };
  readonly observedAt: string;
  readonly operation: {
    readonly performed: boolean;
    readonly mutating: boolean;
    readonly modelRequest: boolean;
    readonly toolInvocation: boolean;
  };
  readonly quota: {
    readonly consumed: boolean;
    readonly units: number;
  };
  readonly rawResult: unknown;
  readonly rawDigest: string;
  readonly redaction: {
    readonly class: RedactionClass;
  };
  readonly artifactUri: string;
}

export type ValidationResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly errors: readonly string[] };

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function failure(errors: string[]): ValidationResult {
  return { ok: false, errors };
}

export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value) ?? "null";
  }

  if (Array.isArray(value)) {
    return `[${value.map(canonicalJson).join(",")}]`;
  }

  const entries = Object.entries(value as Record<string, unknown>).sort(
    ([left], [right]) => left.localeCompare(right),
  );

  return `{${entries
    .map(([key, child]) => `${JSON.stringify(key)}:${canonicalJson(child)}`)
    .join(",")}}`;
}

export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );

  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

export function validateVersionIdentities(value: unknown): ValidationResult {
  if (!record(value)) {
    return failure(["version manifest must be an object"]);
  }

  const errors: string[] = [];
  const probe = record(value.probe) ? value.probe : {};
  const vscodeHost = record(value.vscode) ? value.vscode : {};
  const copilot = record(value.copilot) ? value.copilot : {};
  const apiTypes = record(value.apiTypes) ? value.apiTypes : {};

  const exact: readonly [unknown, unknown, string][] = [
    [value.schemaVersion, APPROVED_VERSIONS.schemaVersion, "schemaVersion"],
    [
      probe.extensionId,
      APPROVED_VERSIONS.probeExtensionId,
      "probe.extensionId",
    ],
    [probe.version, APPROVED_VERSIONS.probeVersion, "probe.version"],
    [vscodeHost.product, APPROVED_VERSIONS.vscodeProduct, "vscode.product"],
    [vscodeHost.version, APPROVED_VERSIONS.vscodeRuntime, "vscode.version"],
    [
      copilot.extensionId,
      APPROVED_VERSIONS.copilotExtensionId,
      "copilot.extensionId",
    ],
    [copilot.version, APPROVED_VERSIONS.copilotVersion, "copilot.version"],
    [
      apiTypes.package,
      APPROVED_VERSIONS.apiTypesPackage,
      "apiTypes.package",
    ],
    [
      apiTypes.version,
      APPROVED_VERSIONS.apiTypesVersion,
      "apiTypes.version",
    ],
    [
      apiTypes.typeCoverage,
      APPROVED_VERSIONS.typeCoverage,
      "apiTypes.typeCoverage",
    ],
    [
      apiTypes.exactTargetVersionUnavailable,
      true,
      "apiTypes.exactTargetVersionUnavailable",
    ],
  ];

  for (const [actual, expected, field] of exact) {
    if (actual !== expected) {
      errors.push(`${field} must be exactly ${JSON.stringify(expected)}`);
    }
  }

  if (apiTypes.version === vscodeHost.version) {
    errors.push(
      "host and type versions are deliberately not required to match",
    );
  }

  if (
    !Array.isArray(apiTypes.prohibitedClaims) ||
    canonicalJson(apiTypes.prohibitedClaims) !==
      canonicalJson(APPROVED_VERSIONS.prohibitedClaims)
  ) {
    errors.push(
      "apiTypes.prohibitedClaims must preserve the approved 1.151.1 behavior exclusions",
    );
  }

  return errors.length === 0 ? { ok: true } : failure(errors);
}

export interface SupportPromotion {
  readonly previousStatus: BoundaryStatus;
  readonly nextStatus: BoundaryStatus;
  readonly runtimeObservation: boolean;
  readonly operationPerformed: boolean;
  readonly rawArtifactPresent: boolean;
  readonly apiIntroducedIn: string | null;
}

export function validateSupportPromotion(
  promotion: SupportPromotion,
): ValidationResult {
  if (
    promotion.previousStatus !== "Unknown" ||
    promotion.nextStatus !== "Supported"
  ) {
    return { ok: true };
  }

  const errors: string[] = [];

  if (!promotion.runtimeObservation) {
    errors.push("Unknown cannot be promoted without runtime observation");
  }
  if (!promotion.operationPerformed) {
    errors.push("Unknown cannot be promoted without an observed operation");
  }
  if (!promotion.rawArtifactPresent) {
    errors.push("Unknown cannot be promoted without the raw artifact");
  }
  if (
    promotion.apiIntroducedIn !== null &&
    compareVersions(promotion.apiIntroducedIn, APPROVED_VERSIONS.apiTypesVersion) >
      0
  ) {
    errors.push(
      "OlderCompatibleSubset cannot establish behavior of 1.151-only APIs",
    );
  }

  return errors.length === 0 ? { ok: true } : failure(errors);
}

function compareVersions(left: string, right: string): number {
  const parse = (value: string): readonly [number, number, number] | null => {
    const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(value);

    if (match === null) {
      return null;
    }

    return [Number(match[1]), Number(match[2]), Number(match[3])];
  };
  const leftParts = parse(left);
  const rightParts = parse(right);

  if (leftParts === null || rightParts === null) {
    return 1;
  }

  for (let index = 0; index < leftParts.length; index += 1) {
    const leftPart = leftParts[index] ?? 0;
    const rightPart = rightParts[index] ?? 0;

    if (leftPart !== rightPart) {
      return leftPart < rightPart ? -1 : 1;
    }
  }

  return 0;
}

function unsupportedRuntimeClaims(value: unknown): readonly string[] {
  if (Array.isArray(value)) {
    return value.flatMap(unsupportedRuntimeClaims);
  }

  if (!record(value)) {
    return [];
  }

  const errors = Object.values(value).flatMap(unsupportedRuntimeClaims);
  const status =
    typeof value.status === "string" ? value.status : undefined;
  const introducedIn = [
    value.apiIntroducedIn,
    value.minimumHostVersion,
    value.minimumRuntimeVersion,
  ];

  for (const candidate of introducedIn) {
    if (
      status === "Supported" &&
      typeof candidate === "string" &&
      compareVersions(candidate, APPROVED_VERSIONS.apiTypesVersion) > 0
    ) {
      errors.push(
        `${candidate} behavior is unsupported by OlderCompatibleSubset 1.150.0 type coverage`,
      );
    }
  }

  if (value.apiTypesMatchTarget === true || value.exactTypeCoverage === true) {
    errors.push("evidence cannot claim exact 1.151.1 type coverage");
  }

  return errors;
}

function invalidSupportPromotions(
  value: unknown,
  operationPerformed: boolean,
): readonly string[] {
  if (Array.isArray(value)) {
    return value.flatMap((child) =>
      invalidSupportPromotions(child, operationPerformed),
    );
  }

  if (!record(value)) {
    return [];
  }

  const errors = Object.values(value).flatMap((child) =>
    invalidSupportPromotions(child, operationPerformed),
  );

  if (
    value.previousStatus === "Unknown" &&
    value.status === "Supported"
  ) {
    const validation = validateSupportPromotion({
      previousStatus: "Unknown",
      nextStatus: "Supported",
      runtimeObservation: value.runtimeObservation === true,
      operationPerformed,
      rawArtifactPresent: true,
      apiIntroducedIn:
        typeof value.apiIntroducedIn === "string"
          ? value.apiIntroducedIn
          : null,
    });

    if (!validation.ok) {
      errors.push(...validation.errors);
    }
  }

  return errors;
}

const taskFields: Readonly<Record<ProbeTask, readonly string[]>> = {
  P001: ["versions"],
  P002: ["identity", "matrix", "raw"],
  P003: ["identity", "capabilities"],
  P004: ["identity", "decision", "mutationDisposition"],
  P005: ["measurementKind", "samples"],
  P006: ["identity", "status", "scenarios"],
  P007: ["identity", "status", "nativeSupport", "operation"],
  P008: ["identity", "status", "evidence", "blockers"],
};

function isIdentity(value: unknown, fields: readonly string[]): boolean {
  return (
    record(value) &&
    fields.every(
      (field) =>
        typeof value[field] === "string" &&
        (value[field] as string).length > 0,
    )
  );
}

export async function validateEvidenceEnvelope(
  value: unknown,
): Promise<ValidationResult> {
  if (!record(value)) {
    return failure(["evidence envelope must be an object"]);
  }

  const errors: string[] = [];

  if (value.schema !== "aro-evidence" || value.schemaVersion !== 1) {
    errors.push("schema and schemaVersion must be aro-evidence/1");
  }
  if (
    typeof value.task !== "string" ||
    !Object.hasOwn(taskFields, value.task)
  ) {
    errors.push("task must be P001 through P008");
  }
  if (typeof value.command !== "string" || value.command.length === 0) {
    errors.push("command is required");
  }
  if (
    typeof value.inputDigest !== "string" ||
    !/^[a-f0-9]{64}$/.test(value.inputDigest)
  ) {
    errors.push("inputDigest must be a lowercase SHA-256 digest");
  }

  const identities = value.identities;

  if (!record(identities)) {
    errors.push("identities are required");
  } else {
    const host = identities.host;
    const probe = identities.probe;
    const copilot = identities.copilot;
    const apiTypes = identities.apiTypes;

    if (
      !isIdentity(host, ["product", "version", "kind"]) ||
      !record(host) ||
      (host.kind !== "desktop" && host.kind !== "web") ||
      host.product !== APPROVED_VERSIONS.vscodeProduct ||
      host.version !== APPROVED_VERSIONS.vscodeRuntime
    ) {
      errors.push("exact VS Code host identity is required");
    }
    if (
      !isIdentity(probe, ["extensionId", "version"]) ||
      !record(probe) ||
      probe.extensionId !== APPROVED_VERSIONS.probeExtensionId ||
      probe.version !== APPROVED_VERSIONS.probeVersion
    ) {
      errors.push("exact probe identity is required");
    }
    if (!record(copilot)) {
      errors.push("separate configured, runtime-package, and public Copilot identities are required");
    } else {
      const configured = copilot.configured;
      const runtimePackage = copilot.runtimePackage;
      const publicExtension = copilot.publicExtension;

      if (
        !isIdentity(configured, ["extensionId", "version"]) ||
        !record(configured) ||
        configured.extensionId !== APPROVED_VERSIONS.copilotExtensionId ||
        configured.version !== APPROVED_VERSIONS.copilotVersion
      ) {
        errors.push("exact configured Copilot identity is required");
      }
      if (
        !isIdentity(runtimePackage, ["extensionId", "version"]) ||
        !record(runtimePackage) ||
        runtimePackage.presence !== "present" ||
        runtimePackage.extensionId !== APPROVED_VERSIONS.copilotExtensionId ||
        runtimePackage.version !== APPROVED_VERSIONS.copilotVersion ||
        runtimePackage.observedBy !== "host-test-driver" ||
        runtimePackage.source !== "official-vscode-bundled-package"
      ) {
        errors.push(
          "exact driver-observed official bundled Copilot runtime package identity is required",
        );
      }
      if (!record(publicExtension)) {
        errors.push("public Copilot Extension Host visibility is required");
      } else {
        const visibility = publicExtension.visibility;
        const activationState = publicExtension.activationState;
        const visible =
          visibility === "visible" &&
          publicExtension.extensionId === APPROVED_VERSIONS.copilotExtensionId &&
          publicExtension.version === APPROVED_VERSIONS.copilotVersion &&
          publicExtension.isActive === false &&
          activationState === "inactive";
        const notVisible =
          visibility === "not-visible" &&
          publicExtension.extensionId === null &&
          publicExtension.version === null &&
          publicExtension.isActive === null &&
          activationState === "unobservable";
        const unobservable =
          visibility === "unobservable" &&
          publicExtension.extensionId === null &&
          publicExtension.version === null &&
          publicExtension.isActive === null &&
          activationState === "unobservable";

        if (!visible && !notVisible && !unobservable) {
          errors.push(
            "public Copilot visibility must be exact, inactive, or explicitly unobservable; bundled package presence cannot establish activation",
          );
        }
        if (publicExtension.activationAttempted !== false) {
          errors.push("Copilot activation must not be attempted during Host observation capture");
        }
      }
    }
    if (
      !isIdentity(apiTypes, ["package", "version", "coverage"]) ||
      !record(apiTypes) ||
      apiTypes.package !== APPROVED_VERSIONS.apiTypesPackage ||
      apiTypes.version !== APPROVED_VERSIONS.apiTypesVersion ||
      apiTypes.coverage !== APPROVED_VERSIONS.typeCoverage
    ) {
      errors.push(
        "exact @types/vscode identity and OlderCompatibleSubset coverage are required",
      );
    }
    if (!isIdentity(identities.model, ["id", "vendor", "version"])) {
      errors.push("exact model identity is required");
    }
    if (!isIdentity(identities.tool, ["name", "extensionId"])) {
      errors.push("exact tool identity is required");
    }
  }

  if (
    typeof value.observedAt !== "string" ||
    Number.isNaN(Date.parse(value.observedAt))
  ) {
    errors.push("observedAt must be an ISO timestamp");
  }
  if (!record(value.operation)) {
    errors.push("operation flags are required");
  } else {
    for (const flag of [
      "performed",
      "mutating",
      "modelRequest",
      "toolInvocation",
    ]) {
      if (typeof value.operation[flag] !== "boolean") {
        errors.push(`operation.${flag} must be boolean`);
      }
    }
  }
  if (
    !record(value.quota) ||
    typeof value.quota.consumed !== "boolean" ||
    typeof value.quota.units !== "number" ||
    value.quota.units < 0
  ) {
    errors.push("quota flags and non-negative units are required");
  }
  if (
    value.rawResult === undefined ||
    value.rawResult === null ||
    (typeof value.rawResult === "string" &&
      value.rawResult.trim().length === 0)
  ) {
    errors.push("rawResult is required");
  }
  errors.push(...unsupportedRuntimeClaims(value.rawResult));
  errors.push(
    ...invalidSupportPromotions(
      value.rawResult,
      record(value.operation) && value.operation.performed === true,
    ),
  );
  if (
    typeof value.rawDigest !== "string" ||
    !/^[a-f0-9]{64}$/.test(value.rawDigest)
  ) {
    errors.push("rawDigest must be a lowercase SHA-256 digest");
  } else if (value.rawResult !== undefined) {
    const actual = await sha256Hex(canonicalJson(value.rawResult));
    if (actual !== value.rawDigest) {
      errors.push("rawDigest does not match rawResult");
    }
  }
  if (
    !record(value.redaction) ||
    !["none", "metadata-only", "content-redacted", "restricted"].includes(
      value.redaction.class as string,
    )
  ) {
    errors.push("redaction class is required");
  }
  if (
    typeof value.artifactUri !== "string" ||
    value.artifactUri.length === 0
  ) {
    errors.push("artifactUri is required");
  } else {
    try {
      const artifact = new URL(value.artifactUri);
      if (artifact.protocol !== "file:" || artifact.pathname.length === 0) {
        errors.push("artifactUri must be an absolute file URI");
      }
    } catch {
      errors.push("artifactUri must be an absolute file URI");
    }
  }

  if (
    typeof value.task === "string" &&
    Object.hasOwn(taskFields, value.task) &&
    record(value.rawResult)
  ) {
    const required = taskFields[value.task as ProbeTask];
    for (const field of required) {
      if (!Object.hasOwn(value.rawResult, field)) {
        errors.push(`P${value.task.slice(1)} rawResult.${field} is required`);
      }
    }
    const rawCopilotIdentity = record(value.rawResult.identity)
      ? value.rawResult.identity.copilot
      : record(value.rawResult.versions) &&
          record(value.rawResult.versions.observed)
        ? value.rawResult.versions.observed.copilot
        : undefined;
    if (
      canonicalJson(rawCopilotIdentity) !==
        canonicalJson(record(identities) ? identities.copilot : undefined)
    ) {
      errors.push(`${value.task} rawResult.identity.copilot must match the evidence envelope identity`);
    }
    if (value.task === "P002") {
      const raw = record(value.rawResult.raw) ? value.rawResult.raw : {};
      const publicCopilot =
        record(identities) &&
        record(identities.copilot) &&
        record(identities.copilot.publicExtension)
          ? identities.copilot.publicExtension
          : {};

      if (
        raw.copilotPublicVisibility !== publicCopilot.visibility ||
        raw.copilotPublicActivationState !== publicCopilot.activationState ||
        raw.copilotPublicActivationAttempted !==
          publicCopilot.activationAttempted
      ) {
        errors.push(
          "P002 rawResult.raw Copilot visibility and activation disposition must match identities.copilot.publicExtension",
        );
      }
    }
  }

  return errors.length === 0 ? { ok: true } : failure(errors);
}

async function validateTaskEvidence(
  task: ProbeTask,
  value: unknown,
): Promise<ValidationResult> {
  if (!record(value) || value.task !== task) {
    return failure([`evidence task must be exactly ${task}`]);
  }

  return validateEvidenceEnvelope(value);
}

export const validateP001Evidence = (
  value: unknown,
): Promise<ValidationResult> => validateTaskEvidence("P001", value);
export const validateP002Evidence = (
  value: unknown,
): Promise<ValidationResult> => validateTaskEvidence("P002", value);
export const validateP003Evidence = (
  value: unknown,
): Promise<ValidationResult> => validateTaskEvidence("P003", value);
export const validateP004Evidence = (
  value: unknown,
): Promise<ValidationResult> => validateTaskEvidence("P004", value);
export const validateP005Evidence = (
  value: unknown,
): Promise<ValidationResult> => validateTaskEvidence("P005", value);
export const validateP006Evidence = (
  value: unknown,
): Promise<ValidationResult> => validateTaskEvidence("P006", value);
export const validateP007Evidence = (
  value: unknown,
): Promise<ValidationResult> => validateTaskEvidence("P007", value);
export const validateP008Evidence = (
  value: unknown,
): Promise<ValidationResult> => validateTaskEvidence("P008", value);
