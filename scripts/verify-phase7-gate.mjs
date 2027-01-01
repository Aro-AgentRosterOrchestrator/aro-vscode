import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { validatePhase7GateFixture } from "../.task-temp/gate-out/test/gates/control-plane-phase7-gate.js";
import { validatePhase6GateFixture } from "../.task-temp/gate-out/test/gates/control-plane-phase6-gate.js";

const repositoryRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const read = (name) =>
  JSON.parse(
    fs.readFileSync(path.join(repositoryRoot, "test", "fixtures", name), "utf8"),
  );
const fixture = read("phase-7-gate.json");
const phase6Fixture = read("phase-6-gate.json");
const schema = JSON.parse(
  fs.readFileSync(
    path.join(
      repositoryRoot,
      "schema",
      "control-plane",
      "model-policy-gate.v1.schema.json",
    ),
    "utf8",
  ),
);
const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv);
const validateSchema = ajv.compile(schema);
const phase7 = validatePhase7GateFixture(fixture);
const phase6 = validatePhase6GateFixture(phase6Fixture);

if (!phase7.ok) {
  console.error("Phase 7 model policy fixture contract failed.");
  process.exitCode = 1;
} else if (!phase6.ok) {
  console.error("Phase 7 broke the Phase 6 routing boundary.");
  process.exitCode = 1;
} else if (!validateSchema(fixture)) {
  console.error(
    `Phase 7 fixture failed strict schema: ${JSON.stringify(validateSchema.errors)}.`,
  );
  process.exitCode = 1;
} else {
  console.log(
    "Phase 7 gate passed: strict synthetic policy, fallback, evidence, weighting, learned-policy, and review-independence contracts only; zero host calls, selections, executions, policy mutations, or external effects.",
  );
}
