export const CONTROL_PLANE_SCHEMA_VERSION = 1 as const;
export const CONTROL_PLANE_OWNER = "Aro" as const;
export const DISPATCH_READY_APPROVAL_SCOPE = "prepare-route-to-dispatch-ready";

export const GOVERNED_DOMAINS = [
  "Product",
  "Experience",
  "Architecture",
  "Code",
  "Infrastructure",
  "Data",
  "AI",
  "Security",
  "Research",
  "Content",
  "Coordination",
] as const;

export type Domain = (typeof GOVERNED_DOMAINS)[number];

export const ROUTE_STATES = [
  "Prepared",
  "Proposed",
  "Approved",
  "DispatchReady",
] as const;
export type RouteState = (typeof ROUTE_STATES)[number];

export const OUTCOMES = [
  "APPROVED",
  "REPLAN_REQUIRED",
  "CLARIFICATION_REQUIRED",
  "NO_RIGHT_FIT",
  "REJECTED",
] as const;
export type ControlPlaneOutcome = (typeof OUTCOMES)[number];

export interface RequestContract {
  readonly schema: "aro-request";
  readonly schemaVersion: 1;
  readonly requestId: string;
  readonly correlationId: string;
  readonly intent: string;
  readonly expectedOutput: string;
  readonly constraints: readonly string[];
  readonly submittedAt: string;
}

export interface TaskContract {
  readonly schema: "aro-task";
  readonly schemaVersion: 1;
  readonly taskId: string;
  readonly requestId: string;
  readonly correlationId: string;
  readonly domain: Domain;
  readonly objective: string;
  readonly expectedOutput: string;
  readonly constraints: readonly string[];
  readonly dependencies: readonly string[];
  readonly risk: "low" | "medium" | "high" | "critical";
  readonly suggestedSkills: readonly string[];
}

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

export interface RouteCandidate {
  readonly routeId: string;
  readonly domain: Domain;
  readonly specialistId: string;
}

export interface RouteContract {
  readonly schema: "aro-route";
  readonly schemaVersion: 1;
  readonly routeId: string;
  readonly taskId: string;
  readonly correlationId: string;
  readonly state: RouteState;
  readonly domain: Domain;
  readonly specialistId: string;
  readonly approvalId: string | null;
  readonly reason: string;
}

export interface ApprovalContract {
  readonly schema: "aro-approval";
  readonly schemaVersion: 1;
  readonly approvalId: string;
  readonly routeId: string;
  readonly taskId: string;
  readonly correlationId: string;
  readonly status: "granted";
  readonly scope: typeof DISPATCH_READY_APPROVAL_SCOPE;
  readonly approvedBy: string;
  readonly approvedAt: string;
}

export interface EvidenceContract {
  readonly schema: "aro-control-plane-evidence";
  readonly schemaVersion: 1;
  readonly evidenceId: string;
  readonly requestId: string;
  readonly taskId: string;
  readonly correlationId: string;
  readonly kind: "routing" | "approval" | "execution" | "quality";
  readonly authority: "aro" | "external-authoritative";
  readonly summary: string;
  readonly observedAt: string;
}

export interface OutcomeContract {
  readonly schema: "aro-control-plane-outcome";
  readonly schemaVersion: 1;
  readonly outcomeId: string;
  readonly taskId: string;
  readonly correlationId: string;
  readonly outcome: ControlPlaneOutcome;
  readonly reason: string;
  readonly observedAt: string;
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

export const PHASE2_OWNED_TRANSITIONS = [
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

export const LIFECYCLE_TRANSITIONS = [
  { predecessor: null, successor: "Prepared" },
  { predecessor: "Prepared", successor: "Proposed" },
  { predecessor: "Proposed", successor: "Approved", requiresApproval: true },
  { predecessor: "Approved", successor: "DispatchReady" },
] as const;

export type ControlPlaneErrorCode =
  (typeof CONTROL_PLANE_ERROR_CODES)[number];

export type ControlPlaneValidationResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly code: ControlPlaneErrorCode };

export interface LifecycleEvent {
  readonly schema: "aro-lifecycle-event";
  readonly schemaVersion: 1;
  readonly owner: TransitionOwner;
  readonly entity: "request" | "task";
  readonly requestId: string;
  readonly taskId: string | null;
  readonly routeId: string | null;
  readonly correlationId: string;
  readonly eventId: string;
  readonly idempotencyKey: string;
  readonly occurredAt: string;
  readonly predecessorState: RouteState | null;
  readonly successorState: RouteState;
  readonly approval: ApprovalContract | null;
}

export interface LifecycleState {
  readonly schema: "aro-lifecycle-state";
  readonly schemaVersion: 1;
  readonly owner: "Aro";
  readonly entity: "request" | "task";
  readonly requestId: string;
  readonly taskId: string | null;
  readonly routeId: string | null;
  readonly correlationId: string;
  readonly state: RouteState;
  readonly history: readonly LifecycleEvent[];
}

export type LifecycleReductionResult =
  | {
      readonly ok: true;
      readonly state: LifecycleState;
      readonly duplicate: boolean;
    }
  | { readonly ok: false; readonly code: ControlPlaneErrorCode };

export interface DispatchReadyDryRunInput {
  readonly request: RequestContract;
  readonly task: TaskContract;
  readonly candidates: readonly RouteCandidate[];
  readonly approval: ApprovalContract;
}

export type DispatchReadyDryRunResult =
  | {
      readonly ok: true;
      readonly boundary: "dispatch-ready";
      readonly disposition: "approved" | "planning";
      readonly outcome: OutcomeContract;
      readonly route: RouteContract | null;
      readonly evidence: readonly EvidenceContract[];
      readonly lifecycle: LifecycleState | null;
      readonly externalEffects: readonly [];
    }
  | { readonly ok: false; readonly code: ControlPlaneErrorCode };

type ObjectValue = Record<string, unknown>;

const ID = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)+$/;
const DATE_TIME =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/;
const HOST_PRIVATE_KEYS = new Set([
  "session",
  "sessionId",
  "sessionHistory",
  "sessions",
  "chatHistory",
  "turns",
  "streamingState",
  "cancellationState",
  "toolState",
  "executionState",
  "executionIdentity",
  "activeSession",
  "selectedModel",
  "effectiveModel",
  "modelState",
  "hostPrivateState",
  "privateSessionState",
  "authentication",
  "quota",
]);

function failure(
  code: ControlPlaneErrorCode,
): { readonly ok: false; readonly code: ControlPlaneErrorCode } {
  return { ok: false, code };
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

function isId(value: unknown): value is string {
  return typeof value === "string" && ID.test(value);
}

function isDateTime(value: unknown): value is string {
  return (
    typeof value === "string" &&
    DATE_TIME.test(value) &&
    !Number.isNaN(Date.parse(value))
  );
}

function isText(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

function isTextList(value: unknown): value is readonly string[] {
  return (
    Array.isArray(value) &&
    value.every((item) => typeof item === "string" && item.length > 0)
  );
}

const RISK_LEVELS = ["low", "medium", "high", "critical"] as const;

function isRisk(
  value: unknown,
): value is (typeof RISK_LEVELS)[number] {
  return (
    typeof value === "string" &&
    (RISK_LEVELS as readonly string[]).includes(value)
  );
}

function isUniqueTextList(value: unknown): value is readonly string[] {
  return isTextList(value) && new Set(value).size === value.length;
}

function isDomain(value: unknown): value is Domain {
  return (
    typeof value === "string" &&
    (GOVERNED_DOMAINS as readonly string[]).includes(value)
  );
}

function isRouteState(value: unknown): value is RouteState {
  return (
    typeof value === "string" &&
    (ROUTE_STATES as readonly string[]).includes(value)
  );
}

function containsHostPrivateState(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(containsHostPrivateState);
  if (!isRecord(value)) return false;
  return Object.entries(value).some(
    ([key, child]) =>
      HOST_PRIVATE_KEYS.has(key) || containsHostPrivateState(child),
  );
}

function validateEnvelope(
  value: unknown,
  schema: string,
  keys: readonly string[],
): ControlPlaneValidationResult {
  if (containsHostPrivateState(value)) {
    return failure("HOST_PRIVATE_STATE_REJECTED");
  }
  if (!isRecord(value) || !exactKeys(value, keys) || value.schema !== schema) {
    return failure("INVALID_CONTRACT");
  }
  if (value.schemaVersion !== CONTROL_PLANE_SCHEMA_VERSION) {
    return failure("VERSION_MISMATCH");
  }
  return { ok: true };
}

export function validateRequest(value: unknown): ControlPlaneValidationResult {
  const validation = validateEnvelope(
    value,
    "aro-request",
    [
      "schema",
      "schemaVersion",
      "requestId",
      "correlationId",
      "intent",
      "expectedOutput",
      "constraints",
      "submittedAt",
    ],
  );
  if (!validation.ok) return validation;
  const request = value as RequestContract;
  return isId(request.requestId) &&
    isId(request.correlationId) &&
    isText(request.intent) &&
    isText(request.expectedOutput) &&
    isTextList(request.constraints) &&
    isDateTime(request.submittedAt)
    ? { ok: true }
    : failure("INVALID_CONTRACT");
}

export function validateTask(value: unknown): ControlPlaneValidationResult {
  const validation = validateEnvelope(
    value,
    "aro-task",
    [
      "schema",
      "schemaVersion",
      "taskId",
      "requestId",
      "correlationId",
      "domain",
      "objective",
      "expectedOutput",
      "constraints",
      "dependencies",
      "risk",
      "suggestedSkills",
    ],
  );
  if (!validation.ok) return validation;
  const task = value as TaskContract;
  return isId(task.taskId) &&
    isId(task.requestId) &&
    isId(task.correlationId) &&
    isDomain(task.domain) &&
    isText(task.objective) &&
    isText(task.expectedOutput) &&
    isTextList(task.constraints) &&
    isUniqueTextList(task.dependencies) &&
    task.dependencies.every(isId) &&
    !task.dependencies.includes(task.taskId) &&
    isRisk(task.risk) &&
    isUniqueTextList(task.suggestedSkills)
    ? { ok: true }
    : failure("INVALID_CONTRACT");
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

export function validateRoute(value: unknown): ControlPlaneValidationResult {
  const validation = validateEnvelope(
    value,
    "aro-route",
    [
      "schema",
      "schemaVersion",
      "routeId",
      "taskId",
      "correlationId",
      "state",
      "domain",
      "specialistId",
      "approvalId",
      "reason",
    ],
  );
  if (!validation.ok) return validation;
  const route = value as RouteContract;
  if (
    !isId(route.routeId) ||
    !isId(route.taskId) ||
    !isId(route.correlationId) ||
    !isRouteState(route.state) ||
    !isDomain(route.domain) ||
    !isId(route.specialistId) ||
    (route.approvalId !== null && !isId(route.approvalId)) ||
    !isText(route.reason)
  ) {
    return failure("INVALID_CONTRACT");
  }
  const approvalRequired =
    route.state === "Approved" || route.state === "DispatchReady";
  return approvalRequired === (route.approvalId !== null)
    ? { ok: true }
    : failure("INVALID_CONTRACT");
}

export function validateApproval(value: unknown): ControlPlaneValidationResult {
  const validation = validateEnvelope(
    value,
    "aro-approval",
    [
      "schema",
      "schemaVersion",
      "approvalId",
      "routeId",
      "taskId",
      "correlationId",
      "status",
      "scope",
      "approvedBy",
      "approvedAt",
    ],
  );
  if (!validation.ok) return validation;
  const approval = value as ApprovalContract;
  return isId(approval.approvalId) &&
    isId(approval.routeId) &&
    isId(approval.taskId) &&
    isId(approval.correlationId) &&
    approval.status === "granted" &&
    approval.scope === DISPATCH_READY_APPROVAL_SCOPE &&
    isText(approval.approvedBy) &&
    isDateTime(approval.approvedAt)
    ? { ok: true }
    : failure("INVALID_CONTRACT");
}

export function validateEvidence(value: unknown): ControlPlaneValidationResult {
  const validation = validateEnvelope(
    value,
    "aro-control-plane-evidence",
    [
      "schema",
      "schemaVersion",
      "evidenceId",
      "requestId",
      "taskId",
      "correlationId",
      "kind",
      "authority",
      "summary",
      "observedAt",
    ],
  );
  if (!validation.ok) return validation;
  const evidence = value as EvidenceContract;
  if (
    !isId(evidence.evidenceId) ||
    !isId(evidence.requestId) ||
    !isId(evidence.taskId) ||
    !isId(evidence.correlationId) ||
    !isText(evidence.summary) ||
    !isDateTime(evidence.observedAt)
  ) {
    return failure("INVALID_CONTRACT");
  }
  const kindValid = [
    "routing",
    "approval",
    "execution",
    "quality",
  ].includes(evidence.kind);
  const authorityValid =
    evidence.authority === "aro" ||
    evidence.authority === "external-authoritative";
  if (!kindValid || !authorityValid) return failure("INVALID_CONTRACT");
  if (
    (evidence.kind === "execution" || evidence.kind === "quality") &&
    evidence.authority !== "external-authoritative"
  ) {
    return failure("UNAUTHORIZED_OWNER");
  }
  if (
    (evidence.kind === "routing" || evidence.kind === "approval") &&
    evidence.authority !== "aro"
  ) {
    return failure("UNAUTHORIZED_OWNER");
  }
  return { ok: true };
}

export function validateOutcome(value: unknown): ControlPlaneValidationResult {
  const validation = validateEnvelope(
    value,
    "aro-control-plane-outcome",
    [
      "schema",
      "schemaVersion",
      "outcomeId",
      "taskId",
      "correlationId",
      "outcome",
      "reason",
      "observedAt",
    ],
  );
  if (!validation.ok) return validation;
  const outcome = value as OutcomeContract;
  return isId(outcome.outcomeId) &&
    isId(outcome.taskId) &&
    isId(outcome.correlationId) &&
    (OUTCOMES as readonly string[]).includes(outcome.outcome) &&
    isText(outcome.reason) &&
    isDateTime(outcome.observedAt)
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
  const canonical = PHASE2_OWNED_TRANSITIONS.find(
    (candidate) => candidate.transitionId === transition.transitionId,
  );
  return canonical !== undefined &&
    stableStringify(canonical) === stableStringify(transition)
    ? { ok: true }
    : failure("INVALID_CONTRACT");
}

function validateCandidate(value: unknown): value is RouteCandidate {
  return (
    isRecord(value) &&
    exactKeys(value, ["routeId", "domain", "specialistId"]) &&
    isId(value.routeId) &&
    isDomain(value.domain) &&
    isId(value.specialistId)
  );
}

function validateApprovalFor(
  approval: unknown,
  route: RouteCandidate,
  task: TaskContract,
): ControlPlaneValidationResult {
  const validation = validateApproval(approval);
  if (!validation.ok) return failure("MISSING_OR_INVALID_APPROVAL");
  const contract = approval as ApprovalContract;
  if (contract.correlationId !== task.correlationId) {
    return failure("CORRELATION_MISMATCH");
  }
  if (
    contract.routeId !== route.routeId ||
    contract.taskId !== task.taskId ||
    contract.scope !== DISPATCH_READY_APPROVAL_SCOPE
  ) {
    return failure("MISSING_OR_INVALID_APPROVAL");
  }
  return { ok: true };
}

function validateLifecycleEvent(value: unknown): ControlPlaneValidationResult {
  const validation = validateEnvelope(
    value,
    "aro-lifecycle-event",
    [
      "schema",
      "schemaVersion",
      "owner",
      "entity",
      "requestId",
      "taskId",
      "routeId",
      "correlationId",
      "eventId",
      "idempotencyKey",
      "occurredAt",
      "predecessorState",
      "successorState",
      "approval",
    ],
  );
  if (!validation.ok) return validation;
  const event = value as LifecycleEvent;
  if (
    !["request", "task"].includes(event.entity) ||
    !isId(event.requestId) ||
    (event.entity === "request"
      ? event.taskId !== null
      : !isId(event.taskId)) ||
    (event.routeId !== null && !isId(event.routeId)) ||
    !isId(event.correlationId) ||
    !isId(event.eventId) ||
    !isId(event.idempotencyKey) ||
    !isDateTime(event.occurredAt) ||
    (event.predecessorState !== null &&
      typeof event.predecessorState !== "string") ||
    typeof event.successorState !== "string"
  ) {
    return failure("INVALID_CONTRACT");
  }
  const transition = LIFECYCLE_TRANSITIONS.find(
    (candidate) =>
      candidate.predecessor === event.predecessorState &&
      candidate.successor === event.successorState,
  );
  if (transition === undefined) return failure("INVALID_PREDECESSOR");
  const ownedTransition = PHASE2_OWNED_TRANSITIONS.find(
    (candidate) =>
      candidate.runtime === "dispatch-ready-only" &&
      candidate.acceptedPredecessor === event.predecessorState &&
      candidate.successor === event.successorState,
  );
  if (ownedTransition === undefined || ownedTransition.owner !== event.owner) {
    return failure("UNAUTHORIZED_OWNER");
  }
  if (
    (event.successorState === "Prepared") !== (event.routeId === null)
  ) {
    return failure("IDENTITY_MISMATCH");
  }
  if (
    "requiresApproval" in transition &&
    transition.requiresApproval &&
    event.approval === null
  ) {
    return failure("MISSING_OR_INVALID_APPROVAL");
  }
  if (
    event.approval !== null &&
    (!("requiresApproval" in transition) || !transition.requiresApproval)
  ) {
    return failure("MISSING_OR_INVALID_APPROVAL");
  }
  if (
    event.approval !== null &&
    validateApproval(event.approval).ok === false
  ) {
    return failure("MISSING_OR_INVALID_APPROVAL");
  }
  if (
    event.approval !== null &&
    (event.entity !== "task" ||
      event.approval.taskId !== event.taskId ||
      event.approval.correlationId !== event.correlationId ||
      event.approval.routeId !== event.routeId)
  ) {
    return failure("MISSING_OR_INVALID_APPROVAL");
  }
  return { ok: true };
}

export function reduceLifecycleState(
  state: LifecycleState | null,
  value: unknown,
): LifecycleReductionResult {
  const validation = validateLifecycleEvent(value);
  if (!validation.ok) return validation;
  const event = value as LifecycleEvent;
  if (state !== null) {
    const duplicateById = state.history.find(
      (candidate) => candidate.eventId === event.eventId,
    );
    const duplicateByKey = state.history.find(
      (candidate) => candidate.idempotencyKey === event.idempotencyKey,
    );
    if (
      duplicateById === event ||
      (duplicateById !== undefined &&
        stableStringify(duplicateById) === stableStringify(event) &&
        duplicateByKey === duplicateById)
    ) {
      return { ok: true, state, duplicate: true };
    }
    if (duplicateById !== undefined || duplicateByKey !== undefined) {
      return failure("DUPLICATE_ID");
    }
    if (
      state.entity !== event.entity ||
      state.requestId !== event.requestId ||
      state.taskId !== event.taskId ||
      (state.routeId !== null && state.routeId !== event.routeId)
    ) {
      return failure("IDENTITY_MISMATCH");
    }
    if (state.correlationId !== event.correlationId) {
      return failure("CORRELATION_MISMATCH");
    }
    if (state.state !== event.predecessorState) {
      return failure("INVALID_PREDECESSOR");
    }
  } else if (
    event.predecessorState !== null ||
    event.successorState !== "Prepared"
  ) {
    return failure("INVALID_PREDECESSOR");
  }
  const next: LifecycleState = {
    schema: "aro-lifecycle-state",
    schemaVersion: 1,
    owner: "Aro",
    entity: event.entity,
    requestId: event.requestId,
    taskId: event.taskId,
    routeId: event.routeId,
    correlationId: event.correlationId,
    state: event.successorState,
    history: [...(state?.history ?? []), structuredClone(event)],
  };
  deepFreeze(next);
  return { ok: true, state: next, duplicate: false };
}

function event(
  task: TaskContract,
  index: number,
  predecessorState: RouteState | null,
  successorState: RouteState,
  approval: ApprovalContract | null,
  routeId: string | null,
  occurredAt: string,
): LifecycleEvent {
  return {
    schema: "aro-lifecycle-event",
    schemaVersion: 1,
    owner:
      PHASE2_OWNED_TRANSITIONS.find(
        (candidate) =>
          candidate.runtime === "dispatch-ready-only" &&
          candidate.acceptedPredecessor === predecessorState &&
          candidate.successor === successorState,
      )?.owner ?? "Aro",
    entity: "task",
    requestId: task.requestId,
    taskId: task.taskId,
    routeId,
    correlationId: task.correlationId,
    eventId: `lifecycle-${task.taskId}-${String(index).padStart(2, "0")}`,
    idempotencyKey: `transition-${task.taskId}-${String(index).padStart(2, "0")}`,
    occurredAt,
    predecessorState,
    successorState,
    approval,
  };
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

function deepFreeze(value: unknown): void {
  if (typeof value !== "object" || value === null || Object.isFrozen(value)) {
    return;
  }
  for (const child of Object.values(value)) deepFreeze(child);
  Object.freeze(value);
}

export function runDispatchReadyDryRun(
  value: unknown,
): DispatchReadyDryRunResult {
  if (
    !isRecord(value) ||
    containsHostPrivateState(value) ||
    !exactKeys(value, ["request", "task", "candidates", "approval"]) ||
    !Array.isArray(value.candidates) ||
    !value.candidates.every(validateCandidate)
  ) {
    return failure(
      containsHostPrivateState(value)
        ? "HOST_PRIVATE_STATE_REJECTED"
        : "INVALID_CONTRACT",
    );
  }
  if (!validateRequest(value.request).ok || !validateTask(value.task).ok) {
    return failure("INVALID_CONTRACT");
  }
  const request = value.request as RequestContract;
  const task = value.task as TaskContract;
  if (task.requestId !== request.requestId) return failure("IDENTITY_MISMATCH");
  if (task.correlationId !== request.correlationId) {
    return failure("CORRELATION_MISMATCH");
  }

  const candidateIds = new Set<string>();
  for (const candidate of value.candidates) {
    if (candidateIds.has(candidate.routeId)) return failure("DUPLICATE_ID");
    candidateIds.add(candidate.routeId);
  }
  const eligible = value.candidates.filter(
    (candidate) => candidate.domain === task.domain,
  );
  const routeCount = eligible.length;
  if (routeCount !== 1) {
    const outcome: OutcomeContract = {
      schema: "aro-control-plane-outcome",
      schemaVersion: 1,
      outcomeId: `outcome-${task.taskId}-planning`,
      taskId: task.taskId,
      correlationId: task.correlationId,
      outcome:
        routeCount === 0 ? "NO_RIGHT_FIT" : "CLARIFICATION_REQUIRED",
      reason:
        routeCount === 0
          ? "No candidate exactly matches the task domain."
          : "Multiple candidates match the task domain; route selection is ambiguous.",
      observedAt: request.submittedAt,
    };
    const validation = validateOutcome(outcome);
    if (!validation.ok) return validation;
    return {
      ok: true,
      boundary: "dispatch-ready",
      disposition: "planning",
      outcome,
      route: null,
      evidence: [],
      lifecycle: null,
      externalEffects: [],
    };
  }

  const routeCandidate = eligible[0]!;
  const approvalValidation = validateApprovalFor(
    value.approval,
    routeCandidate,
    task,
  );
  if (!approvalValidation.ok) return approvalValidation;
  const approval = value.approval as ApprovalContract;

  let lifecycle: LifecycleState | null = null;
  const transitions = [
    event(task, 0, null, "Prepared", null, null, request.submittedAt),
    event(
      task,
      1,
      "Prepared",
      "Proposed",
      null,
      routeCandidate.routeId,
      request.submittedAt,
    ),
    event(
      task,
      2,
      "Proposed",
      "Approved",
      approval,
      routeCandidate.routeId,
      approval.approvedAt,
    ),
    event(
      task,
      3,
      "Approved",
      "DispatchReady",
      null,
      routeCandidate.routeId,
      approval.approvedAt,
    ),
  ] as const;
  for (const transition of transitions) {
    const reduced = reduceLifecycleState(lifecycle, transition);
    if (!reduced.ok) return reduced;
    lifecycle = reduced.state;
  }

  const route: RouteContract = {
    schema: "aro-route",
    schemaVersion: 1,
    routeId: routeCandidate.routeId,
    taskId: task.taskId,
    correlationId: task.correlationId,
    state: "DispatchReady",
    domain: routeCandidate.domain,
    specialistId: routeCandidate.specialistId,
    approvalId: approval.approvalId,
    reason: "Exactly one candidate matches the task domain.",
  };
  const evidence: readonly EvidenceContract[] = [
    {
      schema: "aro-control-plane-evidence",
      schemaVersion: 1,
      evidenceId: `evidence-${task.taskId}-routing`,
      requestId: task.requestId,
      taskId: task.taskId,
      correlationId: task.correlationId,
      kind: "routing",
      authority: "aro",
      summary: "One exact-domain route reached the dispatch-ready boundary.",
      observedAt: request.submittedAt,
    },
    {
      schema: "aro-control-plane-evidence",
      schemaVersion: 1,
      evidenceId: `evidence-${task.taskId}-approval`,
      requestId: task.requestId,
      taskId: task.taskId,
      correlationId: task.correlationId,
      kind: "approval",
      authority: "aro",
      summary: "Exact route, task, and correlation approval bound dispatch readiness.",
      observedAt: approval.approvedAt,
    },
  ];
  for (const item of evidence) {
    const validation = validateEvidence(item);
    if (!validation.ok) return validation;
  }
  if (!validateRoute(route).ok) return failure("INVALID_CONTRACT");
  const outcome: OutcomeContract = {
    schema: "aro-control-plane-outcome",
    schemaVersion: 1,
    outcomeId: `outcome-${task.taskId}-approved`,
    taskId: task.taskId,
    correlationId: task.correlationId,
    outcome: "APPROVED",
    reason: "Preparation and routing stopped at dispatch-ready.",
    observedAt: request.submittedAt,
  };
  const outcomeValidation = validateOutcome(outcome);
  if (!outcomeValidation.ok) return outcomeValidation;
  return {
    ok: true,
    boundary: "dispatch-ready",
    disposition: "approved",
    outcome,
    route,
    evidence,
    lifecycle,
    externalEffects: [],
  };
}
