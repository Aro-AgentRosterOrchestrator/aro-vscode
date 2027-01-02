const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { pathToFileURL } = require("node:url");

const {
  APPROVED_VERSIONS,
  HOST_OBSERVATION_REQUIRED_TASKS,
  HOST_OBSERVATION_TASK_COMMANDS,
  canonicalJson,
  sha256Hex,
  validateP001Evidence,
  validateP002Evidence,
  validateP003Evidence,
  validateP004Evidence,
  validateP005Evidence,
  validateP006Evidence,
  validateP007Evidence,
  validateP008Evidence,
  validateEvidenceEnvelope,
  validateSupportPromotion,
  validateVersionIdentities,
} = require("../out/evidence");

const root = path.resolve(__dirname, "..");
const fixture = (name) =>
  JSON.parse(
    fs.readFileSync(path.join(__dirname, "fixtures", name), "utf8"),
  );
const isRecord = (value) =>
  typeof value === "object" && value !== null && !Array.isArray(value);

test("exact approved runtime and older-compatible type subset validate", () => {
  assert.deepEqual(validateVersionIdentities(fixture("approved-versions.json")), {
    ok: true,
  });
  assert.equal(APPROVED_VERSIONS.vscodeRuntime, "1.151.1");
  assert.equal(APPROVED_VERSIONS.apiTypesVersion, "1.150.0");
  assert.equal(APPROVED_VERSIONS.typeCoverage, "OlderCompatibleSubset");
});

test("every version identity fails closed independently", () => {
  const mutations = [
    ["probe.extensionId", (value) => (value.probe.extensionId = "other")],
    ["probe.version", (value) => (value.probe.version = "0.8.1")],
    ["vscode.product", (value) => (value.vscode.product = "Other")],
    ["vscode.version", (value) => (value.vscode.version = "1.151.2")],
    ["copilot.extensionId", (value) => (value.copilot.extensionId = "Other")],
    ["copilot.version", (value) => (value.copilot.version = "0.79.1")],
    ["apiTypes.package", (value) => (value.apiTypes.package = "other")],
    ["apiTypes.version", (value) => (value.apiTypes.version = "1.151.1")],
    ["apiTypes.typeCoverage", (value) => (value.apiTypes.typeCoverage = "Exact")],
    ["apiTypes.prohibitedClaims", (value) => (value.apiTypes.prohibitedClaims = [])],
  ];

  for (const [label, mutate] of mutations) {
    const value = fixture("approved-versions.json");
    mutate(value);
    const result = validateVersionIdentities(value);
    assert.equal(result.ok, false, `${label} unexpectedly validated`);
  }
});

test("unexpected runtime version is rejected", () => {
  const result = validateVersionIdentities(
    fixture("unexpected-version.json"),
  );
  assert.equal(result.ok, false);
  assert.match(result.errors.join("; "), /vscode\.version/);
});

test("approved evidence envelope validates", async () => {
  assert.deepEqual(
    await validateEvidenceEnvelope(fixture("approved-evidence.json")),
    { ok: true },
  );
});

test("malformed evidence fails closed", async () => {
  const result = await validateEvidenceEnvelope(
    fixture("malformed-evidence.json"),
  );
  assert.equal(result.ok, false);
  assert.ok(result.errors.length >= 8);
});

test("missing exact model identity and raw artifact are rejected", async () => {
  const value = fixture("approved-evidence.json");
  delete value.identities.model;
  delete value.rawResult;
  const result = await validateEvidenceEnvelope(value);
  assert.equal(result.ok, false);
  assert.match(result.errors.join("; "), /model identity/);
  assert.match(result.errors.join("; "), /rawResult/);
});

test("Copilot runtime package presence is not public visibility or activation", async () => {
  const value = fixture("approved-evidence.json");
  value.identities.copilot.runtimePackage.version = "0.79.1";
  let result = await validateEvidenceEnvelope(value);
  assert.equal(result.ok, false);
  assert.match(result.errors.join("; "), /runtime package identity/);

  value.identities.copilot.runtimePackage.version = "0.79.0";
  value.identities.copilot.publicExtension.activationState = "active";
  value.identities.copilot.publicExtension.isActive = true;
  result = await validateEvidenceEnvelope(value);
  assert.equal(result.ok, false);
  assert.match(result.errors.join("; "), /inactive, or explicitly unobservable/);
});

test("missing tool identity and changed raw result are rejected", async () => {
  const value = fixture("approved-evidence.json");
  delete value.identities.tool;
  value.rawResult.matrix[0].status = "Unsupported";
  const result = await validateEvidenceEnvelope(value);
  assert.equal(result.ok, false);
  assert.match(result.errors.join("; "), /tool identity/);
  assert.match(result.errors.join("; "), /rawDigest does not match/);
});

test("Unknown to Supported requires attributable runtime evidence", () => {
  const complete = {
    previousStatus: "Unknown",
    nextStatus: "Supported",
    runtimeObservation: true,
    operationPerformed: true,
    rawArtifactPresent: true,
    apiIntroducedIn: "1.150.0",
  };
  assert.deepEqual(validateSupportPromotion(complete), { ok: true });

  const unsupported = validateSupportPromotion({
    ...complete,
    runtimeObservation: false,
    rawArtifactPresent: false,
  });
  assert.equal(unsupported.ok, false);
  assert.match(unsupported.errors.join("; "), /runtime observation/);
  assert.match(unsupported.errors.join("; "), /raw artifact/);
});

test("older type subset cannot claim 1.151-only behavior", () => {
  const result = validateSupportPromotion({
    previousStatus: "Unknown",
    nextStatus: "Supported",
    runtimeObservation: true,
    operationPerformed: true,
    rawArtifactPresent: true,
    apiIntroducedIn: "1.151.0",
  });
  assert.equal(result.ok, false);
  assert.match(result.errors.join("; "), /OlderCompatibleSubset/);
});

test("evidence rejects an unsupported 1.151-only runtime API claim", async () => {
  const value = fixture("approved-evidence.json");
  value.rawResult.matrix[0].apiIntroducedIn = "1.151.0";
  const replacementDigest = await require("../out/evidence").sha256Hex(
    require("../out/evidence").canonicalJson(value.rawResult),
  );
  value.rawDigest = replacementDigest;
  const result = await validateEvidenceEnvelope(value);
  assert.equal(result.ok, false);
  assert.match(result.errors.join("; "), /OlderCompatibleSubset/);
});

test("Unknown-to-Supported transition in evidence is not inferred", async () => {
  const value = fixture("approved-evidence.json");
  value.rawResult.matrix[0].previousStatus = "Unknown";
  const replacementDigest = await require("../out/evidence").sha256Hex(
    require("../out/evidence").canonicalJson(value.rawResult),
  );
  value.rawDigest = replacementDigest;
  const result = await validateEvidenceEnvelope(value);
  assert.equal(result.ok, false);
  assert.match(result.errors.join("; "), /runtime observation/);
  assert.match(result.errors.join("; "), /observed operation/);
});

test("P001 through P008 have exact task validators", async () => {
  const validators = [
    validateP001Evidence,
    validateP002Evidence,
    validateP003Evidence,
    validateP004Evidence,
    validateP005Evidence,
    validateP006Evidence,
    validateP007Evidence,
    validateP008Evidence,
  ];
  const value = fixture("approved-evidence.json");

  assert.equal((await validators[1](value)).ok, true);
  for (const validator of validators.filter((_, index) => index !== 1)) {
    assert.equal((await validator(value)).ok, false);
  }
});

test("versioned schemas exist for P001 through P008", () => {
  const envelope = JSON.parse(
    fs.readFileSync(
      path.join(root, "schema", "evidence-envelope.schema.json"),
      "utf8",
    ),
  );
  assert.equal(envelope.properties.schemaVersion.const, 1);

  for (let index = 1; index <= 8; index += 1) {
    const task = `P00${index}`;
    const schema = JSON.parse(
      fs.readFileSync(
        path.join(root, "schema", `${task}-evidence.schema.json`),
        "utf8",
      ),
    );
    assert.equal(schema.$id, `aro-evidence/${task}/v1`);
  }

  const p002 = JSON.parse(
    fs.readFileSync(
      path.join(root, "schema", "P002-evidence.schema.json"),
      "utf8",
    ),
  );
  assert.deepEqual(
    p002.allOf[1].properties.rawResult.required,
    ["identity", "matrix", "raw"],
  );
  assert.equal(
    p002.allOf[1].properties.rawResult.properties.raw.properties
      .copilotPublicVisibility.const,
    "not-visible",
  );
});

const taskPayloads = {
  P001: { schemaVersion: 1, versions: [] },
  P002: {
    schemaVersion: 1,
    identity: null,
    matrix: [],
    raw: {
      copilotPublicVisibility: "not-visible",
      copilotPublicActivationState: "unobservable",
      copilotPublicActivationAttempted: false,
    },
  },
  P003: { schemaVersion: 1, identity: null, capabilities: [] },
  P004: {
    schemaVersion: 1,
    identity: null,
    decision: "creation-only",
    mutationDisposition: "blocked",
  },
  P006: { schemaVersion: 1, identity: null, status: "Blocked", scenarios: [] },
  P007: {
    schemaVersion: 1,
    identity: null,
    status: "Blocked",
    nativeSupport: "Unknown",
    operation: {},
  },
  P008: {
    schemaVersion: 1,
    identity: null,
    status: "Blocked",
    evidence: [],
    blockers: [],
  },
};

async function writeHostObservationFixture(directory) {
  for (const [index, task] of HOST_OBSERVATION_REQUIRED_TASKS.entries()) {
    const file = path.join(
      directory,
      index % 2 === 0 ? "nested" : "other",
      `${task}-evidence.json`,
    );
    const rawResult = taskPayloads[task];
    const copilotIdentity = {
      configured: {
        extensionId: "GitHub.copilot-chat",
        version: "0.79.0",
      },
      runtimePackage: {
        presence: "present",
        extensionId: "GitHub.copilot-chat",
        version: "0.79.0",
        observedBy: "host-test-driver",
        source: "official-vscode-bundled-package",
      },
      publicExtension: {
        visibility: "not-visible",
        extensionId: null,
        version: null,
        isActive: null,
        activationState: "unobservable",
        activationAttempted: false,
      },
    };
    if (isRecord(rawResult) && "identity" in rawResult) {
      rawResult.identity = {
        copilot: copilotIdentity,
      };
    }
    if (task === "P001") {
      rawResult.versions = {
        observed: {
          copilot: copilotIdentity,
        },
      };
    }
    const value = {
      schema: "aro-evidence",
      schemaVersion: 1,
      task,
      command: HOST_OBSERVATION_TASK_COMMANDS[task],
      inputDigest: await sha256Hex(canonicalJson(null)),
      identities: {
        host: {
          product: "Visual Studio Code",
          version: "1.151.1",
          kind: "desktop",
        },
        probe: {
          extensionId: "aro-agent-roster-orchestrator.aro-vscode",
          version: "0.8.0",
        },
        copilot: {
          configured: {
            extensionId: "GitHub.copilot-chat",
            version: "0.79.0",
          },
          runtimePackage: {
            presence: "present",
            extensionId: "GitHub.copilot-chat",
            version: "0.79.0",
            observedBy: "host-test-driver",
            source: "official-vscode-bundled-package",
          },
          publicExtension: {
            visibility: "not-visible",
            extensionId: null,
            version: null,
            isActive: null,
            activationState: "unobservable",
            activationAttempted: false,
          },
        },
        apiTypes: {
          package: "@types/vscode",
          version: "1.150.0",
          coverage: "OlderCompatibleSubset",
        },
        model: {
          id: "not-requested",
          vendor: "none",
          version: "not-applicable",
        },
        tool: {
          name: "not-invoked",
          extensionId: "aro-agent-roster-orchestrator.aro-vscode",
        },
      },
      observedAt: "2027-01-01T00:00:00.000Z",
      operation: {
        performed: false,
        mutating: false,
        modelRequest: false,
        toolInvocation: false,
      },
      quota: {
        consumed: false,
        units: 0,
      },
      rawResult,
      rawDigest: await sha256Hex(canonicalJson(rawResult)),
      redaction: {
        class: "none",
      },
      artifactUri: pathToFileURL(file).href,
    };

    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
  }
}

test("repository verifier recursively accepts required Host observation artifacts", async (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "aro-evidence-"));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  await writeHostObservationFixture(directory);
  const { verifyEvidenceDirectory } = await import(
    "../scripts/verify-evidence.mjs"
  );

  const result = await verifyEvidenceDirectory(directory);
  assert.equal(result.ok, true);
  assert.equal(result.artifacts, 7);
  assert.deepEqual(result.tasks, [...HOST_OBSERVATION_REQUIRED_TASKS]);
});

test("repository verifier rejects missing tasks and changed artifact location", async (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "aro-evidence-"));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  await writeHostObservationFixture(directory);
  const p008 = path.join(directory, "nested", "P008-evidence.json");
  const p008Value = JSON.parse(fs.readFileSync(p008, "utf8"));
  p008Value.artifactUri = pathToFileURL(
    path.join(directory, "moved.json"),
  ).href;
  fs.writeFileSync(p008, JSON.stringify(p008Value));
  fs.rmSync(
    path.join(directory, "nested", "P006-evidence.json"),
  );
  const { verifyEvidenceDirectory } = await import(
    "../scripts/verify-evidence.mjs"
  );

  const result = await verifyEvidenceDirectory(directory);
  assert.equal(result.ok, false);
  assert.match(result.errors.join("\n"), /artifactUri must exactly/);
  assert.match(result.errors.join("\n"), /required Host observation task is missing: P006/);
});

test("repository verifier rejects operation, MCP/skills, and quota evidence", async (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "aro-evidence-"));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  await writeHostObservationFixture(directory);
  const p007 = path.join(directory, "other", "P007-evidence.json");
  const p007Value = JSON.parse(fs.readFileSync(p007, "utf8"));
  p007Value.operation.modelRequest = true;
  p007Value.quota.units = 1;
  p007Value.rawResult.operation.skillInvocationAttempted = true;
  p007Value.rawDigest = await sha256Hex(canonicalJson(p007Value.rawResult));
  fs.writeFileSync(p007, JSON.stringify(p007Value));
  const { verifyEvidenceDirectory } = await import(
    "../scripts/verify-evidence.mjs"
  );

  const result = await verifyEvidenceDirectory(directory);
  assert.equal(result.ok, false);
  assert.match(result.errors.join("\n"), /request a model/);
  assert.match(result.errors.join("\n"), /consume quota/);
  assert.match(result.errors.join("\n"), /skillInvocationAttempted/);
});
