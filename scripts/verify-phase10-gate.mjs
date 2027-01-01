import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import {
  exportBoundedDiagnostics,
  validatePhase10GateFixture,
} from "../.task-temp/gate-out/test/gates/control-plane-phase10-gate.js";
import { validatePhase9GateFixture } from "../.task-temp/gate-out/test/gates/control-plane-phase9-gate.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const readJson = (...parts) =>
  JSON.parse(fs.readFileSync(path.join(root, ...parts), "utf8"));
const fixture = readJson("test", "fixtures", "phase-10-gate.json");
const phase9 = readJson("test", "fixtures", "phase-9-gate.json");
const schema = readJson(
  "schema",
  "control-plane",
  "trust-gate.v1.schema.json",
);
const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv);
const validateSchema = ajv.compile(schema);
const diagnostics = exportBoundedDiagnostics(fixture.diagnostics);

if (!validatePhase10GateFixture(fixture).ok) {
  console.error("Phase 10 Trust fixture contract failed.");
  process.exitCode = 1;
} else if (!validatePhase9GateFixture(phase9).ok) {
  console.error("Phase 10 broke the Phase 9 Evolution contract.");
  process.exitCode = 1;
} else if (!validateSchema(fixture)) {
  console.error(
    `Phase 10 fixture failed strict schema: ${JSON.stringify(validateSchema.errors)}.`,
  );
  process.exitCode = 1;
} else if (!diagnostics.ok) {
  console.error("Phase 10 diagnostic export contract failed.");
  process.exitCode = 1;
} else {
  console.log(
    "Phase 10 gate passed: strict reversible presentation-only preferences, VAL-022-025 synthetic studies, bounded local redacted diagnostics, and threat/privacy controls only; zero persistence/UI/telemetry/webview/network/MCP/tool/model/host/raw-log/runtime/external effects.",
  );
}
