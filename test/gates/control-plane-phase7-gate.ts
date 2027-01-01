type ObjectValue = Record<string, unknown>;

const POLICY_ORDER = [
  "hard-global",
  "task",
  "workspace",
  "user",
  "learned-default",
  "copilot-fallback",
] as const;

type PolicyScope = (typeof POLICY_ORDER)[number];
type Failure =
  | { readonly ok: false; readonly code: "INVALID_CONTRACT" | "VERSION_MISMATCH" };
type GateResult = { readonly ok: true } | Failure;

function isRecord(value: unknown): value is ObjectValue {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function exactKeys(value: ObjectValue, keys: readonly string[]): boolean {
  return (
    Object.keys(value).length === keys.length &&
    keys.every((key) => Object.hasOwn(value, key))
  );
}

function failure(code: Failure["code"] = "INVALID_CONTRACT"): Failure {
  return { ok: false, code };
}

function validDate(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp);
}

function sameArray(actual: unknown, expected: readonly unknown[]): boolean {
  return (
    Array.isArray(actual) &&
    actual.length === expected.length &&
    actual.every((item, index) => item === expected[index])
  );
}

function validPolicies(value: unknown): value is ObjectValue[] {
  if (!Array.isArray(value) || value.length !== POLICY_ORDER.length) return false;
  return value.every((policy, index) => {
    if (
      !isRecord(policy) ||
      !exactKeys(policy, ["scope", "blockedModelIds", "orderedModelIds"]) ||
      policy.scope !== POLICY_ORDER[index] ||
      !Array.isArray(policy.blockedModelIds) ||
      !Array.isArray(policy.orderedModelIds) ||
      policy.blockedModelIds.some((item) => typeof item !== "string") ||
      policy.orderedModelIds.some((item) => typeof item !== "string")
    ) {
      return false;
    }
    return (
      new Set(policy.blockedModelIds as string[]).size ===
      (policy.blockedModelIds as string[]).length
    );
  });
}

function candidateMap(value: unknown): Map<string, ObjectValue> | undefined {
  if (!Array.isArray(value) || value.length === 0) return undefined;
  const result = new Map<string, ObjectValue>();
  for (const candidate of value) {
    if (
      !isRecord(candidate) ||
      !exactKeys(candidate, [
        "modelId",
        "family",
        "declaredAvailability",
        "compatibility",
        "availability",
      ]) ||
      typeof candidate.modelId !== "string" ||
      typeof candidate.family !== "string" ||
      result.has(candidate.modelId) ||
      !isRecord(candidate.compatibility) ||
      !isRecord(candidate.availability) ||
      !["available", "unavailable"].includes(
        candidate.declaredAvailability as string,
      ) ||
      !exactKeys(candidate.compatibility, ["state", "source"]) ||
      !exactKeys(candidate.availability, ["state", "source"]) ||
      !["compatible", "unknown", "incompatible"].includes(
        candidate.compatibility.state as string,
      ) ||
      !["host-observed", "declaration", "none"].includes(
        candidate.compatibility.source as string,
      ) ||
      !["available", "unavailable", "unknown"].includes(
        candidate.availability.state as string,
      ) ||
      !["host-observed", "declaration", "none"].includes(
        candidate.availability.source as string,
      ) ||
      (candidate.compatibility.state === "compatible" &&
        candidate.compatibility.source !== "host-observed") ||
      (candidate.availability.state !== "unknown" &&
        candidate.availability.source !== "host-observed") ||
      (candidate.availability.state === "unknown" &&
        candidate.availability.source !== "none")
    ) {
      return undefined;
    }
    result.set(candidate.modelId, candidate);
  }
  return result;
}

function candidateEligible(candidate: ObjectValue): boolean {
  return (
    isRecord(candidate.compatibility) &&
    candidate.compatibility.state === "compatible" &&
    candidate.compatibility.source === "host-observed" &&
    isRecord(candidate.availability) &&
    candidate.availability.state === "available" &&
    candidate.availability.source === "host-observed"
  );
}

function validateResolutionCases(value: unknown): boolean {
  if (!Array.isArray(value) || value.length < 3) return false;
  const caseIds = new Set<string>();
  return value.every((scenario) => {
    if (
      !isRecord(scenario) ||
      !exactKeys(scenario, [
        "caseId",
        "requestedModelId",
        "policies",
        "candidates",
        "expected",
      ]) ||
      typeof scenario.caseId !== "string" ||
      caseIds.has(scenario.caseId) ||
      typeof scenario.requestedModelId !== "string" ||
      !validPolicies(scenario.policies)
    ) {
      return false;
    }
    caseIds.add(scenario.caseId);
    const candidates = candidateMap(scenario.candidates);
    if (candidates === undefined || !isRecord(scenario.expected)) return false;
    const expected = scenario.expected;
    if (
      !exactKeys(expected, [
        "resolvedModelId",
        "actualModel",
        "policySource",
        "fallbackReason",
        "selectionPerformed",
        "hostCallPerformed",
      ]) ||
      !isRecord(expected.actualModel) ||
      !exactKeys(expected.actualModel, ["state", "modelId", "source"]) ||
      expected.actualModel.state !== "not-observed" ||
      expected.actualModel.modelId !== null ||
      expected.actualModel.source !== "none" ||
      expected.selectionPerformed !== false ||
      expected.hostCallPerformed !== false
    ) {
      return false;
    }
    const policies = scenario.policies as ObjectValue[];
    const blocked = new Set(
      policies.flatMap((policy) => policy.blockedModelIds as string[]),
    );
    const hardBlocked = new Set(
      policies[0]?.blockedModelIds as string[],
    );
    const requested = candidates.get(scenario.requestedModelId);
    if (requested === undefined) return false;
    const requestedReason =
      hardBlocked.has(requested.modelId as string)
        ? "requested-model-hard-blocked"
        : blocked.has(requested.modelId as string)
          ? "requested-model-policy-blocked"
        : isRecord(requested.compatibility) &&
            requested.compatibility.state === "unknown"
          ? "requested-model-compatibility-unknown"
          : isRecord(requested.compatibility) &&
              requested.compatibility.state === "incompatible"
            ? "requested-model-incompatible"
          : isRecord(requested.availability) &&
              requested.availability.state !== "available"
            ? "requested-model-unavailable"
            : "no-fallback";
    let resolved: { modelId: string; scope: PolicyScope } | undefined;
    if (
      requestedReason === "no-fallback" &&
      candidateEligible(requested)
    ) {
      resolved = {
        modelId: requested.modelId as string,
        scope: "task",
      };
    } else {
      for (const policy of policies.slice(1)) {
        for (const modelId of policy.orderedModelIds as string[]) {
          const candidate = candidates.get(modelId);
          if (
            candidate !== undefined &&
            !blocked.has(modelId) &&
            candidateEligible(candidate)
          ) {
            resolved = { modelId, scope: policy.scope as PolicyScope };
            break;
          }
        }
        if (resolved !== undefined) break;
      }
    }
    return (
      resolved !== undefined &&
      expected.resolvedModelId === resolved.modelId &&
      expected.policySource === resolved.scope &&
      expected.fallbackReason === requestedReason
    );
  });
}

function validateEvidence(value: unknown, evaluatedAt: string): boolean {
  if (
    !isRecord(value) ||
    !Array.isArray(value.refreshTriggers) ||
    !sameArray(
      value.refreshTriggers,
      [
        "host-version-change",
        "model-version-change",
        "agent-version-change",
        "policy-version-change",
      ],
    ) ||
    !Array.isArray(value.records) ||
    !Array.isArray(value.acceptedEvidenceIds) ||
    value.unknownQualityBestClaim !== false
  ) {
    return false;
  }
  const accepted: string[] = [];
  const ids = new Set<string>();
  for (const record of value.records) {
    if (
      !isRecord(record) ||
      typeof record.evidenceId !== "string" ||
      ids.has(record.evidenceId) ||
      !isRecord(record.provenance) ||
      !exactKeys(record.provenance, [
        "sourceId",
        "collector",
        "artifactDigest",
      ]) ||
      !isRecord(record.comparableInputs) ||
      !exactKeys(record.comparableInputs, [
        "hostVersion",
        "modelVersion",
        "agentVersion",
        "policyVersion",
      ]) ||
      !validDate(record.observedAt) ||
      !validDate(record.freshUntil) ||
      Date.parse(record.observedAt) > Date.parse(evaluatedAt) ||
      Date.parse(record.observedAt) > Date.parse(record.freshUntil)
    ) {
      return false;
    }
    ids.add(record.evidenceId);
    if (record.state === "revoked") {
      if (
        !isRecord(record.revocation) ||
        !exactKeys(record.revocation, ["revokedAt", "reason", "authority"]) ||
        !validDate(record.revocation.revokedAt) ||
        Date.parse(record.revocation.revokedAt) < Date.parse(record.observedAt) ||
        Date.parse(record.revocation.revokedAt) > Date.parse(evaluatedAt)
      ) {
        return false;
      }
    } else if (Object.hasOwn(record, "revocation")) {
      return false;
    }
    if (
      record.state === "active" &&
      Date.parse(record.freshUntil) > Date.parse(evaluatedAt)
    ) {
      accepted.push(record.evidenceId);
    }
  }
  return sameArray(value.acceptedEvidenceIds, accepted);
}

function validateWeighting(value: unknown): boolean {
  if (
    !isRecord(value) ||
    value.profile !== "contract-only-balanced" ||
    !isRecord(value.weights) ||
    !exactKeys(value.weights, ["quality", "cost", "latency"]) ||
    !Object.values(value.weights).every(
      (weight) => typeof weight === "number" && weight >= 0 && weight <= 1,
    ) ||
    Math.abs(
      (value.weights.quality as number) +
        (value.weights.cost as number) +
        (value.weights.latency as number) -
        1,
    ) > Number.EPSILON ||
    !Array.isArray(value.candidates) ||
    value.candidates.length < 2 ||
    value.eligibilityGatesRetained !== true ||
    value.measurementState !== "synthetic-contract-only-no-claims"
  ) {
    return false;
  }
  const candidatesValid = value.candidates.every(
    (candidate) =>
      isRecord(candidate) &&
      typeof candidate.candidateId === "string" &&
      typeof candidate.eligible === "boolean" &&
      ["known", "unknown"].includes(candidate.qualityAssessment as string) &&
      typeof candidate.best === "boolean" &&
      typeof candidate.rankable === "boolean" &&
      candidate.rankable ===
        (candidate.eligible === true &&
          candidate.qualityAssessment === "known") &&
      (candidate.best !== true || candidate.rankable === true),
  );
  return (
    candidatesValid &&
    value.candidates.some(
      (candidate) =>
        isRecord(candidate) &&
        candidate.eligible === false &&
        candidate.rankable === false,
    ) &&
    value.candidates.some(
      (candidate) =>
        isRecord(candidate) &&
        candidate.eligible === true &&
        candidate.qualityAssessment === "unknown" &&
        candidate.best === false &&
        candidate.rankable === false,
    ) &&
    value.candidates.some(
      (candidate) =>
        isRecord(candidate) &&
        candidate.eligible === true &&
        candidate.qualityAssessment === "known" &&
        candidate.best === true &&
        candidate.rankable === true,
    )
  );
}

function validateLearnedPolicy(value: unknown): boolean {
  return (
    isRecord(value) &&
    isRecord(value.candidateThresholds) &&
    value.candidateThresholds.minimumComparableTasks === 10 &&
    value.candidateThresholds.minimumJudgeAcceptanceRate === 0.7 &&
    value.candidateThresholds.maximumCriticalFailures === 0 &&
    value.candidateThresholds.minimumHighConfidenceSamples === 30 &&
    value.validationStatus === "unvalidated" &&
    value.enabled === false &&
    value.policyMutated === false
  );
}

export function validatePhase7ReviewIndependence(value: unknown): boolean {
  if (
    !isRecord(value) ||
    typeof value.primaryModelFamily !== "string" ||
    value.independenceAchieved !== false ||
    value.disposition !== "fail-closed" ||
    value.reason !== "independent-compatible-available-family-unavailable" ||
    value.selectedReviewModelId !== null ||
    value.reviewPerformed !== false
  ) {
    return false;
  }
  const candidates = candidateMap(value.candidates);
  if (candidates === undefined || candidates.size < 2) return false;
  return ![...candidates.values()].some(
    (candidate) =>
      candidate.family !== value.primaryModelFamily &&
      candidateEligible(candidate),
  );
}

export function validatePhase7GateFixture(value: unknown): GateResult {
  if (
    !isRecord(value) ||
    !exactKeys(value, [
      "schema",
      "schemaVersion",
      "baseRevision",
      "evaluatedAt",
      "policyPrecedence",
      "resolutionCases",
      "evidencePolicy",
      "weighting",
      "learnedPolicy",
      "reviewIndependence",
      "operations",
    ]) ||
    value.schema !== "aro-phase-7-gate-fixture" ||
    value.baseRevision !== "1ebcf59"
  ) {
    return failure();
  }
  if (value.schemaVersion !== 1) return failure("VERSION_MISMATCH");
  if (
    !validDate(value.evaluatedAt) ||
    !sameArray(value.policyPrecedence, POLICY_ORDER) ||
    !validateResolutionCases(value.resolutionCases) ||
    !validateEvidence(value.evidencePolicy, value.evaluatedAt) ||
    !validateWeighting(value.weighting) ||
    !validateLearnedPolicy(value.learnedPolicy) ||
    !validatePhase7ReviewIndependence(value.reviewIndependence) ||
    !isRecord(value.operations) ||
    !exactKeys(value.operations, [
      "hostCalls",
      "modelSelections",
      "modelExecutions",
      "policyMutations",
      "externalEffects",
    ]) ||
    value.operations.hostCalls !== 0 ||
    value.operations.modelSelections !== 0 ||
    value.operations.modelExecutions !== 0 ||
    value.operations.policyMutations !== 0 ||
    !Array.isArray(value.operations.externalEffects) ||
    value.operations.externalEffects.length !== 0
  ) {
    return failure();
  }
  return { ok: true };
}
