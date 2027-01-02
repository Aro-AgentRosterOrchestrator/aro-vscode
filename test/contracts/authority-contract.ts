type ObjectValue = Record<string, unknown>;

const KINDS = ["agent", "tool", "mcp", "skill", "model"] as const;
type TargetKind = (typeof KINDS)[number];

export type AuthorityErrorCode =
  | "APPROVAL_CONTRACT_VALID"
  | "EXPIRED"
  | "HOST_DENIED"
  | "INVALID_CONTRACT"
  | "PRECONDITION_NOT_MET"
  | "STALE_DIGEST"
  | "STALE_TARGET"
  | "WRONG_EFFECT"
  | "WRONG_OPERATION"
  | "WRONG_SCOPE";

export interface ExactTarget {
  kind: TargetKind;
  id: string;
  digest: string;
}

export interface ExactApproval {
  approvalId: string;
  target: ExactTarget;
  operation: string;
  effect: "read-only" | "side-effect" | "compensate";
  scope: string;
  preconditions: readonly string[];
  expiresAt: string;
}

export interface AuthorityEvaluation {
  code: AuthorityErrorCode;
  contractValid: boolean;
  executionAuthorized: false;
}

function isRecord(value: unknown): value is ObjectValue {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function exactKeys(value: ObjectValue, keys: readonly string[]): boolean {
  return (
    Object.keys(value).length === keys.length &&
    keys.every((key) => Object.hasOwn(value, key))
  );
}

function isExactTarget(value: unknown): value is ExactTarget {
  return (
    isRecord(value) &&
    exactKeys(value, ["kind", "id", "digest"]) &&
    KINDS.includes(value.kind as TargetKind) &&
    typeof value.id === "string" &&
    value.id.length > 0 &&
    typeof value.digest === "string" &&
    /^[0-9a-f]{64}$/.test(value.digest)
  );
}

function isUtcDateTime(value: unknown): value is string {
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
  return (
    !Number.isNaN(timestamp) &&
    new Date(timestamp).toISOString() === normalized
  );
}

function isExactApproval(value: unknown): value is ExactApproval {
  return (
    isRecord(value) &&
    exactKeys(value, [
      "approvalId",
      "target",
      "operation",
      "effect",
      "scope",
      "preconditions",
      "expiresAt",
    ]) &&
    typeof value.approvalId === "string" &&
    value.approvalId.length > 0 &&
    isExactTarget(value.target) &&
    typeof value.operation === "string" &&
    value.operation.length > 0 &&
    ["read-only", "side-effect", "compensate"].includes(
      value.effect as string,
    ) &&
    typeof value.scope === "string" &&
    value.scope.length > 0 &&
    Array.isArray(value.preconditions) &&
    value.preconditions.every(
      (item) => typeof item === "string" && item.length > 0,
    ) &&
    new Set(value.preconditions).size === value.preconditions.length &&
    isUtcDateTime(value.expiresAt)
  );
}

export function evaluateExactApproval(
  approval: unknown,
  currentTarget: unknown,
  expected: unknown,
  evaluatedAt: string,
  hostDecision: "allow" | "deny",
): AuthorityEvaluation {
  if (
    !isExactApproval(approval) ||
    !isExactTarget(currentTarget) ||
    !isRecord(expected) ||
    !exactKeys(expected, [
      "operation",
      "effect",
      "scope",
      "satisfiedPreconditions",
    ]) ||
    typeof expected.operation !== "string" ||
    typeof expected.effect !== "string" ||
    typeof expected.scope !== "string" ||
    !Array.isArray(expected.satisfiedPreconditions) ||
    !expected.satisfiedPreconditions.every(
      (item) => typeof item === "string",
    ) ||
    !isUtcDateTime(evaluatedAt) ||
    !["allow", "deny"].includes(hostDecision)
  ) {
    return denied("INVALID_CONTRACT");
  }
  let code: AuthorityErrorCode = "APPROVAL_CONTRACT_VALID";
  if (
    approval.target.kind !== currentTarget.kind ||
    approval.target.id !== currentTarget.id
  ) {
    code = "STALE_TARGET";
  } else if (approval.target.digest !== currentTarget.digest) {
    code = "STALE_DIGEST";
  } else if (approval.operation !== expected.operation) {
    code = "WRONG_OPERATION";
  } else if (approval.effect !== expected.effect) {
    code = "WRONG_EFFECT";
  } else if (approval.scope !== expected.scope) {
    code = "WRONG_SCOPE";
  } else if (
    !approval.preconditions.every((item) =>
      (expected.satisfiedPreconditions as unknown[]).includes(item),
    )
  ) {
    code = "PRECONDITION_NOT_MET";
  } else if (Date.parse(approval.expiresAt) <= Date.parse(evaluatedAt)) {
    code = "EXPIRED";
  } else if (hostDecision === "deny") {
    code = "HOST_DENIED";
  }
  return denied(code);
}

function denied(code: AuthorityErrorCode): AuthorityEvaluation {
  return {
    code,
    contractValid: code === "APPROVAL_CONTRACT_VALID",
    executionAuthorized: false,
  };
}

function validateCapabilitySet(value: unknown, expectedKind: TargetKind): boolean {
  if (
    !isRecord(value) ||
    !exactKeys(value, [
      "kind",
      "requested",
      "available",
      "selected",
      "effective",
      "permission",
    ]) ||
    value.kind !== expectedKind
  ) {
    return false;
  }
  const stateNames = ["requested", "available", "selected", "effective"];
  for (const stateName of stateNames) {
    const state = value[stateName];
    if (
      !isRecord(state) ||
      !exactKeys(state, ["ids", "source"]) ||
      !Array.isArray(state.ids) ||
      !state.ids.every((id) => typeof id === "string" && id.length > 0) ||
      new Set(state.ids).size !== state.ids.length ||
      !["request", "declaration", "inventory", "host-observed", "none"].includes(
        state.source as string,
      )
    ) {
      return false;
    }
  }
  return (
    isRecord(value.permission) &&
    exactKeys(value.permission, ["state", "source"]) &&
    ["granted", "denied", "unknown"].includes(
      value.permission.state as string,
    ) &&
    ["host-observed", "none"].includes(value.permission.source as string)
  );
}

export function validateAuthorityContract(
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
      "minimumAuthority",
      "capabilities",
      "currentTarget",
      "expectedApproval",
      "evaluatedAt",
      "approvalCases",
      "compensation",
      "skillAuthority",
      "excludedClaims",
      "hostOperations",
    ]) ||
    value.schema !== "aro-authority-contract-fixture"
  ) {
    return { ok: false, code: "INVALID_CONTRACT" };
  }
  if (value.schemaVersion !== 1) {
    return { ok: false, code: "VERSION_MISMATCH" };
  }
  if (
    !isRecord(value.minimumAuthority) ||
    !exactKeys(value.minimumAuthority, [
      "declarationPromotesSelection",
      "inventoryPromotesSelection",
      "broaderThanRequestPermitted",
      "authorityDisposition",
    ]) ||
    value.minimumAuthority.declarationPromotesSelection !== false ||
    value.minimumAuthority.inventoryPromotesSelection !== false ||
    value.minimumAuthority.broaderThanRequestPermitted !== false ||
    value.minimumAuthority.authorityDisposition !==
      "blocked-until-exact-future-approval" ||
    !Array.isArray(value.capabilities) ||
    value.capabilities.length !== KINDS.length ||
    !value.capabilities.every((item, index) =>
      validateCapabilitySet(item, KINDS[index] as TargetKind),
    )
  ) {
    return { ok: false, code: "INVALID_CONTRACT" };
  }
  for (const capability of value.capabilities) {
    if (
      !isRecord(capability) ||
      !isRecord(capability.requested) ||
      !isRecord(capability.available) ||
      !isRecord(capability.selected) ||
      !isRecord(capability.effective) ||
      !isRecord(capability.permission) ||
      capability.requested.source !== "request" ||
      capability.available.source !== "inventory" ||
      capability.selected.source !== "none" ||
      capability.effective.source !== "none" ||
      (capability.selected.ids as unknown[]).length !== 0 ||
      (capability.effective.ids as unknown[]).length !== 0 ||
      capability.permission.source !== "none" ||
      capability.permission.state !== "unknown"
    ) {
      return { ok: false, code: "INVALID_CONTRACT" };
    }
  }
  if (
    !isExactTarget(value.currentTarget) ||
    !isRecord(value.expectedApproval) ||
    !exactKeys(value.expectedApproval, [
      "operation",
      "effect",
      "scope",
      "satisfiedPreconditions",
    ]) ||
    typeof value.evaluatedAt !== "string" ||
    !isUtcDateTime(value.evaluatedAt) ||
    !Array.isArray(value.approvalCases) ||
    value.approvalCases.length !== 5
  ) {
    return { ok: false, code: "INVALID_CONTRACT" };
  }
  const expectedCodes = [
    "APPROVAL_CONTRACT_VALID",
    "STALE_TARGET",
    "STALE_DIGEST",
    "EXPIRED",
    "HOST_DENIED",
  ];
  for (const [index, item] of value.approvalCases.entries()) {
    if (
      !isRecord(item) ||
      !exactKeys(item, ["caseId", "approval", "expectedCode", "hostDecision"]) ||
      typeof item.caseId !== "string" ||
      item.expectedCode !== expectedCodes[index] ||
      !["allow", "deny"].includes(item.hostDecision as string) ||
      !isExactApproval(item.approval)
    ) {
      return { ok: false, code: "INVALID_CONTRACT" };
    }
    const evaluation = evaluateExactApproval(
      item.approval,
      value.currentTarget,
      value.expectedApproval,
      value.evaluatedAt,
      item.hostDecision as "allow" | "deny",
    );
    if (
      evaluation.code !== item.expectedCode ||
      evaluation.executionAuthorized !== false
    ) {
      return { ok: false, code: "INVALID_CONTRACT" };
    }
  }
  const compensation = value.compensation;
  if (
    !isRecord(compensation) ||
    !exactKeys(compensation, [
      "primaryApprovalId",
      "approval",
      "currentTarget",
      "expectedApproval",
      "evaluatedAt",
      "hostDecision",
      "separateScope",
      "impliesRollback",
    ]) ||
    typeof compensation.primaryApprovalId !== "string" ||
    !isExactApproval(compensation.approval) ||
    compensation.approval.approvalId === compensation.primaryApprovalId ||
    compensation.approval.operation !== "compensate" ||
    compensation.approval.effect !== "compensate" ||
    compensation.approval.scope !== compensation.separateScope ||
    !isExactTarget(compensation.currentTarget) ||
    !isRecord(compensation.expectedApproval) ||
    !exactKeys(compensation.expectedApproval, [
      "operation",
      "effect",
      "scope",
      "satisfiedPreconditions",
    ]) ||
    !isUtcDateTime(compensation.evaluatedAt) ||
    !["allow", "deny"].includes(compensation.hostDecision as string) ||
    compensation.impliesRollback !== false
  ) {
    return { ok: false, code: "INVALID_CONTRACT" };
  }
  const primaryApprovalCase = value.approvalCases.find(
    (item) =>
      isRecord(item) &&
      isRecord(item.approval) &&
      item.approval.approvalId === compensation.primaryApprovalId,
  );
  if (
    primaryApprovalCase === undefined ||
    !isRecord(primaryApprovalCase.approval) ||
    primaryApprovalCase.approval.scope === compensation.separateScope
  ) {
    return { ok: false, code: "INVALID_CONTRACT" };
  }
  const compensationEvaluation = evaluateExactApproval(
    compensation.approval,
    compensation.currentTarget,
    compensation.expectedApproval,
    compensation.evaluatedAt,
    compensation.hostDecision as "allow" | "deny",
  );
  if (
    compensationEvaluation.code !== "APPROVAL_CONTRACT_VALID" ||
    compensationEvaluation.executionAuthorized !== false
  ) {
    return { ok: false, code: "INVALID_CONTRACT" };
  }
  if (
    !isRecord(value.skillAuthority) ||
    !exactKeys(value.skillAuthority, [
      "grantsMcp",
      "grantsTools",
      "grantsAuthority",
    ]) ||
    Object.values(value.skillAuthority).some((entry) => entry !== false) ||
    !isRecord(value.excludedClaims) ||
    !exactKeys(value.excludedClaims, [
      "costMeasurement",
      "behaviorMeasurement",
      "skillsOverMcpLifecycle",
    ]) ||
    Object.values(value.excludedClaims).some(
      (entry) =>
        !isRecord(entry) ||
        !exactKeys(entry, ["disposition", "claimsPermitted", "operationPermitted"]) ||
        entry.disposition !== "Excluded" ||
        entry.claimsPermitted !== false ||
        entry.operationPermitted !== false,
    ) ||
    !isRecord(value.hostOperations) ||
    !exactKeys(value.hostOperations, [
      "sessionConstruction",
      "selectedEffectiveObservation",
      "toolExecution",
      "mcpExecution",
      "skillExecution",
      "modelExecution",
      "externalSideEffect",
    ]) ||
    Object.values(value.hostOperations).some((entry) => entry !== false)
  ) {
    return { ok: false, code: "INVALID_CONTRACT" };
  }
  return { ok: true };
}
