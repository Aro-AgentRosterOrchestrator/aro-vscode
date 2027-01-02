import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { validateQualityContract } from "../.task-temp/contract-out/test/contracts/quality-contract.js";
import { validateModelPolicyContract } from "../.task-temp/contract-out/test/contracts/model-policy-contract.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const readFixture = (name) =>
  JSON.parse(fs.readFileSync(path.join(root, "test", "fixtures", name), "utf8"));
const fixture = readFixture("quality-contract.json");
const policy = readFixture("policy-contract.json");
const schema = JSON.parse(
  fs.readFileSync(
    path.join(root, "schema", "control-plane", "quality.v1.schema.json"),
    "utf8",
  ),
);
const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv);
const validateSchema = ajv.compile(schema);
const result = validateQualityContract(fixture);

if (!result.ok) {
  console.error("Quality judging judging fixture contract failed.");
  process.exitCode = 1;
} else if (!validateModelPolicyContract(policy).ok) {
  console.error("Quality judging broke the Model policy independence contract.");
  process.exitCode = 1;
} else if (!validateSchema(fixture)) {
  console.error(`Quality judging fixture failed strict schema: ${JSON.stringify(validateSchema.errors)}.`);
  process.exitCode = 1;
} else {
  console.log(
    "Quality judging contract passed: strict deterministic read-only Preflight, Quality, recovery, synthesis, disagreement, independence, and unvalidated calibration contracts only; zero Judge/model/host/runtime/dispatch/mutation/publication effects.",
  );
}
