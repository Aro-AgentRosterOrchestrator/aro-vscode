export const ROLE_BASELINES = [
  "Reader",
  "Writer",
  "Operator",
  "Publisher",
] as const;
export type RoleBaseline = (typeof ROLE_BASELINES)[number];

export const RECOVERY_SIGNALS = [
  "REPLAN_REQUIRED",
  "REWORK_REQUIRED",
  "CLARIFICATION_REQUIRED",
  "NO_RIGHT_FIT",
  "REJECTED",
] as const;
export type RecoverySignal = (typeof RECOVERY_SIGNALS)[number];

export type RoutingErrorCode =
  | "INVALID_CONTRACT"
  | "VERSION_MISMATCH"
  | "INVALID_DEPENDENCY"
  | "DEPENDENCY_CYCLE"
  | "PLAN_REQUIRED"
  | "ATTEMPT_LIMIT_EXCEEDED"
  | "AUTHORITY_BROADENING_BLOCKED";

export interface RoutingCandidate {
  readonly routeId: string;
  readonly domain: string;
  readonly specialistId: string;
  readonly role?: RoleBaseline;
  readonly fallback?: boolean;
  readonly externalEffect: boolean;
  readonly skills?: readonly string[];
}

export interface RoutingTask {
  readonly taskId: string;
  readonly correlationId: string;
  readonly domain: string;
  readonly expectedOutput: string;
  readonly dependencies: readonly string[];
  readonly suggestedSkills: readonly string[];
  readonly requiredRole?: RoleBaseline;
}

export interface SpecialistPlan {
  readonly schema: "aro-specialist-plan";
  readonly schemaVersion: 1;
  readonly planId: string;
  readonly taskId: string;
  readonly correlationId: string;
  readonly specialistId: string;
  readonly steps: readonly string[];
  readonly dependencyIds: readonly string[];
  readonly risk: "low" | "medium" | "high" | "critical";
  readonly suggestedSkills: readonly string[];
  readonly plannedAt: string;
}

export interface RecoveryRequest {
  readonly signal: RecoverySignal;
  readonly taskId: string;
  readonly attempt: number;
  readonly clarificationOwner?: "intent" | "decomposition" | "ambiguous";
  readonly requiredRole?: RoleBaseline;
  readonly authorizedRole?: RoleBaseline;
  readonly originalSpecialistId?: string;
  readonly reason: string;
}

export interface ScheduledTask {
  readonly taskId: string;
  readonly sequence: number;
  readonly specialistId: string;
  readonly planId: string;
  readonly dependencies: readonly string[];
  readonly planBeforeExecution: true;
  readonly executionPerformed: false;
}

export interface CapabilityGap {
  readonly schema: "aro-capability-gap";
  readonly schemaVersion: 1;
  readonly taskId: string;
  readonly kind: "missing-agent" | "missing-skill";
  readonly detail: string;
  readonly preventionProposal: string;
}

export interface RecoveryTransition {
  readonly schema: "aro-recovery-transition";
  readonly schemaVersion: 1;
  readonly taskId: string;
  readonly signal: RecoverySignal;
  readonly attempt: number;
  readonly nextOwner: "Planning" | "Specialist" | "User" | "Fallback" | "None";
  readonly action:
    | "REPLAN"
    | "REWORK"
    | "CLARIFY"
    | "SAFE_FALLBACK"
    | "STOP";
  readonly fallbackRole: RoleBaseline | null;
  readonly fallbackRouteId: string | null;
  readonly bounded: boolean;
  readonly authorityBroadened: false;
  readonly reason: string;
}

export interface RoutingPlan {
  readonly schema: "aro-routing-plan";
  readonly schemaVersion: 1;
  readonly mode: "direct" | "planning";
  readonly directEligible: boolean;
  readonly eligibilityReasons: readonly string[];
  readonly schedule: readonly ScheduledTask[];
  readonly transitions: readonly RecoveryTransition[];
  readonly capabilityGaps: readonly CapabilityGap[];
  readonly maxAttempts: number;
  readonly executionPerformed: false;
  readonly externalEffects: readonly [];
}

export type RoutingCalculation =
  | { readonly ok: true; readonly plan: RoutingPlan }
  | { readonly ok: false; readonly code: RoutingErrorCode };
type ScheduleCalculation =
  | { readonly ok: true; readonly schedule: readonly ScheduledTask[] }
  | { readonly ok: false; readonly code: RoutingErrorCode };

type ObjectValue = Record<string, unknown>;

const ID = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)+$/;
const MAX_RECOVERY_ATTEMPTS = 3;

function isRecord(value: unknown): value is ObjectValue {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isId(value: unknown): value is string {
  return typeof value === "string" && ID.test(value);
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

function roleRank(value: RoleBaseline): number {
  return ROLE_BASELINES.indexOf(value);
}

function candidateRole(candidate: RoutingCandidate): RoleBaseline {
  return candidate.role ?? "Reader";
}

function failed(
  code: RoutingErrorCode,
): { readonly ok: false; readonly code: RoutingErrorCode } {
  return { ok: false, code };
}

function exactTaskKeys(value: ObjectValue): boolean {
  const keys = [
    "taskId",
    "correlationId",
    "domain",
    "expectedOutput",
    "dependencies",
    "suggestedSkills",
  ] as const;
  return (
    keys.every((key) => Object.hasOwn(value, key)) &&
    Object.keys(value).every(
      (key) => keys.includes(key as (typeof keys)[number]) || key === "requiredRole",
    )
  );
}

function validateRoutingTask(value: unknown): value is RoutingTask {
  return (
    isRecord(value) &&
    exactTaskKeys(value) &&
    isId(value.taskId) &&
    isId(value.correlationId) &&
    typeof value.domain === "string" &&
    value.domain.length > 0 &&
    typeof value.expectedOutput === "string" &&
    value.expectedOutput.length > 0 &&
    Array.isArray(value.dependencies) &&
    value.dependencies.every(isId) &&
    Array.isArray(value.suggestedSkills) &&
    value.suggestedSkills.every(
      (skill) => typeof skill === "string" && skill.length > 0,
    ) &&
    (value.requiredRole === undefined ||
      ROLE_BASELINES.includes(value.requiredRole as RoleBaseline))
  );
}

function validateSpecialistPlan(value: unknown): value is SpecialistPlan {
  return (
    isRecord(value) &&
    value.schema === "aro-specialist-plan" &&
    value.schemaVersion === 1 &&
    isId(value.planId) &&
    isId(value.taskId) &&
    isId(value.correlationId) &&
    isId(value.specialistId) &&
    Array.isArray(value.steps) &&
    value.steps.length > 0 &&
    value.steps.every((step) => typeof step === "string" && step.length > 0) &&
    Array.isArray(value.dependencyIds) &&
    value.dependencyIds.every(isId) &&
    new Set(value.dependencyIds).size === value.dependencyIds.length &&
    Array.isArray(value.suggestedSkills) &&
    value.suggestedSkills.every(
      (skill) => typeof skill === "string" && skill.length > 0,
    ) &&
    ["low", "medium", "high", "critical"].includes(String(value.risk)) &&
    isUtcDateTime(value.plannedAt)
  );
}

export function validateRoutingCandidate(value: unknown): boolean {
  if (
    !isRecord(value) ||
    !isId(value.routeId) ||
    typeof value.domain !== "string" ||
    value.domain.length === 0 ||
    !isId(value.specialistId)
  ) {
    return false;
  }
  const optionalKeys = ["role", "fallback", "skills"];
  if (
    !Object.keys(value).every(
      (key) =>
        ["routeId", "domain", "specialistId", "externalEffect"].includes(key) ||
        optionalKeys.includes(key),
    )
  ) {
    return false;
  }
  return (
    (value.role === undefined ||
      ROLE_BASELINES.includes(value.role as RoleBaseline)) &&
    (value.fallback === undefined || typeof value.fallback === "boolean") &&
    typeof value.externalEffect === "boolean" &&
    (value.skills === undefined ||
      (Array.isArray(value.skills) &&
        value.skills.every(
          (skill) => typeof skill === "string" && skill.length > 0,
        ) &&
        new Set(value.skills).size === value.skills.length))
  );
}

export function evaluateDirectEligibility(
  request: { readonly expectedOutput: string; readonly intent: string },
  tasks: readonly RoutingTask[],
  candidates: readonly RoutingCandidate[],
): {
  readonly eligible: boolean;
  readonly candidate: RoutingCandidate | null;
  readonly reasons: readonly string[];
} {
  const reasons: string[] = [];
  if (tasks.length !== 1) reasons.push("Request does not have exactly one task.");
  if (request.expectedOutput.trim().length === 0) {
    reasons.push("Expected output is absent.");
  }
  if (request.intent.trim().length === 0) reasons.push("Intent is absent.");
  const task = tasks[0];
  if (task !== undefined) {
    const domains = new Set([task.domain]);
    if (domains.size !== 1 || task.domain.length === 0) {
      reasons.push("Task does not have one clear domain.");
    }
    if (task.dependencies.length !== 0) {
      reasons.push("Task has unresolved dependencies.");
    }
  }
  const matching =
    task === undefined
      ? []
      : candidates.filter(
          (candidate) =>
            candidate.domain === task.domain && candidate.fallback !== true,
        );
  if (matching.length !== 1) {
    reasons.push(
      matching.length === 0
        ? "No eligible domain specialist was found."
        : "More than one domain specialist was found.",
    );
  }
  const candidate = matching.length === 1 ? matching[0]! : null;
  if (candidate !== null) {
    if (candidate.externalEffect !== false) {
      reasons.push("Candidate is not proven free of unapproved external effects.");
    }
    const candidateSkills = new Set(candidate.skills ?? []);
    const missing = task?.suggestedSkills.filter(
      (skill) => !candidateSkills.has(skill),
    );
    if ((missing?.length ?? 0) > 0) {
      reasons.push("Required specialist skills are not available.");
    }
    if (
      task !== undefined &&
      roleRank(candidateRole(candidate)) !==
        roleRank(task.requiredRole ?? "Reader")
    ) {
      reasons.push("Candidate role does not match the minimum task role.");
    }
  }
  return {
    eligible: reasons.length === 0 && candidate !== null,
    candidate,
    reasons,
  };
}

export function scheduleTaskGraph(
  tasks: readonly unknown[],
  candidates: readonly RoutingCandidate[],
  plans: readonly unknown[],
): ScheduleCalculation {
  if (
    tasks.length === 0 ||
    !tasks.every(validateRoutingTask) ||
    !candidates.every(validateRoutingCandidate)
  ) {
    return failed("INVALID_CONTRACT");
  }
  const typedTasks = tasks as RoutingTask[];
  const taskIds = new Set(typedTasks.map((task) => task.taskId));
  if (taskIds.size !== typedTasks.length) return failed("INVALID_DEPENDENCY");
  for (const task of typedTasks) {
    if (
      new Set(task.dependencies).size !== task.dependencies.length ||
      task.dependencies.some(
        (dependency) => dependency === task.taskId || !taskIds.has(dependency),
      )
    ) {
      return failed("INVALID_DEPENDENCY");
    }
  }
  if (
    !plans.every(validateSpecialistPlan)
  ) {
    return failed("PLAN_REQUIRED");
  }

  const typedPlans = plans as SpecialistPlan[];
  if (
    typedPlans.length !== typedTasks.length ||
    new Set(typedPlans.map((plan) => plan.planId)).size !== typedPlans.length ||
    typedPlans.some((plan) => !taskIds.has(plan.taskId))
  ) {
    return failed("PLAN_REQUIRED");
  }
  const assignments = new Map<string, { candidate: RoutingCandidate; plan: SpecialistPlan }>();
  for (const task of typedTasks) {
    const matching = candidates.filter(
      (candidate) =>
        candidate.domain === task.domain &&
        candidate.fallback !== true &&
        candidate.externalEffect === false &&
        task.suggestedSkills.every((skill) =>
          (candidate.skills ?? []).includes(skill),
        ) &&
        candidateRole(candidate) === (task.requiredRole ?? "Reader"),
    );
    const planMatches = typedPlans.filter(
      (plan) =>
        plan.taskId === task.taskId &&
        plan.correlationId === task.correlationId &&
        matching.some(
          (candidate) => candidate.specialistId === plan.specialistId,
        ),
    );
    if (matching.length !== 1 || planMatches.length !== 1) {
      return failed("PLAN_REQUIRED");
    }
    const plan = planMatches[0]!;
    if (
      plan.dependencyIds.length !== task.dependencies.length ||
      new Set(plan.dependencyIds).size !== task.dependencies.length ||
      task.dependencies.every((dependency) =>
        plan.dependencyIds.includes(dependency),
      ) === false
    ) {
      return failed("INVALID_DEPENDENCY");
    }
    assignments.set(task.taskId, { candidate: matching[0]!, plan });
  }

  const pending = new Map(typedTasks.map((task) => [task.taskId, task]));
  const completed = new Set<string>();
  const schedule: ScheduledTask[] = [];
  while (pending.size > 0) {
    const ready = [...pending.values()]
      .filter((task) =>
        task.dependencies.every((dependency) => completed.has(dependency)),
      )
      .sort((left, right) => left.taskId.localeCompare(right.taskId));
    if (ready.length === 0) return failed("DEPENDENCY_CYCLE");
    for (const task of ready) {
      const assignment = assignments.get(task.taskId)!;
      schedule.push({
        taskId: task.taskId,
        sequence: schedule.length + 1,
        specialistId: assignment.candidate.specialistId,
        planId: assignment.plan.planId,
        dependencies: [...task.dependencies].sort(),
        planBeforeExecution: true,
        executionPerformed: false,
      });
      completed.add(task.taskId);
      pending.delete(task.taskId);
    }
  }
  return { ok: true, schedule };
}

function validateRecoveryRequest(
  value: unknown,
): value is RecoveryRequest {
  if (!isRecord(value)) return false;
  const common = ["signal", "taskId", "attempt", "reason"] as const;
  let allowed: readonly string[] = common;
  if (value.signal === "REWORK_REQUIRED") {
    allowed = [...common, "originalSpecialistId"];
    if (!isId(value.originalSpecialistId)) return false;
  } else if (value.signal === "CLARIFICATION_REQUIRED") {
    allowed = [...common, "clarificationOwner"];
    if (
      !["intent", "decomposition", "ambiguous"].includes(
        value.clarificationOwner as string,
      )
    ) {
      return false;
    }
  } else if (
    value.signal === "NO_RIGHT_FIT" ||
    value.signal === "REJECTED"
  ) {
    allowed = [...common, "requiredRole", "authorizedRole"];
  }
  return (
    Object.keys(value).every((key) => allowed.includes(key)) &&
    RECOVERY_SIGNALS.includes(value.signal as RecoverySignal) &&
    isId(value.taskId) &&
    Number.isInteger(value.attempt) &&
    Number(value.attempt) >= 1 &&
    typeof value.reason === "string" &&
    value.reason.length > 0 &&
    (value.requiredRole === undefined ||
      ROLE_BASELINES.includes(value.requiredRole as RoleBaseline)) &&
    (value.authorizedRole === undefined ||
      ROLE_BASELINES.includes(value.authorizedRole as RoleBaseline))
  );
}

function resolveRecovery(
  recovery: RecoveryRequest,
  candidates: readonly RoutingCandidate[],
  maxAttempts: number,
): RecoveryTransition | RoutingErrorCode {
  if (!validateRecoveryRequest(recovery)) {
    return "INVALID_CONTRACT";
  }
  if (recovery.attempt > maxAttempts) return "ATTEMPT_LIMIT_EXCEEDED";
  const base = {
    schema: "aro-recovery-transition" as const,
    schemaVersion: 1 as const,
    taskId: recovery.taskId,
    signal: recovery.signal,
    attempt: recovery.attempt,
    bounded: true,
    authorityBroadened: false as const,
  };
  if (recovery.signal === "REPLAN_REQUIRED") {
    return {
      ...base,
      nextOwner: "Planning",
      action: "REPLAN",
      fallbackRole: null,
      fallbackRouteId: null,
      reason: recovery.reason,
    };
  }
  if (recovery.signal === "REWORK_REQUIRED") {
    if (
      recovery.originalSpecialistId === undefined ||
      !isId(recovery.originalSpecialistId)
    ) {
      return "INVALID_CONTRACT";
    }
    return {
      ...base,
      nextOwner: "Specialist",
      action: "REWORK",
      fallbackRole: null,
      fallbackRouteId: null,
      reason: `${recovery.reason} Original specialist: ${recovery.originalSpecialistId}.`,
    };
  }
  if (recovery.signal === "CLARIFICATION_REQUIRED") {
    const owner =
      recovery.clarificationOwner === "intent"
        ? "User"
        : recovery.clarificationOwner === "decomposition"
          ? "Planning"
          : recovery.attempt === 1
            ? "Planning"
            : "User";
    return {
      ...base,
      nextOwner: owner,
      action: "CLARIFY",
      fallbackRole: null,
      fallbackRouteId: null,
      reason: recovery.reason,
    };
  }
  if (recovery.signal === "REJECTED" && recovery.attempt < maxAttempts) {
    return {
      ...base,
      nextOwner: "Planning",
      action: "REPLAN",
      fallbackRole: null,
      fallbackRouteId: null,
      reason: recovery.reason,
    };
  }

  const requiredRole = recovery.requiredRole ?? "Reader";
  const authorizedRole = recovery.authorizedRole ?? requiredRole;
  if (roleRank(requiredRole) > roleRank(authorizedRole)) {
    return "AUTHORITY_BROADENING_BLOCKED";
  }
  const fallback = candidates
    .filter(
      (candidate) =>
        candidate.fallback === true &&
        candidate.externalEffect === false &&
        roleRank(candidateRole(candidate)) >= roleRank(requiredRole) &&
        roleRank(candidateRole(candidate)) <= roleRank(authorizedRole),
    )
    .sort(
      (left, right) =>
        roleRank(candidateRole(left)) - roleRank(candidateRole(right)) ||
        left.routeId.localeCompare(right.routeId),
    )[0];
  if (fallback === undefined) {
    return {
      ...base,
      nextOwner: "None",
      action: "STOP",
      fallbackRole: null,
      fallbackRouteId: null,
      reason: `${recovery.reason} No capability-safe fallback is available.`,
    };
  }

  return {
    ...base,
    nextOwner: "Fallback",
    action: "SAFE_FALLBACK",
    fallbackRole: candidateRole(fallback),
    fallbackRouteId: fallback.routeId,
    reason: recovery.reason,
  };
}

export function calculateRoutingPlan(input: {
  readonly request: {
    readonly expectedOutput: string;
    readonly intent: string;
  };
  readonly tasks: readonly RoutingTask[];
  readonly candidates: readonly RoutingCandidate[];
  readonly plans?: readonly SpecialistPlan[];
  readonly recoveries?: readonly RecoveryRequest[];
  readonly maxAttempts?: number;
}): RoutingCalculation {
  if (
    !isRecord(input) ||
    !isRecord(input.request) ||
    typeof input.request.intent !== "string" ||
    typeof input.request.expectedOutput !== "string" ||
    !Array.isArray(input.tasks) ||
    !Array.isArray(input.candidates) ||
    (input.plans !== undefined && !Array.isArray(input.plans)) ||
    (input.recoveries !== undefined && !Array.isArray(input.recoveries))
  ) {
    return failed("INVALID_CONTRACT");
  }
  if (
    !input.tasks.every(validateRoutingTask) ||
    !input.candidates.every(validateRoutingCandidate) ||
    new Set(input.tasks.map((task) => task.taskId)).size !== input.tasks.length ||
    new Set(input.tasks.map((task) => task.correlationId)).size !== 1 ||
    new Set(input.candidates.map((candidate) => candidate.routeId)).size !==
      input.candidates.length ||
    (input.plans !== undefined && !input.plans.every(validateSpecialistPlan))
  ) {
    return failed("INVALID_CONTRACT");
  }
  const maxAttempts = input.maxAttempts ?? MAX_RECOVERY_ATTEMPTS;
  if (
    !Number.isInteger(maxAttempts) ||
    maxAttempts < 1 ||
    maxAttempts > MAX_RECOVERY_ATTEMPTS
  ) {
    return failed("ATTEMPT_LIMIT_EXCEEDED");
  }
  const routingTasks = input.tasks as readonly RoutingTask[];
  const direct = evaluateDirectEligibility(
    input.request,
    routingTasks,
    input.candidates,
  );
  let schedule: readonly ScheduledTask[] = [];
  const additionalPlanningReasons: string[] = [];
  if (routingTasks.length > 1 || routingTasks[0]?.dependencies.length) {
    const result = scheduleTaskGraph(
      routingTasks,
      input.candidates,
      input.plans ?? [],
    );
    if (!result.ok) {
      if (result.code === "PLAN_REQUIRED") {
        additionalPlanningReasons.push(
          "An accepted specialist plan is required before scheduling.",
        );
      } else {
        return result;
      }
    } else {
      schedule = result.schedule;
    }
  }
  const transitions: RecoveryTransition[] = [];
  for (const recovery of input.recoveries ?? []) {
    if (
      !validateRecoveryRequest(recovery) ||
      !routingTasks.some((task) => task.taskId === recovery.taskId)
    ) {
      return failed("INVALID_CONTRACT");
    }
    const resolved = resolveRecovery(recovery, input.candidates, maxAttempts);
    if (typeof resolved === "string") return failed(resolved);
    transitions.push(resolved);
  }
  const gaps: CapabilityGap[] = [];
  for (const task of routingTasks) {
    const roleAndEffectCandidates = input.candidates.filter(
      (candidate) =>
        candidate.domain === task.domain &&
        candidate.fallback !== true &&
        candidate.externalEffect === false &&
        candidateRole(candidate) === (task.requiredRole ?? "Reader"),
    );
    if (roleAndEffectCandidates.length === 0) {
      gaps.push({
        schema: "aro-capability-gap",
        schemaVersion: 1,
        taskId: task.taskId,
        kind: "missing-agent",
        detail: `No domain specialist fits ${task.domain}.`,
        preventionProposal: "Review a least-privileged domain specialist definition.",
      });
    }
    const requiredSkills = task.suggestedSkills.filter(
      (skill) =>
        !roleAndEffectCandidates.some((candidate) =>
          (candidate.skills ?? []).includes(skill),
        ),
    );
    for (const skill of requiredSkills) {
      gaps.push({
        schema: "aro-capability-gap",
        schemaVersion: 1,
        taskId: task.taskId,
        kind: "missing-skill",
        detail: `No eligible candidate provides skill ${skill}.`,
        preventionProposal: "Review the missing skill under the governed catalog process.",
      });
    }
  }
  return {
    ok: true,
    plan: {
      schema: "aro-routing-plan",
      schemaVersion: 1,
      mode: direct.eligible && transitions.length === 0 ? "direct" : "planning",
      directEligible: direct.eligible,
      eligibilityReasons: direct.eligible
        ? ["One clear domain, specialist, output, no dependency, and no unapproved external effect."]
        : [...direct.reasons, ...additionalPlanningReasons],
      schedule,
      transitions,
      capabilityGaps: gaps,
      maxAttempts,
      executionPerformed: false,
      externalEffects: [],
    },
  };
}
