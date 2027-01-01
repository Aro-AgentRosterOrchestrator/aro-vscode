import {
  identityIdForArtifact,
  validateArtifactIdentity,
  type ArtifactIdentityContract,
} from "./artifact-catalog";
import { evaluateQualityArtifact } from "./control-plane-phase8-gate";

declare function require(moduleName: string): {
  createHash(algorithm: string): {
    update(value: string): { digest(encoding: string): string };
  };
};

const { createHash } = require("node:crypto");

type ObjectValue = Record<string, unknown>;
type Failure =
  | { readonly ok: false; readonly code: "INVALID_CONTRACT" | "VERSION_MISMATCH" };
type GateResult = { readonly ok: true } | Failure;

const LEARNING_CLASSES = [
  "mission-context",
  "experience-evidence",
  "provenance-metadata",
  "policy-proposal",
  "definition-evolution",
] as const;
const BOUNDARIES = ["permission", "model", "tool", "trust", "context"] as const;
const REGRESSION_SCENARIOS = [
  "route",
  "quality",
  "rework",
  "latency",
  "cost",
  "fallback",
] as const;
const TRUSTED_GAP_LEDGER_HEAD =
  "99821bef8580462e8d58f65f383c6f01c7df32d49c4ef8dad7ddb51f4c767954";

function isRecord(value: unknown): value is ObjectValue {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function exactKeys(value: ObjectValue, keys: readonly string[]): boolean {
  return Object.keys(value).length === keys.length &&
    keys.every((key) => Object.hasOwn(value, key));
}

function failure(code: Failure["code"] = "INVALID_CONTRACT"): Failure {
  return { ok: false, code };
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

export function evolutionDigest(value: unknown): string {
  return createHash("sha256").update(stableStringify(value)).digest("hex");
}

function text(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

function dateTime(value: unknown): value is string {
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
    Number.isFinite(timestamp) &&
    new Date(timestamp).toISOString() === normalized
  );
}

function validGap(value: unknown): value is ObjectValue {
  return isRecord(value) &&
    exactKeys(value, [
      "gapId",
      "targetKind",
      "targetId",
      "comparableKey",
      "explicitBoundaryGap",
      "boundary",
      "sourceRequestId",
      "correlationId",
      "resultQuality",
      "fallback",
      "qualityEvidenceId",
      "attributedBy",
      "occurredAt",
    ]) &&
    text(value.gapId) &&
    (value.targetKind === "agent" || value.targetKind === "skill") &&
    text(value.targetId) &&
    text(value.comparableKey) &&
    typeof value.explicitBoundaryGap === "boolean" &&
    (value.boundary === null ||
      BOUNDARIES.includes(value.boundary as never)) &&
    text(value.sourceRequestId) &&
    text(value.correlationId) &&
    ["REWORK_REQUIRED", "REJECTED"].includes(
      value.resultQuality as string,
    ) &&
    text(value.fallback) &&
    text(value.qualityEvidenceId) &&
    text(value.attributedBy) &&
    dateTime(value.occurredAt) &&
    (value.explicitBoundaryGap === false || value.boundary !== null);
}

export function evaluateCapabilityGapThreshold(value: unknown):
  | {
      readonly ok: true;
      readonly eligible: boolean;
      readonly threshold: number;
      readonly reason:
        | "skill-threshold"
        | "agent-threshold"
        | "explicit-agent-boundary-gap"
        | "below-threshold";
      readonly comparableGapCount: number;
    }
  | Failure {
  if (
    !isRecord(value) ||
    !exactKeys(value, ["targetKind", "comparableKey", "gaps", "expected"]) ||
    (value.targetKind !== "agent" && value.targetKind !== "skill") ||
    !text(value.comparableKey) ||
    !Array.isArray(value.gaps) ||
    value.gaps.length === 0 ||
    !value.gaps.every(validGap) ||
    !isRecord(value.expected)
  ) {
    return failure();
  }
  const gaps = value.gaps as ObjectValue[];
  const targetIds = new Set(gaps.map((gap) => gap.targetId));
  const sourceEventIds = gaps.map((gap) =>
    `${String(gap.sourceRequestId)}::${String(gap.correlationId)}`,
  );
  if (
    new Set(gaps.map((gap) => gap.gapId)).size !== gaps.length ||
    new Set(sourceEventIds).size !== sourceEventIds.length ||
    targetIds.size !== 1 ||
    gaps.some(
      (gap) =>
        gap.targetKind !== value.targetKind ||
        gap.comparableKey !== value.comparableKey ||
        gap.resultQuality === "APPROVED",
    )
  ) {
    return failure();
  }
  const comparableGapCount = gaps.length;
  const explicitBoundary = gaps.some(
    (gap) =>
      gap.targetKind === "agent" &&
      gap.explicitBoundaryGap === true &&
      gap.boundary !== null,
  );
  const threshold = value.targetKind === "skill" ? 3 : 5;
  const eligible =
    comparableGapCount >= threshold ||
    (value.targetKind === "agent" && explicitBoundary);
  const reason =
    value.targetKind === "agent" && explicitBoundary
      ? "explicit-agent-boundary-gap"
      : eligible
        ? value.targetKind === "skill"
          ? "skill-threshold"
          : "agent-threshold"
        : "below-threshold";
  return {
    ok: true,
    eligible,
    threshold,
    reason,
    comparableGapCount,
  };
}

function validateGapLedger(value: unknown): boolean {
  if (
    !isRecord(value) ||
    !exactKeys(value, ["entries", "appendOnlyProof"]) ||
    !Array.isArray(value.entries) ||
    value.entries.length < 2 ||
    !value.entries.every(validGap) ||
    new Set(value.entries.map((gap) => gap.gapId)).size !== value.entries.length
  ) {
    return false;
  }
  const proof = value.appendOnlyProof;
  if (
    !isRecord(proof) ||
    !exactKeys(proof, [
      "operation",
      "priorEntries",
      "prefixEventIds",
      "appendedEntries",
      "appendedEventIds",
      "priorDigest",
      "resultingDigest",
    ]) ||
    proof.operation !== "append-only" ||
    !Array.isArray(proof.priorEntries) ||
    !Array.isArray(proof.prefixEventIds) ||
    !Array.isArray(proof.appendedEntries) ||
    !Array.isArray(proof.appendedEventIds) ||
    proof.priorEntries.length === 0 ||
    proof.appendedEntries.length === 0 ||
    !proof.priorEntries.every(validGap) ||
    !proof.appendedEntries.every(validGap) ||
    proof.prefixEventIds.length === 0 ||
    proof.appendedEventIds.length === 0
  ) {
    return false;
  }
  const prefix = proof.prefixEventIds as unknown[];
  const appended = proof.appendedEventIds as unknown[];
  if (
    !prefix.every(text) ||
    !appended.every(text) ||
    [...prefix, ...appended].some(
      (id, index) => id !== (value.entries as ObjectValue[])[index]?.gapId,
    ) ||
    prefix.length + appended.length !== value.entries.length
  ) {
    return false;
  }
  return (
    stableStringify(proof.priorEntries) ===
      stableStringify((value.entries as unknown[]).slice(0, prefix.length)) &&
    stableStringify(proof.appendedEntries) ===
      stableStringify((value.entries as unknown[]).slice(prefix.length)) &&
    proof.priorDigest === TRUSTED_GAP_LEDGER_HEAD &&
    proof.priorDigest === evolutionDigest((value.entries as unknown[]).slice(0, prefix.length)) &&
    proof.resultingDigest === evolutionDigest(value.entries)
  );
}

function confidenceEligible(value: ObjectValue): boolean {
  return (
    Number(value.evidenceStrength) >= 0.6 &&
    Number(value.coverage) >= 0.6 &&
    value.risk === "low" &&
    value.reversibility === "guarded-inverse" &&
    Number(value.sampleSize) >= 1 &&
    Array.isArray(value.independentSignals) &&
    value.independentSignals.length >= 2
  );
}

function validateArtifact(
  value: unknown,
  expectedKind: "agent" | "skill",
): value is ArtifactIdentityContract {
  return validateArtifactIdentity(value).ok &&
    isRecord(value) &&
    value.kind === expectedKind;
}

function validConfidence(value: unknown): value is ObjectValue {
  return isRecord(value) &&
    exactKeys(value, [
      "evidenceStrength",
      "coverage",
      "expectedImpact",
      "risk",
      "reversibility",
      "sampleSize",
      "independentSignals",
    ]) &&
    typeof value.evidenceStrength === "number" &&
    value.evidenceStrength >= 0 &&
    value.evidenceStrength <= 1 &&
    typeof value.coverage === "number" &&
    value.coverage >= 0 &&
    value.coverage <= 1 &&
    text(value.expectedImpact) &&
    ["low", "medium", "high"].includes(value.risk as string) &&
    value.reversibility === "guarded-inverse" &&
    Number.isInteger(value.sampleSize) &&
    (value.sampleSize as number) > 0 &&
    Array.isArray(value.independentSignals) &&
    value.independentSignals.length >= 2 &&
    value.independentSignals.every(text) &&
    new Set(value.independentSignals).size === value.independentSignals.length;
}

function proposalCore(proposal: ObjectValue): ObjectValue {
  const { proposalDigest: _, ...core } = proposal;
  return core;
}

function validOperation(value: unknown): value is ObjectValue {
  return isRecord(value) &&
    exactKeys(value, [
      "operationId",
      "kind",
      "targetIdentityId",
      "fromIdentityId",
      "toIdentityId",
      "preimageDigest",
      "postStateDigest",
    ]) &&
    value.kind === "simulated-exact-replace" &&
    Object.values(value).every(text);
}

function validInverseOperation(value: unknown): value is ObjectValue {
  return isRecord(value) &&
    exactKeys(value, [
      "operationId",
      "kind",
      "targetIdentityId",
      "fromIdentityId",
      "toIdentityId",
      "expectedCurrentPostState",
    ]) &&
    value.kind === "simulated-guarded-inverse" &&
    Object.values(value).every(text);
}

function operationDigest(operation: ObjectValue): string {
  return evolutionDigest(operation);
}

function validateProposal(value: unknown): boolean {
  if (
    !isRecord(value) ||
    !exactKeys(value, [
      "proposalId",
      "schemaVersion",
      "targetKind",
      "preimage",
      "proposedState",
      "gapIds",
      "thresholdDecision",
      "proposerId",
      "evaluatorId",
      "humanApproverId",
      "evaluatorRole",
      "qualityEvidence",
      "confidence",
      "operation",
      "proposalDigest",
    ]) ||
    !text(value.proposalId) ||
    value.schemaVersion !== 1 ||
    (value.targetKind !== "agent" && value.targetKind !== "skill") ||
    !validateArtifact(value.preimage, value.targetKind) ||
    !validateArtifact(value.proposedState, value.targetKind) ||
    !Array.isArray(value.gapIds) ||
    value.gapIds.length === 0 ||
    !value.gapIds.every(text) ||
    new Set(value.gapIds).size !== value.gapIds.length ||
    !isRecord(value.thresholdDecision) ||
    !exactKeys(value.thresholdDecision, [
      "eligible",
      "threshold",
      "reason",
      "comparableGapCount",
    ]) ||
    value.thresholdDecision.eligible !== true ||
    !text(value.proposerId) ||
    !text(value.evaluatorId) ||
    !text(value.humanApproverId) ||
    new Set([
      value.proposerId,
      value.evaluatorId,
      value.humanApproverId,
    ]).size !== 3 ||
    value.evaluatorRole !== "independent-deterministic-evaluator-contract" ||
    !validConfidence(value.confidence) ||
    !confidenceEligible(value.confidence) ||
    !validOperation(value.operation)
  ) {
    return false;
  }
  const quality = value.qualityEvidence;
  if (
    !isRecord(quality) ||
    !exactKeys(quality, ["phase8Artifact", "expectedOutcome"]) ||
    quality.expectedOutcome !== "APPROVED"
  ) {
    return false;
  }
  const evaluation = evaluateQualityArtifact(quality.phase8Artifact);
  if (!evaluation.ok || evaluation.outcome !== "APPROVED") return false;
  const preIdentity = identityIdForArtifact(value.preimage);
  const postIdentity = identityIdForArtifact(value.proposedState);
  if (
    preIdentity === postIdentity ||
    value.operation.targetIdentityId !== preIdentity ||
    value.operation.fromIdentityId !== preIdentity ||
    value.operation.toIdentityId !== postIdentity ||
    value.operation.preimageDigest !== value.preimage.sha256 ||
    value.operation.postStateDigest !== value.proposedState.sha256 ||
    (value.confidence as ObjectValue).sampleSize !==
      value.thresholdDecision.comparableGapCount ||
    value.proposalDigest !== evolutionDigest(proposalCore(value))
  ) {
    return false;
  }
  return true;
}

function validateApproval(value: unknown, proposal: ObjectValue): boolean {
  return (
    isRecord(value) &&
    exactKeys(value, [
      "approvalId",
      "mode",
      "humanApproverId",
      "proposalDigest",
      "approvedOperationDigest",
      "approvedOperation",
      "approved",
    ]) &&
    text(value.approvalId) &&
    value.mode === "synthetic-simulated-human-approval" &&
    value.humanApproverId === proposal.humanApproverId &&
    value.proposalDigest === proposal.proposalDigest &&
    value.approvedOperationDigest ===
      operationDigest(proposal.operation as ObjectValue) &&
    stableStringify(value.approvedOperation) ===
      stableStringify(proposal.operation) &&
    value.approved === true
  );
}

function validateRegression(value: unknown): boolean {
  if (
    !isRecord(value) ||
    !exactKeys(value, ["preimageIdentityId", "postIdentityId", "scenarios"]) ||
    !text(value.preimageIdentityId) ||
    !text(value.postIdentityId) ||
    !Array.isArray(value.scenarios) ||
    value.scenarios.length !== REGRESSION_SCENARIOS.length
  ) {
    return false;
  }
  const seen = new Set<string>();
  for (const scenario of value.scenarios) {
    if (
      !isRecord(scenario) ||
      !exactKeys(scenario, ["scenario", "before", "after", "regressed", "passed"]) ||
      !REGRESSION_SCENARIOS.includes(scenario.scenario as never) ||
      seen.has(scenario.scenario as string) ||
      !Number.isFinite(Number(scenario.before)) ||
      !Number.isFinite(Number(scenario.after)) ||
      scenario.regressed !== false ||
      scenario.passed !== true
    ) {
      return false;
    }
    const before = Number(scenario.before);
    const after = Number(scenario.after);
    const noRegression =
      scenario.scenario === "route" ||
      scenario.scenario === "quality" ||
      scenario.scenario === "fallback"
        ? after >= before
        : after <= before;
    if (!noRegression) return false;
    seen.add(scenario.scenario as string);
  }
  return true;
}

export function simulateEvolutionApply(
  proposal: unknown,
  approval: unknown,
  currentIdentityId: unknown,
):
  | {
      readonly ok: true;
      readonly effect: "simulation-only";
      readonly resultingIdentityId: string;
    }
  | Failure {
  if (
    !validateProposal(proposal) ||
    !isRecord(proposal) ||
    !validateApproval(approval, proposal) ||
    currentIdentityId !== (proposal.operation as ObjectValue).fromIdentityId ||
    !text(currentIdentityId)
  ) {
    return failure();
  }
  return {
    ok: true,
    effect: "simulation-only",
    resultingIdentityId: (proposal.operation as ObjectValue).toIdentityId as string,
  };
}

export function simulateEvolutionCompensation(
  inverse: unknown,
  expectedPostState: unknown,
  currentState: unknown,
):
  | {
      readonly ok: true;
      readonly effect: "simulation-only";
      readonly resultingIdentityId: string;
    }
  | Failure {
  if (
    !validInverseOperation(inverse) ||
    inverse.expectedCurrentPostState !== expectedPostState ||
    expectedPostState !== currentState ||
    inverse.fromIdentityId !== expectedPostState ||
    !text(inverse.toIdentityId)
  ) {
    return failure();
  }
  return {
    ok: true,
    effect: "simulation-only",
    resultingIdentityId: inverse.toIdentityId,
  };
}

function validateLifecycle(cycle: unknown, ledgerEntries: ObjectValue[]): boolean {
  if (
    !isRecord(cycle) ||
    !exactKeys(cycle, [
      "cycleId",
      "proposal",
      "approval",
      "application",
      "regression",
      "compensation",
    ]) ||
    !text(cycle.cycleId) ||
    !validateProposal(cycle.proposal) ||
    !isRecord(cycle.proposal) ||
    !validateApproval(cycle.approval, cycle.proposal) ||
    !Array.isArray(cycle.proposal.gapIds) ||
    cycle.proposal.gapIds.every((id) => typeof id === "string") !== true ||
    !(cycle.proposal.gapIds as string[]).every((id) =>
      ledgerEntries.some((gap) => gap.gapId === id),
    ) ||
    !validateRegression(cycle.regression)
  ) {
    return false;
  }
  const proposal = cycle.proposal;
  const operation = proposal.operation as ObjectValue;
  const gapIds = proposal.gapIds as string[];
  const thresholdDecision = proposal.thresholdDecision as ObjectValue;
  const matchingGaps = ledgerEntries.filter((gap) =>
    gapIds.includes(gap.gapId as string),
  );
  const threshold = evaluateCapabilityGapThreshold({
    targetKind: proposal.targetKind,
    comparableKey: matchingGaps[0]?.comparableKey,
    gaps: matchingGaps,
    expected: proposal.thresholdDecision,
  });
  if (
    !threshold.ok ||
    matchingGaps.length !== gapIds.length ||
    threshold.eligible !== true ||
    threshold.threshold !== thresholdDecision.threshold ||
    threshold.reason !== thresholdDecision.reason ||
    threshold.comparableGapCount !==
      thresholdDecision.comparableGapCount ||
    matchingGaps.some(
      (gap) => gap.targetId !== (proposal.preimage as ObjectValue).name,
    )
  ) {
    return false;
  }
  const application = cycle.application;
  if (
    !isRecord(application) ||
    !exactKeys(application, [
      "simulationOnly",
      "proposalDigest",
      "approvedOperationDigest",
      "currentBefore",
      "expectedAfter",
      "actualAfter",
      "result",
    ]) ||
    application.simulationOnly !== true ||
    application.proposalDigest !== proposal.proposalDigest ||
    application.approvedOperationDigest !== operationDigest(operation) ||
    application.currentBefore !== operation.fromIdentityId ||
    application.expectedAfter !== operation.toIdentityId ||
    application.actualAfter !== operation.toIdentityId ||
    application.result !== "simulated-applied"
  ) {
    return false;
  }
  const apply = simulateEvolutionApply(
    proposal,
    cycle.approval,
    application.currentBefore,
  );
  if (!apply.ok || apply.resultingIdentityId !== application.actualAfter) {
    return false;
  }
  const regression = cycle.regression as ObjectValue;
  if (
    regression.preimageIdentityId !== operation.fromIdentityId ||
    regression.postIdentityId !== operation.toIdentityId
  ) {
    return false;
  }
  const compensation = cycle.compensation;
  if (
    !isRecord(compensation) ||
    !exactKeys(compensation, [
      "simulationOnly",
      "inverseOperation",
      "inverseOperationDigest",
      "expectedPostState",
      "currentState",
      "result",
    ]) ||
    compensation.simulationOnly !== true ||
    !validInverseOperation(compensation.inverseOperation) ||
    compensation.inverseOperationDigest !==
      operationDigest(compensation.inverseOperation) ||
    compensation.expectedPostState !== operation.toIdentityId ||
    compensation.currentState !== operation.toIdentityId ||
    compensation.result !== "simulated-compensated"
  ) {
    return false;
  }
  const rolledBack = simulateEvolutionCompensation(
    compensation.inverseOperation,
    compensation.expectedPostState,
    compensation.currentState,
  );
  return (
    rolledBack.ok &&
    (compensation.inverseOperation as ObjectValue).targetIdentityId ===
      operation.targetIdentityId &&
    (compensation.inverseOperation as ObjectValue).fromIdentityId ===
      operation.toIdentityId &&
    (compensation.inverseOperation as ObjectValue).toIdentityId ===
      operation.fromIdentityId &&
    rolledBack.resultingIdentityId === operation.fromIdentityId
  );
}

function validateThresholdCases(value: unknown): boolean {
  if (!Array.isArray(value) || value.length < 5) return false;
  const kinds = new Set<string>();
  return value.every((entry) => {
    const evaluated = evaluateCapabilityGapThreshold(entry);
    if (
      !evaluated.ok ||
      !isRecord(entry) ||
      !isRecord(entry.expected) ||
      !exactKeys(entry.expected, ["eligible", "reason"])
    ) {
      return false;
    }
    kinds.add(`${entry.targetKind}:${evaluated.reason}`);
    return (
      entry.expected.eligible === evaluated.eligible &&
      entry.expected.reason === evaluated.reason
    );
  }) && ["skill:skill-threshold", "skill:below-threshold", "agent:agent-threshold", "agent:below-threshold", "agent:explicit-agent-boundary-gap"].every((kind) => kinds.has(kind));
}

function validateLearningRetention(value: unknown): boolean {
  if (
    !isRecord(value) ||
    !exactKeys(value, [
      "policyId",
      "schemaVersion",
      "classes",
      "immutableAuditHistory",
      "silentExpiry",
      "evidenceState",
      "authoritativeEvidence",
      "approvedRetentionTreatment",
      "policyActivation",
    ]) ||
    !text(value.policyId) ||
    value.schemaVersion !== 1 ||
    !Array.isArray(value.classes) ||
    value.classes.length !== LEARNING_CLASSES.length ||
    value.immutableAuditHistory !== true ||
    value.silentExpiry !== false ||
    value.evidenceState !== "synthetic-contract-only" ||
    value.authoritativeEvidence !== false ||
    value.approvedRetentionTreatment !== false ||
    value.policyActivation !== false
  ) {
    return false;
  }
  const seen = new Set<string>();
  for (const item of value.classes) {
    if (
      !isRecord(item) ||
      !exactKeys(item, [
        "learningClass",
        "retentionDisposition",
        "reviewTrigger",
        "reviewOwner",
        "auditHistoryRetained",
      ]) ||
      !LEARNING_CLASSES.includes(item.learningClass as never) ||
      seen.has(item.learningClass as string) ||
      item.retentionDisposition !== "candidate-gated-review" ||
      !text(item.reviewTrigger) ||
      !text(item.reviewOwner) ||
      item.auditHistoryRetained !== true
    ) {
      return false;
    }
    seen.add(item.learningClass as string);
  }
  return true;
}

function validateOpenRisks(value: unknown): boolean {
  return (
    isRecord(value) &&
    exactKeys(value, ["VAL019", "VAL020", "VAL021"]) &&
    Object.entries(value).every(([key, risk]) => {
      const expected = key.replace("VAL", "VAL-");
      return (
        isRecord(risk) &&
        exactKeys(risk, [
          "validationItem",
          "study",
          "evidenceState",
          "authoritativeEvidence",
          "disposition",
          "policyActivation",
        ]) &&
        risk.validationItem === expected &&
        text(risk.study) &&
        risk.evidenceState === "synthetic-contract-only" &&
        risk.authoritativeEvidence === false &&
        risk.disposition === "synthetic-P2-open" &&
        risk.policyActivation === false
      );
    })
  );
}

export function validatePhase9GateFixture(value: unknown): GateResult {
  if (
    !isRecord(value) ||
    !exactKeys(value, [
      "schema",
      "schemaVersion",
      "baseRevision",
      "evaluatedAt",
      "gapLedger",
      "thresholdCases",
      "cycles",
      "learningRetention",
      "openRisks",
      "operations",
    ]) ||
    value.schema !== "aro-phase-9-gate-fixture" ||
    value.baseRevision !== "bef04eb"
  ) {
    return failure();
  }
  if (value.schemaVersion !== 1) return failure("VERSION_MISMATCH");
  if (
    !dateTime(value.evaluatedAt) ||
    !validateGapLedger(value.gapLedger) ||
    !validateThresholdCases(value.thresholdCases) ||
    !validateLearningRetention(value.learningRetention) ||
    !validateOpenRisks(value.openRisks)
  ) {
    return failure();
  }
  const entries = (value.gapLedger as ObjectValue).entries;
  if (
    !Array.isArray(value.cycles) ||
    value.cycles.length !== 2 ||
    new Set(
      value.cycles.map((cycle) =>
        isRecord(cycle) && isRecord(cycle.proposal)
          ? cycle.proposal.targetKind
          : null,
      ),
    ).size !== 2 ||
    !value.cycles.every((cycle) =>
      validateLifecycle(cycle, entries as ObjectValue[]),
    )
  ) {
    return failure();
  }
  const operations = value.operations;
  if (
    !isRecord(operations) ||
    !exactKeys(operations, [
      "catalogWrites",
      "artifactMutations",
      "activations",
      "hostCalls",
      "modelCalls",
      "toolCalls",
      "sessionCalls",
      "networkCalls",
      "publications",
      "extensionRuntimeCalls",
      "approvalChanges",
      "policyActivations",
      "externalEffects",
    ]) ||
    Object.entries(operations).some(
      ([key, count]) =>
        key !== "externalEffects" && (count !== 0 || typeof count !== "number"),
    ) ||
    !Array.isArray(operations.externalEffects) ||
    operations.externalEffects.length !== 0
  ) {
    return failure();
  }
  return { ok: true };
}
