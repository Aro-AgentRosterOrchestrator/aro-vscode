const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const Ajv2020 = require("ajv/dist/2020").default;
const addFormats = require("ajv-formats").default;

const {
  evaluatePreferenceThreshold,
  exportBoundedDiagnostics,
  simulatePreferenceOperation,
  validatePhase10GateFixture,
} = require("../.task-temp/gate-out/test/gates/control-plane-phase10-gate");

const fixture = JSON.parse(
  fs.readFileSync(path.join(__dirname, "fixtures", "phase-10-gate.json"), "utf8"),
);
const schema = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, "..", "schema", "control-plane", "trust-gate.v1.schema.json"),
    "utf8",
  ),
);
const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv);
const validateSchema = ajv.compile(schema);

test("Phase 10 fixture passes strict schema and contract evaluator", () => {
  assert.equal(validateSchema(fixture), true, JSON.stringify(validateSchema.errors));
  assert.deepEqual(validatePhase10GateFixture(fixture), { ok: true });
});

test("preference scopes and operations are reversible presentation simulations", () => {
  assert.deepEqual(
    [...new Set(fixture.preferences.map((preference) => preference.scope))].sort(),
    ["permanent", "session", "user", "workspace"],
  );
  assert.deepEqual(
    [...new Set(fixture.preferences.map((preference) => preference.state))].sort(),
    ["active", "inactive", "rejected"],
  );
  for (const operation of fixture.preferenceOperations) {
    const preference = fixture.preferences.find(
      (candidate) => candidate.preferenceId === operation.preferenceId,
    );
    const result = simulatePreferenceOperation(preference, operation);
    assert.equal(result.ok, true);
    assert.equal(result.effect, "simulation-only");
  }

  const narrowed = simulatePreferenceOperation(
    fixture.preferences[1],
    fixture.preferenceOperations[1],
  );
  assert.deepEqual(narrowed, {
    ok: true,
    effect: "simulation-only",
    state: "active",
    scope: "session",
  });
  assert.equal(
    simulatePreferenceOperation(fixture.preferences[1], {
      ...fixture.preferenceOperations[2],
      beforeState: "inactive",
    }).ok,
    false,
  );
  const widened = structuredClone(fixture.preferenceOperations[1]);
  widened.narrowedScope = "user";
  assert.equal(
    simulatePreferenceOperation(fixture.preferences[1], widened).ok,
    false,
  );
});

test("authority surfaces never expand from preferences or studies", () => {
  const surfaces = [
    "tools",
    "permissions",
    "trust",
    "routing",
    "modelPolicy",
    "approval",
    "substantiveBehavior",
  ];
  for (const authority of [
    fixture.authorityContract.authority,
    fixture.studies.authority,
    ...fixture.preferences.map((preference) => preference.authority),
    ...fixture.preferenceOperations.map((operation) => operation.authority),
  ]) {
    assert.deepEqual(Object.keys(authority), surfaces);
    assert.equal(Object.values(authority).every((value) => value === false), true);
  }
  for (const surface of surfaces) {
    const changed = structuredClone(fixture);
    changed.preferences[0].authority[surface] = true;
    assert.equal(validateSchema(changed), false);
    assert.equal(validatePhase10GateFixture(changed).ok, false);
  }
});

test("VAL-022 through VAL-025 remain synthetic conservative P2-open", () => {
  assert.deepEqual(
    fixture.studies.ordered.map((study) => study.validationItem),
    ["VAL-022", "VAL-023", "VAL-024", "VAL-025"],
  );
  for (const study of fixture.studies.ordered) {
    assert.equal(study.syntheticOnly, true);
    assert.equal(study.realUserValidation, false);
    assert.equal(study.authoritativeEvidence, false);
    assert.equal(study.disposition, "conservative-synthetic-P2-open");
    assert.equal(study.policyActivation, false);
  }
  assert.deepEqual(evaluatePreferenceThreshold({
    correctionCount: 2,
    strongAlways: false,
  }), {
    ok: true,
    eligible: true,
    confidence: "tentative",
    reason: "two-corrections",
  });
  assert.equal(evaluatePreferenceThreshold({
    correctionCount: 0,
    strongAlways: true,
  }).eligible, true);
  assert.equal(evaluatePreferenceThreshold({
    correctionCount: 1,
    strongAlways: false,
  }).eligible, false);
  assert.equal(
    fixture.studies.ordered[3].scenarios.some((scenario) =>
      scenario.deactivated === true &&
      scenario.postState === "inactive" &&
      scenario.nonExpansion === true),
    true,
  );
  const scopes = fixture.studies.ordered[3].scenarios
    .map((scenario) => scenario.scope)
    .filter(Boolean);
  assert.deepEqual(
    new Set(scopes),
    new Set(["session", "workspace", "user", "permanent"]),
  );

  const promoted = structuredClone(fixture);
  promoted.studies.ordered[3].policyActivation = true;
  assert.equal(validatePhase10GateFixture(promoted).ok, false);
});

test("disabled states and tone profiles preserve stable safety semantics", () => {
  const disabled = fixture.studies.ordered[1].scenarios;
  assert.equal(disabled.length, 7);
  assert.equal(disabled.every((scenario) =>
    scenario.personalityEnabled === false &&
    scenario.stateTextPreserved &&
    scenario.riskTextPreserved &&
    scenario.evidenceTextPreserved &&
    scenario.actionTextPreserved), true);

  const profiles = fixture.studies.ordered[2].scenarios;
  assert.deepEqual(new Set(profiles.map((profile) => profile.profile)), new Set([
    "Heroic",
    "Neutral",
    "Minimal",
  ]));
  assert.equal(new Set(profiles.map((profile) => profile.semanticDigest)).size, 1);
  assert.equal(new Set(profiles.map((profile) => profile.warningDigest)).size, 1);
});

test("diagnostic export is bounded, deterministic, allowlisted, and local", () => {
  const exported = exportBoundedDiagnostics(fixture.diagnostics);
  assert.equal(exported.ok, true);
  assert.equal(exported.bounded, true);
  assert.equal(exported.redacted, true);
  assert.equal(exported.external, false);
  assert.deepEqual(
    Object.keys(exported.entries[0]),
    fixture.diagnostics.allowlist,
  );
  assert.deepEqual(exported.source, fixture.diagnostics.source);

  for (const mutate of [
    (copy) => { copy.maxEntries = 9; },
    (copy) => { copy.allowlist.push("rawTranscript"); },
    (copy) => { copy.entries[0].secret = "forbidden"; },
    (copy) => { copy.externalExport = true; },
    (copy) => { copy.source.immutable = false; },
    (copy) => { copy.redaction.privatePaths = false; },
    (copy) => { copy.entries[0].agentId = "/home/user/.ssh/id_rsa"; },
    (copy) => { copy.entries[0].approvalId = "ghp_secretvalue"; },
    (copy) => { copy.entries[0].approvalId = "secret-abc123"; },
    (copy) => { copy.entries[0].approvalId = "token-abc123"; },
    (copy) => { copy.entries[0].approvalId = "password-abc123"; },
    (copy) => { copy.entries[0].approvalId = "secrets"; },
    (copy) => { copy.entries[0].approvalId = "tokens"; },
    (copy) => { copy.entries[0].approvalId = "passwords"; },
    (copy) => { copy.entries[0].approvalId = "drive"; },
    (copy) => { copy.entries[0].approvalId = "path"; },
    (copy) => { copy.entries[0].approvalId = "c:.ssh"; },
    (copy) => { copy.source.producer = "ghp_secretvalue"; },
    (copy) => { copy.source.producer = "/home/user/.ssh/id_rsa"; },
  ]) {
    const changed = structuredClone(fixture);
    mutate(changed.diagnostics);
    assert.equal(exportBoundedDiagnostics(changed.diagnostics).ok, false);
  }
  const badScenario = structuredClone(fixture);
  badScenario.studies.ordered[2].scenarios[0].scenario = "arbitrary";
  assert.equal(validatePhase10GateFixture(badScenario).ok, false);
  const badProfile = structuredClone(fixture);
  delete badProfile.studies.ordered[2].scenarios[0].semanticDigest;
  assert.equal(validatePhase10GateFixture(badProfile).ok, false);
  const swappedScope = structuredClone(fixture);
  swappedScope.studies.ordered[3].scenarios[0].scope = "permanent";
  assert.equal(validatePhase10GateFixture(swappedScope).ok, false);
});

test("threat boundaries and privacy controls fail closed", () => {
  assert.deepEqual(
    fixture.threatModel.boundaries.map((boundary) => boundary.surface),
    [
      "extension-message",
      "webview",
      "tool",
      "mcp",
      "host-api",
      "network",
      "filesystem",
      "external-artifact",
    ],
  );
  for (const mutate of [
    (copy) => { copy.threatModel.boundaries[0].inputTrust = "trusted"; },
    (copy) => { copy.threatModel.boundaries[4].externalAllowed = true; },
    (copy) => { copy.threatModel.privacyControls.retentionPolicyAccepted = true; },
    (copy) => { copy.threatModel.privacyControls.rawLogs = true; },
    (copy) => { copy.threatModel.reviewCriteria.failureClosed = false; },
  ]) {
    const changed = structuredClone(fixture);
    mutate(changed);
    assert.equal(validatePhase10GateFixture(changed).ok, false);
  }
  const weakMitigation = structuredClone(fixture);
  weakMitigation.threatModel.boundaries[0].mitigations =
    ["does-not-mitigate"];
  assert.equal(validatePhase10GateFixture(weakMitigation).ok, false);
});

test("strict v1 version and zero production operations are required", () => {
  const future = structuredClone(fixture);
  future.schemaVersion = 2;
  assert.deepEqual(validatePhase10GateFixture(future), {
    ok: false,
    code: "VERSION_MISMATCH",
  });
  assert.equal(validateSchema(future), false);

  for (const operation of Object.keys(fixture.operations)) {
    if (operation === "externalEffects") continue;
    const changed = structuredClone(fixture);
    changed.operations[operation] = 1;
    assert.equal(validatePhase10GateFixture(changed).ok, false);
    assert.equal(validateSchema(changed), false);
  }
});

test("malformed timestamps fail closed without throwing", () => {
  for (const mutate of [
    (copy) => { copy.evaluatedAt = "2027-13-01T23:15:00Z"; },
    (copy) => { copy.preferences[0].source.capturedAt = "2027-02-30T23:00:00Z"; },
    (copy) => { copy.diagnostics.source.capturedAt = "not-a-date"; },
  ]) {
    const changed = structuredClone(fixture);
    mutate(changed);
    assert.doesNotThrow(() => validatePhase10GateFixture(changed));
    assert.equal(validatePhase10GateFixture(changed).ok, false);
  }
});
