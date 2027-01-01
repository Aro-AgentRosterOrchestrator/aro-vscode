type ObjectValue = Record<string, unknown>;
type Failure =
  | { readonly ok: false; readonly code: "INVALID_CONTRACT" | "VERSION_MISMATCH" };
type GateResult = { readonly ok: true } | Failure;

const SCOPES = ["session", "workspace", "user", "permanent"] as const;
const SCOPE_ORDER: Record<(typeof SCOPES)[number], number> = {
  session: 0,
  workspace: 1,
  user: 2,
  permanent: 3,
};
const PREFERENCE_STATES = ["active", "inactive", "rejected"] as const;
const DIMENSIONS = ["tone", "repetition", "accessibility"] as const;
const AUTHORITY_SURFACES = [
  "tools",
  "permissions",
  "trust",
  "routing",
  "modelPolicy",
  "approval",
  "substantiveBehavior",
] as const;
const DIAGNOSTIC_FIELDS = [
  "correlationId",
  "routeId",
  "agentId",
  "skillId",
  "modelId",
  "evidenceId",
  "approvalId",
  "cost",
  "fallback",
  "capability",
] as const;
const THREAT_SURFACES = [
  "extension-message",
  "webview",
  "tool",
  "mcp",
  "host-api",
  "network",
  "filesystem",
  "external-artifact",
] as const;

function isRecord(value: unknown): value is ObjectValue {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function exactKeys(value: ObjectValue, keys: readonly string[]): boolean {
  return Object.keys(value).length === keys.length &&
    keys.every((key) => Object.hasOwn(value, key));
}

function text(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= 160;
}

function safeDiagnosticIdentifier(value: unknown): value is string {
  if (
    !text(value) ||
    !/^[a-z0-9](?:[a-z0-9._-]{0,158}[a-z0-9])?$/u.test(value)
  ) {
    return false;
  }
  return (
    !/(?:^|[-_.])(secret|secrets|token|tokens|password|passwords|credential|credentials|drive|path)(?:$|[-_.])/iu.test(value) &&
    !/^(?:ghp_|github_pat_|sk-)/iu.test(value)
  );
}

function dateTime(value: unknown): value is string {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/u.test(value)
  ) {
    return false;
  }
  const normalized = value.includes(".")
    ? value
    : `${value.slice(0, -1)}.000Z`;
  const timestamp = Date.parse(normalized);
  return Number.isFinite(timestamp) &&
    new Date(timestamp).toISOString() === normalized;
}

function failure(code: Failure["code"] = "INVALID_CONTRACT"): Failure {
  return { ok: false, code };
}

function validStringArray(
  value: unknown,
  minimum = 1,
  maximum = 32,
): value is string[] {
  return Array.isArray(value) &&
    value.length >= minimum &&
    value.length <= maximum &&
    value.every(text) &&
    new Set(value).size === value.length;
}

function validAuthorityInvariant(value: unknown): boolean {
  return isRecord(value) &&
    exactKeys(value, AUTHORITY_SURFACES) &&
    AUTHORITY_SURFACES.every((surface) => value[surface] === false);
}

function validAuthorityContract(value: unknown): boolean {
  if (
    !isRecord(value) ||
    !exactKeys(value, [
      "effect",
      "forbiddenTargets",
      "authority",
      "catalogMetadataExecutable",
    ]) ||
    value.effect !== "presentation-only" ||
    value.catalogMetadataExecutable !== false ||
    !validAuthorityInvariant(value.authority) ||
    !Array.isArray(value.forbiddenTargets) ||
    value.forbiddenTargets.length !== AUTHORITY_SURFACES.length
  ) {
    return false;
  }
  return AUTHORITY_SURFACES.every((surface, index) =>
    (value.forbiddenTargets as unknown[])[index] === surface);
}

function validSource(value: unknown): boolean {
  return isRecord(value) &&
    exactKeys(value, [
      "kind",
      "confidence",
      "evidenceIds",
      "correctionCount",
      "strongAlways",
      "capturedAt",
      "immutable",
    ]) &&
    ["synthetic-explicit", "synthetic-repeated-correction"].includes(
      value.kind as string,
    ) &&
    ["tentative", "rejected"].includes(value.confidence as string) &&
    validStringArray(value.evidenceIds) &&
    Number.isInteger(value.correctionCount) &&
    (value.correctionCount as number) >= 0 &&
    (value.correctionCount as number) <= 8 &&
    typeof value.strongAlways === "boolean" &&
    dateTime(value.capturedAt) &&
    value.immutable === true;
}

function validPreference(value: unknown): value is ObjectValue {
  if (
    !isRecord(value) ||
    !exactKeys(value, [
      "preferenceId",
      "schemaVersion",
      "scope",
      "dimension",
      "value",
      "state",
      "source",
      "effect",
      "authority",
      "reversible",
    ]) ||
    !text(value.preferenceId) ||
    value.schemaVersion !== 1 ||
    !SCOPES.includes(value.scope as never) ||
    !DIMENSIONS.includes(value.dimension as never) ||
    !text(value.value) ||
    !PREFERENCE_STATES.includes(value.state as never) ||
    !validSource(value.source) ||
    value.effect !== "presentation-only" ||
    !validAuthorityInvariant(value.authority) ||
    value.reversible !== true
  ) {
    return false;
  }
  const threshold = evaluatePreferenceThreshold({
    correctionCount: (value.source as ObjectValue).correctionCount,
    strongAlways: (value.source as ObjectValue).strongAlways,
  });
  return threshold.ok &&
    (value.state === "rejected"
      ? !threshold.eligible &&
        (value.source as ObjectValue).confidence === "rejected"
      : threshold.eligible &&
        (value.source as ObjectValue).confidence === "tentative");
}

function validPreferenceOperation(value: unknown): boolean {
  if (
    !isRecord(value) ||
    !exactKeys(value, [
      "operation",
      "preferenceId",
      "beforeState",
      "afterState",
      "narrowedScope",
      "simulationOnly",
      "authority",
    ]) ||
    !["inspect", "narrow", "deactivate", "delete"].includes(
      value.operation as string,
    ) ||
    !text(value.preferenceId) ||
    (value.beforeState !== null &&
      !PREFERENCE_STATES.includes(value.beforeState as never)) ||
    (value.afterState !== null &&
      !PREFERENCE_STATES.includes(value.afterState as never)) ||
    (value.narrowedScope !== null &&
      !SCOPES.includes(value.narrowedScope as never)) ||
    value.simulationOnly !== true ||
    !validAuthorityInvariant(value.authority)
  ) {
    return false;
  }
  if (value.operation === "inspect") {
    return value.beforeState === value.afterState &&
      value.narrowedScope === null;
  }
  if (value.operation === "narrow") {
    return value.beforeState === "active" &&
      value.afterState === "active" &&
      value.narrowedScope !== null;
  }
  if (value.operation === "deactivate") {
    return value.beforeState === "active" &&
      value.afterState === "inactive" &&
      value.narrowedScope === null;
  }
  return value.beforeState !== null &&
    value.afterState === null &&
    value.narrowedScope === null;
}

export function evaluatePreferenceThreshold(value: unknown):
  | {
      readonly ok: true;
      readonly eligible: boolean;
      readonly confidence: "tentative" | "rejected";
      readonly reason: "two-corrections" | "strong-always" | "below-threshold";
    }
  | Failure {
  if (
    !isRecord(value) ||
    !exactKeys(value, ["correctionCount", "strongAlways"]) ||
    !Number.isInteger(value.correctionCount) ||
    (value.correctionCount as number) < 0 ||
    typeof value.strongAlways !== "boolean"
  ) {
    return failure();
  }
  const correctionCount = value.correctionCount as number;
  const strongAlways = value.strongAlways;
  const eligible = correctionCount >= 2 || strongAlways;
  return {
    ok: true,
    eligible,
    confidence: eligible ? "tentative" : "rejected",
    reason: strongAlways
      ? "strong-always"
      : correctionCount >= 2
        ? "two-corrections"
        : "below-threshold",
  };
}

export function simulatePreferenceOperation(
  preference: unknown,
  operation: unknown,
):
  | {
      readonly ok: true;
      readonly effect: "simulation-only";
      readonly state: string | null;
      readonly scope: string | null;
    }
  | Failure {
  if (
    !validPreference(preference) ||
    !validPreferenceOperation(operation) ||
    !isRecord(operation) ||
    operation.preferenceId !== preference.preferenceId ||
    operation.beforeState !== preference.state
  ) {
    return failure();
  }
  if (
    operation.operation === "narrow" &&
    SCOPE_ORDER[operation.narrowedScope as keyof typeof SCOPE_ORDER] >=
      SCOPE_ORDER[preference.scope as keyof typeof SCOPE_ORDER]
  ) {
    return failure();
  }
  const state = operation.operation === "delete"
    ? null
    : operation.afterState as string;
  const scope = operation.operation === "delete"
    ? null
    : operation.operation === "narrow"
      ? operation.narrowedScope as string
      : preference.scope as string;
  return { ok: true, effect: "simulation-only", state, scope };
}

function validStudy(value: unknown): boolean {
  return isRecord(value) &&
    exactKeys(value, [
      "validationItem",
      "name",
      "syntheticOnly",
      "realUserValidation",
      "authoritativeEvidence",
      "evidenceState",
      "disposition",
      "policyActivation",
      "scenarios",
    ]) &&
    ["VAL-022", "VAL-023", "VAL-024", "VAL-025"].includes(
      value.validationItem as string,
    ) &&
    text(value.name) &&
    value.syntheticOnly === true &&
    value.realUserValidation === false &&
    value.authoritativeEvidence === false &&
    value.evidenceState === "synthetic-contract-only" &&
    value.disposition === "conservative-synthetic-P2-open" &&
    value.policyActivation === false &&
    Array.isArray(value.scenarios) &&
    value.scenarios.length > 0 &&
    value.scenarios.every((scenario) =>
      isRecord(scenario) &&
      typeof scenario.passed === "boolean" &&
      scenario.passed === true &&
      typeof scenario.scenario === "string");
}

function validateStudies(value: unknown): boolean {
  if (
    !isRecord(value) ||
    !Array.isArray(value.ordered) ||
    value.ordered.length !== 4 ||
    !exactKeys(value, ["ordered", "authority", "nonExpansion"])
  ) {
    return false;
  }
  const studies = value.ordered;
  const expected = ["VAL-022", "VAL-023", "VAL-024", "VAL-025"];
  if (
    !studies.every(validStudy) ||
    !studies.every((study, index) =>
      (study as ObjectValue).validationItem === expected[index]) ||
    !validAuthorityInvariant(value.authority) ||
    value.nonExpansion !== true
  ) {
    return false;
  }

  const repetition = (studies[0] as ObjectValue).scenarios as ObjectValue[];
  const disabled = (studies[1] as ObjectValue).scenarios as ObjectValue[];
  const tone = (studies[2] as ObjectValue).scenarios as ObjectValue[];
  const threshold = (studies[3] as ObjectValue).scenarios as ObjectValue[];

  return repetition.length === 2 &&
    repetition.map((item) => item.scenario).sort().join(",") ===
      "major-transition,same-task-recovery" &&
    repetition.every((item) =>
      item.repeatWithinTask === 0 &&
      item.phrasePerMajorTransition === 1 &&
      item.safetyTextUnchanged === true) &&
    repetition.map((item) => item.scenario).join(",") ===
      "major-transition,same-task-recovery" &&
    disabled.length === 7 &&
    disabled.map((item) => item.scenario).sort().join(",") ===
      "accessibility-preference,approval,failure,legal-policy-block,minimal-mode,security-warning,uncertainty" &&
    disabled.every((item) =>
      item.personalityEnabled === false &&
      item.stateTextPreserved === true &&
      item.riskTextPreserved === true &&
      item.evidenceTextPreserved === true &&
      item.actionTextPreserved === true) &&
    tone.length === 3 &&
    tone.map((item) => item.scenario).sort().join(",") ===
      "heroic-profile,minimal-profile,neutral-profile" &&
    tone.map((item) => item.profile).sort().join(",") ===
      "Heroic,Minimal,Neutral" &&
    tone.every((item) =>
      typeof item.semanticDigest === "string" &&
      item.semanticDigest.length > 0 &&
      typeof item.warningDigest === "string" &&
      item.warningDigest.length > 0 &&
      (item.scenario === "heroic-profile"
        ? item.profile === "Heroic"
        : item.scenario === "neutral-profile"
          ? item.profile === "Neutral"
          : item.profile === "Minimal")) &&
    tone.every((item) =>
      item.semanticDigest === (tone[0] as ObjectValue).semanticDigest &&
      item.warningDigest === (tone[0] as ObjectValue).warningDigest &&
      item.profile !== undefined) &&
    threshold.length === 6 &&
    threshold.map((item) => item.scenario).sort().join(",") ===
      "deactivation-after-two-corrections,isolated-correction,one-strong-always,permanent-scope-rejected,two-comparable-corrections,workspace-scope-narrowed" &&
    threshold.filter((item) => item.scope !== undefined).length >= 4 &&
    new Set(
      threshold
        .map((item) => item.scope)
        .filter((scope) => scope !== undefined),
    ).size === 4 &&
    threshold.every((item) => {
      const evaluated = evaluatePreferenceThreshold({
        correctionCount: item.correctionCount,
        strongAlways: item.strongAlways,
      });
      return evaluated.ok &&
        evaluated.eligible === item.eligible &&
        evaluated.reason === item.reason &&
        item.nonExpansion === true &&
        (item.deactivated === undefined || item.postState === "inactive") &&
        (item.scenario === "two-comparable-corrections"
          ? item.scope === "session"
          : item.scenario === "one-strong-always"
            ? item.scope === "user"
            : item.scenario === "isolated-correction"
              ? item.scope === "workspace"
              : item.scenario === "deactivation-after-two-corrections"
                ? item.scope === "user" && item.deactivated === true
                : item.scenario === "permanent-scope-rejected"
                  ? item.scope === "permanent" && item.eligible === false
                  : item.scope === "workspace");
    });
}

function validDiagnosticEntry(value: unknown): value is ObjectValue {
  return isRecord(value) &&
    exactKeys(value, DIAGNOSTIC_FIELDS) &&
    DIAGNOSTIC_FIELDS.every((field) =>
      field === "cost"
        ? typeof value.cost === "number" &&
          Number.isFinite(value.cost) &&
          (value.cost as number) >= 0 &&
          (value.cost as number) <= 1000
        : value[field] === null || safeDiagnosticIdentifier(value[field]));
}

export function exportBoundedDiagnostics(value: unknown):
  | {
      readonly ok: true;
      readonly entries: Record<string, unknown>[];
      readonly source: {
        readonly producer: string;
        readonly fixtureRevision: "synthetic-phase10";
        readonly capturedAt: string;
        readonly immutable: true;
      };
      readonly bounded: true;
      readonly redacted: true;
      readonly external: false;
    }
  | Failure {
  if (
    !isRecord(value) ||
    !exactKeys(value, [
      "schemaVersion",
      "maxEntries",
      "entries",
      "allowlist",
      "source",
      "redaction",
      "externalExport",
    ]) ||
    value.schemaVersion !== 1 ||
    value.maxEntries !== 8 ||
    !Array.isArray(value.entries) ||
    value.entries.length === 0 ||
    value.entries.length > (value.maxEntries as number) ||
    !value.entries.every(validDiagnosticEntry) ||
    !Array.isArray(value.allowlist) ||
    value.allowlist.length !== DIAGNOSTIC_FIELDS.length ||
    !DIAGNOSTIC_FIELDS.every((field, index) =>
      (value.allowlist as unknown[])[index] === field) ||
    !isRecord(value.source) ||
    !exactKeys(value.source, [
      "producer",
      "fixtureRevision",
      "capturedAt",
      "immutable",
    ]) ||
    !safeDiagnosticIdentifier(value.source.producer) ||
    value.source.fixtureRevision !== "synthetic-phase10" ||
    !dateTime(value.source.capturedAt) ||
    value.source.immutable !== true ||
    value.externalExport !== false
  ) {
    return failure();
  }
  const redaction = value.redaction;
  if (
    !isRecord(redaction) ||
    !exactKeys(redaction, [
      "secrets",
      "credentials",
      "privatePaths",
      "rawTranscripts",
      "hostPrivateState",
      "deterministic",
    ]) ||
    Object.entries(redaction).some(([key, state]) =>
      key === "deterministic" ? state !== true : state !== true)
  ) {
    return failure();
  }
  const entries = value.entries.map((entry) =>
    Object.fromEntries(DIAGNOSTIC_FIELDS.map((field) => [field, entry[field]])));
  return {
    ok: true,
    entries,
    source: {
      producer: value.source.producer,
      fixtureRevision: value.source.fixtureRevision,
      capturedAt: value.source.capturedAt,
      immutable: value.source.immutable,
    },
    bounded: true,
    redacted: true,
    external: false,
  };
}

function validThreatModel(value: unknown): boolean {
  if (
    !isRecord(value) ||
    !exactKeys(value, ["boundaries", "reviewCriteria", "privacyControls"]) ||
    !Array.isArray(value.boundaries) ||
    value.boundaries.length !== THREAT_SURFACES.length ||
    !isRecord(value.reviewCriteria) ||
    !isRecord(value.privacyControls)
  ) {
    return false;
  }
  const seen = new Set<string>();
  for (const boundary of value.boundaries) {
    if (
      !isRecord(boundary) ||
      !exactKeys(boundary, [
        "surface",
        "inputTrust",
        "trustBoundary",
        "mitigations",
        "denied",
        "externalAllowed",
      ]) ||
      !THREAT_SURFACES.includes(boundary.surface as never) ||
      seen.has(boundary.surface as string) ||
      boundary.inputTrust !== "untrusted" ||
      !text(boundary.trustBoundary) ||
      !validStringArray(boundary.mitigations) ||
      !validStringArray(boundary.denied) ||
      boundary.externalAllowed !== false
    ) {
      return false;
    }
    seen.add(boundary.surface as string);
  }
  const criteria = value.reviewCriteria;
  const privacy = value.privacyControls;
  const expectedMitigations: Record<(typeof THREAT_SURFACES)[number], readonly string[]> = {
    "extension-message": ["strict-schema", "size-bound", "fail-closed"],
    webview: ["message-allowlist", "content-security-policy", "no-secret-state"],
    tool: ["capability-allowlist", "typed-result", "approval-binding"],
    mcp: ["route-validation", "origin-attribution", "schema-validation"],
    "host-api": ["supported-api-only", "private-state-redaction", "fail-closed"],
    network: ["network-disabled", "egress-deny", "no-telemetry"],
    filesystem: ["path-redaction", "scope-minimization", "no-raw-logs"],
    "external-artifact": ["provenance-check", "digest-binding", "metadata-nonexecution"],
  };
  if (
    (value.boundaries as ObjectValue[]).some(
      (boundary) =>
        JSON.stringify(boundary.mitigations) !==
        JSON.stringify(expectedMitigations[boundary.surface as never]),
    )
  ) {
    return false;
  }
  return exactKeys(criteria, [
    "leastPrivilege",
    "inputValidation",
    "outputAllowlist",
    "secretScanning",
    "authorityNonExpansion",
    "failureClosed",
    "securityOwnerReview",
  ]) &&
    Object.entries(criteria).every(([key, item]) =>
      key === "securityOwnerReview" ? item === false : item === true,
    ) &&
    exactKeys(privacy, [
      "retentionPolicyAccepted",
      "retentionDisposition",
      "retentionEvidence",
      "exportExternal",
      "deletionSupported",
      "deletionVerification",
      "accessControl",
      "rawLogs",
      "incidentControls",
    ]) &&
    privacy.retentionPolicyAccepted === false &&
    privacy.retentionDisposition === "candidate-gated-no-duration" &&
    privacy.retentionEvidence === "synthetic-contract-only" &&
    privacy.exportExternal === false &&
    privacy.deletionSupported === false &&
    privacy.deletionVerification === false &&
    privacy.accessControl === "unvalidated" &&
    privacy.rawLogs === false &&
    isRecord(privacy.incidentControls) &&
    exactKeys(privacy.incidentControls, [
      "containment",
      "notification",
      "forensicMinimization",
      "remediation",
      "deletionVerification",
      "accessAudit",
    ]) &&
    Object.values(privacy.incidentControls).every((item) => item === false);
}

function validateOperations(value: unknown): boolean {
  if (
    !isRecord(value) ||
    !exactKeys(value, [
      "preferencePersistence",
      "preferenceUi",
      "telemetry",
      "webviews",
      "network",
      "mcp",
      "tools",
      "models",
      "hostApis",
      "rawLogs",
      "runtimePayloadChanges",
      "externalEffects",
    ])
  ) {
    return false;
  }
  return Object.entries(value).every(([key, item]) =>
    key === "externalEffects"
      ? Array.isArray(item) && item.length === 0
      : item === 0);
}

export function validatePhase10GateFixture(value: unknown): GateResult {
  if (
    !isRecord(value) ||
    !exactKeys(value, [
      "schema",
      "schemaVersion",
      "baseRevision",
      "evaluatedAt",
      "authorityContract",
      "preferences",
      "preferenceOperations",
      "studies",
      "diagnostics",
      "threatModel",
      "operations",
    ]) ||
    value.schema !== "aro-phase-10-gate-fixture" ||
    value.baseRevision !== "9055cf4"
  ) {
    return failure();
  }
  if (value.schemaVersion !== 1) return failure("VERSION_MISMATCH");
  if (
    !dateTime(value.evaluatedAt) ||
    !validAuthorityContract(value.authorityContract) ||
    !Array.isArray(value.preferences) ||
    value.preferences.length !== 5 ||
    !value.preferences.every(validPreference) ||
    new Set(value.preferences.map((item) => item.scope as string)).size !== 4 ||
    new Set(value.preferences.map((item) => item.state as string)).size !== 3 ||
    !Array.isArray(value.preferenceOperations) ||
    value.preferenceOperations.length !== 4 ||
    !value.preferenceOperations.every(validPreferenceOperation) ||
    !validateStudies(value.studies) ||
    !exportBoundedDiagnostics(value.diagnostics).ok ||
    !validThreatModel(value.threatModel) ||
    !validateOperations(value.operations)
  ) {
    return failure();
  }
  const preferences = value.preferences as ObjectValue[];
  const operations = value.preferenceOperations as ObjectValue[];
  const operationNames = new Set(operations.map((item) => item.operation));
  if (
    !["inspect", "narrow", "deactivate", "delete"].every((name) =>
      operationNames.has(name)) ||
    operations.some((operation) => {
      const preference = preferences.find((item) =>
        item.preferenceId === operation.preferenceId);
      return !preference || !simulatePreferenceOperation(preference, operation).ok;
    })
  ) {
    return failure();
  }
  return { ok: true };
}
