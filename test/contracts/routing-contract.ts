import {
  calculateRoutingPlan,
  RECOVERY_SIGNALS,
} from "../../src/routing-planner";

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

function failure():
  | { readonly ok: true }
  | { readonly ok: false; readonly code: "INVALID_CONTRACT" | "VERSION_MISMATCH" } {
  return { ok: false, code: "INVALID_CONTRACT" };
}

export function validateRoutingContract(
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
      "maxAttempts",
      "direct",
      "graph",
      "recoveries",
      "expectations",
    ]) ||
    value.schema !== "aro-routing-contract-fixture"
  ) {
    return failure();
  }
  if (value.schemaVersion !== 1) {
    return { ok: false, code: "VERSION_MISMATCH" };
  }
  if (
    value.maxAttempts !== 3 ||
    !isRecord(value.expectations) ||
    !exactKeys(value.expectations, [
      "directMode",
      "graphOrder",
      "recoveryOwners",
      "fallbackRoute",
      "executionPerformed",
      "externalEffects",
      "authorityBroadened",
    ]) ||
    value.expectations.directMode !== "direct" ||
    value.expectations.executionPerformed !== false ||
    value.expectations.authorityBroadened !== false ||
    !Array.isArray(value.expectations.externalEffects) ||
    value.expectations.externalEffects.length !== 0
  ) {
    return failure();
  }
  const expectations = value.expectations as ObjectValue;
  for (const name of ["direct", "graph", "recoveries"] as const) {
    const scenario = value[name];
    if (
      !isRecord(scenario) ||
      !exactKeys(scenario, [
        "request",
        "tasks",
        "candidates",
        "plans",
        "recoveries",
        "maxAttempts",
      ]) ||
      scenario.maxAttempts !== value.maxAttempts
    ) {
      return failure();
    }
  }

  const direct = calculateRoutingPlan(value.direct as never);
  const graph = calculateRoutingPlan(value.graph as never);
  const recovery = calculateRoutingPlan(value.recoveries as never);
  if (!direct.ok || !graph.ok || !recovery.ok) return failure();
  const directPlan = direct.plan;
  const graphPlan = graph.plan;
  const recoveryPlan = recovery.plan;
  if (
    directPlan.mode !== expectations.directMode ||
    !directPlan.directEligible ||
    JSON.stringify(graphPlan.schedule.map((item) => item.taskId)) !==
      JSON.stringify(expectations.graphOrder) ||
    graphPlan.schedule.every(
      (item) =>
        item.planBeforeExecution === true &&
        item.executionPerformed === false,
    ) === false ||
    JSON.stringify(recoveryPlan.transitions.map((item) => item.signal)) !==
      JSON.stringify(RECOVERY_SIGNALS) ||
    JSON.stringify(recoveryPlan.transitions.map((item) => item.nextOwner)) !==
      JSON.stringify(expectations.recoveryOwners) ||
    recoveryPlan.transitions
      .filter((item) => item.action === "SAFE_FALLBACK")
      .some(
        (item) =>
          item.fallbackRouteId !== expectations.fallbackRoute ||
          item.fallbackRole !== "Writer" ||
          item.authorityBroadened !== false,
      ) ||
    recoveryPlan.capabilityGaps.some(
      (gap) =>
        gap.kind !== "missing-agent" &&
        gap.kind !== "missing-skill",
    ) ||
    recoveryPlan.capabilityGaps.length !== 2 ||
    directPlan.executionPerformed !== false ||
    graphPlan.executionPerformed !== false ||
    recoveryPlan.executionPerformed !== false ||
    directPlan.externalEffects.length !== 0 ||
    graphPlan.externalEffects.length !== 0 ||
    recoveryPlan.externalEffects.length !== 0
  ) {
    return failure();
  }
  return { ok: true };
}
