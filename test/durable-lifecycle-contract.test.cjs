const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const {
  validateArtifactCatalogContract,
} = require("../.task-temp/contract-out/test/contracts/artifact-catalog-contract");
const {
  validateDurableLifecycleContract,
} = require("../.task-temp/contract-out/test/contracts/durable-lifecycle-contract");

function fixture(name) {
  return JSON.parse(
    fs.readFileSync(path.join(__dirname, "fixtures", name), "utf8"),
  );
}

test("Durable lifecycle fixture closes only local durability and excluded host recovery", () => {
  const ledger = fixture("durable-lifecycle-contract.json");
  assert.deepEqual(validateDurableLifecycleContract(ledger), { ok: true });
  assert.deepEqual(
    ledger.recoveryDispositionCases.map(({ caseId, disposition }) => ({
      caseId,
      disposition,
    })),
    [
      { caseId: "missing-correlation", disposition: "Excluded" },
      { caseId: "missing-authoritative-evidence", disposition: "Excluded" },
      { caseId: "cancellation", disposition: "Excluded" },
      { caseId: "disconnect", disposition: "Excluded" },
      { caseId: "host-recovery", disposition: "Excluded" },
    ],
  );
});

test("Durable lifecycle contract remains compatible with the Artifact catalog fixture", () => {
  assert.deepEqual(
    validateArtifactCatalogContract(fixture("catalog-contract.json")),
    { ok: true },
  );
});

test("Durable lifecycle rejects migrations and broadened recovery fixtures", () => {
  const ledger = fixture("durable-lifecycle-contract.json");
  assert.deepEqual(validateDurableLifecycleContract({
    ...ledger,
    schemaVersion: 2,
  }), { ok: false, code: "VERSION_MISMATCH" });
  const replay = structuredClone(ledger);
  replay.recoveryDispositionCases[0].replayPermitted = true;
  assert.deepEqual(validateDurableLifecycleContract(replay), {
    ok: false,
    code: "INVALID_CONTRACT",
  });
});
