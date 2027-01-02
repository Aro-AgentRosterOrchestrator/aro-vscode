import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { validateModelPolicyContract } from "../.task-temp/contract-out/test/contracts/model-policy-contract.js";
import { validateRoutingContract } from "../.task-temp/contract-out/test/contracts/routing-contract.js";

const repositoryRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const read = (name) =>
  JSON.parse(
    fs.readFileSync(path.join(repositoryRoot, "test", "fixtures", name), "utf8"),
  );
const fixture = read("policy-contract.json");
const routingFixture = read("routing-contract.json");
const schema = JSON.parse(
  fs.readFileSync(
    path.join(
      repositoryRoot,
      "schema",
      "control-plane",
      "model-policy.v1.schema.json",
    ),
    "utf8",
  ),
);
const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv);
const validateSchema = ajv.compile(schema);
const policy = validateModelPolicyContract(fixture);
const routing = validateRoutingContract(routingFixture);

if (!policy.ok) {
  console.error("Model policy model policy fixture contract failed.");
  process.exitCode = 1;
} else if (!routing.ok) {
  console.error("Model policy broke the Routing routing boundary.");
  process.exitCode = 1;
} else if (!validateSchema(fixture)) {
  console.error(
    `Model policy fixture failed strict schema: ${JSON.stringify(validateSchema.errors)}.`,
  );
  process.exitCode = 1;
} else {
  console.log(
    "Model policy contract passed: strict synthetic policy, fallback, evidence, weighting, learned-policy, and review-independence contracts only; zero host calls, selections, executions, policy mutations, or external effects.",
  );
}
