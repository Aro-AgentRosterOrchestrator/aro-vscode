const assert = require("node:assert/strict");
const childProcess = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const Ajv2020 = require("ajv/dist/2020").default;
const addFormats = require("ajv-formats").default;

const {
  validateDistributionContract,
} = require("../.task-temp/contract-out/test/contracts/distribution-contract");

const fixture = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, "fixtures", "distribution-contract.json"),
    "utf8",
  ),
);
const schema = JSON.parse(
  fs.readFileSync(
    path.join(
      __dirname,
      "..",
      "schema",
      "control-plane",
      "distribution.v1.schema.json",
    ),
    "utf8",
  ),
);
const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv);
const validateSchema = ajv.compile(schema);

test("Distribution fixture passes strict schema and contract evaluator", () => {
  assert.equal(validateSchema(fixture), true, JSON.stringify(validateSchema.errors));
  assert.deepEqual(validateDistributionContract(fixture), { ok: true });
});

test("package manifest exactly matches the approved command and view boundary", () => {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(__dirname, "..", "package.json"), "utf8"),
  );
  assert.equal(
    manifest.publisher,
    "aro-agent-roster-orchestrator",
  );
  assert.equal(manifest.name, "aro-vscode");
  assert.equal(manifest.version, fixture.package.version);
  assert.equal(manifest.engines.vscode, fixture.package.vscodeVersion);
  assert.equal(manifest.main, "./out/extension.js");
  assert.equal(manifest.browser, undefined);
  assert.deepEqual(Object.keys(manifest.contributes), ["commands", "views"]);
  assert.deepEqual(manifest.contributes.views, {
    explorer: [
      {
        id: "aro.routeReadiness",
        name: "Route Readiness",
        type: "webview",
      },
    ],
  });
  assert.deepEqual(
    manifest.files.slice().sort(),
    fixture.package.runtimeAllowlist.slice().sort(),
  );
  assert.deepEqual(manifest.activationEvents, fixture.package.activationEvents);
  assert.equal(
    manifest.dependencies,
    undefined,
    "runtime npm dependencies are not allowed",
  );
  for (const field of fixture.package.forbiddenManifestFields) {
    assert.equal(Object.hasOwn(manifest, field), false, field);
  }
  assert.deepEqual(
    manifest.contributes.commands.map(({ command }) => command),
    fixture.package.activationEvents
      .filter((event) => event.startsWith("onCommand:"))
      .map((event) => event.slice("onCommand:".length)),
  );
});

test("browser preview packaging is non-interactive for the unlicensed local build", () => {
  const tasks = JSON.parse(
    fs.readFileSync(
      path.join(__dirname, "..", ".vscode", "tasks.json"),
      "utf8",
    ),
  );
  const packageTask = tasks.tasks.find(
    ({ label }) => label === "Aro: Package browser preview",
  );
  assert.ok(packageTask, "browser preview packaging task is declared");
  assert.ok(
    packageTask.args.includes("--skip-license"),
    "vsce must not prompt for the intentionally absent LICENSE file",
  );
});

test("browser preview opens in the parent without an extension host", () => {
  const launch = JSON.parse(
    fs.readFileSync(
      path.join(__dirname, "..", ".vscode", "launch.json"),
      "utf8",
    ),
  );
  const tasks = JSON.parse(
    fs.readFileSync(
      path.join(__dirname, "..", ".vscode", "tasks.json"),
      "utf8",
    ),
  );
  const preview = launch.configurations.find(
    ({ name }) => name === "Aro: Browser Preview",
  );
  assert.ok(preview, "browser preview launch is declared");
  assert.notEqual(preview.type, "extensionHost");
  assert.equal(preview.type, "node");
  assert.equal(preview.program, "${workspaceFolder}/scripts/browser-preview.mjs");
  assert.equal(preview.console, "internalConsole");
  assert.deepEqual(preview.args, [
    "open",
    "${workspaceFolder}",
  ]);
  assert.equal(preview.preLaunchTask, "Aro: Start browser preview");
  assert.deepEqual(preview.serverReadyAction, {
    action: "openIntegratedBrowser",
    pattern: "\\[Aro Browser Preview\\] Ready URL: (https?://\\S+)",
    uriFormat: "%s",
  });
  const start = tasks.tasks.find(
    ({ label }) => label === "Aro: Start browser preview",
  );
  assert.ok(start, "server start task is declared");
  assert.equal(start.dependsOn, "Aro: Install browser preview");
  assert.equal(start.isBackground, true);
  assert.equal(start.problemMatcher.background.endsPattern.endsWith("Ready"), true);
  assert.equal(
    tasks.tasks.some(({ label }) => label === "Aro: Install browser preview into host"),
    false,
    "a Windows client executable must not be sent to the Linux task host",
  );

  const script = fs.readFileSync(
    path.join(__dirname, "..", "scripts", "browser-preview.mjs"),
    "utf8",
  );
  assert.match(script, /Ready URL/);
  assert.doesNotMatch(script, /--open-url|remote-cli|ARO_CODE_CLI/);
  assert.doesNotMatch(
    script,
    /install-host|vscode:\/\/aro-agent-roster-orchestrator\.aro-vscode|--extensionDevelopmentPath|--new-window/,
  );
  assert.doesNotMatch(
    script,
    /VSCODE_EXEC_PATH/,
    "a Windows parent executable must never participate in the remote task",
  );
  assert.match(
    script,
    /path\.join\(\s*workspaceFolder,\s*"\.preview-serve-web",\s*"extensions"/,
    "the VSIX must be installed only into the isolated serve-web extension directory",
  );
  const manifest = JSON.parse(
    fs.readFileSync(path.join(__dirname, "..", "package.json"), "utf8"),
  );
  assert.equal(manifest.activationEvents.includes("onUri"), false);
  const settings = JSON.parse(
    fs.readFileSync(path.join(__dirname, "..", ".vscode", "settings.json"), "utf8"),
  );
  assert.equal(settings["workbench.browser.openLocalhostLinks"], undefined);
  assert.equal(settings["workbench.externalUriOpeners"], undefined);
});

test("browser preview emits the encoded Linux workspace for serverReadyAction", () => {
  const root = path.join(__dirname, "..");
  const temporaryDirectory = fs.mkdtempSync(
    path.join(root, ".task-temp", "browser-preview-test-"),
  );
  const workspaceFolder = path.join(temporaryDirectory, "workspace #1");
  const result = childProcess.spawnSync(
    process.execPath,
    [path.join(root, "scripts", "browser-preview.mjs"), "open", workspaceFolder],
    {
      cwd: root,
      encoding: "utf8",
      env: {
        ...process.env,
        ARO_CODE_CLI: "/must-not/be-invoked",
      },
    },
  );
  assert.equal(result.status, 0, result.stderr);
  const match = result.stdout.match(
    /^\[Aro Browser Preview\] Ready URL: (https?:\/\/\S+)$/m,
  );
  assert.ok(match, result.stdout);
  const previewUrl = new URL(match[1]);
  assert.equal(previewUrl.origin, "http://127.0.0.1:8000");
  assert.equal(previewUrl.searchParams.get("folder"), workspaceFolder);
  fs.rmSync(temporaryDirectory, { recursive: true, force: true });
});

test("browser preview rejects extra opener arguments and legacy host installation", () => {
  const root = path.join(__dirname, "..");
  for (const args of [
    ["open", root, "C:\\Users\\Steeve\\AppData\\Local\\Programs\\Microsoft VS Code\\Code.exe"],
    ["install-host", root, root, "C:\\Users\\Steeve\\AppData\\Local\\Programs\\Microsoft VS Code\\Code.exe"],
  ]) {
    const result = childProcess.spawnSync(
      process.execPath,
      [path.join(root, "scripts", "browser-preview.mjs"), ...args],
      { cwd: root, encoding: "utf8" },
    );
    assert.equal(result.status, 1);
    assert.match(result.stderr, /no longer accepts|Unknown browser preview action/);
  }
});

test("unsupported package transitions and publication cannot be overclaimed", () => {
  for (const operation of fixture.transitions.notEvidenced) {
    assert.equal(fixture.transitions.supported.includes(operation), false);
  }
  const publication = fixture.claims.find(({ area }) => area === "publication");
  assert.equal(publication.disposition, "FORBIDDEN");
  assert.equal(fixture.prohibitions.publication, true);
  assert.equal(fixture.items.P050, "P1-OPEN");
  assert.equal(fixture.distributionReadiness, "P1-OPEN");
});

test("contract, item status, signing, and prohibition mutations fail closed", () => {
  const mutations = [
    (copy) => { copy.items.P050 = "SUPPORTED-SCOPE-COMPLETE"; },
    (copy) => { copy.items.P052 = "COMPLETE"; },
    (copy) => { copy.distributionReadiness = "PASS"; },
    (copy) => { copy.package.vscodeVersion = "^1.151.1"; },
    (copy) => { copy.package.runtimeAllowlist.push("out/secret.js"); },
    (copy) => { copy.package.activationEvents[0] = "*"; },
    (copy) => { copy.transitions.notEvidenced.shift(); },
    (copy) => { copy.claims.find(({ area }) => area === "signing").disposition = "SUPPORTED"; },
    (copy) => { copy.prohibitions.publication = false; },
    (copy) => { copy.prohibitions.modelOrToolQuota = false; },
  ];
  for (const mutate of mutations) {
    const changed = structuredClone(fixture);
    mutate(changed);
    assert.equal(validateSchema(changed), false);
    assert.equal(validateDistributionContract(changed).ok, false);
  }
});

test("strict version and malformed fixtures fail without throwing", () => {
  const future = structuredClone(fixture);
  future.schemaVersion = 2;
  assert.deepEqual(validateDistributionContract(future), {
    ok: false,
    code: "VERSION_MISMATCH",
  });
  assert.equal(validateSchema(future), false);
  for (const malformed of [null, [], {}, { schemaVersion: 1 }]) {
    assert.doesNotThrow(() => validateDistributionContract(malformed));
    assert.equal(validateDistributionContract(malformed).ok, false);
  }
});
