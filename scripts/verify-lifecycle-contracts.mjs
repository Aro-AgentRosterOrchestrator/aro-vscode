import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";

import { validateLifecycleContract } from "../.task-temp/contract-out/test/contracts/lifecycle-contract.js";

const repositoryRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const fixturePath = path.join(
  repositoryRoot,
  "test",
  "fixtures",
  "lifecycle-contract.json",
);
const fixture = JSON.parse(fs.readFileSync(fixturePath, "utf8"));
const validation = validateLifecycleContract(fixture);
const schemaPath = path.join(
  repositoryRoot,
  "schema",
  "control-plane",
  "lifecycle.v1.schema.json",
);
const schema = JSON.parse(fs.readFileSync(schemaPath, "utf8"));
const schemaValidator = new Ajv2020({
  allErrors: true,
  strict: true,
  validateFormats: false,
}).compile(schema);
const schemaInputs = [
  ...Object.values(fixture.contracts),
  ...fixture.ownedTransitions,
  ...fixture.preflightConsumers,
];
const invalidSchemaInput = schemaInputs.find((input) => !schemaValidator(input));

if (!validation.ok) {
  console.error(
    `Lifecycle contract failed: ${validation.code} (${path.relative(repositoryRoot, fixturePath)})`,
  );
  process.exitCode = 1;
} else if (invalidSchemaInput !== undefined) {
  console.error(
    `Lifecycle contract failed: JSON Schema rejected ${
      invalidSchemaInput.schema ?? "unknown"
    }: ${JSON.stringify(schemaValidator.errors)}`,
  );
  process.exitCode = 1;
} else {
  console.log(
    "Lifecycle contract passed: contracts, JSON Schema, ownership, transitions, versions, Preflight consumers, and bounded runtime.",
  );
}
