const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const {
  validatePhase3GateFixture,
} = require("../.task-temp/gate-out/test/gates/control-plane-phase3-gate");
const {
  validatePhase4GateFixture,
} = require("../.task-temp/gate-out/test/gates/control-plane-phase4-gate");

function fixture(name) {
  return JSON.parse(
    fs.readFileSync(path.join(__dirname, "fixtures", name), "utf8"),
  );
}

test("Phase 4 fixture closes only local durability and excluded host recovery", () => {
  const phase4 = fixture("phase-4-gate.json");
  assert.deepEqual(validatePhase4GateFixture(phase4), { ok: true });
  assert.deepEqual(
    phase4.recoveryDispositionCases.map(({ caseId, disposition }) => ({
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

test("Phase 4 gate remains compatible with the Phase 3 fixture", () => {
  assert.deepEqual(
    validatePhase3GateFixture(fixture("phase-3-gate.json")),
    { ok: true },
  );
});

test("Phase 4 rejects migrations and broadened recovery fixtures", () => {
  const phase4 = fixture("phase-4-gate.json");
  assert.deepEqual(validatePhase4GateFixture({
    ...phase4,
    schemaVersion: 2,
  }), { ok: false, code: "VERSION_MISMATCH" });
  const replay = structuredClone(phase4);
  replay.recoveryDispositionCases[0].replayPermitted = true;
  assert.deepEqual(validatePhase4GateFixture(replay), {
    ok: false,
    code: "INVALID_CONTRACT",
  });
});
