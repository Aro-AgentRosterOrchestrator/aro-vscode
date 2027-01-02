type ObjectValue = Record<string, unknown>;

const RECOVERY_CASE_IDS = [
  "missing-correlation",
  "missing-authoritative-evidence",
  "cancellation",
  "disconnect",
  "host-recovery",
] as const;

function isRecord(value: unknown): value is ObjectValue {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function exactKeys(value: ObjectValue, keys: readonly string[]): boolean {
  return (
    Object.keys(value).length === keys.length &&
    keys.every((key) => Object.hasOwn(value, key))
  );
}

export function validateDurableLifecycleContract(
  value: unknown,
):
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly code: "INVALID_CONTRACT" | "VERSION_MISMATCH";
    } {
  if (
    !isRecord(value) ||
    !exactKeys(value, [
      "schema",
      "schemaVersion",
      "attempt",
      "recoveryDispositionCases",
    ]) ||
    value.schema !== "aro-durable-lifecycle-contract-fixture"
  ) {
    return { ok: false, code: "INVALID_CONTRACT" };
  }
  if (value.schemaVersion !== 1) {
    return { ok: false, code: "VERSION_MISMATCH" };
  }
  if (
    !isRecord(value.attempt) ||
    !exactKeys(value.attempt, [
      "attemptId",
      "attemptNumber",
      "idempotencyKey",
    ]) ||
    value.attempt.attemptNumber !== 1 ||
    !Array.isArray(value.recoveryDispositionCases) ||
    value.recoveryDispositionCases.length !== RECOVERY_CASE_IDS.length
  ) {
    return { ok: false, code: "INVALID_CONTRACT" };
  }
  for (const [index, item] of value.recoveryDispositionCases.entries()) {
    if (
      !isRecord(item) ||
      !exactKeys(item, [
        "caseId",
        "disposition",
        "authoritativeEvidence",
        "outcomeDisposition",
        "replayPermitted",
      ]) ||
      item.caseId !== RECOVERY_CASE_IDS[index] ||
      item.disposition !== "Excluded" ||
      item.authoritativeEvidence !==
        (index < 2 ? "missing" : "unavailable") ||
      item.outcomeDisposition !== "Outcome Unknown" ||
      item.replayPermitted !== false
    ) {
      return { ok: false, code: "INVALID_CONTRACT" };
    }
  }
  return { ok: true };
}
