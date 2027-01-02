import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import {
  exportBoundedDiagnostics,
  validateTrustContract,
} from "../.task-temp/contract-out/test/contracts/trust-contract.js";
import { validateEvolutionContract } from "../.task-temp/contract-out/test/contracts/evolution-contract.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const readJson = (...parts) =>
  JSON.parse(fs.readFileSync(path.join(root, ...parts), "utf8"));
const fixture = readJson("test", "fixtures", "trust-contract.json");
const evolution = readJson("test", "fixtures", "evolution-contract.json");
const schema = readJson(
  "schema",
  "control-plane",
  "trust.v1.schema.json",
);
const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv);
const validateSchema = ajv.compile(schema);
const diagnostics = exportBoundedDiagnostics(fixture.diagnostics);

if (!validateTrustContract(fixture).ok) {
  console.error("Trust diagnostics Trust fixture contract failed.");
  process.exitCode = 1;
} else if (!validateEvolutionContract(evolution).ok) {
  console.error("Trust diagnostics broke the Controlled evolution Evolution contract.");
  process.exitCode = 1;
} else if (!validateSchema(fixture)) {
  console.error(
    `Trust diagnostics fixture failed strict schema: ${JSON.stringify(validateSchema.errors)}.`,
  );
  process.exitCode = 1;
} else if (!diagnostics.ok) {
  console.error("Trust diagnostics diagnostic export contract failed.");
  process.exitCode = 1;
} else {
  console.log(
    "Trust diagnostics contract passed: strict reversible presentation-only preferences, VAL-022-025 synthetic studies, bounded local redacted diagnostics, and threat/privacy controls only; zero persistence/UI/telemetry/webview/network/MCP/tool/model/host/raw-log/runtime/external effects.",
  );
}
