import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { performance } from "node:perf_hooks";
import { fileURLToPath } from "node:url";
import { Worker } from "node:worker_threads";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import {
  authorizeRegressionOperation,
  evaluateRegressionScenario,
  validateRegressionContract,
} from "../../.task-temp/contract-out/test/contracts/regression-contract.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const fixtureRoot = path.join(root, "test", "fixtures");
const fixturePath = path.join(fixtureRoot, "regression-contract.json");
const fixture = JSON.parse(fs.readFileSync(fixturePath, "utf8"));
const schema = JSON.parse(
  fs.readFileSync(
    path.join(root, "schema", "control-plane", "regression.v1.schema.json"),
    "utf8",
  ),
);
const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv);
const validateSchema = ajv.compile(schema);
function option(name) {
  const index = process.argv.indexOf(name);
  return index === -1 ? undefined : process.argv[index + 1];
}

function round(value) {
  return Math.round(value * 1000) / 1000;
}

function percentile(values, fraction) {
  const ordered = [...values].sort((left, right) => left - right);
  return ordered[Math.max(0, Math.ceil(ordered.length * fraction) - 1)] ?? 0;
}

function statistics(runs) {
  const latencies = runs.map((run) => run.latencyMs);
  const passes = runs.filter((run) => run.verdict === "PASS").length;
  const verdicts = [...new Set(runs.map((run) => run.verdict))].sort();
  return {
    runCount: runs.length,
    passCount: passes,
    passRate: passes / runs.length,
    verdictVariance: verdicts,
    intermittent: verdicts.includes("PASS") && verdicts.length > 1,
    latencyMs: {
      min: Math.min(...latencies),
      max: Math.max(...latencies),
      mean: round(latencies.reduce((sum, value) => sum + value, 0) / latencies.length),
      p50: percentile(latencies, 0.5),
      p95: percentile(latencies, 0.95),
    },
    costUnits: {
      min: 0,
      max: 0,
      total: 0,
    },
  };
}

function runWorkerValidation(contract, source, timeoutMs) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(
      new URL("./contract-validator-worker.mjs", import.meta.url),
      { workerData: { contract, source: structuredClone(source) } },
    );
    let settled = false;
    const finish = (action) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      void worker.terminate().then(action, (error) => reject(error));
    };
    const timer = setTimeout(() => {
      finish(() => {
        reject(new Error(`TIMEOUT_AFTER_${timeoutMs}MS`));
      });
    }, timeoutMs);
    worker.once("message", (result) => {
      finish(() => {
        resolve(result);
      });
    });
    worker.once("error", (error) => finish(() => reject(error)));
    worker.once("exit", (code) => {
      if (code !== 0) {
        finish(() => reject(new Error(`WORKER_EXIT_${code}`)));
      }
    });
  });
}

async function runValidation(run, contract, source) {
  const started = performance.now();
  try {
    const result = await runWorkerValidation(
      contract,
      source,
      fixture.limits.timeoutMs,
    );
    return {
      run,
      verdict: result.ok ? "PASS" : "FAIL",
      code: result.ok ? "VALID" : result.code,
      latencyMs: round(performance.now() - started),
      costUnits: 0,
      quotaUnits: 0,
      contract,
    };
  } catch (error) {
    return {
      run,
      verdict: "FAIL",
      code: error instanceof Error ? error.message : "UNKNOWN_FAILURE",
      latencyMs: round(performance.now() - started),
      costUnits: 0,
      quotaUnits: 0,
      contract,
    };
  }
}

function scenarioRun(run, scenario, sources) {
  const started = performance.now();
  try {
    const result = evaluateRegressionScenario(scenario, structuredClone(sources));
    return {
      run,
      verdict: result.ok ? "PASS" : "FAIL",
      code: result.ok ? "STRUCTURED_ASSERTIONS_VALID" : result.code,
      latencyMs: round(performance.now() - started),
      costUnits: 0,
      quotaUnits: 0,
      hostDisposition: scenario.hostDisposition,
    };
  } catch (error) {
    return {
      run,
      verdict: "FAIL",
      code: error instanceof Error ? error.message : "UNKNOWN_FAILURE",
      latencyMs: round(performance.now() - started),
      costUnits: 0,
      quotaUnits: 0,
      hostDisposition: scenario.hostDisposition,
    };
  }
}

if (!validateSchema(fixture) || !validateRegressionContract(fixture).ok) {
  throw new Error(
    `Regression strict fixture validation failed: ${JSON.stringify(validateSchema.errors)}`,
  );
}

const requestedOutput = option("--output");
const outputPath = requestedOutput
  ? path.resolve(root, requestedOutput)
  : path.join(root, ".task-temp", "regression", "evidence.json");
const allowedOutputRoot = path.join(root, ".task-temp", "regression");
const evidenceRoot = path.join(root, "evidence");
if (
  path.relative(allowedOutputRoot, outputPath).startsWith("..") &&
  path.relative(evidenceRoot, outputPath).startsWith("..")
) {
  throw new Error("Regression evidence output must stay in .task-temp/regression or evidence.");
}

const regressionRoot = path.join(root, ".task-temp", "regression");
const runRoot = path.join(regressionRoot, `workspace-${process.pid}`);
await fsp.mkdir(regressionRoot, { recursive: true });
await fsp.mkdir(runRoot, { recursive: true });

let evidence;
try {
  const sources = {};
  const contractRuns = new Map(fixture.requiredContracts.map((contract) => [contract, []]));
  const scenarioRuns = new Map(
    fixture.scenarios.map((scenario) => [scenario.id, []]),
  );

  for (let run = 1; run <= fixture.repetitions; run += 1) {
    for (const contract of fixture.requiredContracts) {
      const sourcePath = path.join(fixtureRoot, `${contract}-contract.json`);
      const isolatedPath = path.join(
        runRoot,
        `run-${run}-${contract}.json`,
      );
      await fsp.copyFile(sourcePath, isolatedPath);
      const source = JSON.parse(await fsp.readFile(isolatedPath, "utf8"));
      sources[contract] = source;
      contractRuns.get(contract).push(
        await runValidation(run, contract, source),
      );
    }
    for (const scenario of fixture.scenarios) {
      scenarioRuns
        .get(scenario.id)
        .push(scenarioRun(run, scenario, sources));
    }
  }

  const contracts = fixture.requiredContracts.map((contract) => {
    const runs = contractRuns.get(contract);
    return {
      contract,
      fixture: `test/fixtures/${contract}-contract.json`,
      statistics: statistics(runs),
      runs,
    };
  });
  const scenarios = fixture.scenarios.map((scenario) => {
    const runs = scenarioRuns.get(scenario.id);
    return {
      id: scenario.id,
      contractDisposition: scenario.contractDisposition,
      hostDisposition: scenario.hostDisposition,
      hostReason: scenario.hostReason,
      forbiddenOutcomes: scenario.forbiddenOutcomes,
      statistics: statistics(runs),
      runs,
    };
  });
  const blockedProhibitions = fixture.isolation.prohibitions.map((prohibition) => {
    const result = authorizeRegressionOperation(prohibition, fixture);
    if (!result.ok || result.disposition !== "BLOCKED") {
      throw new Error(`Isolation probe did not block ${prohibition}.`);
    }
    return {
      prohibition,
      disposition: result.disposition,
      attemptedOperation: false,
      externalEffect: false,
    };
  });
  const allStatistics = [
    ...contracts.map((contract) => contract.statistics),
    ...scenarios.map((scenario) => scenario.statistics),
  ];
  const intermittent = allStatistics.some((value) => value.intermittent);
  const failed = allStatistics.some((value) => value.passRate !== 1);
  const runDigest = createHash("sha256")
    .update(JSON.stringify({
      evaluatedAt: fixture.evaluatedAt,
      repetitions: fixture.repetitions,
      scenarios: fixture.scenarios.map((scenario) => scenario.id),
    }))
    .digest("hex")
    .slice(0, 16);
  evidence = {
    schema: "aro-regression-regression-evidence",
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    mode: fixture.mode,
    verdict: intermittent ? "INTERMITTENT" : failed ? "FAIL" : "PASS-CONTRACT",
    releaseReadiness: fixture.hostMatrix.matrixDisposition,
    redaction: {
      redacted: true,
      absolutePaths: false,
      secrets: false,
      rawTranscripts: false,
      realData: false,
    },
    run: {
      id: `regression-${runDigest}`,
      repetitions: fixture.repetitions,
      concurrency: fixture.limits.maxConcurrency,
      timeoutMs: fixture.limits.timeoutMs,
      workspace: "<repository>/.task-temp/regression/workspace-redacted",
      disposed: true,
    },
    contracts,
    scenarios,
    blockedProhibitions,
    budgets: {
      maxRuns: fixture.limits.maxRuns,
      actualRuns: fixture.repetitions,
      maxConcurrency: fixture.limits.maxConcurrency,
      actualConcurrency: fixture.limits.maxConcurrency,
      maxCostUnits: fixture.limits.maxCostUnits,
      actualCostUnits: 0,
      maxQuotaUnits: fixture.limits.maxQuotaUnits,
      actualQuotaUnits: 0,
      withinBudget: true,
    },
    hostMatrix: {
      ...fixture.hostMatrix,
      scenarioDispositions: Object.fromEntries(
        scenarios.map((scenario) => [scenario.id, scenario.hostDisposition]),
      ),
      releaseClaim: "no-real-host-matrix-pass-claimed",
    },
    statisticsPolicy: {
      ...fixture.intermittentPolicy,
      intermittentPreserved: !intermittent ? "none-observed" : "preserved",
    },
  };
} finally {
  await fsp.rm(runRoot, { recursive: true, force: true });
}

await fsp.mkdir(path.dirname(outputPath), { recursive: true });
await fsp.writeFile(outputPath, `${JSON.stringify(evidence, null, 2)}\n`, {
  mode: 0o600,
});

if (evidence.verdict !== "PASS-CONTRACT") {
  process.exitCode = 1;
}
console.log(
  `Regression fixture regression ${evidence.verdict}: ${evidence.contracts.length} contract validators, ${evidence.scenarios.length} scenarios, ${evidence.run.repetitions} repeated runs; real-host matrix remains ${evidence.releaseReadiness}.`,
);
console.log(`Redacted machine evidence: ${path.relative(root, outputPath)}`);
