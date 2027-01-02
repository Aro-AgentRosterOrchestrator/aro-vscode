import { parentPort, workerData } from "node:worker_threads";
import { validatePhase2GateFixture } from "../../.task-temp/gate-out/test/gates/control-plane-phase2-gate.js";
import { validatePhase3GateFixture } from "../../.task-temp/gate-out/test/gates/control-plane-phase3-gate.js";
import { validatePhase4GateFixture } from "../../.task-temp/gate-out/test/gates/control-plane-phase4-gate.js";
import { validatePhase5GateFixture } from "../../.task-temp/gate-out/test/gates/control-plane-phase5-gate.js";
import { validatePhase6GateFixture } from "../../.task-temp/gate-out/test/gates/control-plane-phase6-gate.js";
import { validatePhase7GateFixture } from "../../.task-temp/gate-out/test/gates/control-plane-phase7-gate.js";
import { validatePhase8GateFixture } from "../../.task-temp/gate-out/test/gates/control-plane-phase8-gate.js";
import { validatePhase9GateFixture } from "../../.task-temp/gate-out/test/gates/control-plane-phase9-gate.js";
import { validatePhase10GateFixture } from "../../.task-temp/gate-out/test/gates/control-plane-phase10-gate.js";

const validators = new Map([
  [2, validatePhase2GateFixture],
  [3, validatePhase3GateFixture],
  [4, validatePhase4GateFixture],
  [5, validatePhase5GateFixture],
  [6, validatePhase6GateFixture],
  [7, validatePhase7GateFixture],
  [8, validatePhase8GateFixture],
  [9, validatePhase9GateFixture],
  [10, validatePhase10GateFixture],
]);
const validator = validators.get(workerData.phase);
if (!validator) {
  throw new Error(`Unsupported regression phase ${workerData.phase}.`);
}
parentPort.postMessage(validator(workerData.source));
