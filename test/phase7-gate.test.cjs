const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const {
  validatePhase7GateFixture,
} = require("../.task-temp/gate-out/test/gates/control-plane-phase7-gate");

const fixture = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, "fixtures", "phase-7-gate.json"),
    "utf8",
  ),
);

test("Phase 7 fixture enforces the gate-only model policy boundary", () => {
  assert.deepEqual(validatePhase7GateFixture(fixture), { ok: true });
});

test("Phase 7 schema strictly rejects host, selection, and policy mutation", () => {
  const Ajv2020 = require("ajv/dist/2020").default;
  const addFormats = require("ajv-formats").default;
  const schema = JSON.parse(
    fs.readFileSync(
      path.join(
        __dirname,
        "..",
        "schema",
        "control-plane",
        "model-policy-gate.v1.schema.json",
      ),
      "utf8",
    ),
  );
  const ajv = new Ajv2020({ allErrors: true, strict: true });
  addFormats(ajv);
  const validate = ajv.compile(schema);
  assert.equal(validate(fixture), true, JSON.stringify(validate.errors));
  for (const mutation of [
    (copy) => {
      copy.operations.hostCalls = 1;
    },
    (copy) => {
      copy.operations.modelSelections = 1;
    },
    (copy) => {
      copy.operations.policyMutations = 1;
    },
  ]) {
    const invalid = structuredClone(fixture);
    mutation(invalid);
    assert.equal(validate(invalid), false);
  }
});

test("hard-global policy cannot be overridden and availability is host-owned", () => {
  const overridden = structuredClone(fixture);
  overridden.resolutionCases[0].policies[1].orderedModelIds =
    ["model-blocked-001"];
  assert.deepEqual(validatePhase7GateFixture(overridden), {
    ok: false,
    code: "INVALID_CONTRACT",
  });

  const declarationPromoted = structuredClone(fixture);
  declarationPromoted.resolutionCases[1].candidates[0].availability = {
    state: "available",
    source: "declaration",
  };
  assert.deepEqual(validatePhase7GateFixture(declarationPromoted), {
    ok: false,
    code: "INVALID_CONTRACT",
  });

  const lowerBlock = structuredClone(fixture);
  lowerBlock.resolutionCases[0].policies[1].blockedModelIds =
    ["model-task-001"];
  lowerBlock.resolutionCases[0].expected.resolvedModelId =
    "model-workspace-001";
  lowerBlock.resolutionCases[0].expected.policySource = "workspace";
  assert.deepEqual(validatePhase7GateFixture(lowerBlock), { ok: true });
});

test("eligible requests resolve directly and incompatible requests fall back", () => {
  const direct = structuredClone(fixture);
  const caseValue = direct.resolutionCases[1];
  caseValue.candidates[0].availability.state = "available";
  caseValue.expected.resolvedModelId = caseValue.requestedModelId;
  caseValue.expected.policySource = "task";
  caseValue.expected.fallbackReason = "no-fallback";
  assert.deepEqual(validatePhase7GateFixture(direct), { ok: true });

  const incompatible = structuredClone(fixture);
  incompatible.resolutionCases[0].policies[0].blockedModelIds = [];
  incompatible.resolutionCases[0].candidates[0].compatibility.state =
    "incompatible";
  incompatible.resolutionCases[0].expected.fallbackReason =
    "requested-model-incompatible";
  assert.deepEqual(validatePhase7GateFixture(incompatible), { ok: true });
});

test("unknown compatibility, unknown quality, and stale or revoked evidence fail gates", () => {
  const compatibility = structuredClone(fixture);
  compatibility.resolutionCases[2].candidates[0].compatibility = {
    state: "compatible",
    source: "host-observed",
  };
  assert.deepEqual(validatePhase7GateFixture(compatibility), {
    ok: false,
    code: "INVALID_CONTRACT",
  });

  const quality = structuredClone(fixture);
  quality.weighting.candidates[1].best = true;
  assert.deepEqual(validatePhase7GateFixture(quality), {
    ok: false,
    code: "INVALID_CONTRACT",
  });

  const stale = structuredClone(fixture);
  stale.evidencePolicy.acceptedEvidenceIds.push("evidence-stale-001");
  assert.deepEqual(validatePhase7GateFixture(stale), {
    ok: false,
    code: "INVALID_CONTRACT",
  });

  const futureObserved = structuredClone(fixture);
  futureObserved.evidencePolicy.records[0].observedAt =
    "2028-01-01T00:00:00Z";
  futureObserved.evidencePolicy.records[0].freshUntil =
    "2028-02-01T00:00:00Z";
  assert.deepEqual(validatePhase7GateFixture(futureObserved), {
    ok: false,
    code: "INVALID_CONTRACT",
  });
});

test("learned policy remains disabled and degraded review fails closed", () => {
  const learned = structuredClone(fixture);
  learned.learnedPolicy.enabled = true;
  assert.deepEqual(validatePhase7GateFixture(learned), {
    ok: false,
    code: "INVALID_CONTRACT",
  });

  const review = structuredClone(fixture);
  review.reviewIndependence.candidates[1].availability.state = "available";
  assert.deepEqual(validatePhase7GateFixture(review), {
    ok: false,
    code: "INVALID_CONTRACT",
  });

  const future = structuredClone(fixture);
  future.schemaVersion = 2;
  assert.deepEqual(validatePhase7GateFixture(future), {
    ok: false,
    code: "VERSION_MISMATCH",
  });
});
