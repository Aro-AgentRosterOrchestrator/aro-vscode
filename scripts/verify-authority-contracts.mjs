import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { validateAuthorityContract } from "../.task-temp/contract-out/test/contracts/authority-contract.js";
import { validateDurableLifecycleContract } from "../.task-temp/contract-out/test/contracts/durable-lifecycle-contract.js";

const repositoryRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const readFixture = (name) =>
  JSON.parse(
    fs.readFileSync(
      path.join(repositoryRoot, "test", "fixtures", name),
      "utf8",
    ),
  );
const fixture = readFixture("authority-contract.json");
const ledgerFixture = readFixture("durable-lifecycle-contract.json");
const schema = JSON.parse(
  fs.readFileSync(
    path.join(
      repositoryRoot,
      "schema",
      "control-plane",
      "authority.v1.schema.json",
    ),
    "utf8",
  ),
);
const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv);
const validateSchema = ajv.compile(schema);
const authority = validateAuthorityContract(fixture);
const ledger = validateDurableLifecycleContract(ledgerFixture);

let failure = "";
if (!authority.ok) {
  failure = "Authority fixture contract failed.";
} else if (!ledger.ok) {
  failure = "Authority broke the Durable lifecycle fixture contract.";
} else if (!validateSchema(fixture)) {
  failure = `Authority fixture failed strict schema: ${JSON.stringify(validateSchema.errors)}.`;
} else if (
  Object.values(fixture.hostOperations).some(Boolean) ||
  fixture.compensation.impliesRollback !== false ||
  Object.values(fixture.skillAuthority).some(Boolean)
) {
  failure = "Authority contract admitted host operation, rollback, or skill authority.";
}

if (failure !== "") {
  console.error(`Authority contract failed: ${failure}`);
  process.exitCode = 1;
} else {
  console.log(
    "Authority contract passed: strict fail-closed authority contract only; host, session, tool, MCP, skill, model, cost, behavior, and Skills-over-MCP operations remain Excluded.",
  );
}
