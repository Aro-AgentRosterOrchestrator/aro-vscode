import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { validatePhase9GateFixture } from "../.task-temp/gate-out/test/gates/control-plane-phase9-gate.js";
import { validatePhase8GateFixture } from "../.task-temp/gate-out/test/gates/control-plane-phase8-gate.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const readFixture = (name) =>
  JSON.parse(fs.readFileSync(path.join(root, "test", "fixtures", name), "utf8"));
const fixture = readFixture("phase-9-gate.json");
const phase8 = readFixture("phase-8-gate.json");
const schema = JSON.parse(
  fs.readFileSync(
    path.join(root, "schema", "control-plane", "evolution-gate.v1.schema.json"),
    "utf8",
  ),
);
const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv);
const validateSchema = ajv.compile(schema);

if (!validatePhase9GateFixture(fixture).ok) {
  console.error("Phase 9 Evolution fixture contract failed.");
  process.exitCode = 1;
} else if (!validatePhase8GateFixture(phase8).ok) {
  console.error("Phase 9 broke the Phase 8 quality contract.");
  process.exitCode = 1;
} else if (!validateSchema(fixture)) {
  console.error(
    `Phase 9 fixture failed strict schema: ${JSON.stringify(validateSchema.errors)}.`,
  );
  process.exitCode = 1;
} else {
  console.log(
    "Phase 9 gate passed: append-only gap, threshold, digest, role, exact simulated apply/regression/guarded inverse, retention, and open-risk contracts only; zero catalog/artifact/activation/host/model/tool/session/network/publication/runtime effects.",
  );
}
