declare function require(moduleName: string): {
  createHash(algorithm: string): {
    update(value: string): { digest(encoding: string): string };
  };
};

const { createHash } = require("node:crypto");

export const ARTIFACT_CATALOG_SCHEMA_VERSION = 1 as const;

export const ARTIFACT_KINDS = ["agent", "skill", "tool", "mcp", "model"] as const;
export type ArtifactKind = (typeof ARTIFACT_KINDS)[number];

export const SOURCE_TYPES = [
  "aro-agents",
  "aro-skills",
  "extension",
  "agent-plugin",
  "local",
  "external",
] as const;
export type ArtifactSourceType = (typeof SOURCE_TYPES)[number];

export const ARTIFACT_PROVENANCE = [
  "declared",
  "observed",
  "inferred",
  "verified",
  "user-override",
] as const;
export type ArtifactProvenance = (typeof ARTIFACT_PROVENANCE)[number];

export const ROUTING_PROVENANCE = [
  "automatic",
  "confirmed",
  "user-override",
] as const;
export type RoutingProvenance = (typeof ROUTING_PROVENANCE)[number];

export const TRUST_STATES = [
  "inherently-trusted",
  "reviewable",
  "blocked",
] as const;
export type TrustState = (typeof TRUST_STATES)[number];

export const REVIEW_STATES = ["pending-review", "approved", "rejected"] as const;
export type ReviewState = (typeof REVIEW_STATES)[number];

export const SIGNATURE_STATES = ["not-provided", "unverified"] as const;
export type SignatureState = (typeof SIGNATURE_STATES)[number];

export const COMPATIBILITY_STATES = [
  "compatible",
  "incompatible",
  "unknown",
] as const;
export type CompatibilityState = (typeof COMPATIBILITY_STATES)[number];

export const ARTIFACT_ERROR_CODES = [
  "INVALID_CONTRACT",
  "VERSION_MISMATCH",
  "IDENTITY_CONFLICT",
  "UNAUTHORIZED_TRUST",
  "SIGNATURE_UNSUPPORTED",
  "ACTIVATION_BLOCKED",
  "IDENTITY_NOT_FOUND",
  "IDENTITY_HISTORICAL",
] as const;
export type ArtifactCatalogErrorCode = (typeof ARTIFACT_ERROR_CODES)[number];

export interface ArtifactReviewMetadata {
  state: ReviewState;
  reviewedBy: string | null;
  reviewedAt: string | null;
  reason: string | null;
}

export interface ArtifactCompatibilityMetadata {
  state: CompatibilityState;
  hostBoundary: string;
  provenance: ArtifactProvenance;
}

export interface ArtifactIdentityContract {
  schema: "aro-artifact-catalog-record";
  schemaVersion: 1;
  kind: ArtifactKind;
  sourceType: ArtifactSourceType;
  sourceId: string;
  name: string;
  version: string;
  sha256: string;
  provenance: ArtifactProvenance;
  routingProvenance: RoutingProvenance;
  trustState: TrustState;
  review: ArtifactReviewMetadata;
  signatureState: SignatureState;
  signatureVerificationSupport: "unsupported";
  compatibility: ArtifactCompatibilityMetadata;
}

export interface ArtifactInspectionEntry {
  identityId: string;
  artifact: ArtifactIdentityContract;
  current: boolean;
  historyOf: string | null;
}

export interface ArtifactExportEntry {
  identityId: string;
  kind: ArtifactKind;
  sourceType: ArtifactSourceType;
  sourceIdHash: string;
  name: string;
  version: string;
  sha256: string;
  provenance: ArtifactProvenance;
  routingProvenance: RoutingProvenance;
  trustState: TrustState;
  reviewState: ReviewState;
  signatureState: SignatureState;
  signatureVerificationSupport: "unsupported";
  compatibilityState: CompatibilityState;
  hostBoundary: string;
  compatibilityProvenance: ArtifactProvenance;
  current: boolean;
  historyOf: string | null;
}

export type CatalogEvent =
  | {
      schema: "aro-catalog-event";
      schemaVersion: 1;
      event: "identity-registered";
      identityId: string;
    }
  | {
      schema: "aro-catalog-event";
      schemaVersion: 1;
      event: "digest-change-review-required";
      previousIdentityId: string;
      identityId: string;
    }
  | {
      schema: "aro-catalog-event";
      schemaVersion: 1;
      event: "in-flight-reconciliation-required";
      previousIdentityId: string;
      identityId: string;
      referenceIds: string[];
    }
  | {
      schema: "aro-catalog-event";
      schemaVersion: 1;
      event: "review-updated";
      identityId: string;
      reviewState: ReviewState;
    }
  | {
      schema: "aro-catalog-event";
      schemaVersion: 1;
      event: "compatibility-observed";
      identityId: string;
      compatibilityState: CompatibilityState;
    };

export interface ArtifactCatalogInspection {
  schema: "aro-artifact-catalog-inspection";
  schemaVersion: 1;
  entries: ArtifactInspectionEntry[];
  events: CatalogEvent[];
  inFlightReferences: ReadonlyArray<{
    referenceId: string;
    identityId: string;
    state: "in-flight" | "reconciliation-required";
  }>;
}

export interface ArtifactCatalogExport {
  schema: "aro-artifact-catalog-export";
  schemaVersion: 1;
  entries: ArtifactExportEntry[];
}

export type ArtifactCatalogMutationResult =
  | { ok: true; identityId: string; duplicate: boolean }
  | { ok: false; code: ArtifactCatalogErrorCode };

export type ArtifactCatalogValidationResult =
  | { ok: true }
  | { ok: false; code: ArtifactCatalogErrorCode };

export interface ActivationDecision {
  ok: true;
  identityId: string;
  eligible: boolean;
  reasons: ArtifactCatalogErrorCode[];
}

type ObjectValue = Record<string, unknown>;

interface InternalEntry {
  identityId: string;
  artifact: ArtifactIdentityContract;
  current: boolean;
  historyOf: string | null;
  initialFingerprint: string;
}

interface InternalReference {
  referenceId: string;
  identityId: string;
  state: "in-flight" | "reconciliation-required";
}

function isRecord(value: unknown): value is ObjectValue {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function exactKeys(value: ObjectValue, keys: readonly string[]): boolean {
  return Object.keys(value).length === keys.length &&
    keys.every((key) => Object.hasOwn(value, key));
}

function isOneOf<T extends string>(
  value: unknown,
  values: readonly T[],
): value is T {
  return typeof value === "string" && (values as readonly string[]).includes(value);
}

function isText(value: unknown, minimum = 1, maximum = 256): value is string {
  return (
    typeof value === "string" &&
    value.length >= minimum &&
    value.length <= maximum &&
    !/[\u0000-\u001f\u007f]/u.test(value)
  );
}

function isIdentityName(value: unknown): value is string {
  return typeof value === "string" &&
    value.length >= 1 &&
    value.length <= 256 &&
    /^[a-z0-9][a-z0-9._-]*$/u.test(value);
}

function isVersion(value: unknown): value is string {
  return typeof value === "string" &&
    value.length >= 1 &&
    value.length <= 128 &&
    /^[0-9A-Za-z][0-9A-Za-z._+-]*$/u.test(value);
}

function isNullableText(
  value: unknown,
  maximum = 1024,
): value is string | null {
  return value === null || isText(value, 1, maximum);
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

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function failure(code: ArtifactCatalogErrorCode): { ok: false; code: ArtifactCatalogErrorCode } {
  return { ok: false, code };
}

function clone<T>(value: T): T {
  return structuredClone(value);
}

function validateAroTrust(
  kind: ArtifactKind,
  sourceType: ArtifactSourceType,
  sourceId: string,
  trustState: TrustState,
): boolean {
  if (sourceType === "aro-agents") {
    return (
      kind === "agent" &&
      sourceId === "aro-marketplace/agents" &&
      trustState === "inherently-trusted"
    );
  }
  if (sourceType === "aro-skills") {
    return (
      kind === "skill" &&
      sourceId === "aro-marketplace/skills" &&
      trustState === "inherently-trusted"
    );
  }
  return (
    sourceId !== "aro-marketplace/agents" &&
    sourceId !== "aro-marketplace/skills" &&
    trustState !== "inherently-trusted"
  );
}

export function validateArtifactIdentity(
  value: unknown,
): ArtifactCatalogValidationResult {
  if (
    !isRecord(value) ||
    !exactKeys(value, [
      "schema",
      "schemaVersion",
      "kind",
      "sourceType",
      "sourceId",
      "name",
      "version",
      "sha256",
      "provenance",
      "routingProvenance",
      "trustState",
      "review",
      "signatureState",
      "signatureVerificationSupport",
      "compatibility",
    ]) ||
    value.schema !== "aro-artifact-catalog-record"
  ) {
    return failure("INVALID_CONTRACT");
  }
  if (value.schemaVersion !== ARTIFACT_CATALOG_SCHEMA_VERSION) {
    return failure("VERSION_MISMATCH");
  }
  if (
    !isOneOf(value.kind, ARTIFACT_KINDS) ||
    !isOneOf(value.sourceType, SOURCE_TYPES) ||
    !isText(value.sourceId, 1, 512) ||
    !isIdentityName(value.name) ||
    !isVersion(value.version) ||
    typeof value.sha256 !== "string" ||
    !/^[0-9a-f]{64}$/u.test(value.sha256) ||
    !isOneOf(value.provenance, ARTIFACT_PROVENANCE) ||
    !isOneOf(value.routingProvenance, ROUTING_PROVENANCE) ||
    !isOneOf(value.trustState, TRUST_STATES)
  ) {
    return failure("INVALID_CONTRACT");
  }
  if (
    !validateAroTrust(
      value.kind,
      value.sourceType,
      value.sourceId,
      value.trustState,
    )
  ) {
    return failure("UNAUTHORIZED_TRUST");
  }
  if (
    !isRecord(value.review) ||
    !exactKeys(value.review, ["state", "reviewedBy", "reviewedAt", "reason"]) ||
    !isOneOf(value.review.state, REVIEW_STATES) ||
    !isNullableText(value.review.reviewedBy) ||
    (value.review.reviewedAt !== null &&
      !isUtcDateTime(value.review.reviewedAt)) ||
    !isNullableText(value.review.reason)
  ) {
    return failure("INVALID_CONTRACT");
  }
  const pendingComplete =
    value.review.state !== "pending-review" ||
    (value.review.reviewedBy === null &&
      value.review.reviewedAt === null &&
      value.review.reason === null);
  const decidedComplete =
    value.review.state === "pending-review" ||
    (value.review.reviewedBy !== null &&
      value.review.reviewedAt !== null &&
      value.review.reason !== null);
  if (!pendingComplete || !decidedComplete) {
    return failure("INVALID_CONTRACT");
  }
  if (
    !isOneOf(value.signatureState, SIGNATURE_STATES) ||
    value.signatureVerificationSupport !== "unsupported"
  ) {
    return failure("SIGNATURE_UNSUPPORTED");
  }
  if (
    !isRecord(value.compatibility) ||
    !exactKeys(value.compatibility, ["state", "hostBoundary", "provenance"]) ||
    !isOneOf(value.compatibility.state, COMPATIBILITY_STATES) ||
    value.compatibility.hostBoundary !== "vscode-1.151.1+ahp-1.0.0" ||
    !isOneOf(value.compatibility.provenance, ARTIFACT_PROVENANCE)
  ) {
    return failure("INVALID_CONTRACT");
  }
  return { ok: true };
}

export function identityIdForArtifact(
  artifact: ArtifactIdentityContract,
): string {
  return `artifact-${sha256(stableStringify({
    kind: artifact.kind,
    sourceType: artifact.sourceType,
    sourceId: artifact.sourceId,
    name: artifact.name,
    version: artifact.version,
    sha256: artifact.sha256,
  }))}`;
}

function logicalIdForArtifact(artifact: ArtifactIdentityContract): string {
  return stableStringify({
    kind: artifact.kind,
    sourceType: artifact.sourceType,
    sourceId: artifact.sourceId,
    name: artifact.name,
  });
}

export class ArtifactCatalogRuntime {
  readonly boundary = "catalog-policy-only" as const;
  readonly #entries = new Map<string, InternalEntry>();
  readonly #logicalCurrent = new Map<string, string>();
  readonly #events: CatalogEvent[] = [];
  readonly #references = new Map<string, InternalReference>();

  register(value: unknown): ArtifactCatalogMutationResult {
    const validation = validateArtifactIdentity(value);
    if (!validation.ok) return validation;
    const artifact = clone(value as ArtifactIdentityContract);
    const identityId = identityIdForArtifact(artifact);
    const fingerprint = stableStringify(artifact);
    const existing = this.#entries.get(identityId);
    if (existing !== undefined) {
      if (existing.initialFingerprint !== fingerprint) {
        return failure("IDENTITY_CONFLICT");
      }
      return { ok: true, identityId, duplicate: true };
    }

    const logicalId = logicalIdForArtifact(artifact);
    const previousIdentityId = this.#logicalCurrent.get(logicalId);
    const previous = previousIdentityId === undefined
      ? undefined
      : this.#entries.get(previousIdentityId);
    let historyOf: string | null = null;

    if (previous !== undefined) {
      previous.current = false;
      historyOf = previous.identityId;
      artifact.review = {
        state: "pending-review",
        reviewedBy: null,
        reviewedAt: null,
        reason: null,
      };
    }

    this.#entries.set(identityId, {
      identityId,
      artifact,
      current: true,
      historyOf,
      initialFingerprint: fingerprint,
    });
    this.#logicalCurrent.set(logicalId, identityId);
    this.#events.push({
      schema: "aro-catalog-event",
      schemaVersion: 1,
      event: "identity-registered",
      identityId,
    });

    if (previous !== undefined) {
      this.#events.push({
        schema: "aro-catalog-event",
        schemaVersion: 1,
        event: "digest-change-review-required",
        previousIdentityId: previous.identityId,
        identityId,
      });
      const affectedReferences = [...this.#references.values()]
        .filter((reference) => reference.identityId === previous.identityId);
      for (const reference of affectedReferences) {
        reference.state = "reconciliation-required";
      }
      if (affectedReferences.length > 0) {
        this.#events.push({
          schema: "aro-catalog-event",
          schemaVersion: 1,
          event: "in-flight-reconciliation-required",
          previousIdentityId: previous.identityId,
          identityId,
          referenceIds: affectedReferences.map(({ referenceId }) => referenceId).sort(),
        });
      }
    }

    return { ok: true, identityId, duplicate: false };
  }

  review(
    identityId: string,
    review: ArtifactReviewMetadata,
  ): ArtifactCatalogMutationResult {
    const entry = this.#entries.get(identityId);
    if (entry === undefined) return failure("IDENTITY_NOT_FOUND");
    if (!entry.current) return failure("IDENTITY_HISTORICAL");
    if (
      !isRecord(review) ||
      !exactKeys(review, ["state", "reviewedBy", "reviewedAt", "reason"]) ||
      !isOneOf(review.state, ["approved", "rejected"]) ||
      !isText(review.reviewedBy) ||
      !isUtcDateTime(review.reviewedAt) ||
      !isText(review.reason, 1, 1024)
    ) {
      return failure("INVALID_CONTRACT");
    }
    const updated = clone(entry.artifact);
    updated.review = clone(review);
    const validation = validateArtifactIdentity(updated);
    if (!validation.ok) return validation;
    entry.artifact.review = updated.review;
    this.#events.push({
      schema: "aro-catalog-event",
      schemaVersion: 1,
      event: "review-updated",
      identityId,
      reviewState: review.state,
    });
    return { ok: true, identityId, duplicate: false };
  }

  observeCompatibility(
    identityId: string,
    state: CompatibilityState,
  ): ArtifactCatalogMutationResult {
    const entry = this.#entries.get(identityId);
    if (entry === undefined) return failure("IDENTITY_NOT_FOUND");
    if (!entry.current) return failure("IDENTITY_HISTORICAL");
    if (!isOneOf(state, COMPATIBILITY_STATES)) {
      return failure("INVALID_CONTRACT");
    }
    entry.artifact.compatibility = {
      state,
      hostBoundary: "vscode-1.151.1+ahp-1.0.0",
      provenance: "observed",
    };
    this.#events.push({
      schema: "aro-catalog-event",
      schemaVersion: 1,
      event: "compatibility-observed",
      identityId,
      compatibilityState: state,
    });
    return { ok: true, identityId, duplicate: false };
  }

  activationDecision(
    identityId: string,
    requiresVerifiedSignature = false,
  ): ActivationDecision | { ok: false; code: ArtifactCatalogErrorCode } {
    const entry = this.#entries.get(identityId);
    if (entry === undefined) return failure("IDENTITY_NOT_FOUND");
    const reasons: ArtifactCatalogErrorCode[] = [];
    if (!entry.current) reasons.push("IDENTITY_HISTORICAL");
    if (entry.artifact.review.state !== "approved") {
      reasons.push("ACTIVATION_BLOCKED");
    }
    if (entry.artifact.trustState === "blocked") {
      reasons.push("ACTIVATION_BLOCKED");
    }
    if (entry.artifact.compatibility.state !== "compatible") {
      reasons.push("ACTIVATION_BLOCKED");
    }
    if (requiresVerifiedSignature) reasons.push("SIGNATURE_UNSUPPORTED");
    return {
      ok: true,
      identityId,
      eligible: reasons.length === 0,
      reasons: [...new Set(reasons)],
    };
  }

  trackInFlightReference(
    identityId: string,
    referenceId: string,
  ): ArtifactCatalogMutationResult {
    if (!isText(referenceId, 1, 256)) return failure("INVALID_CONTRACT");
    const decision = this.activationDecision(identityId);
    if (!decision.ok || !decision.eligible) return failure("ACTIVATION_BLOCKED");
    const existing = this.#references.get(referenceId);
    if (existing !== undefined) {
      if (existing.identityId !== identityId) return failure("IDENTITY_CONFLICT");
      return { ok: true, identityId, duplicate: true };
    }
    this.#references.set(referenceId, {
      referenceId,
      identityId,
      state: "in-flight",
    });
    return { ok: true, identityId, duplicate: false };
  }

  inspect(): ArtifactCatalogInspection {
    return clone({
      schema: "aro-artifact-catalog-inspection",
      schemaVersion: 1,
      entries: [...this.#entries.values()]
        .map(({ identityId, artifact, current, historyOf }) => ({
          identityId,
          artifact,
          current,
          historyOf,
        }))
        .sort((left, right) => left.identityId.localeCompare(right.identityId)),
      events: this.#events,
      inFlightReferences: [...this.#references.values()].sort(
        (left, right) => left.referenceId.localeCompare(right.referenceId),
      ),
    });
  }

  exportRedacted(): ArtifactCatalogExport {
    return {
      schema: "aro-artifact-catalog-export",
      schemaVersion: 1,
      entries: [...this.#entries.values()]
        .map(({ identityId, artifact, current, historyOf }): ArtifactExportEntry => ({
          identityId,
          kind: artifact.kind,
          sourceType: artifact.sourceType,
          sourceIdHash: sha256(artifact.sourceId),
          name: artifact.name,
          version: artifact.version,
          sha256: artifact.sha256,
          provenance: artifact.provenance,
          routingProvenance: artifact.routingProvenance,
          trustState: artifact.trustState,
          reviewState: artifact.review.state,
          signatureState: artifact.signatureState,
          signatureVerificationSupport: "unsupported",
          compatibilityState: artifact.compatibility.state,
          hostBoundary: artifact.compatibility.hostBoundary,
          compatibilityProvenance: artifact.compatibility.provenance,
          current,
          historyOf,
        }))
        .sort((left, right) => left.identityId.localeCompare(right.identityId)),
    };
  }
}
