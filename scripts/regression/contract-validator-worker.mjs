import { parentPort, workerData } from "node:worker_threads";
import { validateLifecycleContract } from "../../.task-temp/contract-out/test/contracts/lifecycle-contract.js";
import { validateArtifactCatalogContract } from "../../.task-temp/contract-out/test/contracts/artifact-catalog-contract.js";
import { validateDurableLifecycleContract } from "../../.task-temp/contract-out/test/contracts/durable-lifecycle-contract.js";
import { validateAuthorityContract } from "../../.task-temp/contract-out/test/contracts/authority-contract.js";
import { validateRoutingContract } from "../../.task-temp/contract-out/test/contracts/routing-contract.js";
import { validateModelPolicyContract } from "../../.task-temp/contract-out/test/contracts/model-policy-contract.js";
import { validateQualityContract } from "../../.task-temp/contract-out/test/contracts/quality-contract.js";
import { validateEvolutionContract } from "../../.task-temp/contract-out/test/contracts/evolution-contract.js";
import { validateTrustContract } from "../../.task-temp/contract-out/test/contracts/trust-contract.js";

const validators = new Map([
  ["lifecycle", validateLifecycleContract],
  ["catalog", validateArtifactCatalogContract],
  ["durable-lifecycle", validateDurableLifecycleContract],
  ["authority", validateAuthorityContract],
  ["routing", validateRoutingContract],
  ["policy", validateModelPolicyContract],
  ["quality", validateQualityContract],
  ["evolution", validateEvolutionContract],
  ["trust", validateTrustContract],
]);
const validator = validators.get(workerData.contract);
if (!validator) {
  throw new Error(`Unsupported regression contract ${workerData.contract}.`);
}
parentPort.postMessage(validator(workerData.source));
