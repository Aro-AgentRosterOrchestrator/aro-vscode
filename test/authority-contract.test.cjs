const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const {
  evaluateExactApproval,
  validateAuthorityContract,
} = require("../.task-temp/contract-out/test/contracts/authority-contract");
const {
  validateDurableLifecycleContract,
} = require("../.task-temp/contract-out/test/contracts/durable-lifecycle-contract");

function fixture(name) {
  return JSON.parse(
    fs.readFileSync(path.join(__dirname, "fixtures", name), "utf8"),
  );
}

test("Authority fixture models a contract-only fail-closed authority boundary", () => {
  const authority = fixture("authority-contract.json");
  assert.deepEqual(validateAuthorityContract(authority), { ok: true });
  assert.deepEqual(
    authority.capabilities.map(({ kind }) => kind),
    ["agent", "tool", "mcp", "skill", "model"],
  );
  assert.ok(
    authority.capabilities.every(
      ({ selected, effective, permission }) =>
        selected.ids.length === 0 &&
        effective.ids.length === 0 &&
        permission.state === "unknown",
    ),
  );
  assert.ok(Object.values(authority.hostOperations).every((value) => !value));
  assert.ok(Object.values(authority.excludedClaims).every(
    ({ disposition, claimsPermitted, operationPermitted }) =>
      disposition === "Excluded" && !claimsPermitted && !operationPermitted,
  ));
});

test("Authority exact approval rejects stale, expired, broadened, and denied use", () => {
  const authority = fixture("authority-contract.json");
  const exact = authority.approvalCases[0].approval;
  const evaluate = (approval, hostDecision = "allow") =>
    evaluateExactApproval(
      approval,
      authority.currentTarget,
      authority.expectedApproval,
      authority.evaluatedAt,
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

test("Authority rejects authority promotion, skill grants, and rollback claims", () => {
  const authority = fixture("authority-contract.json");
  const promoted = structuredClone(authority);
  promoted.minimumAuthority.declarationPromotesSelection = true;
  assert.deepEqual(validateAuthorityContract(promoted), {
    ok: false,
    code: "INVALID_CONTRACT",
  });

  test("compensation approval is independently exact, current, and denied by host", () => {
    const authority = fixture("authority-contract.json");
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
      const invalid = structuredClone(authority);
      mutation(invalid);
      assert.deepEqual(validateAuthorityContract(invalid), {
        ok: false,
        code: "INVALID_CONTRACT",
      });
    }
  });

  const skillGrant = structuredClone(authority);
  skillGrant.skillAuthority.grantsMcp = true;
  assert.deepEqual(validateAuthorityContract(skillGrant), {
    ok: false,
    code: "INVALID_CONTRACT",
  });

  const rollback = structuredClone(authority);
  rollback.compensation.impliesRollback = true;
  assert.deepEqual(validateAuthorityContract(rollback), {
    ok: false,
    code: "INVALID_CONTRACT",
  });

  const selected = structuredClone(authority);
  selected.capabilities[1].selected = {
    ids: ["tool-inspect-contract"],
    source: "host-observed",
  };
  assert.deepEqual(validateAuthorityContract(selected), {
    ok: false,
    code: "INVALID_CONTRACT",
  });
});

test("Authority remains compatible with Durable lifecycle and rejects new versions", () => {
  const authority = fixture("authority-contract.json");
  assert.deepEqual(
    validateDurableLifecycleContract(fixture("durable-lifecycle-contract.json")),
    { ok: true },
  );
  assert.deepEqual(
    validateAuthorityContract({ ...authority, schemaVersion: 2 }),
    { ok: false, code: "VERSION_MISMATCH" },
  );
});

test("Authority timestamps require canonical UTC in runtime and schema", async () => {
  const authority = fixture("authority-contract.json");
  const invalid = structuredClone(authority);
  invalid.evaluatedAt = "2027-01-01T20:00:00+00:00";
  assert.deepEqual(validateAuthorityContract(invalid), {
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
        "authority.v1.schema.json",
      ),
      "utf8",
    ),
  );
  const ajv = new Ajv2020({ allErrors: true, strict: true });
  addFormats(ajv);
  assert.equal(ajv.compile(schema)(invalid), false);
});
