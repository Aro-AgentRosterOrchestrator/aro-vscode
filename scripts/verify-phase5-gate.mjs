import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { validatePhase5GateFixture } from "../.task-temp/gate-out/test/gates/control-plane-phase5-gate.js";
import { validatePhase4GateFixture } from "../.task-temp/gate-out/test/gates/control-plane-phase4-gate.js";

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
const fixture = readFixture("phase-5-gate.json");
const phase4Fixture = readFixture("phase-4-gate.json");
const schema = JSON.parse(
  fs.readFileSync(
    path.join(
      repositoryRoot,
      "schema",
      "control-plane",
      "authority-gate.v1.schema.json",
    ),
    "utf8",
  ),
);
const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv);
const validateSchema = ajv.compile(schema);
const phase5 = validatePhase5GateFixture(fixture);
const phase4 = validatePhase4GateFixture(phase4Fixture);

let failure = "";
if (!phase5.ok) {
  failure = "Phase 5 fixture contract failed.";
} else if (!phase4.ok) {
  failure = "Phase 5 broke the Phase 4 fixture contract.";
} else if (!validateSchema(fixture)) {
  failure = `Phase 5 fixture failed strict schema: ${JSON.stringify(validateSchema.errors)}.`;
} else if (
  Object.values(fixture.hostOperations).some(Boolean) ||
  fixture.compensation.impliesRollback !== false ||
  Object.values(fixture.skillAuthority).some(Boolean)
) {
  failure = "Phase 5 gate admitted host operation, rollback, or skill authority.";
}

if (failure !== "") {
  console.error(`Phase 5 gate failed: ${failure}`);
  process.exitCode = 1;
} else {
  console.log(
    "Phase 5 gate passed: strict fail-closed authority contract only; host, session, tool, MCP, skill, model, cost, behavior, and Skills-over-MCP operations remain Excluded.",
  );
}
