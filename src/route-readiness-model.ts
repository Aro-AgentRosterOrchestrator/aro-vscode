export type RouteReadinessStatus =
  | "idle"
  | "loading"
  | "approved"
  | "planning"
  | "error";

export type RouteReadinessSectionId =
  | "overview"
  | "input"
  | "route"
  | "planning"
  | "lifecycle"
  | "receipt";

export interface RouteReadinessSection {
  readonly id: RouteReadinessSectionId;
  readonly label: string;
}

export interface RouteReadinessViewModel {
  readonly status: RouteReadinessStatus;
  readonly fileName: string | null;
  readonly headline: string;
  readonly detail: string;
  readonly outcome: string | null;
  readonly request: {
    readonly id: string;
    readonly intent: string;
    readonly expectedOutput: string;
  } | null;
  readonly task: {
    readonly id: string;
    readonly domain: string;
    readonly objective: string;
    readonly risk: string;
  } | null;
  readonly route: {
    readonly id: string;
    readonly specialistId: string;
    readonly state: string;
    readonly reason: string;
  } | null;
  readonly capabilityGaps: readonly {
    readonly kind: string;
    readonly detail: string;
    readonly preventionProposal: string;
  }[];
  readonly lifecycle: readonly string[];
  readonly reasons: readonly string[];
  readonly persistence: {
    readonly eventId: string;
    readonly sequence: number;
    readonly attemptId: string;
    readonly attemptNumber: number;
    readonly duplicate: boolean;
  } | null;
  readonly errorCode: string | null;
  readonly dispatchNotice: "Nothing was dispatched";
}

export type RouteReadinessWebviewMessage =
  | {
      readonly type: "render";
      readonly model: RouteReadinessViewModel;
      readonly sections: readonly RouteReadinessSection[];
    }
  | { readonly type: "clear" };

export type RouteReadinessExtensionMessage =
  | { readonly type: "selectFixture" };

export function routeReadinessSections(
  model: RouteReadinessViewModel,
): readonly RouteReadinessSection[] {
  const sections: RouteReadinessSection[] = [
    { id: "overview", label: "Overview" },
  ];
  if (model.request || model.task) {
    sections.push({ id: "input", label: "Input" });
  }
  if (model.route) {
    sections.push({ id: "route", label: "Route" });
  }
  if (model.capabilityGaps.length || model.reasons.length) {
    sections.push({ id: "planning", label: "Planning" });
  }
  if (model.status === "approved" || model.status === "planning") {
    sections.push({ id: "lifecycle", label: "Lifecycle" });
  }
  if (model.persistence) {
    sections.push({ id: "receipt", label: "Receipt" });
  }
  return sections;
}

type ObjectValue = Record<string, unknown>;

function record(value: unknown): ObjectValue | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as ObjectValue
    : null;
}

function stringValue(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function numberValue(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function records(value: unknown): readonly ObjectValue[] {
  return Array.isArray(value)
    ? value.filter((item): item is ObjectValue => record(item) !== null)
    : [];
}

function strings(value: unknown): readonly string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

function inputSummary(input: unknown): {
  readonly request: RouteReadinessViewModel["request"];
  readonly task: RouteReadinessViewModel["task"];
} {
  const root = record(input);
  const request = record(root?.request);
  const task = record(root?.task);
  return {
    request: request === null
      ? null
      : {
          id: stringValue(request.requestId, "Unavailable"),
          intent: stringValue(request.intent, "Unavailable"),
          expectedOutput: stringValue(request.expectedOutput, "Unavailable"),
        },
    task: task === null
      ? null
      : {
          id: stringValue(task.taskId, "Unavailable"),
          domain: stringValue(task.domain, "Unavailable"),
          objective: stringValue(task.objective, "Unavailable"),
          risk: stringValue(task.risk, "Unavailable"),
        },
  };
}

function persistenceReceipt(
  result: ObjectValue,
): RouteReadinessViewModel["persistence"] {
  const persistence = record(result.persistence);
  if (persistence === null) return null;
  return {
    eventId: stringValue(persistence.eventId, "Unavailable"),
    sequence: numberValue(persistence.sequence),
    attemptId: stringValue(persistence.attemptId, "Unavailable"),
    attemptNumber: numberValue(persistence.attemptNumber),
    duplicate: persistence.duplicate === true,
  };
}

export function createIdleRouteReadinessViewModel():
  RouteReadinessViewModel {
  return {
    status: "idle",
    fileName: null,
    headline: "Route Readiness",
    detail: "Choose a JSON fixture to request a read-only dry-run result.",
    outcome: null,
    request: null,
    task: null,
    route: null,
    capabilityGaps: [],
    lifecycle: [],
    reasons: [],
    persistence: null,
    errorCode: null,
    dispatchNotice: "Nothing was dispatched",
  };
}

export function createLoadingRouteReadinessViewModel(
  fileName: string | null = null,
): RouteReadinessViewModel {
  return {
    ...createIdleRouteReadinessViewModel(),
    status: "loading",
    fileName,
    headline: "Checking route readiness",
    detail: "The existing local control-plane dry-run is evaluating the fixture.",
  };
}

export function createRouteReadinessErrorViewModel(
  fileName: string | null,
  code: string,
  detail: string,
): RouteReadinessViewModel {
  return {
    ...createIdleRouteReadinessViewModel(),
    status: "error",
    fileName,
    headline: "Route check could not complete",
    detail,
    errorCode: code,
  };
}

export function createRouteReadinessViewModel(
  input: unknown,
  result: unknown,
  fileName: string,
): RouteReadinessViewModel {
  const summary = inputSummary(input);
  const backend = record(result);
  if (
    backend === null ||
    backend.ok !== true ||
    (backend.disposition !== "approved" &&
      backend.disposition !== "planning")
  ) {
    return {
      ...createRouteReadinessErrorViewModel(
        fileName,
        backend === null
          ? "INVALID_BACKEND_RESULT"
          : backend.ok === true
            ? "INVALID_BACKEND_RESULT"
            : stringValue(backend.code, "BACKEND_ERROR"),
        backend === null
          ? "The dry-run backend returned an invalid result."
          : backend.ok === true
            ? "The dry-run backend returned an unsupported disposition."
            : "The fixture was not accepted by the dry-run backend.",
      ),
      request: summary.request,
      task: summary.task,
    };
  }

  const outcome = record(backend.outcome);
  const route = record(backend.route);
  const routing = record(backend.routing);
  const lifecycle = record(backend.lifecycle);
  const status =
    backend.disposition === "planning" ? "planning" : "approved";
  return {
    status,
    fileName,
    headline: status === "approved" ? "Route ready" : "Planning required",
    detail: stringValue(
      outcome?.reason,
      status === "approved"
        ? "The route reached the dispatch-ready boundary."
        : "The fixture requires planning before dispatch readiness.",
    ),
    outcome: stringValue(outcome?.outcome, "Unavailable"),
    request: summary.request,
    task: summary.task,
    route: route === null
      ? null
      : {
          id: stringValue(route.routeId, "Unavailable"),
          specialistId: stringValue(route.specialistId, "Unavailable"),
          state: stringValue(route.state, "Unavailable"),
          reason: stringValue(route.reason, "Unavailable"),
        },
    capabilityGaps: records(routing?.capabilityGaps).map((gap) => ({
      kind: stringValue(gap.kind, "capability-gap"),
      detail: stringValue(gap.detail, "Capability gap"),
      preventionProposal: stringValue(gap.preventionProposal),
    })),
    lifecycle: records(lifecycle?.history).flatMap((event) => {
      const successorState = stringValue(event.successorState);
      return successorState === "" ? [] : [successorState];
    }),
    reasons: strings(routing?.eligibilityReasons),
    persistence: persistenceReceipt(backend),
    errorCode: null,
    dispatchNotice: "Nothing was dispatched",
  };
}
