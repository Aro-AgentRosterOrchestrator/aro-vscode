import {
  CONTROL_PLANE_SCHEMA_VERSION,
  GOVERNED_DOMAINS,
  OUTCOMES,
  type ControlPlaneErrorCode,
  type ControlPlaneOutcome,
  type ControlPlaneValidationResult,
  type Domain,
} from "../../src/control-plane-lifecycle";

export * from "../../src/control-plane-lifecycle";
export interface DomainCatalogContract {
  readonly schema: "aro-domain-catalog";
  readonly schemaVersion: 1;
  readonly catalogId: string;
  readonly domains: readonly Domain[];
  readonly publishedAt: string;
}

export interface DependencyContract {
  readonly schema: "aro-dependency";
  readonly schemaVersion: 1;
  readonly dependencyId: string;
  readonly taskId: string;
  readonly dependsOnTaskId: string;
  readonly correlationId: string;
  readonly requiredCompletion: true;
}

export interface SpecialistPlanContract {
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

export interface JudgeResultContract {
  readonly schema: "aro-judge-result";
  readonly schemaVersion: 1;
  readonly judgeResultId: string;
  readonly taskId: string;
  readonly correlationId: string;
  readonly judgeKind: "preflight" | "quality";
  readonly judgeId: string;
  readonly outcome:
    | ControlPlaneOutcome
    | "REWORK_REQUIRED";
  readonly criticalFailure: boolean;
  readonly rubricScores: readonly {
    readonly criterion:
      | "objective"
      | "constraints"
      | "verifiability"
      | "completeness"
      | "risk";
    readonly score: 0 | 1 | 2 | 3 | 4;
  }[];
  readonly reason: string;
  readonly judgedAt: string;
}

export interface CompletionContract {
  readonly schema: "aro-completion";
  readonly schemaVersion: 1;
  readonly completionId: string;
  readonly requestId: string;
  readonly correlationId: string;
  readonly taskIds: readonly string[];
  readonly executionEvidenceIds: readonly string[];
  readonly qualityEvidenceIds: readonly string[];
  readonly judgeResultId: string;
  readonly synthesisRequired: boolean;
  readonly status: "accepted" | "rejected";
  readonly completedAt: string;
}

export const CONTROL_PLANE_ERROR_CODES = [
  "INVALID_CONTRACT",
  "VERSION_MISMATCH",
  "UNAUTHORIZED_OWNER",
  "HOST_PRIVATE_STATE_REJECTED",
  "IDENTITY_MISMATCH",
  "CORRELATION_MISMATCH",
  "INVALID_PREDECESSOR",
  "MISSING_OR_INVALID_APPROVAL",
  "DUPLICATE_ID",
] as const;

export const RECOVERY_CODES = [
  "RECOVERY_NOT_AUTHORIZED",
  "RETURN_TO_PLANNER",
  "RETURN_TO_ORIGINAL_SPECIALIST",
  "RETURN_FOR_CLARIFICATION",
  "EVALUATE_SAFE_FALLBACK",
  "CONTINUE_APPROVED_ROUTE",
] as const;

export const FALLBACK_CODES = [
  "FALLBACK_NOT_AUTHORIZED",
  "LEAST_PRIVILEGED_REPLAN",
  "REDUCED_SCOPE_FIT",
  "NO_FALLBACK",
] as const;

export const CORRELATION_CODES = [
  "CORRELATION_VALID",
  "CORRELATION_MISMATCH",
  "CORRELATION_MISSING",
] as const;

export interface ControlPlaneCodeCatalogContract {
  readonly schema: "aro-control-plane-codes";
  readonly schemaVersion: 1;
  readonly errors: typeof CONTROL_PLANE_ERROR_CODES;
  readonly recovery: typeof RECOVERY_CODES;
  readonly fallback: typeof FALLBACK_CODES;
  readonly correlation: typeof CORRELATION_CODES;
}

export const CONTROL_PLANE_CODE_CATALOG = {
  schema: "aro-control-plane-codes",
  schemaVersion: 1,
  errors: CONTROL_PLANE_ERROR_CODES,
  recovery: RECOVERY_CODES,
  fallback: FALLBACK_CODES,
  correlation: CORRELATION_CODES,
} as const satisfies ControlPlaneCodeCatalogContract;

export const OWNED_TRANSITION_STATES = [
  "Prepared",
  "PlanPrepared",
  "SpecialistPlanPrepared",
  "PreflightReviewed",
  "Proposed",
  "Approved",
  "DispatchReady",
  "ExecutionObserved",
  "QualityReviewed",
  "Synthesized",
  "Completed",
] as const;

export type TransitionOwner =
  | "Aro"
  | "Planner"
  | "Human"
  | "Specialist"
  | "Copilot"
  | "Judges"
  | "Synthesis";

export interface OwnedTransitionContract {
  readonly schema: "aro-owned-transition";
  readonly schemaVersion: 1;
  readonly transitionId: string;
  readonly owner: TransitionOwner;
  readonly acceptedPredecessor:
    | (typeof OWNED_TRANSITION_STATES)[number]
    | null;
  readonly successor: (typeof OWNED_TRANSITION_STATES)[number];
  readonly runtime: "dispatch-ready-only" | "contract-only";
}

export const LIFECYCLE_OWNED_TRANSITIONS = [
  {
    schema: "aro-owned-transition",
    schemaVersion: 1,
    transitionId: "aro-prepare-request",
    owner: "Aro",
    acceptedPredecessor: null,
    successor: "Prepared",
    runtime: "dispatch-ready-only",
  },
  {
    schema: "aro-owned-transition",
    schemaVersion: 1,
    transitionId: "planner-prepare-plan",
    owner: "Planner",
    acceptedPredecessor: "Prepared",
    successor: "PlanPrepared",
    runtime: "contract-only",
  },
  {
    schema: "aro-owned-transition",
    schemaVersion: 1,
    transitionId: "specialist-prepare-plan",
    owner: "Specialist",
    acceptedPredecessor: "PlanPrepared",
    successor: "SpecialistPlanPrepared",
    runtime: "contract-only",
  },
  {
    schema: "aro-owned-transition",
    schemaVersion: 1,
    transitionId: "aro-propose-direct-route",
    owner: "Aro",
    acceptedPredecessor: "Prepared",
    successor: "Proposed",
    runtime: "dispatch-ready-only",
  },
  {
    schema: "aro-owned-transition",
    schemaVersion: 1,
    transitionId: "aro-route-planned-work",
    owner: "Aro",
    acceptedPredecessor: "SpecialistPlanPrepared",
    successor: "Proposed",
    runtime: "contract-only",
  },
  {
    schema: "aro-owned-transition",
    schemaVersion: 1,
    transitionId: "judges-record-preflight",
    owner: "Judges",
    acceptedPredecessor: "Proposed",
    successor: "PreflightReviewed",
    runtime: "contract-only",
  },
  {
    schema: "aro-owned-transition",
    schemaVersion: 1,
    transitionId: "human-grant-direct-approval",
    owner: "Human",
    acceptedPredecessor: "Proposed",
    successor: "Approved",
    runtime: "dispatch-ready-only",
  },
  {
    schema: "aro-owned-transition",
    schemaVersion: 1,
    transitionId: "human-grant-approval",
    owner: "Human",
    acceptedPredecessor: "PreflightReviewed",
    successor: "Approved",
    runtime: "contract-only",
  },
  {
    schema: "aro-owned-transition",
    schemaVersion: 1,
    transitionId: "aro-mark-dispatch-ready",
    owner: "Aro",
    acceptedPredecessor: "Approved",
    successor: "DispatchReady",
    runtime: "dispatch-ready-only",
  },
  {
    schema: "aro-owned-transition",
    schemaVersion: 1,
    transitionId: "copilot-observe-execution",
    owner: "Copilot",
    acceptedPredecessor: "DispatchReady",
    successor: "ExecutionObserved",
    runtime: "contract-only",
  },
  {
    schema: "aro-owned-transition",
    schemaVersion: 1,
    transitionId: "judges-record-quality",
    owner: "Judges",
    acceptedPredecessor: "ExecutionObserved",
    successor: "QualityReviewed",
    runtime: "contract-only",
  },
  {
    schema: "aro-owned-transition",
    schemaVersion: 1,
    transitionId: "synthesis-combine-results",
    owner: "Synthesis",
    acceptedPredecessor: "QualityReviewed",
    successor: "Synthesized",
    runtime: "contract-only",
  },
  {
    schema: "aro-owned-transition",
    schemaVersion: 1,
    transitionId: "aro-record-completion",
    owner: "Aro",
    acceptedPredecessor: "Synthesized",
    successor: "Completed",
    runtime: "contract-only",
  },
] as const satisfies readonly OwnedTransitionContract[];

export type PreflightConsumer =
  | "routing"
  | "Judge"
  | "recovery"
  | "Synthesis";

export interface PreflightConsumerTransition {
  readonly schema: "aro-preflight-consumer-transition";
  readonly schemaVersion: 1;
  readonly outcome: ControlPlaneOutcome;
  readonly consumer: PreflightConsumer;
  readonly predecessor: "PreflightResult";
  readonly successor:
    | "RouteApproved"
    | "PlannerReview"
    | "Clarification"
    | "FallbackReview"
    | "JudgmentRecorded"
    | "NotApplicable";
  readonly owner: TransitionOwner;
  readonly recoveryCode: (typeof RECOVERY_CODES)[number];
  readonly fallbackCode: (typeof FALLBACK_CODES)[number];
  readonly correlationCode: "CORRELATION_VALID";
}

type ObjectValue = Record<string, unknown>;

const ID = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)+$/;
const HOST_PRIVATE_KEYS = new Set([
  "session", "sessionId", "sessionHistory", "sessions", "chatHistory",
  "turns", "streamingState", "cancellationState", "toolState",
  "executionState", "executionIdentity", "activeSession", "selectedModel",
  "effectiveModel", "modelState", "hostPrivateState", "privateSessionState",
  "authentication", "quota",
]);
const RISK_LEVELS = ["low", "medium", "high", "critical"] as const;

function failure(
  code: ControlPlaneErrorCode,
): Extract<ControlPlaneValidationResult, { readonly ok: false }> {
  return { ok: false, code };
}
function isRecord(value: unknown): value is ObjectValue {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function exactKeys(value: ObjectValue, keys: readonly string[]): boolean {
  return Object.keys(value).length === keys.length && keys.every((key) => Object.hasOwn(value, key));
}
function isId(value: unknown): value is string {
  return typeof value === "string" && ID.test(value);
}
function isDateTime(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/u.test(value)) return false;
  const normalized = value.includes(".") ? value : `${value.slice(0, -1)}.000Z`;
  const timestamp = Date.parse(normalized);
  return !Number.isNaN(timestamp) && new Date(timestamp).toISOString() === normalized;
}
function isText(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}
function isTextList(value: unknown): value is readonly string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string" && item.length > 0);
}
function isUniqueTextList(value: unknown): value is readonly string[] {
  return isTextList(value) && new Set(value).size === value.length;
}
function isRisk(value: unknown): value is (typeof RISK_LEVELS)[number] {
  return typeof value === "string" && (RISK_LEVELS as readonly string[]).includes(value);
}
function containsHostPrivateState(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(containsHostPrivateState);
  if (!isRecord(value)) return false;
  return Object.entries(value).some(([key, child]) => HOST_PRIVATE_KEYS.has(key) || containsHostPrivateState(child));
}
function validateEnvelope(value: unknown, schema: string, keys: readonly string[]): ControlPlaneValidationResult {
  if (containsHostPrivateState(value)) return failure("HOST_PRIVATE_STATE_REJECTED");
  if (!isRecord(value) || !exactKeys(value, keys) || value.schema !== schema) return failure("INVALID_CONTRACT");
  if (value.schemaVersion !== CONTROL_PLANE_SCHEMA_VERSION) return failure("VERSION_MISMATCH");
  return { ok: true };
}
function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  if (isRecord(value)) return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`).join(",")}}`;
  return JSON.stringify(value);
}

export function validateDomainCatalog(
  value: unknown,
): ControlPlaneValidationResult {
  const validation = validateEnvelope(
    value,
    "aro-domain-catalog",
    [
      "schema",
      "schemaVersion",
      "catalogId",
      "domains",
      "publishedAt",
    ],
  );
  if (!validation.ok) return validation;
  const catalog = value as DomainCatalogContract;
  return isId(catalog.catalogId) &&
    Array.isArray(catalog.domains) &&
    new Set(catalog.domains).size === catalog.domains.length &&
    catalog.domains.length === GOVERNED_DOMAINS.length &&
    GOVERNED_DOMAINS.every((domain) => catalog.domains.includes(domain)) &&
    isDateTime(catalog.publishedAt)
    ? { ok: true }
    : failure("INVALID_CONTRACT");
}

export function validateDependency(
  value: unknown,
): ControlPlaneValidationResult {
  const validation = validateEnvelope(
    value,
    "aro-dependency",
    [
      "schema",
      "schemaVersion",
      "dependencyId",
      "taskId",
      "dependsOnTaskId",
      "correlationId",
      "requiredCompletion",
    ],
  );
  if (!validation.ok) return validation;
  const dependency = value as DependencyContract;
  return isId(dependency.dependencyId) &&
    isId(dependency.taskId) &&
    isId(dependency.dependsOnTaskId) &&
    dependency.taskId !== dependency.dependsOnTaskId &&
    isId(dependency.correlationId) &&
    dependency.requiredCompletion === true
    ? { ok: true }
    : failure("INVALID_CONTRACT");
}

export function validateSpecialistPlan(
  value: unknown,
): ControlPlaneValidationResult {
  const validation = validateEnvelope(
    value,
    "aro-specialist-plan",
    [
      "schema",
      "schemaVersion",
      "planId",
      "taskId",
      "correlationId",
      "specialistId",
      "steps",
      "dependencyIds",
      "risk",
      "suggestedSkills",
      "plannedAt",
    ],
  );
  if (!validation.ok) return validation;
  const plan = value as SpecialistPlanContract;
  return isId(plan.planId) &&
    isId(plan.taskId) &&
    isId(plan.correlationId) &&
    isId(plan.specialistId) &&
    isUniqueTextList(plan.steps) &&
    isUniqueTextList(plan.dependencyIds) &&
    plan.dependencyIds.every(isId) &&
    isRisk(plan.risk) &&
    isUniqueTextList(plan.suggestedSkills) &&
    isDateTime(plan.plannedAt)
    ? { ok: true }
    : failure("INVALID_CONTRACT");
}

export function validateJudgeResult(
  value: unknown,
): ControlPlaneValidationResult {
  const validation = validateEnvelope(
    value,
    "aro-judge-result",
    [
      "schema",
      "schemaVersion",
      "judgeResultId",
      "taskId",
      "correlationId",
      "judgeKind",
      "judgeId",
      "outcome",
      "criticalFailure",
      "rubricScores",
      "reason",
      "judgedAt",
    ],
  );
  if (!validation.ok) return validation;
  const result = value as JudgeResultContract;
  const criteria = [
    "objective",
    "constraints",
    "verifiability",
    "completeness",
    "risk",
  ];
  const outcomeValid =
    result.judgeKind === "preflight"
      ? (OUTCOMES as readonly string[]).includes(result.outcome)
      : result.outcome === "APPROVED" ||
        result.outcome === "REJECTED" ||
        result.outcome === "REWORK_REQUIRED";
  const rubricScoresValid =
    Array.isArray(result.rubricScores) &&
    result.rubricScores.length === criteria.length &&
    result.rubricScores.every(
      (item) =>
        isRecord(item) &&
        exactKeys(item, ["criterion", "score"]) &&
        typeof item.criterion === "string" &&
        criteria.includes(item.criterion) &&
        Number.isInteger(item.score) &&
        typeof item.score === "number" &&
        item.score >= 0 &&
        item.score <= 4,
    ) &&
    new Set(
      result.rubricScores.map((item) =>
        isRecord(item) ? item.criterion : undefined,
      ),
    ).size === criteria.length;
  return isId(result.judgeResultId) &&
    isId(result.taskId) &&
    isId(result.correlationId) &&
    (result.judgeKind === "preflight" || result.judgeKind === "quality") &&
    isId(result.judgeId) &&
    outcomeValid &&
    typeof result.criticalFailure === "boolean" &&
    rubricScoresValid &&
    isText(result.reason) &&
    isDateTime(result.judgedAt)
    ? { ok: true }
    : failure("INVALID_CONTRACT");
}

export function validateCompletion(
  value: unknown,
): ControlPlaneValidationResult {
  const validation = validateEnvelope(
    value,
    "aro-completion",
    [
      "schema",
      "schemaVersion",
      "completionId",
      "requestId",
      "correlationId",
      "taskIds",
      "executionEvidenceIds",
      "qualityEvidenceIds",
      "judgeResultId",
      "synthesisRequired",
      "status",
      "completedAt",
    ],
  );
  if (!validation.ok) return validation;
  const completion = value as CompletionContract;
  if (
    !Array.isArray(completion.executionEvidenceIds) ||
    !Array.isArray(completion.qualityEvidenceIds)
  ) {
    return failure("INVALID_CONTRACT");
  }
  const accepted =
    completion.status === "accepted" &&
    completion.executionEvidenceIds.length > 0 &&
    completion.qualityEvidenceIds.length > 0;
  const rejected =
    completion.status === "rejected" &&
    completion.executionEvidenceIds.length === 0 &&
    completion.qualityEvidenceIds.length === 0;
  return isId(completion.completionId) &&
    isId(completion.requestId) &&
    isId(completion.correlationId) &&
    isUniqueTextList(completion.taskIds) &&
    completion.taskIds.length > 0 &&
    completion.taskIds.every(isId) &&
    isUniqueTextList(completion.executionEvidenceIds) &&
    completion.executionEvidenceIds.every(isId) &&
    isUniqueTextList(completion.qualityEvidenceIds) &&
    completion.qualityEvidenceIds.every(isId) &&
    isId(completion.judgeResultId) &&
    typeof completion.synthesisRequired === "boolean" &&
    (accepted || rejected) &&
    isDateTime(completion.completedAt)
    ? { ok: true }
    : failure("INVALID_CONTRACT");
}

export function validateContractGeneration(
  value: unknown,
): ControlPlaneValidationResult {
  if (
    isRecord(value) &&
    value.schemaVersion !== CONTROL_PLANE_SCHEMA_VERSION
  ) {
    return failure("VERSION_MISMATCH");
  }
  return value === null || !isRecord(value)
    ? failure("INVALID_CONTRACT")
    : { ok: true };
}

export function validateControlPlaneCodeCatalog(
  value: unknown,
): ControlPlaneValidationResult {
  const validation = validateEnvelope(
    value,
    "aro-control-plane-codes",
    [
      "schema",
      "schemaVersion",
      "errors",
      "recovery",
      "fallback",
      "correlation",
    ],
  );
  return validation.ok &&
    stableStringify(value) === stableStringify(CONTROL_PLANE_CODE_CATALOG)
    ? { ok: true }
    : validation.ok
      ? failure("INVALID_CONTRACT")
      : validation;
}

const PREFLIGHT_CONSUMER_TRANSITIONS_INTERNAL = [
  {
    outcome: "APPROVED",
    successor: "RouteApproved",
    recoveryCode: "CONTINUE_APPROVED_ROUTE",
    fallbackCode: "NO_FALLBACK",
  },
  {
    outcome: "REPLAN_REQUIRED",
    successor: "PlannerReview",
    recoveryCode: "RETURN_TO_PLANNER",
    fallbackCode: "LEAST_PRIVILEGED_REPLAN",
  },
  {
    outcome: "CLARIFICATION_REQUIRED",
    successor: "Clarification",
    recoveryCode: "RETURN_FOR_CLARIFICATION",
    fallbackCode: "FALLBACK_NOT_AUTHORIZED",
  },
  {
    outcome: "NO_RIGHT_FIT",
    successor: "FallbackReview",
    recoveryCode: "EVALUATE_SAFE_FALLBACK",
    fallbackCode: "REDUCED_SCOPE_FIT",
  },
  {
    outcome: "REJECTED",
    successor: "PlannerReview",
    recoveryCode: "RETURN_TO_PLANNER",
    fallbackCode: "LEAST_PRIVILEGED_REPLAN",
  },
] as const;

export const PREFLIGHT_CONSUMER_TRANSITIONS: readonly PreflightConsumerTransition[] =
  (["routing", "Judge", "recovery", "Synthesis"] as const).flatMap(
    (consumer) =>
      PREFLIGHT_CONSUMER_TRANSITIONS_INTERNAL.map((entry) => ({
        schema: "aro-preflight-consumer-transition" as const,
        schemaVersion: 1 as const,
        outcome: entry.outcome,
        consumer,
        predecessor: "PreflightResult" as const,
        successor:
          consumer === "Judge"
            ? ("JudgmentRecorded" as const)
            : consumer === "Synthesis" ||
                (consumer === "recovery" && entry.outcome === "APPROVED")
              ? ("NotApplicable" as const)
              : entry.successor,
        owner:
          consumer === "routing"
            ? ("Aro" as const)
            : consumer === "Judge"
              ? ("Judges" as const)
              : consumer === "recovery"
                ? ("Aro" as const)
                : ("Synthesis" as const),
        recoveryCode:
          consumer === "Judge" || consumer === "Synthesis"
            ? ("RECOVERY_NOT_AUTHORIZED" as const)
            : consumer === "recovery" && entry.outcome === "APPROVED"
              ? ("RECOVERY_NOT_AUTHORIZED" as const)
              : entry.recoveryCode,
        fallbackCode:
          consumer === "Judge" ||
          consumer === "Synthesis" ||
          (consumer === "recovery" && entry.outcome === "APPROVED")
            ? ("FALLBACK_NOT_AUTHORIZED" as const)
            : entry.fallbackCode,
        correlationCode: "CORRELATION_VALID" as const,
      })),
  );

export function validatePreflightConsumerTransition(
  value: unknown,
): ControlPlaneValidationResult {
  const validation = validateEnvelope(
    value,
    "aro-preflight-consumer-transition",
    [
      "schema",
      "schemaVersion",
      "outcome",
      "consumer",
      "predecessor",
      "successor",
      "owner",
      "recoveryCode",
      "fallbackCode",
      "correlationCode",
    ],
  );
  if (!validation.ok) return validation;
  const transition = value as PreflightConsumerTransition;
  const expected = PREFLIGHT_CONSUMER_TRANSITIONS.find(
    (item) =>
      item.consumer === transition.consumer &&
      item.outcome === transition.outcome,
  );
  return expected !== undefined &&
    stableStringify(expected) === stableStringify(transition)
    ? { ok: true }
    : failure("INVALID_CONTRACT");
}

export function validateOwnedTransition(
  value: unknown,
): ControlPlaneValidationResult {
  const validation = validateEnvelope(
    value,
    "aro-owned-transition",
    [
      "schema",
      "schemaVersion",
      "transitionId",
      "owner",
      "acceptedPredecessor",
      "successor",
      "runtime",
    ],
  );
  if (!validation.ok) return validation;
  const transition = value as OwnedTransitionContract;
  if (!isId(transition.transitionId)) {
    return failure("INVALID_CONTRACT");
  }
  const canonical = LIFECYCLE_OWNED_TRANSITIONS.find(
    (candidate) => candidate.transitionId === transition.transitionId,
  );
  return canonical !== undefined &&
    stableStringify(canonical) === stableStringify(transition)
    ? { ok: true }
    : failure("INVALID_CONTRACT");
}

