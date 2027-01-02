const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const {
  ArtifactCatalogRuntime,
  identityIdForArtifact,
  validateArtifactIdentity,
} = require("../.task-temp/contract-out/test/contracts/artifact-catalog");

const fixture = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, "fixtures", "catalog-contract.json"),
    "utf8",
  ),
);

test("strict v1 identities support every artifact kind", () => {
  for (const kind of ["agent", "skill", "tool", "mcp", "model"]) {
    const artifact = structuredClone(fixture.externalSkill);
    artifact.kind = kind;
    artifact.sourceId = `external/${kind}`;
    artifact.name = `external-${kind}`;
    assert.deepEqual(validateArtifactIdentity(artifact), { ok: true });
  }
  assert.deepEqual(validateArtifactIdentity({
    ...fixture.initialArtifact,
    schemaVersion: 2,
  }), { ok: false, code: "VERSION_MISMATCH" });
  assert.deepEqual(validateArtifactIdentity({
    ...fixture.initialArtifact,
    unexpected: true,
  }), { ok: false, code: "INVALID_CONTRACT" });
});

test("only approved Aro agent and skill origins are inherently trusted", () => {
  assert.deepEqual(validateArtifactIdentity(fixture.initialArtifact), {
    ok: true,
  });
  const skill = structuredClone(fixture.externalSkill);
  skill.sourceType = "aro-skills";
  skill.trustState = "inherently-trusted";
  assert.deepEqual(validateArtifactIdentity(skill), {
    ok: false,
    code: "UNAUTHORIZED_TRUST",
  });
  const canonicalSkill = structuredClone(skill);
  canonicalSkill.sourceId = "aro-marketplace/skills";
  assert.deepEqual(validateArtifactIdentity(canonicalSkill), { ok: true });
  assert.deepEqual(validateArtifactIdentity({
    ...canonicalSkill,
    sourceId: "aro-marketplace/skills/spoofed",
  }), { ok: false, code: "UNAUTHORIZED_TRUST" });
  assert.deepEqual(validateArtifactIdentity({
    ...canonicalSkill,
    trustState: "reviewable",
  }), { ok: false, code: "UNAUTHORIZED_TRUST" });
  assert.deepEqual(validateArtifactIdentity({
    ...fixture.initialArtifact,
    sourceType: "extension",
    trustState: "reviewable",
  }), { ok: false, code: "UNAUTHORIZED_TRUST" });
  assert.deepEqual(validateArtifactIdentity({
    ...fixture.initialArtifact,
    sourceType: "extension",
  }), { ok: false, code: "UNAUTHORIZED_TRUST" });
  assert.deepEqual(validateArtifactIdentity({
    ...fixture.initialArtifact,
    sourceType: "aro-skills",
  }), { ok: false, code: "UNAUTHORIZED_TRUST" });
});

test("skills cannot declare tool, trust, or permission grants", () => {
  for (const field of ["tools", "permissions", "grants", "activation"]) {
    assert.deepEqual(validateArtifactIdentity({
      ...fixture.externalSkill,
      [field]: [field],
    }), { ok: false, code: "INVALID_CONTRACT" });
  }
});

test("external artifacts remain inspectable and activation-blocked", () => {
  const runtime = new ArtifactCatalogRuntime();
  const registered = runtime.register(fixture.externalSkill);
  assert.equal(registered.ok, true);
  assert.deepEqual(runtime.activationDecision(registered.identityId), {
    ok: true,
    identityId: registered.identityId,
    eligible: false,
    reasons: ["ACTIVATION_BLOCKED"],
  });
  assert.equal(runtime.trackInFlightReference(
    registered.identityId,
    "external-flight",
  ).ok, false);
  assert.equal(runtime.inspect().entries[0].artifact.kind, "skill");
});

test("observed compatibility overrides declarations on the exact identity", () => {
  const artifact = structuredClone(fixture.externalSkill);
  artifact.compatibility = {
    state: "incompatible",
    hostBoundary: "vscode-1.151.1+ahp-1.0.0",
    provenance: "declared",
  };
  const runtime = new ArtifactCatalogRuntime();
  const registered = runtime.register(artifact);
  assert.equal(runtime.observeCompatibility(
    registered.identityId,
    "compatible",
  ).ok, true);
  const entry = runtime.inspect().entries[0];
  assert.deepEqual(entry.artifact.compatibility, {
    state: "compatible",
    hostBoundary: "vscode-1.151.1+ahp-1.0.0",
    provenance: "observed",
  });
  assert.equal(runtime.review(registered.identityId, {
    state: "approved",
    reviewedBy: "@reviewer",
    reviewedAt: "2027-01-01T20:00:00Z",
    reason: "Exact compatible identity reviewed.",
  }).ok, true);
  assert.equal(runtime.activationDecision(registered.identityId).eligible, true);
});

test("digest change preserves immutable history and blocks the new identity", () => {
  const runtime = new ArtifactCatalogRuntime();
  const initial = runtime.register(fixture.initialArtifact);
  assert.equal(runtime.trackInFlightReference(
    initial.identityId,
    "flight-001",
  ).ok, true);
  const changed = runtime.register(fixture.replacementArtifact);
  assert.equal(changed.ok, true);
  const inspection = runtime.inspect();
  assert.equal(
    inspection.entries.find(
      ({ identityId }) => identityId === initial.identityId,
    ).current,
    false,
  );
  const replacement = inspection.entries.find(
    ({ identityId }) => identityId === changed.identityId,
  );
  assert.equal(replacement.current, true);
  assert.equal(replacement.historyOf, initial.identityId);
  assert.equal(replacement.artifact.review.state, "pending-review");
  assert.deepEqual(replacement.artifact.review, {
    state: "pending-review",
    reviewedBy: null,
    reviewedAt: null,
    reason: null,
  });
  assert.deepEqual(validateArtifactIdentity(replacement.artifact), {
    ok: true,
  });
  assert.deepEqual(inspection.inFlightReferences, [{
    referenceId: "flight-001",
    identityId: initial.identityId,
    state: "reconciliation-required",
  }]);
  assert.equal(runtime.activationDecision(initial.identityId).eligible, false);
  assert.equal(runtime.activationDecision(changed.identityId).eligible, false);
});

test("registration duplicates are exact no-ops and metadata conflicts fail closed", () => {
  const runtime = new ArtifactCatalogRuntime();
  const first = runtime.register(fixture.initialArtifact);
  const stateBeforeDuplicate = runtime.inspect();
  const duplicate = runtime.register(structuredClone(fixture.initialArtifact));
  assert.deepEqual(duplicate, {
    ok: true,
    identityId: first.identityId,
    duplicate: true,
  });
  assert.deepEqual(runtime.inspect(), stateBeforeDuplicate);
  assert.deepEqual(runtime.register({
    ...fixture.initialArtifact,
    routingProvenance: "automatic",
  }), {
    ok: false,
    code: "IDENTITY_CONFLICT",
  });
  assert.equal(runtime.trackInFlightReference(
    first.identityId,
    "flight-duplicate",
  ).ok, true);
  assert.deepEqual(runtime.trackInFlightReference(
    first.identityId,
    "flight-duplicate",
  ), {
    ok: true,
    identityId: first.identityId,
    duplicate: true,
  });
});

test("review is explicit and cannot rewrite historical identity state", () => {
  const runtime = new ArtifactCatalogRuntime();
  const initial = runtime.register(fixture.initialArtifact);
  const changed = runtime.register(fixture.replacementArtifact);
  assert.deepEqual(runtime.review(initial.identityId, {
    state: "approved",
    reviewedBy: "@reviewer",
    reviewedAt: "2027-01-01T20:00:00Z",
    reason: "Late approval.",
  }), {
    ok: false,
    code: "IDENTITY_HISTORICAL",
  });

  test("review input is exact, validated, and committed atomically", () => {
    const runtime = new ArtifactCatalogRuntime();
    const registered = runtime.register(fixture.externalSkill);
    const invalid = {
      state: "invalid",
      reviewedBy: "@reviewer",
      reviewedAt: "2027-01-01T20:00:00Z",
      reason: "Invalid state.",
      secret: "leak",
    };
    assert.deepEqual(runtime.review(registered.identityId, invalid), {
      ok: false,
      code: "INVALID_CONTRACT",
    });
    assert.equal(
      runtime.inspect().entries[0].artifact.review.state,
      "pending-review",
    );
    for (const reviewedAt of ["1", "2027-02-30T00:00:00Z"]) {
      assert.deepEqual(runtime.review(registered.identityId, {
        state: "approved",
        reviewedBy: "@reviewer",
        reviewedAt,
        reason: "Invalid date.",
      }), {
        ok: false,
        code: "INVALID_CONTRACT",
      });
    }
  });
  assert.equal(runtime.review(changed.identityId, {
    state: "approved",
    reviewedBy: "@reviewer",
    reviewedAt: "2027-01-01T20:00:00Z",
    reason: "Exact replacement reviewed.",
  }).ok, true);
  assert.equal(runtime.activationDecision(changed.identityId).eligible, true);
});

test("signature verification remains unsupported and never becomes verified", () => {
  assert.deepEqual(validateArtifactIdentity(fixture.verifiedSignatureAttempt), {
    ok: false,
    code: "SIGNATURE_UNSUPPORTED",
  });
  const runtime = new ArtifactCatalogRuntime();
  const artifact = runtime.register(fixture.initialArtifact);
  assert.deepEqual(runtime.activationDecision(artifact.identityId, true), {
    ok: true,
    identityId: artifact.identityId,
    eligible: false,
    reasons: ["SIGNATURE_UNSUPPORTED"],
  });
});

test("compatibility is pinned to the exact supported host boundary", () => {
  const artifact = structuredClone(fixture.initialArtifact);
  artifact.compatibility.hostBoundary = "vscode-latest";
  assert.deepEqual(validateArtifactIdentity(artifact), {
    ok: false,
    code: "INVALID_CONTRACT",
  });
});

test("inspection is read-only and redacted export is deterministic and allowlisted", () => {
  const runtime = new ArtifactCatalogRuntime();
  runtime.register(fixture.externalSkill);
  const inspection = runtime.inspect();
  inspection.entries[0].artifact.sourceId = "mutated";
  assert.notEqual(
    runtime.inspect().entries[0].artifact.sourceId,
    "mutated",
  );
  const first = runtime.exportRedacted();
  const second = runtime.exportRedacted();
  assert.deepEqual(first, second);
  assert.equal(JSON.stringify(first).includes(fixture.externalSkill.sourceId), false);
  assert.equal("sourceId" in first.entries[0], false);
  assert.equal("reviewedBy" in first.entries[0], false);
  assert.equal("rawDefinition" in first.entries[0], false);
  assert.equal(first.entries[0].sourceIdHash.length, 64);
});

test("catalog identity and runtime stay memory-only and policy-bounded", () => {
  const runtime = new ArtifactCatalogRuntime();
  assert.equal(runtime.boundary, "catalog-policy-only");
  assert.equal("activate" in runtime, false);
  assert.equal("persist" in runtime, false);
  assert.equal("dispatch" in runtime, false);
  assert.equal("connect" in runtime, false);
  assert.equal(
    identityIdForArtifact(fixture.initialArtifact),
    identityIdForArtifact(structuredClone(fixture.initialArtifact)),
  );
});
