import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { validatePhase8GateFixture } from "../.task-temp/gate-out/test/gates/control-plane-phase8-gate.js";
import { validatePhase7GateFixture } from "../.task-temp/gate-out/test/gates/control-plane-phase7-gate.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const readFixture = (name) =>
  JSON.parse(fs.readFileSync(path.join(root, "test", "fixtures", name), "utf8"));
const fixture = readFixture("phase-8-gate.json");
const phase7 = readFixture("phase-7-gate.json");
const schema = JSON.parse(
  fs.readFileSync(
    path.join(root, "schema", "control-plane", "judging-gate.v1.schema.json"),
    "utf8",
  ),
);
const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv);
const validateSchema = ajv.compile(schema);
const result = validatePhase8GateFixture(fixture);

if (!result.ok) {
  console.error("Phase 8 judging fixture contract failed.");
  process.exitCode = 1;
} else if (!validatePhase7GateFixture(phase7).ok) {
  console.error("Phase 8 broke the Phase 7 independence contract.");
  process.exitCode = 1;
} else if (!validateSchema(fixture)) {
  console.error(`Phase 8 fixture failed strict schema: ${JSON.stringify(validateSchema.errors)}.`);
  process.exitCode = 1;
} else {
  console.log(
    "Phase 8 gate passed: strict deterministic read-only Preflight, Quality, recovery, synthesis, disagreement, independence, and unvalidated calibration contracts only; zero Judge/model/host/runtime/dispatch/mutation/publication effects.",
  );
}
