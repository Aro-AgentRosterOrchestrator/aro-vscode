import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { validateRegressionContract } from "../.task-temp/contract-out/test/contracts/regression-contract.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const evidencePath = path.join(root, ".task-temp", "regression", "evidence.json");
const fixture = JSON.parse(
  fs.readFileSync(
    path.join(root, "test", "fixtures", "regression-contract.json"),
    "utf8",
  ),
);

execFileSync(
  process.execPath,
  [path.join(root, "scripts", "regression", "run-fixture-regression.mjs")],
  { cwd: root, stdio: "inherit" },
);

const evidence = JSON.parse(fs.readFileSync(evidencePath, "utf8"));
const schema = JSON.parse(
  fs.readFileSync(
    path.join(
      root,
      "schema",
      "control-plane",
      "regression-evidence.v1.schema.json",
    ),
    "utf8",
  ),
);
const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv);
const validateSchema = ajv.compile(schema);
const allPass = [
  ...evidence.contracts.map((contract) => contract.statistics),
  ...evidence.scenarios.map((scenario) => scenario.statistics),
].every((statistics) =>
  statistics.passRate === 1 &&
  statistics.passCount === 3 &&
  statistics.intermittent === false &&
  statistics.verdictVariance.length === 1 &&
  statistics.verdictVariance[0] === "PASS");
const serialized = JSON.stringify(evidence);
const redacted =
  !serialized.includes(root) &&
  !serialized.includes("/home/") &&
  !serialized.includes("ghp_") &&
  evidence.redaction.rawTranscripts === false;

let failure = "";
if (!validateRegressionContract(fixture).ok) {
  failure = "strict Regression fixture contract failed";
} else if (!validateSchema(evidence)) {
  failure = `strict evidence schema failed: ${JSON.stringify(validateSchema.errors)}`;
} else if (
  evidence.verdict !== "PASS-CONTRACT" ||
  evidence.releaseReadiness !== "P1-OPEN" ||
  !allPass
) {
  failure = "fixture contract did not have a stable 100% pass rate";
} else if (
  evidence.scenarios.length !== 14 ||
  evidence.hostMatrix.completeRealHostMatrix !== false ||
  evidence.hostMatrix.releaseClaim !== "no-real-host-matrix-pass-claimed" ||
  evidence.scenarios.some((scenario) =>
    !["BLOCKED", "EXCLUDED"].includes(scenario.hostDisposition))
) {
  failure = "real-host matrix was overclaimed";
} else if (
  evidence.blockedProhibitions.length !== fixture.isolation.prohibitions.length ||
  evidence.blockedProhibitions.some((probe) =>
    probe.disposition !== "BLOCKED" ||
    probe.attemptedOperation !== false ||
    probe.externalEffect !== false)
) {
  failure = "fixture-only isolation evidence failed";
} else if (
  !evidence.budgets.withinBudget ||
  evidence.budgets.actualCostUnits !== 0 ||
  evidence.budgets.actualQuotaUnits !== 0 ||
  evidence.run.concurrency !== 1
) {
  failure = "regression budget was exceeded";
} else if (!redacted) {
  failure = "machine evidence was not redacted";
}

if (failure) {
  console.error(`Regression contract failed: ${failure}.`);
  process.exitCode = 1;
} else {
  console.log(
    "Regression fixture-only regression contract passed: P045-P049 contracts, 14 semantic scenarios, isolation, zero-cost budgets, and preserved repeated-run statistics verified; P050 complete real-host matrix remains P1-OPEN.",
  );
}
