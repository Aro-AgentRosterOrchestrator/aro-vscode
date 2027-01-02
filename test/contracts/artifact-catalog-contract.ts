import {
  ARTIFACT_CATALOG_SCHEMA_VERSION,
  ArtifactCatalogRuntime,
  identityIdForArtifact,
  validateArtifactIdentity,
  type ArtifactCatalogValidationResult,
  type ArtifactIdentityContract,
} from "./artifact-catalog";

type ObjectValue = Record<string, unknown>;

function isRecord(value: unknown): value is ObjectValue {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function exactKeys(value: ObjectValue, keys: readonly string[]): boolean {
  return Object.keys(value).length === keys.length &&
    keys.every((key) => Object.hasOwn(value, key));
}

function fail(): ArtifactCatalogValidationResult {
  return { ok: false, code: "INVALID_CONTRACT" };
}

export function validateArtifactCatalogContract(
  value: unknown,
): ArtifactCatalogValidationResult {
  if (
    !isRecord(value) ||
    !exactKeys(value, [
      "schema",
      "schemaVersion",
      "initialArtifact",
      "replacementArtifact",
      "externalSkill",
      "verifiedSignatureAttempt",
      "expectedExportKeys",
    ]) ||
    value.schema !== "aro-catalog-contract-fixture" ||
    !Array.isArray(value.expectedExportKeys)
  ) {
    return fail();
  }
  if (value.schemaVersion !== ARTIFACT_CATALOG_SCHEMA_VERSION) {
    return { ok: false, code: "VERSION_MISMATCH" };
  }
  for (const artifact of [
    value.initialArtifact,
    value.replacementArtifact,
    value.externalSkill,
  ]) {
    const validation = validateArtifactIdentity(artifact);
    if (!validation.ok) return validation;
  }
  const signatureAttempt = value.verifiedSignatureAttempt;
  if (
    !isRecord(signatureAttempt) ||
    !isRecord(value.initialArtifact) ||
    signatureAttempt.signatureState !== "verified" ||
    validateArtifactIdentity(signatureAttempt).ok
  ) {
    return fail();
  }
  const initial = value.initialArtifact as unknown as ArtifactIdentityContract;
  const replacement =
    value.replacementArtifact as unknown as ArtifactIdentityContract;
  const external = value.externalSkill as unknown as ArtifactIdentityContract;
  const runtime = new ArtifactCatalogRuntime();
  const first = runtime.register(initial);
  if (!first.ok || first.duplicate) return fail();
  const duplicate = runtime.register(structuredClone(initial));
  if (!duplicate.ok || !duplicate.duplicate) return fail();
  const conflict = runtime.register({
    ...initial,
    provenance: "observed",
  });
  if (conflict.ok || conflict.code !== "IDENTITY_CONFLICT") return fail();
  const externalResult = runtime.register(external);
  if (!externalResult.ok) return externalResult;
  const reference = runtime.trackInFlightReference(first.identityId, "flight-001");
  if (!reference.ok || reference.duplicate) return fail();
  const blocked = runtime.activationDecision(externalResult.identityId);
  if (!blocked.ok || blocked.eligible) return fail();
  const changed = runtime.register(replacement);
  if (!changed.ok || changed.duplicate) return fail();
  const inspection = runtime.inspect();
  const oldEntry = inspection.entries.find(
    (entry) => entry.identityId === identityIdForArtifact(initial),
  );
  const newEntry = inspection.entries.find(
    (entry) => entry.identityId === identityIdForArtifact(replacement),
  );
  if (
    oldEntry === undefined ||
    oldEntry.current ||
    newEntry === undefined ||
    !newEntry.current ||
    newEntry.historyOf !== oldEntry.identityId ||
    newEntry.artifact.review.state !== "pending-review"
  ) {
    return fail();
  }
  if (
    inspection.inFlightReferences.length !== 1 ||
    inspection.inFlightReferences[0]?.state !== "reconciliation-required"
  ) {
    return fail();
  }
  if (
    !inspection.events.some(
      (event) =>
        event.event === "digest-change-review-required" &&
        event.previousIdentityId === oldEntry.identityId &&
        event.identityId === newEntry.identityId,
    ) ||
    !inspection.events.some(
      (event) =>
        event.event === "in-flight-reconciliation-required" &&
        event.previousIdentityId === oldEntry.identityId,
    )
  ) {
    return fail();
  }
  const changedDecision = runtime.activationDecision(changed.identityId);
  if (!changedDecision.ok || changedDecision.eligible) return fail();
  const redacted = runtime.exportRedacted();
  const expectedKeys = [...value.expectedExportKeys].sort();
  if (
    redacted.entries.some(
      (entry) =>
        Object.keys(entry).sort().join(",") !== expectedKeys.join(",") ||
        entry.sourceIdHash.length !== 64,
    ) ||
    stableContainsSourceId(redacted, initial.sourceId) ||
    stableContainsSourceId(redacted, external.sourceId)
  ) {
    return fail();
  }
  return { ok: true };
}

function stableContainsSourceId(value: unknown, sourceId: string): boolean {
  return JSON.stringify(value).includes(sourceId);
}
