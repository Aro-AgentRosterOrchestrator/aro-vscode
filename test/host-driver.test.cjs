const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { pathToFileURL } = require("node:url");

const COPILOT_EXTENSION_ID = "GitHub.copilot-chat";

test("host test script and runner pin preserve Packet 2 constraints", () => {
  const root = path.resolve(__dirname, "..");
  const manifest = JSON.parse(
    fs.readFileSync(path.join(root, "package.json"), "utf8"),
  );

  assert.equal(
    manifest.devDependencies["@vscode/test-electron"],
    "3.1.0",
  );
  assert.equal(
    manifest.scripts["test:host"],
    "npm run build && node ./scripts/run-host-tests.mjs && node ./scripts/verify-host-observation.mjs ./test-results/host-observation/packet-2-vscode-1.151.1-copilot-0.79.0 ./evidence/host-observation/ahp-observation-vscode-1.151.1/AHP-01-observation.json",
  );
});

test("runtime package check accepts only the exact bundled official version", async (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "aro-runtime-"));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const executable = path.join(directory, "code");
  const bundled = path.join(
    directory,
    "resources",
    "app",
    "extensions",
    "copilot",
  );
  fs.mkdirSync(bundled, { recursive: true });
  fs.writeFileSync(
    path.join(bundled, "package.json"),
    JSON.stringify({
      publisher: "GitHub",
      name: "copilot-chat",
      version: "0.79.1",
    }),
  );

  const driverUrl = pathToFileURL(
    path.resolve(__dirname, "../scripts/run-host-tests.mjs"),
  ).href;
  const { validateBundledCopilotPackage } = await import(driverUrl);

  await assert.rejects(
    validateBundledCopilotPackage(executable),
    /Bundled Copilot package mismatch/,
  );
  fs.writeFileSync(
    path.join(bundled, "package.json"),
    JSON.stringify({
      publisher: "GitHub",
      name: "copilot-chat",
      version: "0.79.0",
    }),
  );
  assert.deepEqual(await validateBundledCopilotPackage(executable), {
    directory: bundled,
    extensionId: COPILOT_EXTENSION_ID,
    version: "0.79.0",
  });
});

test("driver preserves the builtin package and does not synthesize visibility", () => {
  const root = path.resolve(__dirname, "..");
  const source = fs.readFileSync(
    path.join(root, "scripts", "run-host-tests.mjs"),
    "utf8",
  );

  assert.doesNotMatch(source, /withRelocatedBuiltInCopilot|fs\.rename|fs\.symlink/);
  assert.match(source, /resources",\s*"app",\s*"extensions",\s*"copilot"/);
  assert.doesNotMatch(source, /ARO_COPILOT_EXTENSION_DIR/);
});
