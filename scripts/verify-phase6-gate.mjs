import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { validatePhase6GateFixture } from "../.task-temp/gate-out/test/gates/control-plane-phase6-gate.js";
import { validatePhase5GateFixture } from "../.task-temp/gate-out/test/gates/control-plane-phase5-gate.js";

const repositoryRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const read = (name) =>
  JSON.parse(
    fs.readFileSync(path.join(repositoryRoot, "test", "fixtures", name), "utf8"),
  );
const fixture = read("phase-6-gate.json");
const phase5Fixture = read("phase-5-gate.json");
const schema = JSON.parse(
  fs.readFileSync(
    path.join(
      repositoryRoot,
      "schema",
      "control-plane",
      "routing-planning.v1.schema.json",
    ),
    "utf8",
  ),
);
const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv);
const validateSchema = ajv.compile(schema);
const phase6 = validatePhase6GateFixture(fixture);
const phase5 = validatePhase5GateFixture(phase5Fixture);

if (!phase6.ok) {
  console.error("Phase 6 routing fixture contract failed.");
  process.exitCode = 1;
} else if (!phase5.ok) {
  console.error("Phase 6 broke the Phase 5 authority boundary.");
  process.exitCode = 1;
} else if (!validateSchema(fixture)) {
  console.error(
    `Phase 6 fixture failed strict schema: ${JSON.stringify(validateSchema.errors)}.`,
  );
  process.exitCode = 1;
} else {
  console.log(
    "Phase 6 gate passed: deterministic conservative planning and bounded least-privileged fallback only; no host, session, model, tool, MCP, skill, execution, dispatch, or external effect.",
  );
}
