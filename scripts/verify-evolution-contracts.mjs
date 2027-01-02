import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { validateEvolutionContract } from "../.task-temp/contract-out/test/contracts/evolution-contract.js";
import { validateQualityContract } from "../.task-temp/contract-out/test/contracts/quality-contract.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const readFixture = (name) =>
  JSON.parse(fs.readFileSync(path.join(root, "test", "fixtures", name), "utf8"));
const fixture = readFixture("evolution-contract.json");
const quality = readFixture("quality-contract.json");
const schema = JSON.parse(
  fs.readFileSync(
    path.join(root, "schema", "control-plane", "evolution.v1.schema.json"),
    "utf8",
  ),
);
const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv);
const validateSchema = ajv.compile(schema);

if (!validateEvolutionContract(fixture).ok) {
  console.error("Controlled evolution Evolution fixture contract failed.");
  process.exitCode = 1;
} else if (!validateQualityContract(quality).ok) {
  console.error("Controlled evolution broke the Quality judging quality contract.");
  process.exitCode = 1;
} else if (!validateSchema(fixture)) {
  console.error(
    `Controlled evolution fixture failed strict schema: ${JSON.stringify(validateSchema.errors)}.`,
  );
  process.exitCode = 1;
} else {
  console.log(
    "Controlled evolution contract passed: append-only gap, threshold, digest, role, exact simulated apply/regression/guarded inverse, retention, and open-risk contracts only; zero catalog/artifact/activation/host/model/tool/session/network/publication/runtime effects.",
  );
}
