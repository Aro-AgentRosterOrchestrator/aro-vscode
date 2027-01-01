import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

const require = createRequire(import.meta.url);
const {
  DurableLifecycleLedger,
  DURABLE_LIFECYCLE_STORAGE_KEY,
} = require("../out/durable-lifecycle-ledger.js");
const {
  runDispatchReadyDryRun,
} = require("../out/control-plane-lifecycle.js");
const {
  validatePhase3GateFixture,
} = require("../.task-temp/gate-out/test/gates/control-plane-phase3-gate.js");
const {
  validatePhase4GateFixture,
} = require("../.task-temp/gate-out/test/gates/control-plane-phase4-gate.js");

const repositoryRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const readFixture = (name) =>
  JSON.parse(
    fs.readFileSync(
      path.join(repositoryRoot, "test", "fixtures", name),
      "utf8",
    ),
  );

class MemoryStorage {
  values = new Map();

  get(key) {
    return this.values.get(key);
  }

  async update(key, value) {
    this.values.set(key, structuredClone(value));
  }
}

const phase4Fixture = readFixture("phase-4-gate.json");
const phase3Fixture = readFixture("phase-3-gate.json");
const dryRunFixture = readFixture("control-plane-dry-run.json");
const phase4Gate = validatePhase4GateFixture(phase4Fixture);
const phase3Gate = validatePhase3GateFixture(phase3Fixture);
const schema = JSON.parse(
  fs.readFileSync(
    path.join(
      repositoryRoot,
      "schema",
      "control-plane",
      "durable-lifecycle.v1.schema.json",
    ),
    "utf8",
  ),
);
const calculation = runDispatchReadyDryRun(dryRunFixture.input);
const storage = new MemoryStorage();
const ledger = new DurableLifecycleLedger(storage);
const appended = await ledger.append(
  dryRunFixture.input,
  calculation,
  phase4Fixture.attempt,
);
const inspection = await new DurableLifecycleLedger(storage).inspect();
const envelope = storage.get(DURABLE_LIFECYCLE_STORAGE_KEY);
const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv);
const validateSchema = ajv.compile(schema);
const duplicate = await new DurableLifecycleLedger(storage).append(
  dryRunFixture.input,
  calculation,
);

let failure = "";
if (!phase4Gate.ok) {
  failure = "Phase 4 fixture contract failed.";
} else if (!phase3Gate.ok) {
  failure = "Phase 4 gate broke Phase 3 fixture compatibility.";
} else if (!calculation.ok || calculation.disposition !== "approved") {
  failure = "Dispatch-ready calculation did not provide the durable snapshot.";
} else if (!appended.ok || appended.duplicate) {
  failure = "Durable append did not persist a new attempt.";
} else if (!duplicate.ok || !duplicate.duplicate) {
  failure = "Exact durable redelivery was not an idempotent no-op.";
} else if (!inspection.ok) {
  failure = `Durable envelope failed integrity: ${inspection.code}.`;
} else if (!validateSchema(envelope)) {
  failure = `Durable envelope failed strict schema: ${JSON.stringify(validateSchema.errors)}.`;
} else if (
  envelope.events.length !== 1 ||
  envelope.events[0].attempt.state !== "DispatchReady" ||
  envelope.events[0].attempt.snapshot.externalEffects.length !== 0
) {
  failure = "Durable envelope crossed the dispatch-ready/local-only boundary.";
} else if (
  JSON.stringify(envelope).includes("sessionHistory") ||
  JSON.stringify(envelope).includes("Completed") ||
  JSON.stringify(envelope).includes("Dispatched") ||
  phase4Fixture.recoveryDispositionCases.some(
    ({ disposition, replayPermitted, outcomeDisposition }) =>
      disposition !== "Excluded" ||
      replayPermitted !== false ||
      outcomeDisposition !== "Outcome Unknown",
  )
) {
  failure = "Phase 4 persisted host-private state or permitted blind recovery replay.";
}

if (failure !== "") {
  console.error(`Phase 4 gate failed: ${failure}`);
  process.exitCode = 1;
} else {
  console.log(
    "Phase 4 gate passed: strict local workspaceState durability, integrity, no-op duplicate handling, and excluded no-replay host recovery.",
  );
}
