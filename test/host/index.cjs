const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vscode = require("vscode");

const PROBE_EXTENSION_ID = "aro-agent-roster-orchestrator.aro-vscode";
const COPILOT_EXTENSION_ID = "GitHub.copilot-chat";
const COPILOT_VERSION = "0.79.0";
const EXPECTED_TASKS = ["P001", "P002", "P003", "P004", "P006", "P007", "P008"];

exports.run = async function run() {
  assert.equal(vscode.version, "1.151.1");
  assert.equal(vscode.env.appName, "Visual Studio Code");

  const probe = vscode.extensions.getExtension(PROBE_EXTENSION_ID);
  assert.ok(probe, `${PROBE_EXTENSION_ID} was not loaded as a development extension`);
  await probe.activate();

  const copilotBefore = vscode.extensions.getExtension(COPILOT_EXTENSION_ID);
  assert.equal(
    copilotBefore,
    undefined,
    "Bundled Copilot unexpectedly became publicly visible in the isolated Extension Host",
  );
  assert.equal(
    vscode.extensions.all.some(
      (extension) =>
        extension.id.toLowerCase() === COPILOT_EXTENSION_ID.toLowerCase(),
    ),
    false,
    "Bundled Copilot unexpectedly appears in vscode.extensions.all",
  );

  const evidenceDirectory = process.env.ARO_HOST_EVIDENCE_DIRECTORY;
  const runId = process.env.ARO_HOST_RUN_ID;
  const runtimePackageId = process.env.ARO_HOST_COPILOT_PACKAGE_ID;
  const runtimePackageVersion =
    process.env.ARO_HOST_COPILOT_PACKAGE_VERSION;
  assert.ok(evidenceDirectory, "ARO_HOST_EVIDENCE_DIRECTORY is required");
  assert.ok(runId, "ARO_HOST_RUN_ID is required");
  assert.equal(runtimePackageId, COPILOT_EXTENSION_ID);
  assert.equal(runtimePackageVersion, COPILOT_VERSION);

  const evidence = await vscode.commands.executeCommand(
    "aro.probe.capture-host-observation-evidence",
    {
      evidenceDirectory,
      runId,
      runtimePackage: {
        presence: "present",
        extensionId: runtimePackageId,
        version: runtimePackageVersion,
        observedBy: "host-test-driver",
        source: "official-vscode-bundled-package",
      },
    },
  );

  assert.ok(Array.isArray(evidence));
  assert.deepEqual(
    evidence.map((item) => item.task),
    EXPECTED_TASKS,
  );
  const copilotAfter = vscode.extensions.getExtension(COPILOT_EXTENSION_ID);
  assert.equal(
    copilotAfter,
    undefined,
    "Capture made Copilot publicly visible or activated it through the isolated Extension Host",
  );

  for (const item of evidence) {
    assert.deepEqual(item.operation, {
      performed: false,
      mutating: false,
      modelRequest: false,
      toolInvocation: false,
    });
    assert.deepEqual(item.quota, {
      consumed: false,
      units: 0,
    });
    assert.deepEqual(item.identities.copilot.configured, {
      extensionId: COPILOT_EXTENSION_ID,
      version: COPILOT_VERSION,
    });
    assert.deepEqual(item.identities.copilot.runtimePackage, {
      presence: "present",
      extensionId: COPILOT_EXTENSION_ID,
      version: COPILOT_VERSION,
      observedBy: "host-test-driver",
      source: "official-vscode-bundled-package",
    });
    assert.deepEqual(item.identities.copilot.publicExtension, {
      visibility: "not-visible",
      extensionId: null,
      version: null,
      isActive: null,
      activationState: "unobservable",
      activationAttempted: false,
    });
    assert.ok(
      fs.existsSync(
        path.join(
          evidenceDirectory,
          "host-observation",
          runId,
          `${item.task}-evidence.json`,
        ),
      ),
      `Missing completed evidence artifact for ${item.task}`,
    );
  }

  const dryRun = JSON.parse(
    fs.readFileSync(
      path.join(
        __dirname,
        "..",
        "fixtures",
        "control-plane-dry-run.json",
      ),
      "utf8",
    ),
  );
  const commands = await vscode.commands.getCommands(true);
  assert.equal(commands.includes("aro.routeReadiness.open"), true);
  const firstDryRun = await vscode.commands.executeCommand(
    "aro.controlPlane.dryRun",
    dryRun.input,
  );
  const duplicateDryRun = await vscode.commands.executeCommand(
    "aro.controlPlane.dryRun",
    dryRun.input,
  );
  assert.equal(firstDryRun.ok, true);
  assert.equal(firstDryRun.boundary, "dispatch-ready");
  assert.equal(firstDryRun.disposition, "approved");
  assert.equal(firstDryRun.persistence.duplicate, false);
  assert.equal(duplicateDryRun.ok, true);
  assert.equal(duplicateDryRun.persistence.duplicate, true);
  assert.equal(
    duplicateDryRun.persistence.eventId,
    firstDryRun.persistence.eventId,
  );

  const staleInput = structuredClone(dryRun.input);
  staleInput.request.constraints.push("stale-host-smoke");
  const staleDryRun = await vscode.commands.executeCommand(
    "aro.controlPlane.dryRun",
    {
      input: staleInput,
      attempt: {
        attemptId: firstDryRun.persistence.attemptId,
        attemptNumber: firstDryRun.persistence.attemptNumber,
        idempotencyKey: "idempotency-host-smoke-stale",
      },
    },
  );
  assert.deepEqual(staleDryRun, { ok: false, code: "STALE_ATTEMPT" });
};
