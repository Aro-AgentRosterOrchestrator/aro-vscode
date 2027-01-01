import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";

import { validatePhase2GateFixture } from "../.task-temp/gate-out/test/support/control-plane-phase2-gate.js";

const repositoryRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const fixturePath = path.join(
  repositoryRoot,
  "test",
  "fixtures",
  "phase-2-gate.json",
);
const fixture = JSON.parse(fs.readFileSync(fixturePath, "utf8"));
const validation = validatePhase2GateFixture(fixture);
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
    `Phase 2 gate failed: ${validation.code} (${path.relative(repositoryRoot, fixturePath)})`,
  );
  process.exitCode = 1;
} else if (invalidSchemaInput !== undefined) {
  console.error(
    `Phase 2 gate failed: JSON Schema rejected ${
      invalidSchemaInput.schema ?? "unknown"
    }: ${JSON.stringify(schemaValidator.errors)}`,
  );
  process.exitCode = 1;
} else {
  console.log(
    "Phase 2 gate passed: contracts, JSON Schema, ownership, transitions, versions, Preflight consumers, and bounded runtime.",
  );
}
