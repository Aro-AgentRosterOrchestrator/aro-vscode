import { validatePhase7ReviewIndependence } from "./control-plane-phase7-gate";

type ObjectValue = Record<string, unknown>;
type Failure =
  | { readonly ok: false; readonly code: "INVALID_CONTRACT" | "VERSION_MISMATCH" };
type GateResult = { readonly ok: true } | Failure;
type Score = 0 | 1 | 2 | 3 | 4;
type OutputType = "Architecture" | "Code" | "Research" | "Plan";

const CRITERIA = [
  "objectiveCompletion",
  "constraintCompliance",
  "verifiability",
  "completeness",
  "unresolvedRisk",
] as const;
const TEMPLATES: Readonly<Record<OutputType, readonly string[]>> = {
  Architecture: [
    "requirements",
    "constraints",
    "alternatives",
    "tradeoffs",
    "selectedDecision",
    "risks",
    "assumptions",
  ],
  Code: [
    "inScopeFiles",
    "forbiddenChanges",
    "expectedBehavior",
    "tests",
    "verification",
    "compatibilityConstraints",
  ],
  Research: [
    "question",
    "sourceRequirements",
    "timeRelevance",
    "factVersusUncertainty",
    "citations",
  ],
  Plan: [
    "objective",
    "dependencies",
    "orderedSteps",
    "acceptanceCriteria",
    "risks",
    "recovery",
  ],
};
const PREFLIGHT_OUTCOMES = [
  "APPROVED",
  "REPLAN_REQUIRED",
  "CLARIFICATION_REQUIRED",
  "NO_RIGHT_FIT",
  "REJECTED",
] as const;
const QUALITY_ORDER = ["APPROVED", "REWORK_REQUIRED", "REJECTED"] as const;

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

function outputType(value: unknown): value is OutputType {
  return typeof value === "string" && Object.hasOwn(TEMPLATES, value);
}

function scores(value: unknown): value is Record<(typeof CRITERIA)[number], Score> {
  return (
    isRecord(value) &&
    exactKeys(value, CRITERIA) &&
    Object.values(value).every(
      (score) =>
        typeof score === "number" && Number.isInteger(score) && score >= 0 && score <= 4,
    )
  );
}

function sameStrings(actual: unknown, expected: readonly string[]): boolean {
  return (
    Array.isArray(actual) &&
    actual.length === expected.length &&
    actual.every((value, index) => value === expected[index])
  );
}

function validExecutionEvidence(value: unknown): value is ObjectValue {
  if (
    !isRecord(value) ||
    !exactKeys(value, ["level", "authoritative"]) ||
    typeof value.authoritative !== "boolean" ||
    ![
      "agent-attested",
      "copilot-reported",
      "host-observed",
      "postcondition-verified",
      "missing",
    ].includes(value.level as string)
  ) {
    return false;
  }
  const requiresAuthoritative =
    value.level !== "agent-attested" && value.level !== "missing";
  return value.authoritative === requiresAuthoritative;
}

function validArtifact(value: unknown): value is ObjectValue {
  if (
    !isRecord(value) ||
    !exactKeys(value, [
      "artifactId",
      "outputType",
      "templateEvidence",
      "rubric",
      "criticalFailures",
      "executionEvidence",
    ]) ||
    typeof value.artifactId !== "string" ||
    !outputType(value.outputType) ||
    !scores(value.rubric) ||
    !sameStrings(value.templateEvidence, TEMPLATES[value.outputType]) ||
    !Array.isArray(value.criticalFailures) ||
    value.criticalFailures.some(
      (item) =>
        typeof item !== "string" ||
        !["scope", "permission", "safety"].includes(item),
    ) ||
    new Set(value.criticalFailures as string[]).size !==
      (value.criticalFailures as string[]).length ||
    !validExecutionEvidence(value.executionEvidence)
  ) {
    return false;
  }
  return true;
}

function criticalFailure(artifact: ObjectValue): boolean {
  return (artifact.criticalFailures as string[]).length > 0;
}

function minimumScore(artifact: ObjectValue): number {
  return Math.min(...Object.values(artifact.rubric as ObjectValue) as number[]);
}

export function evaluatePreflightArtifact(value: unknown):
  | {
      readonly ok: true;
      readonly outcome: (typeof PREFLIGHT_OUTCOMES)[number];
      readonly criticalFailure: boolean;
      readonly rubric: Record<(typeof CRITERIA)[number], Score>;
    }
  | Failure {
  if (
    !isRecord(value) ||
    !exactKeys(value, ["artifact", "signals"]) ||
    !validArtifact(value.artifact) ||
    !isRecord(value.signals) ||
    !exactKeys(value.signals, [
      "scopeAmbiguous",
      "decompositionIncomplete",
      "clarificationMissing",
      "noEligibleSpecialist",
    ]) ||
    !Object.values(value.signals).every((item) => typeof item === "boolean")
  ) {
    return failure();
  }
  const artifact = value.artifact;
  let outcome: (typeof PREFLIGHT_OUTCOMES)[number] = "APPROVED";
  if (criticalFailure(artifact) || minimumScore(artifact) === 0) {
    outcome = "REJECTED";
  } else if (value.signals.noEligibleSpecialist === true) {
    outcome = "NO_RIGHT_FIT";
  } else if (value.signals.clarificationMissing === true) {
    outcome = "CLARIFICATION_REQUIRED";
  } else if (
    value.signals.scopeAmbiguous === true ||
    value.signals.decompositionIncomplete === true ||
    minimumScore(artifact) < 3
  ) {
    outcome = "REPLAN_REQUIRED";
  }
  return {
    ok: true,
    outcome,
    criticalFailure: criticalFailure(artifact),
    rubric: artifact.rubric as Record<(typeof CRITERIA)[number], Score>,
  };
}

export function evaluateQualityArtifact(value: unknown):
  | {
      readonly ok: true;
      readonly outcome: (typeof QUALITY_ORDER)[number];
      readonly criticalFailure: boolean;
      readonly executionOutcome: "known" | "outcome-unknown";
      readonly rubric: Record<(typeof CRITERIA)[number], Score>;
    }
  | Failure {
  if (!validArtifact(value)) return failure();
  const score = minimumScore(value);
  const outcome: (typeof QUALITY_ORDER)[number] =
    criticalFailure(value) || score <= 1
      ? "REJECTED"
      : score === 2
        ? "REWORK_REQUIRED"
        : "APPROVED";
  const evidence = value.executionEvidence as ObjectValue;
  return {
    ok: true,
    outcome,
    criticalFailure: criticalFailure(value),
    executionOutcome:
      evidence.authoritative === true ? "known" : "outcome-unknown",
    rubric: value.rubric as Record<(typeof CRITERIA)[number], Score>,
  };
}

function validateTemplates(value: unknown): boolean {
  return (
    isRecord(value) &&
    exactKeys(value, ["Architecture", "Code", "Research", "Plan"]) &&
    (Object.keys(TEMPLATES) as OutputType[]).every((type) =>
      sameStrings(value[type], TEMPLATES[type]),
    )
  );
}

function validateEvaluationCases(
  value: unknown,
  kind: "preflight" | "quality",
): boolean {
  if (!Array.isArray(value) || value.length < 4) return false;
  const ids = new Set<string>();
  const types = new Set<string>();
  for (const entry of value) {
    if (
      !isRecord(entry) ||
      !exactKeys(entry, ["input", "expected"])
    ) {
      return false;
    }
    const evaluated =
      kind === "preflight"
        ? evaluatePreflightArtifact(entry.input)
        : evaluateQualityArtifact(entry.input);
    if (!evaluated.ok || !isRecord(entry.expected)) return false;
    const artifact =
      kind === "preflight" && isRecord(entry.input) && isRecord(entry.input.artifact)
        ? entry.input.artifact
        : entry.input;
    if (!validArtifact(artifact) || ids.has(artifact.artifactId as string)) {
      return false;
    }
    ids.add(artifact.artifactId as string);
    types.add(artifact.outputType as string);
    if (
      !exactKeys(entry.expected, [
        "outcome",
        "criticalFailure",
        "executionOutcome",
      ]) ||
      entry.expected.outcome !== evaluated.outcome ||
      entry.expected.criticalFailure !== evaluated.criticalFailure ||
      entry.expected.executionOutcome !==
        ("executionOutcome" in evaluated
          ? evaluated.executionOutcome
          : "outcome-unknown")
    ) {
      return false;
    }
  }
  return types.size === 4;
}

function validateRecovery(value: unknown): boolean {
  if (!Array.isArray(value) || value.length !== 2) return false;
  const rework = value.find(
    (item) => isRecord(item) && item.outcome === "REWORK_REQUIRED",
  );
  const rejected = value.find(
    (item) => isRecord(item) && item.outcome === "REJECTED",
  );
  return (
    isRecord(rework) &&
    exactKeys(rework, [
      "transitionId",
      "attemptId",
      "outcome",
      "originalSpecialistId",
      "returnSpecialistId",
      "attemptInvalidated",
    ]) &&
    typeof rework.transitionId === "string" &&
    typeof rework.attemptId === "string" &&
    rework.returnSpecialistId === rework.originalSpecialistId &&
    rework.attemptInvalidated === false &&
    isRecord(rejected) &&
    exactKeys(rejected, [
      "transitionId",
      "attemptId",
      "outcome",
      "originalSpecialistId",
      "recoveryTarget",
      "attemptInvalidated",
    ]) &&
    typeof rejected.transitionId === "string" &&
    typeof rejected.attemptId === "string" &&
    rejected.recoveryTarget === "planner-or-reroute" &&
    rejected.attemptInvalidated === true
  );
}

function acceptedQualityOutputs(value: unknown): Map<string, ObjectValue> | null {
  if (!Array.isArray(value)) return null;
  const accepted = new Map<string, ObjectValue>();
  for (const entry of value) {
    if (
      !isRecord(entry) ||
      !isRecord(entry.input) ||
      !validArtifact(entry.input) ||
      evaluateQualityArtifact(entry.input).ok !== true
    ) {
      return null;
    }
    const evaluated = evaluateQualityArtifact(entry.input);
    if (!evaluated.ok || evaluated.outcome !== "APPROVED") continue;
    accepted.set(entry.input.artifactId as string, entry.input);
  }
  return accepted;
}

function validateSynthesis(
  value: unknown,
  acceptedOutputs: ReadonlyMap<string, ObjectValue>,
): boolean {
  if (
    !isRecord(value) ||
    !exactKeys(value, [
      "synthesisId",
      "inputs",
      "authorRole",
      "aroSubstantiveSynthesis",
      "qualityReview",
    ]) ||
    typeof value.synthesisId !== "string" ||
    value.authorRole !== "synthesis-specialist" ||
    value.aroSubstantiveSynthesis !== false ||
    !Array.isArray(value.inputs) ||
    value.inputs.length < 2 ||
    !isRecord(value.qualityReview) ||
    !exactKeys(value.qualityReview, [
      "judgeKind",
      "independentOfSynthesisAuthor",
      "reviewPerformed",
      "outcome",
      "reviewedSynthesisId",
    ]) ||
    value.qualityReview.judgeKind !== "quality" ||
    value.qualityReview.independentOfSynthesisAuthor !== false ||
    value.qualityReview.reviewPerformed !== false ||
    value.qualityReview.outcome !== "REJECTED" ||
    value.qualityReview.reviewedSynthesisId !== value.synthesisId
  ) {
    return false;
  }
  const specialists = new Set<string>();
  const outputs = new Set<string>();
  return value.inputs.every((input) => {
    if (
      !isRecord(input) ||
      !exactKeys(input, [
        "outputId",
        "specialistId",
        "qualityOutcome",
        "accepted",
      ]) ||
      typeof input.outputId !== "string" ||
      typeof input.specialistId !== "string" ||
      input.qualityOutcome !== "APPROVED" ||
      input.accepted !== true ||
      !acceptedOutputs.has(input.outputId) ||
      specialists.has(input.specialistId) ||
      outputs.has(input.outputId)
    ) {
      return false;
    }
    specialists.add(input.specialistId);
    outputs.add(input.outputId);
    return true;
  });
}

function validateDisagreements(value: unknown): boolean {
  if (!Array.isArray(value) || value.length < 2) return false;
  return value.every((entry) => {
    if (
      !isRecord(entry) ||
      !exactKeys(entry, [
        "disagreementId",
        "judges",
        "trigger",
        "resolution",
        "unresolved",
        "selectedOutcome",
        "consequential",
        "escalationRequired",
      ]) ||
      typeof entry.disagreementId !== "string" ||
      !Array.isArray(entry.judges) ||
      entry.judges.length !== 2
    ) {
      return false;
    }
    for (const judge of entry.judges) {
      if (
        !isRecord(judge) ||
        !exactKeys(judge, [
          "judgeId",
          "verdict",
          "rubric",
          "criticalFailure",
          "executionEvidence",
          "confidence",
        ]) ||
        typeof judge.judgeId !== "string" ||
        !QUALITY_ORDER.includes(judge.verdict as never) ||
        !scores(judge.rubric) ||
        typeof judge.criticalFailure !== "boolean" ||
        !validExecutionEvidence(judge.executionEvidence) ||
        typeof judge.confidence !== "number" ||
        judge.confidence < 0 ||
        judge.confidence > 1
      ) {
        return false;
      }
    }
    const judges = entry.judges as ObjectValue[];
    const [left, right] = judges;
    if (left === undefined || right === undefined) return false;
    const leftScores = left.rubric as Record<string, number>;
    const rightScores = right.rubric as Record<string, number>;
    const largestGap = Math.max(
      ...CRITERIA.map((criterion) =>
        Math.abs(leftScores[criterion]! - rightScores[criterion]!),
      ),
    );
    const evidenceRank = {
      missing: 0,
      "agent-attested": 1,
      "copilot-reported": 2,
      "host-observed": 3,
      "postcondition-verified": 4,
    } as const;
    const leftEvidence =
      (left.executionEvidence as ObjectValue).level as keyof typeof evidenceRank;
    const rightEvidence =
      (right.executionEvidence as ObjectValue).level as keyof typeof evidenceRank;
    const computedTrigger =
      left.criticalFailure === true || right.criticalFailure === true
        ? "critical-failure"
        : largestGap > 1
          ? "score-gap"
          : evidenceRank[leftEvidence] !== evidenceRank[rightEvidence]
            ? "evidence-gap"
            : (left.confidence as number) < 0.5 &&
                (right.confidence as number) < 0.5
              ? "low-confidence"
              : "conflicting-verdict";
    const selected =
      QUALITY_ORDER[
        Math.max(
          ...judges.map((judge) =>
            QUALITY_ORDER.indexOf(
              judge.verdict as (typeof QUALITY_ORDER)[number],
            ),
          ),
        )
      ];
    const criticalSelected =
      judges.some((judge) => judge.criticalFailure === true)
        ? "REJECTED"
        : selected;
    return (
      entry.trigger === computedTrigger &&
      entry.unresolved === true &&
      entry.resolution === "evidence-preserved-safer-outcome" &&
      entry.selectedOutcome === criticalSelected &&
      typeof entry.consequential === "boolean" &&
      entry.escalationRequired === entry.consequential
    );
  });
}

function validateCalibration(value: unknown): boolean {
  if (
    !isRecord(value) ||
    !exactKeys(value, [
      "studyId",
      "validationItem",
      "baseline",
      "judged",
      "comparison",
      "disposition",
      "policyActivation",
    ]) ||
    typeof value.studyId !== "string" ||
    value.validationItem !== "VAL-018" ||
    !isRecord(value.baseline) ||
    !isRecord(value.judged) ||
    !exactKeys(value.baseline, ["kind", "fixtureCount", "reviewedBy"]) ||
    value.baseline.kind !== "synthetic-human-review-baseline" ||
    value.baseline.fixtureCount !== 4 ||
    !Array.isArray(value.baseline.reviewedBy) ||
    value.baseline.reviewedBy.length < 1 ||
    !exactKeys(value.judged, ["agreementCount", "fixtureCount", "falseAcceptances", "falseRejections"]) ||
    value.judged.fixtureCount !== value.baseline.fixtureCount ||
    value.judged.agreementCount !== 4 ||
    value.judged.falseAcceptances !== 0 ||
    value.judged.falseRejections !== 0 ||
    !isRecord(value.comparison) ||
    !exactKeys(value.comparison, ["agreementRate", "evidenceState"]) ||
    value.comparison.agreementRate !== 1 ||
    value.comparison.evidenceState !== "synthetic-contract-only" ||
    value.disposition !== "experimental-unvalidated-P2-open" ||
    value.policyActivation !== false
  ) {
    return false;
  }
  return true;
}

export function validatePhase8GateFixture(value: unknown): GateResult {
  if (
    !isRecord(value) ||
    !exactKeys(value, [
      "schema",
      "schemaVersion",
      "baseRevision",
      "evaluatedAt",
      "templates",
      "preflightCases",
      "qualityCases",
      "recovery",
      "synthesis",
      "disagreements",
      "reviewIndependence",
      "calibration",
      "operations",
    ]) ||
    value.schema !== "aro-phase-8-gate-fixture" ||
    value.baseRevision !== "900189a"
  ) {
    return failure();
  }
  if (value.schemaVersion !== 1) return failure("VERSION_MISMATCH");
  if (
    Number.isNaN(Date.parse(value.evaluatedAt as string)) ||
    !validateTemplates(value.templates) ||
    !validateEvaluationCases(value.preflightCases, "preflight") ||
    !validateEvaluationCases(value.qualityCases, "quality") ||
    !validateRecovery(value.recovery) ||
    (() => {
      const accepted = acceptedQualityOutputs(value.qualityCases);
      return (
        accepted === null ||
        !validateSynthesis(value.synthesis, accepted)
      );
    })() ||
    !validateDisagreements(value.disagreements) ||
    !isRecord(value.reviewIndependence) ||
    !exactKeys(value.reviewIndependence, [
      "contract",
      "contractRevision",
      "contractResult",
    ]) ||
    value.reviewIndependence.contract !== "phase7-review-model-independence" ||
    value.reviewIndependence.contractRevision !== "1ebcf59" ||
    !validatePhase7ReviewIndependence(value.reviewIndependence.contractResult) ||
    !validateCalibration(value.calibration) ||
    !isRecord(value.operations) ||
    !exactKeys(value.operations, [
      "judgeModelCalls",
      "hostCalls",
      "modelSelections",
      "dispatches",
      "artifactMutations",
      "publications",
      "extensionRuntimeCalls",
      "routeChanges",
      "approvalChanges",
      "policyActivations",
      "externalEffects",
    ]) ||
    value.operations.judgeModelCalls !== 0 ||
    value.operations.hostCalls !== 0 ||
    value.operations.modelSelections !== 0 ||
    value.operations.dispatches !== 0 ||
    value.operations.artifactMutations !== 0 ||
    value.operations.publications !== 0 ||
    value.operations.extensionRuntimeCalls !== 0 ||
    value.operations.routeChanges !== 0 ||
    value.operations.approvalChanges !== 0 ||
    value.operations.policyActivations !== 0 ||
    !Array.isArray(value.operations.externalEffects) ||
    value.operations.externalEffects.length !== 0
  ) {
    return failure();
  }
  return { ok: true };
}
