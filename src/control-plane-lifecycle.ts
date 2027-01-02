import {
  calculateRoutingPlan,
  validateRoutingCandidate,
  type RecoveryRequest,
  type RoutingCandidate,
  type RecoverySignal,
  type RoutingPlan,
  type SpecialistPlan,
  type RoutingTask,
  type RoleBaseline,
} from "./routing-planner";

export const CONTROL_PLANE_SCHEMA_VERSION = 1 as const;
export const DISPATCH_READY_APPROVAL_SCOPE = "prepare-route-to-dispatch-ready";
export const SUPPORTED_VSCODE_VERSION = "1.151.1" as const;
export const PHASE13_OPERATION_LIMITS = Object.freeze({
  timeoutMs: 1_000,
  maxConcurrency: 1,
  maxQueue: 4,
  maxCostUnits: 0,
  maxQuotaUnits: 0,
  maxRetries: 0,
});

export type OperationalHardeningErrorCode =
  | "HOST_VERSION_UNSUPPORTED"
  | "DEGRADED_MODE"
  | "QUEUE_FULL"
  | "OPERATION_TIMEOUT"
  | "OPERATION_FAILED";

export type OperationalHardeningResult<T> =
  | { readonly ok: true; readonly value: T }
  | {
      readonly ok: false;
      readonly code: OperationalHardeningErrorCode;
      readonly retryCount: 0;
      readonly costUnits: 0;
      readonly quotaUnits: 0;
    };

export interface OperationalHardeningLimits {
  readonly timeoutMs: number;
  readonly maxConcurrency: number;
  readonly maxQueue: number;
  readonly maxCostUnits: 0;
  readonly maxQuotaUnits: 0;
  readonly maxRetries: 0;
}

interface QueuedOperation {
  readonly operation: (signal: AbortSignal) => unknown | PromiseLike<unknown>;
  readonly resolve: (value: OperationalHardeningResult<unknown>) => void;
}

export function validateSupportedHostVersion(
  observedVersion: string,
):
  | { readonly ok: true }
  | { readonly ok: false; readonly code: "HOST_VERSION_UNSUPPORTED" } {
  return observedVersion === SUPPORTED_VSCODE_VERSION
    ? { ok: true }
    : { ok: false, code: "HOST_VERSION_UNSUPPORTED" };
}

function hardeningFailure(
  code: OperationalHardeningErrorCode,
): Extract<
  OperationalHardeningResult<never>,
  { readonly ok: false }
> {
  return {
    ok: false,
    code,
    retryCount: 0,
    costUnits: 0,
    quotaUnits: 0,
  };
}

export class OperationalHardeningGate {
  private active = 0;
  private degraded = false;
  private readonly queue: QueuedOperation[] = [];

  public constructor(
    private readonly observedHostVersion: string,
    private readonly limits: OperationalHardeningLimits =
      PHASE13_OPERATION_LIMITS,
  ) {
    if (
      !Number.isInteger(limits.timeoutMs) ||
      limits.timeoutMs < 1 ||
      limits.timeoutMs > PHASE13_OPERATION_LIMITS.timeoutMs ||
      !Number.isInteger(limits.maxConcurrency) ||
      limits.maxConcurrency < 1 ||
      limits.maxConcurrency > PHASE13_OPERATION_LIMITS.maxConcurrency ||
      !Number.isInteger(limits.maxQueue) ||
      limits.maxQueue < 1 ||
      limits.maxQueue > PHASE13_OPERATION_LIMITS.maxQueue ||
      limits.maxCostUnits !== 0 ||
      limits.maxQuotaUnits !== 0 ||
      limits.maxRetries !== 0
    ) {
      throw new Error("Operational limits exceed the Phase 13 safety ceiling");
    }
  }

  public execute<T>(
    operation: (signal: AbortSignal) => T | PromiseLike<T>,
  ): Promise<OperationalHardeningResult<T>> {
    if (!validateSupportedHostVersion(this.observedHostVersion).ok) {
      return Promise.resolve(
        hardeningFailure("HOST_VERSION_UNSUPPORTED"),
      );
    }
    if (this.degraded) {
      return Promise.resolve(hardeningFailure("DEGRADED_MODE"));
    }
    if (
      this.active >= this.limits.maxConcurrency &&
      this.queue.length >= this.limits.maxQueue
    ) {
      return Promise.resolve(hardeningFailure("QUEUE_FULL"));
    }

    return new Promise<OperationalHardeningResult<T>>((resolve) => {
      this.queue.push({
        operation,
        resolve: (value) =>
          resolve(value as OperationalHardeningResult<T>),
      });
      this.pump();
    });
  }

  public mode(): "active" | "degraded" {
    return this.degraded ? "degraded" : "active";
  }

  private pump(): void {
    while (
      !this.degraded &&
      this.active < this.limits.maxConcurrency &&
      this.queue.length > 0
    ) {
      const next = this.queue.shift();
      if (next === undefined) return;
      this.active += 1;
      void this.run(next);
    }
  }

  private async run(item: QueuedOperation): Promise<void> {
    const controller = new AbortController();
    let releaseAfterFailure = false;
    let operationPromise: Promise<unknown>;
    const startedAt = Date.now();
    let timedOut = false;
    let resolveTimeout:
      | ((value: { readonly kind: "timeout" }) => void)
      | undefined;
    const timeoutOutcome =
      new Promise<{ readonly kind: "timeout" }>((resolve) => {
        resolveTimeout = resolve;
      });
    const timeout = setTimeout(() => {
      timedOut = true;
      resolveTimeout?.({ kind: "timeout" });
      controller.abort();
    }, this.limits.timeoutMs);
    try {
      operationPromise = Promise.resolve(item.operation(controller.signal));
    } catch {
      clearTimeout(timeout);
      this.degraded = true;
      this.active -= 1;
      item.resolve(hardeningFailure("OPERATION_FAILED"));
      for (const queued of this.queue.splice(0)) {
        queued.resolve(hardeningFailure("DEGRADED_MODE"));
      }
      this.pump();
      return;
    }

    const elapsedAfterStart = Date.now() - startedAt;
    if (timedOut || elapsedAfterStart >= this.limits.timeoutMs) {
      clearTimeout(timeout);
      this.degraded = true;
      releaseAfterFailure = true;
      controller.abort();
      item.resolve(hardeningFailure("OPERATION_TIMEOUT"));
      for (const queued of this.queue.splice(0)) {
        queued.resolve(hardeningFailure("DEGRADED_MODE"));
      }
      void operationPromise.then(
        () => this.releaseAfterTimeout(),
        () => this.releaseAfterTimeout(),
      );
      return;
    }

    const settled = operationPromise.then(
      (value) => ({ kind: "success" as const, value }),
      () => ({ kind: "failed" as const }),
    );
    const timed = await Promise.race([
      settled,
      timeoutOutcome,
    ]);
    clearTimeout(timeout);

    if (timed.kind === "timeout") {
      this.degraded = true;
      releaseAfterFailure = true;
      controller.abort();
      item.resolve(hardeningFailure("OPERATION_TIMEOUT"));
      for (const queued of this.queue.splice(0)) {
        queued.resolve(hardeningFailure("DEGRADED_MODE"));
      }
      void operationPromise.then(
        () => this.releaseAfterTimeout(),
        () => this.releaseAfterTimeout(),
      );
    } else if (timed.kind === "failed") {
      this.degraded = true;
      item.resolve(hardeningFailure("OPERATION_FAILED"));
      for (const queued of this.queue.splice(0)) {
        queued.resolve(hardeningFailure("DEGRADED_MODE"));
      }
    } else {
      item.resolve({ ok: true, value: timed.value });
    }
    if (!releaseAfterFailure) {
      this.active -= 1;
      this.pump();
    }
  }

  private releaseAfterTimeout(): void {
    this.active -= 1;
  }
}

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

export interface RouteCandidate {
  readonly routeId: string;
  readonly domain: Domain;
  readonly specialistId: string;
  readonly role?: RoleBaseline;
  readonly fallback?: boolean;
  readonly externalEffect?: boolean;
  readonly skills?: readonly string[];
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

export type ControlPlaneErrorCode =
  | "INVALID_CONTRACT"
  | "VERSION_MISMATCH"
  | "UNAUTHORIZED_OWNER"
  | "HOST_PRIVATE_STATE_REJECTED"
  | "IDENTITY_MISMATCH"
  | "CORRELATION_MISMATCH"
  | "INVALID_PREDECESSOR"
  | "MISSING_OR_INVALID_APPROVAL"
  | "DUPLICATE_ID";

type RuntimeTransitionOwner = "Aro" | "Human";

export const LIFECYCLE_TRANSITIONS = [
  { predecessor: null, successor: "Prepared" },
  { predecessor: "Prepared", successor: "Proposed" },
  { predecessor: "Proposed", successor: "Approved", requiresApproval: true },
  { predecessor: "Approved", successor: "DispatchReady" },
] as const;

export type ControlPlaneValidationResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly code: ControlPlaneErrorCode };

export interface LifecycleEvent {
  readonly schema: "aro-lifecycle-event";
  readonly schemaVersion: 1;
  readonly owner: RuntimeTransitionOwner;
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
  readonly routing?: {
    readonly tasks?: readonly RoutingTask[];
    readonly plans?: readonly SpecialistPlan[];
    readonly recoveries?: readonly RecoveryRequest[];
    readonly maxAttempts?: number;
  };
}

export type DispatchReadyDryRunResult =
  | {
      readonly ok: true;
      readonly boundary: "dispatch-ready";
      readonly disposition: "approved" | "planning";
      readonly outcome: OutcomeContract;
      readonly recoverySignal: RecoverySignal | null;
      readonly route: RouteContract | null;
      readonly evidence: readonly EvidenceContract[];
      readonly lifecycle: LifecycleState | null;
      readonly routing: RoutingPlan;
      readonly externalEffects: readonly [];
    }
  | { readonly ok: false; readonly code: ControlPlaneErrorCode };

type ObjectValue = Record<string, unknown>;

const ID = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)+$/;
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

export function isDateTime(value: unknown): value is string {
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

function ownerForRuntimeTransition(
  predecessor: RouteState | null,
  successor: RouteState,
): RuntimeTransitionOwner | null {
  if (predecessor === null && successor === "Prepared") return "Aro";
  if (predecessor === "Prepared" && successor === "Proposed") return "Aro";
  if (predecessor === "Proposed" && successor === "Approved") return "Human";
  if (predecessor === "Approved" && successor === "DispatchReady") return "Aro";
  return null;
}

function validateCandidate(value: unknown): value is RouteCandidate {
  return (
    isRecord(value) &&
    validateRoutingCandidate(value) &&
    isDomain(value.domain)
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
  const transitionOwner = ownerForRuntimeTransition(
    event.predecessorState,
    event.successorState,
  );
  if (transitionOwner === null || transitionOwner !== event.owner) {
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
    owner: ownerForRuntimeTransition(predecessorState, successorState) ?? "Aro",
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
  const topLevelKeys =
    isRecord(value) && Object.hasOwn(value, "routing")
      ? ["request", "task", "candidates", "approval", "routing"]
      : ["request", "task", "candidates", "approval"];
  if (
    !isRecord(value) ||
    containsHostPrivateState(value) ||
    !exactKeys(value, topLevelKeys) ||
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

  const routingConfig = isRecord(value.routing) ? value.routing : undefined;
  if (
    (Object.hasOwn(value, "routing") && routingConfig === undefined) ||
    routingConfig !== undefined &&
    ((!Object.keys(routingConfig).every((key) =>
      ["tasks", "plans", "recoveries", "maxAttempts"].includes(key),
    )) ||
      (routingConfig.tasks !== undefined &&
        !Array.isArray(routingConfig.tasks)) ||
      (routingConfig.plans !== undefined &&
        !Array.isArray(routingConfig.plans)) ||
      (routingConfig.recoveries !== undefined &&
        !Array.isArray(routingConfig.recoveries)) ||
      (routingConfig.maxAttempts !== undefined &&
        typeof routingConfig.maxAttempts !== "number"))
  ) {
    return failure("INVALID_CONTRACT");
  }
  const routingTasks =
    routingConfig !== undefined && Array.isArray(routingConfig.tasks)
      ? (routingConfig.tasks as RoutingTask[])
      : [
          {
            taskId: task.taskId,
            correlationId: task.correlationId,
            domain: task.domain,
            expectedOutput: task.expectedOutput,
            dependencies: task.dependencies,
            suggestedSkills: task.suggestedSkills,
          },
        ];
  const routing = calculateRoutingPlan({
    request,
    tasks: routingTasks,
    candidates: value.candidates as readonly RoutingCandidate[],
    plans:
      routingConfig !== undefined && Array.isArray(routingConfig.plans)
        ? (routingConfig.plans as SpecialistPlan[])
        : [],
    recoveries:
      routingConfig !== undefined && Array.isArray(routingConfig.recoveries)
        ? (routingConfig.recoveries as RecoveryRequest[])
        : [],
    maxAttempts:
      routingConfig !== undefined &&
      typeof routingConfig.maxAttempts === "number"
        ? routingConfig.maxAttempts
        : 3,
  });
  if (!routing.ok) {
    return failure(
      routing.code === "INVALID_CONTRACT" ? "INVALID_CONTRACT" : "INVALID_PREDECESSOR",
    );
  }
  if (
    routingTasks.some(
      (routingTask) =>
        !isId(routingTask.taskId) ||
        routingTask.correlationId !== request.correlationId,
    ) ||
    routingTasks.some(
      (routingTask) =>
        routingTask.taskId === task.taskId &&
        (routingTask.correlationId !== task.correlationId ||
          routingTask.domain !== task.domain),
    )
  ) {
    return failure("IDENTITY_MISMATCH");
  }
  const lifecycleRoutingTask = routingTasks.find(
    (routingTask) => routingTask.taskId === task.taskId,
  );
  if (
    lifecycleRoutingTask === undefined ||
    lifecycleRoutingTask.correlationId !== task.correlationId ||
    lifecycleRoutingTask.domain !== task.domain ||
    lifecycleRoutingTask.expectedOutput !== task.expectedOutput ||
    stableStringify(lifecycleRoutingTask.dependencies) !==
      stableStringify(task.dependencies) ||
    stableStringify(lifecycleRoutingTask.suggestedSkills) !==
      stableStringify(task.suggestedSkills)
  ) {
    return failure("IDENTITY_MISMATCH");
  }

  const candidateIds = new Set<string>();
  for (const candidate of value.candidates) {
    if (candidateIds.has(candidate.routeId)) return failure("DUPLICATE_ID");
    candidateIds.add(candidate.routeId);
  }
  const eligible = value.candidates.filter(
    (candidate) =>
      candidate.domain === task.domain && candidate.fallback !== true,
  );
  const routeCount = eligible.length;
  if (routeCount !== 1 || routing.plan.mode === "planning") {
    const recoverySignal = routing.plan.transitions.at(-1)?.signal;
    const outcomeName =
      recoverySignal === "NO_RIGHT_FIT"
        ? "NO_RIGHT_FIT"
        : recoverySignal === "REWORK_REQUIRED"
          ? "APPROVED"
          : recoverySignal === "REPLAN_REQUIRED" ||
              recoverySignal === "REJECTED"
            ? "REPLAN_REQUIRED"
            : "CLARIFICATION_REQUIRED";
    const outcome: OutcomeContract = {
      schema: "aro-control-plane-outcome",
      schemaVersion: 1,
      outcomeId: `outcome-${task.taskId}-planning`,
      taskId: task.taskId,
      correlationId: task.correlationId,
      outcome: routeCount === 0 ? "NO_RIGHT_FIT" : outcomeName,
      reason:
        routeCount === 0
          ? "No candidate exactly matches the task domain."
          : routing.plan.eligibilityReasons.join(" "),
      observedAt: request.submittedAt,
    };
    const validation = validateOutcome(outcome);
    if (!validation.ok) return validation;
    return {
      ok: true,
      boundary: "dispatch-ready",
      disposition: "planning",
      outcome,
      recoverySignal: recoverySignal ?? null,
      route: null,
      evidence: [],
      lifecycle: null,
      routing: routing.plan,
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
    recoverySignal: null,
    route,
    evidence,
    lifecycle,
    routing: routing.plan,
    externalEffects: [],
  };
}
