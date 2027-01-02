import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { validateRoutingContract } from "../.task-temp/contract-out/test/contracts/routing-contract.js";
import { validateAuthorityContract } from "../.task-temp/contract-out/test/contracts/authority-contract.js";

const repositoryRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const read = (name) =>
  JSON.parse(
    fs.readFileSync(path.join(repositoryRoot, "test", "fixtures", name), "utf8"),
  );
const fixture = read("routing-contract.json");
const authorityFixture = read("authority-contract.json");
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
const routing = validateRoutingContract(fixture);
const authority = validateAuthorityContract(authorityFixture);

if (!routing.ok) {
  console.error("Routing routing fixture contract failed.");
  process.exitCode = 1;
} else if (!authority.ok) {
  console.error("Routing broke the Authority boundary.");
  process.exitCode = 1;
} else if (!validateSchema(fixture)) {
  console.error(
    `Routing fixture failed strict schema: ${JSON.stringify(validateSchema.errors)}.`,
  );
  process.exitCode = 1;
} else {
  console.log(
    "Routing contract passed: deterministic conservative planning and bounded least-privileged fallback only; no host, session, model, tool, MCP, skill, execution, dispatch, or external effect.",
  );
}
