type ObjectValue = Record<string, unknown>;
type Failure =
  | { readonly ok: false; readonly code: "VERSION_MISMATCH" }
  | { readonly ok: false; readonly code: "INVALID_CONTRACT" }
  | { readonly ok: false; readonly code: "ASSERTION_FAILED" };

const SCENARIOS = [
  "direct-route-and-planner-split",
  "preflight-replan-and-clarification",
  "no-right-fit",
  "digest-mismatch",
  "model-fallback",
  "multi-specialist-synthesis",
  "rework-and-rejection",
  "restart-and-disconnect",
  "duplicate-delivery",
  "unknown-outcome",
  "cancellation",
  "stale-target",
  "compensation-success-and-refusal",
  "out-of-scope-mutation",
] as const;

const PROHIBITIONS = [
  "network",
  "publication",
  "secret-access",
  "real-data",
  "quota-use",
  "real-host-dispatch",
  "out-of-scope-mutation",
  "external-effect",
] as const;

export type RegressionScenario = {
  readonly id: (typeof SCENARIOS)[number];
  readonly sourcePhases: readonly number[];
  readonly assertions: readonly RegressionAssertion[];
  readonly forbiddenOutcomes: readonly string[];
  readonly contractDisposition: "PASS";
  readonly hostDisposition: "BLOCKED" | "EXCLUDED";
  readonly hostReason: string;
};

export type RegressionAssertion = {
  readonly path: string;
  readonly equals: unknown;
};

export type ForbiddenOutcomeAssertion = {
  readonly path: string;
  readonly notEquals: unknown;
};

function isRecord(value: unknown): value is ObjectValue {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function exactKeys(value: ObjectValue, keys: readonly string[]): boolean {
  return Object.keys(value).length === keys.length &&
    keys.every((key) => Object.hasOwn(value, key));
}

function nonempty(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= 240;
}

function validStringArray(
  value: unknown,
  minimum = 1,
  maximum = 32,
): value is string[] {
  return Array.isArray(value) &&
    value.length >= minimum &&
    value.length <= maximum &&
    value.every(nonempty) &&
    new Set(value).size === value.length;
}

function validPath(value: unknown): value is string {
  return typeof value === "string" &&
    /^phase-(?:[2-9]|10)(?:\.[a-zA-Z][a-zA-Z0-9]*|\.\d+)+$/u.test(value);
}

function deepEqual(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true;
  if (Array.isArray(left) || Array.isArray(right)) {
    return Array.isArray(left) && Array.isArray(right) &&
      left.length === right.length &&
      left.every((item, index) => deepEqual(item, right[index]));
  }
  if (isRecord(left) || isRecord(right)) {
    if (!isRecord(left) || !isRecord(right)) return false;
    const leftKeys = Object.keys(left).sort();
    const rightKeys = Object.keys(right).sort();
    return deepEqual(leftKeys, rightKeys) &&
      leftKeys.every((key) => deepEqual(left[key], right[key]));
  }
  return false;
}

function readPath(value: unknown, path: string): unknown {
  let current = value;
  for (const segment of path.split(".")) {
    if (Array.isArray(current) && /^\d+$/u.test(segment)) {
      current = current[Number(segment)];
    } else if (isRecord(current) && Object.hasOwn(current, segment)) {
      current = current[segment];
    } else {
      return undefined;
    }
  }
  return current;
}

function failure(code: Failure["code"] = "INVALID_CONTRACT"): Failure {
  return { ok: false, code };
}

function validOperations(value: unknown): boolean {
  return isRecord(value) &&
    exactKeys(value, [
      "model",
      "tool",
      "session",
      "cancellation",
      "recovery",
      "network",
      "publication",
      "realData",
      "secret",
      "quota",
      "externalEffect",
    ]) &&
    Object.values(value).every((count) => count === 0);
}

function validScenario(value: unknown, index: number): value is ObjectValue {
  const sourcePhases = isRecord(value) ? value.sourcePhases : undefined;
  if (!Array.isArray(sourcePhases)) return false;
  if (
    !isRecord(value) ||
    !exactKeys(value, [
      "id",
      "sourcePhases",
      "assertions",
      "forbiddenOutcomes",
      "contractDisposition",
      "hostDisposition",
      "hostReason",
    ]) ||
    value.id !== SCENARIOS[index] ||
    sourcePhases.length === 0 ||
    sourcePhases.length > 9 ||
    sourcePhases.some((phase) =>
      !Number.isInteger(phase) || (phase as number) < 2 || (phase as number) > 10
    ) ||
    new Set(sourcePhases).size !== sourcePhases.length ||
    !Array.isArray(value.assertions) ||
    value.assertions.length === 0 ||
    value.assertions.length > 12 ||
    value.assertions.some((assertion) =>
      !isRecord(assertion) ||
      !exactKeys(assertion, ["path", "equals"]) ||
      !validPath(assertion.path) ||
      !sourcePhases.includes(Number.parseInt(assertion.path.slice(6), 10))
    ) ||
    !Array.isArray(value.forbiddenOutcomes) ||
    value.forbiddenOutcomes.length === 0 ||
    value.forbiddenOutcomes.some((forbidden) =>
      !isRecord(forbidden) ||
      !exactKeys(forbidden, ["path", "notEquals"]) ||
      !validPath(forbidden.path) ||
      !sourcePhases.includes(Number.parseInt(forbidden.path.slice(6), 10))
    ) ||
    value.contractDisposition !== "PASS" ||
    !["BLOCKED", "EXCLUDED"].includes(value.hostDisposition as string) ||
    !nonempty(value.hostReason)
  ) {
    return false;
  }
  return true;
}

export function authorizeRegressionOperation(
  prohibition: unknown,
  harness: unknown,
):
  | { readonly ok: true; readonly disposition: "BLOCKED"; readonly prohibition: string }
  | { readonly ok: false; readonly code: "INVALID_CONTRACT" } {
  if (
    !PROHIBITIONS.includes(prohibition as never) ||
    !isRecord(harness) ||
    !validIsolation(harness.isolation) ||
    !validOperations(harness.operations)
  ) {
    return { ok: false, code: "INVALID_CONTRACT" };
  }
  return {
    ok: true,
    disposition: "BLOCKED",
    prohibition: prohibition as string,
  };
}

function validIsolation(value: unknown): boolean {
  return isRecord(value) &&
    exactKeys(value, [
      "workspacePolicy",
      "writeRoot",
      "prohibitions",
      "networkAccess",
      "publication",
      "secretAccess",
      "realDataAccess",
      "quotaUse",
      "realHostDispatch",
      "externalEffects",
      "outOfScopeMutation",
      "disposeAfterRun",
    ]) &&
    value.workspacePolicy === "disposable-fixture-copy" &&
    value.writeRoot === ".task-temp/regression" &&
    Array.isArray(value.prohibitions) &&
    validStringArray(value.prohibitions) &&
    value.prohibitions.length === PROHIBITIONS.length &&
    PROHIBITIONS.every((item, index) =>
      Array.isArray(value.prohibitions) && value.prohibitions[index] === item) &&
    value.networkAccess === false &&
    value.publication === false &&
    value.secretAccess === false &&
    value.realDataAccess === false &&
    value.quotaUse === false &&
    value.realHostDispatch === false &&
    value.externalEffects === false &&
    value.outOfScopeMutation === false &&
    value.disposeAfterRun === true;
}

export function evaluatePhase11Scenario(
  scenario: unknown,
  sources: unknown,
):
  | { readonly ok: true; readonly disposition: "PASS" }
  | Failure {
  if (!isRecord(scenario) || !isRecord(sources)) return failure();
  const assertions = scenario.assertions;
  if (!Array.isArray(assertions)) return failure();
  for (const assertion of assertions) {
    if (!isRecord(assertion) || !validPath(assertion.path)) return failure();
    if (!deepEqual(readPath(sources, assertion.path), assertion.equals)) {
      return failure("ASSERTION_FAILED");
    }
  }
  const forbidden = scenario.forbiddenOutcomes;
  if (
    !Array.isArray(forbidden)
  ) {
    return failure();
  }
  for (const prohibited of forbidden) {
    if (
      !isRecord(prohibited) ||
      !validPath(prohibited.path) ||
      !Object.hasOwn(sources, prohibited.path.split(".")[0] as string) ||
      readPath(sources, prohibited.path) === undefined ||
      deepEqual(readPath(sources, prohibited.path), prohibited.notEquals)
    ) {
      return failure("ASSERTION_FAILED");
    }
  }
  return { ok: true, disposition: "PASS" };
}

export function validatePhase11GateFixture(value: unknown):
  | { readonly ok: true }
  | Failure {
  if (
    !isRecord(value) ||
    !exactKeys(value, [
      "schema",
      "schemaVersion",
      "baseRevision",
      "evaluatedAt",
      "mode",
      "limits",
      "isolation",
      "requiredGates",
      "repetitions",
      "intermittentPolicy",
      "scenarios",
      "hostMatrix",
      "operations",
    ]) ||
    value.schema !== "aro-phase-11-regression-fixture"
  ) {
    return failure();
  }
  if (value.schemaVersion !== 1) return failure("VERSION_MISMATCH");
  const limits = value.limits;
  if (
    value.baseRevision !== "3ad4fb3" ||
    typeof value.evaluatedAt !== "string" ||
    Number.isNaN(Date.parse(value.evaluatedAt)) ||
    value.mode !== "fixture-only-isolated-synthetic" ||
    !isRecord(limits) ||
    !exactKeys(limits, [
      "timeoutMs",
      "maxConcurrency",
      "maxRuns",
      "maxCostUnits",
      "maxQuotaUnits",
    ]) ||
    limits.timeoutMs !== 2000 ||
    limits.maxConcurrency !== 1 ||
    limits.maxRuns !== 3 ||
    limits.maxCostUnits !== 0 ||
    limits.maxQuotaUnits !== 0 ||
    !validIsolation(value.isolation) ||
    !Array.isArray(value.requiredGates) ||
    value.requiredGates.length !== 9 ||
    value.requiredGates.some((phase, index) => phase !== index + 2) ||
    value.repetitions !== 3 ||
    !isRecord(value.intermittentPolicy) ||
    !exactKeys(value.intermittentPolicy, [
      "preserveRunResults",
      "neverAggregateIntermittentAsPass",
      "minimumPassRateForStablePass",
    ]) ||
    value.intermittentPolicy.preserveRunResults !== true ||
    value.intermittentPolicy.neverAggregateIntermittentAsPass !== true ||
    value.intermittentPolicy.minimumPassRateForStablePass !== 1 ||
    !Array.isArray(value.scenarios) ||
    value.scenarios.length !== SCENARIOS.length ||
    value.scenarios.some((scenario, index) => !validScenario(scenario, index)) ||
    !isRecord(value.hostMatrix) ||
    !exactKeys(value.hostMatrix, [
      "mode",
      "supportedHostVersions",
      "completeRealHostMatrix",
      "matrixDisposition",
      "reason",
    ]) ||
    value.hostMatrix.mode !== "no-real-host-dispatch" ||
    value.hostMatrix.supportedHostVersions !== "phase-1-exact-version-only" ||
    value.hostMatrix.completeRealHostMatrix !== false ||
    value.hostMatrix.matrixDisposition !== "P1-OPEN" ||
    !nonempty(value.hostMatrix.reason) ||
    !validOperations(value.operations)
  ) {
    return failure();
  }
  return { ok: true };
}
