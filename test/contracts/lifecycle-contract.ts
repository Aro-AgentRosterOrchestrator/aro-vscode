import {
  CONTROL_PLANE_SCHEMA_VERSION,
  LIFECYCLE_TRANSITIONS,
  OUTCOMES,
  LIFECYCLE_OWNED_TRANSITIONS,
  PREFLIGHT_CONSUMER_TRANSITIONS,
  runDispatchReadyDryRun,
  validateApproval,
  validateCompletion,
  validateControlPlaneCodeCatalog,
  validateContractGeneration,
  validateDependency,
  validateDomainCatalog,
  validateEvidence,
  validateJudgeResult,
  validateOutcome,
  validateOwnedTransition,
  validatePreflightConsumerTransition,
  validateRequest,
  validateRoute,
  validateSpecialistPlan,
  validateTask,
  type ControlPlaneValidationResult,
} from "./control-plane-acceptance";

type ObjectValue = Record<string, unknown>;

function isRecord(value: unknown): value is ObjectValue {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function exactKeys(value: ObjectValue, keys: readonly string[]): boolean {
  return (
    Object.keys(value).length === keys.length &&
    keys.every((key) => Object.hasOwn(value, key))
  );
}

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(",")}]`;
  }
  if (isRecord(value)) {
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

function failure(
  code:
    | "INVALID_CONTRACT"
    | "VERSION_MISMATCH"
    | "UNAUTHORIZED_OWNER"
    | "INVALID_PREDECESSOR",
): ControlPlaneValidationResult {
  return { ok: false, code };
}

export function validateLifecycleContract(
  value: unknown,
): ControlPlaneValidationResult {
  if (
    !isRecord(value) ||
    !exactKeys(value, [
      "schema",
      "schemaVersion",
      "contracts",
      "ownedTransitions",
      "preflightConsumers",
      "versionCases",
      "dryRunInput",
    ]) ||
    value.schema !== "aro-lifecycle-contract-fixture" ||
    !isRecord(value.contracts) ||
    !Array.isArray(value.ownedTransitions) ||
    !Array.isArray(value.preflightConsumers) ||
    !Array.isArray(value.versionCases)
  ) {
    return failure("INVALID_CONTRACT");
  }
  if (value.schemaVersion !== CONTROL_PLANE_SCHEMA_VERSION) {
    return failure("VERSION_MISMATCH");
  }

  const contractKeys = [
    "domainCatalog",
    "codeCatalog",
    "request",
    "task",
    "dependency",
    "specialistPlan",
    "route",
    "approval",
    "evidence",
    "outcome",
    "judgeResult",
    "completion",
  ] as const;
  if (!exactKeys(value.contracts, contractKeys)) {
    return failure("INVALID_CONTRACT");
  }
  const validators = [
    validateDomainCatalog,
    validateControlPlaneCodeCatalog,
    validateRequest,
    validateTask,
    validateDependency,
    validateSpecialistPlan,
    validateRoute,
    validateApproval,
    validateEvidence,
    validateOutcome,
    validateJudgeResult,
    validateCompletion,
  ];
  for (const [index, key] of contractKeys.entries()) {
    const validation = validators[index]!(value.contracts[key]);
    if (!validation.ok) return validation;
  }

  if (
    stableStringify(value.ownedTransitions) !==
      stableStringify(LIFECYCLE_OWNED_TRANSITIONS) ||
    !value.ownedTransitions.every(
      (transition) => validateOwnedTransition(transition).ok,
    )
  ) {
    return failure("INVALID_CONTRACT");
  }
  const owners = new Set(
    value.ownedTransitions.map((transition) =>
      String((transition as ObjectValue).owner),
    ),
  );
  for (const owner of [
    "Aro",
    "Planner",
    "Human",
    "Specialist",
    "Copilot",
    "Judges",
    "Synthesis",
  ]) {
    if (!owners.has(owner)) return failure("UNAUTHORIZED_OWNER");
  }
  for (const runtimeTransition of LIFECYCLE_TRANSITIONS) {
    const matches = value.ownedTransitions.filter(
      (transition) =>
        isRecord(transition) &&
        transition.runtime === "dispatch-ready-only" &&
        transition.acceptedPredecessor === runtimeTransition.predecessor &&
        transition.successor === runtimeTransition.successor,
    );
    if (matches.length !== 1) return failure("INVALID_PREDECESSOR");
  }

  if (
    stableStringify(value.preflightConsumers) !==
      stableStringify(PREFLIGHT_CONSUMER_TRANSITIONS) ||
    !value.preflightConsumers.every(
      (transition) => validatePreflightConsumerTransition(transition).ok,
    )
  ) {
    return failure("INVALID_CONTRACT");
  }
  for (const consumer of ["routing", "Judge", "recovery", "Synthesis"]) {
    for (const outcome of OUTCOMES) {
      const matchCount = value.preflightConsumers.filter(
        (transition) =>
          isRecord(transition) &&
          transition.consumer === consumer &&
          transition.outcome === outcome,
      ).length;
      if (matchCount !== 1) return failure("INVALID_CONTRACT");
    }
  }

  if (value.versionCases.length !== 4) return failure("INVALID_CONTRACT");
  for (const versionCase of value.versionCases) {
    if (
      !isRecord(versionCase) ||
      !exactKeys(versionCase, ["generation", "expectedCode"])
    ) {
      return failure("INVALID_CONTRACT");
    }
    const result = validateContractGeneration({
      schemaVersion: versionCase.generation,
    });
    if (
      versionCase.expectedCode === null
        ? !result.ok
        : result.ok || result.code !== versionCase.expectedCode
    ) {
      return failure("VERSION_MISMATCH");
    }
  }

  const dryRun = runDispatchReadyDryRun(value.dryRunInput);
  if (
    !dryRun.ok ||
    dryRun.boundary !== "dispatch-ready" ||
    dryRun.lifecycle?.state !== "DispatchReady" ||
    dryRun.externalEffects.length !== 0
  ) {
    return failure("INVALID_CONTRACT");
  }
  const allowedRuntimeTransitions = dryRun.lifecycle.history.map(
    ({ predecessorState, successorState, owner }) => ({
      predecessorState,
      successorState,
      owner,
    }),
  );
  if (
    allowedRuntimeTransitions.length !== 4 ||
    allowedRuntimeTransitions.some(
      ({ predecessorState, successorState, owner }) =>
        !LIFECYCLE_OWNED_TRANSITIONS.some(
          (transition) =>
            transition.runtime === "dispatch-ready-only" &&
            transition.acceptedPredecessor === predecessorState &&
            transition.owner === owner &&
            transition.successor === successorState,
        ),
    )
  ) {
    return failure("INVALID_PREDECESSOR");
  }
  return { ok: true };
}
