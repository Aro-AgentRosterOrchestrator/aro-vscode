const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const {
  evaluateExactApproval,
  validatePhase5GateFixture,
} = require("../.task-temp/gate-out/test/gates/control-plane-phase5-gate");
const {
  validatePhase4GateFixture,
} = require("../.task-temp/gate-out/test/gates/control-plane-phase4-gate");

function fixture(name) {
  return JSON.parse(
    fs.readFileSync(path.join(__dirname, "fixtures", name), "utf8"),
  );
}

test("Phase 5 fixture models a contract-only fail-closed authority boundary", () => {
  const phase5 = fixture("phase-5-gate.json");
  assert.deepEqual(validatePhase5GateFixture(phase5), { ok: true });
  assert.deepEqual(
    phase5.capabilities.map(({ kind }) => kind),
    ["agent", "tool", "mcp", "skill", "model"],
  );
  assert.ok(
    phase5.capabilities.every(
      ({ selected, effective, permission }) =>
        selected.ids.length === 0 &&
        effective.ids.length === 0 &&
        permission.state === "unknown",
    ),
  );
  assert.ok(Object.values(phase5.hostOperations).every((value) => !value));
  assert.ok(Object.values(phase5.excludedClaims).every(
    ({ disposition, claimsPermitted, operationPermitted }) =>
      disposition === "Excluded" && !claimsPermitted && !operationPermitted,
  ));
});

test("Phase 5 exact approval rejects stale, expired, broadened, and denied use", () => {
  const phase5 = fixture("phase-5-gate.json");
  const exact = phase5.approvalCases[0].approval;
  const evaluate = (approval, hostDecision = "allow") =>
    evaluateExactApproval(
      approval,
      phase5.currentTarget,
      phase5.expectedApproval,
      phase5.evaluatedAt,
      hostDecision,
    );

  assert.deepEqual(evaluate(exact), {
    code: "APPROVAL_CONTRACT_VALID",
    contractValid: true,
    executionAuthorized: false,
  });
  assert.equal(
    evaluate({ ...exact, operation: "different-operation" }).code,
    "WRONG_OPERATION",
  );
  assert.equal(
    evaluate({ ...exact, effect: "side-effect" }).code,
    "WRONG_EFFECT",
  );
  assert.equal(
    evaluate({ ...exact, scope: "different-scope" }).code,
    "WRONG_SCOPE",
  );
  assert.equal(
    evaluate({ ...exact, preconditions: ["not-met"] }).code,
    "PRECONDITION_NOT_MET",
  );
  assert.equal(evaluate(exact, "deny").code, "HOST_DENIED");
  assert.equal(evaluate(exact, "deny").executionAuthorized, false);
});

test("Phase 5 rejects authority promotion, skill grants, and rollback claims", () => {
  const phase5 = fixture("phase-5-gate.json");
  const promoted = structuredClone(phase5);
  promoted.minimumAuthority.declarationPromotesSelection = true;
  assert.deepEqual(validatePhase5GateFixture(promoted), {
    ok: false,
    code: "INVALID_CONTRACT",
  });

  test("compensation approval is independently exact, current, and denied by host", () => {
    const phase5 = fixture("phase-5-gate.json");
    for (const mutation of [
      (value) => {
        value.compensation.approval.expiresAt = "2027-01-01T19:59:59Z";
      },
      (value) => {
        value.compensation.currentTarget.digest =
          "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";
      },
      (value) => {
        value.compensation.expectedApproval.scope = "different-scope";
      },
      (value) => {
        value.compensation.hostDecision = "deny";
      },
    ]) {
      const invalid = structuredClone(phase5);
      mutation(invalid);
      assert.deepEqual(validatePhase5GateFixture(invalid), {
        ok: false,
        code: "INVALID_CONTRACT",
      });
    }
  });

  const skillGrant = structuredClone(phase5);
  skillGrant.skillAuthority.grantsMcp = true;
  assert.deepEqual(validatePhase5GateFixture(skillGrant), {
    ok: false,
    code: "INVALID_CONTRACT",
  });

  const rollback = structuredClone(phase5);
  rollback.compensation.impliesRollback = true;
  assert.deepEqual(validatePhase5GateFixture(rollback), {
    ok: false,
    code: "INVALID_CONTRACT",
  });

  const selected = structuredClone(phase5);
  selected.capabilities[1].selected = {
    ids: ["tool-inspect-contract"],
    source: "host-observed",
  };
  assert.deepEqual(validatePhase5GateFixture(selected), {
    ok: false,
    code: "INVALID_CONTRACT",
  });
});

test("Phase 5 remains compatible with Phase 4 and rejects new versions", () => {
  const phase5 = fixture("phase-5-gate.json");
  assert.deepEqual(
    validatePhase4GateFixture(fixture("phase-4-gate.json")),
    { ok: true },
  );
  assert.deepEqual(
    validatePhase5GateFixture({ ...phase5, schemaVersion: 2 }),
    { ok: false, code: "VERSION_MISMATCH" },
  );
});

test("Phase 5 timestamps require canonical UTC in runtime and schema", async () => {
  const phase5 = fixture("phase-5-gate.json");
  const invalid = structuredClone(phase5);
  invalid.evaluatedAt = "2027-01-01T20:00:00+00:00";
  assert.deepEqual(validatePhase5GateFixture(invalid), {
    ok: false,
    code: "INVALID_CONTRACT",
  });

  const Ajv2020 = require("ajv/dist/2020").default;
  const addFormats = require("ajv-formats").default;
  const schema = JSON.parse(
    fs.readFileSync(
      path.join(
        __dirname,
        "..",
        "schema",
        "control-plane",
        "authority-gate.v1.schema.json",
      ),
      "utf8",
    ),
  );
  const ajv = new Ajv2020({ allErrors: true, strict: true });
  addFormats(ajv);
  assert.equal(ajv.compile(schema)(invalid), false);
});
