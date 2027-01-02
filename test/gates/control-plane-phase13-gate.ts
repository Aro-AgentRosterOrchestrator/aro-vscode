type ObjectValue = Record<string, unknown>;

const P1_VALIDATIONS = [
  "VAL-001", "VAL-002", "VAL-003", "VAL-004", "VAL-005",
  "VAL-006", "VAL-007", "VAL-008", "VAL-009", "VAL-010",
  "VAL-011", "VAL-012", "VAL-013", "VAL-014", "VAL-015",
  "VAL-026",
] as const;
const P2_VALIDATIONS = [
  "VAL-016", "VAL-017", "VAL-018", "VAL-019", "VAL-020",
  "VAL-021", "VAL-022", "VAL-023", "VAL-024", "VAL-025",
] as const;

function isRecord(value: unknown): value is ObjectValue {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function exactKeys(value: ObjectValue, keys: readonly string[]): boolean {
  return Object.keys(value).length === keys.length &&
    keys.every((key) => Object.hasOwn(value, key));
}

function exactObject(
  value: unknown,
  expected: Readonly<Record<string, unknown>>,
): value is ObjectValue {
  return isRecord(value) &&
    exactKeys(value, Object.keys(expected)) &&
    Object.entries(expected).every(([key, item]) => value[key] === item);
}

function exactArray(actual: unknown, expected: readonly string[]): boolean {
  return Array.isArray(actual) &&
    actual.length === expected.length &&
    actual.every((value, index) => value === expected[index]);
}

export function validatePhase13GateFixture(
  value: unknown,
):
  | { readonly ok: true }
  | { readonly ok: false; readonly code: "VERSION_MISMATCH" | "INVALID_CONTRACT" } {
  if (!isRecord(value)) return { ok: false, code: "INVALID_CONTRACT" };
  if (value.schemaVersion !== 1) {
    return { ok: false, code: "VERSION_MISMATCH" };
  }
  if (
    !exactKeys(value, [
      "schemaVersion", "acceptanceBaseRevision", "verdict", "host", "items",
      "limits", "backup", "hardeningEvidence", "releaseAudits", "runbooks",
      "telemetry", "prohibitions",
    ]) ||
    value.acceptanceBaseRevision !== "4c6b276" ||
    value.verdict !== "LOCAL-SUPPORTED-SCOPE / P1-P2-OPEN / RELEASE-FORBIDDEN" ||
    !exactObject(value.host, {
      vscodeVersion: "1.151.1",
      versionMatchPolicy: "exact",
      driftDisposition: "BLOCK_BEFORE_RUNTIME",
    }) ||
    !exactObject(value.items, {
      P054: "LOCAL-IMPLEMENTED / PRODUCTION-OPEN",
      P055: "LOCAL-IMPLEMENTED / PRODUCTION-OPEN",
      P056: "LOCAL-LOAD-SOAK-COMPLETE / ROLLBACK-DOWNGRADE-OPEN",
      P057: "DRAFT-OPEN",
      P058: "P1-OPEN",
      P059: "P2-OPEN",
      P060: "P1-OPEN",
      P061: "RELEASE-FORBIDDEN / P1-P2-OPEN",
    }) ||
    !exactObject(value.limits, {
      timeoutMs: 1000,
      maxConcurrency: 1,
      maxQueue: 4,
      maxCostUnits: 0,
      maxQuotaUnits: 0,
      maxRetries: 0,
    }) ||
    !exactObject(value.backup, {
      source: "verified-durable-memento-ledger",
      algorithm: "sha256",
      exportContract: "CHECKSUM_BOUND",
      restorePolicy: "EMPTY_OR_CONTIGUOUS_FORWARD_ONLY",
      corruptionDisposition: "FAIL_CLOSED",
      laterStateDisposition: "NO_OVERWRITE",
      restoreEvidence: "LOCAL-PASS",
    }) ||
    !exactObject(value.hardeningEvidence, {
      fault: "LOCAL-PASS",
      timeout: "LOCAL-PASS",
      corruption: "LOCAL-PASS",
      drift: "LOCAL-PASS",
      adversarial: "LOCAL-PASS",
      load: "LOCAL-PASS",
      soak: "LOCAL-PASS",
      rollback: "NOT_EVIDENCED",
      downgrade: "NOT_EVIDENCED",
    }) ||
    !isRecord(value.releaseAudits) ||
    !exactKeys(value.releaseAudits, ["P058", "P059", "P060", "P061"]) ||
    !isRecord(value.releaseAudits.P058) ||
    !exactKeys(value.releaseAudits.P058, [
      "classification", "openValidations", "disposition",
    ]) ||
    value.releaseAudits.P058.classification !== "P1-OPEN" ||
    !exactArray(value.releaseAudits.P058.openValidations, P1_VALIDATIONS) ||
    value.releaseAudits.P058.disposition !== "NOT PASS" ||
    !isRecord(value.releaseAudits.P059) ||
    !exactKeys(value.releaseAudits.P059, [
      "classification", "openValidations", "disposition",
    ]) ||
    value.releaseAudits.P059.classification !== "P2-OPEN" ||
    !exactArray(value.releaseAudits.P059.openValidations, P2_VALIDATIONS) ||
    value.releaseAudits.P059.disposition !== "NOT PASS" ||
    !exactObject(value.releaseAudits.P060, {
      classification: "P1-OPEN",
      disposition: "NOT PASS",
    }) ||
    !exactObject(value.releaseAudits.P061, {
      classification: "RELEASE-FORBIDDEN",
      disposition: "NOT PASS",
    }) ||
    !exactObject(value.runbooks, {
      incident: "DRAFT-OPEN",
      disclosure: "DRAFT-OPEN",
      vulnerabilityResponse: "DRAFT-OPEN",
      escalation: "DRAFT-OPEN",
      support: "DRAFT-OPEN",
      serviceObjectives: "DRAFT-OPEN",
      rollbackNotice: "DRAFT-OPEN",
      downgradeNotice: "DRAFT-OPEN",
    }) ||
    !exactObject(value.telemetry, {
      productionCollection: false,
      contract: "SAFE-REDACTED-LOCAL-ONLY",
      mayChangePolicy: false,
      mayIncludeProtectedData: false,
    }) ||
    !exactObject(value.prohibitions, {
      release: true,
      publication: true,
      externalEffects: true,
      productionTelemetry: true,
      costOrQuotaUse: true,
      retries: true,
    })
  ) {
    return { ok: false, code: "INVALID_CONTRACT" };
  }
  return { ok: true };
}
