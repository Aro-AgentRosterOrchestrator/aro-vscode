const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.resolve(__dirname, "..");
const fixture = () =>
  JSON.parse(
    fs.readFileSync(
      path.join(__dirname, "fixtures", "ahp-observation-approved.json"),
      "utf8",
    ),
  );

test("AHP-01 observation evidence validates and exact evidence dependency is pinned", async () => {
  const { validateAhpObservation } = await import(
    "../scripts/ahp-observation-evidence.mjs"
  );
  assert.deepEqual(validateAhpObservation(fixture()), { ok: true });
  const manifest = JSON.parse(
    fs.readFileSync(path.join(root, "package.json"), "utf8"),
  );
  assert.equal(
    manifest.devDependencies["@microsoft/agent-host-protocol"],
    "1.1.0",
  );
  assert.equal(
    Object.hasOwn(
      manifest.dependencies ?? {},
      "@microsoft/agent-host-protocol",
    ),
    false,
  );
  const lock = JSON.parse(
    fs.readFileSync(path.join(root, "package-lock.json"), "utf8"),
  );
  assert.equal(
    lock.packages["node_modules/@microsoft/agent-host-protocol"].version,
    "1.1.0",
  );
});

test("AHP observation validator fails closed on mutation and quota", async () => {
  const { validateAhpObservation } = await import(
    "../scripts/ahp-observation-evidence.mjs"
  );
  const value = fixture();
  value.operations.startTurn = true;
  value.quota.units = 1;
  const result = validateAhpObservation(value);
  assert.equal(result.ok, false);
  assert.match(result.errors.join("\n"), /startTurn/);
  assert.match(result.errors.join("\n"), /quota/);
});

test("AHP observation validator rejects tokens, URLs, and raw channels", async () => {
  const { validateAhpObservation } = await import(
    "../scripts/ahp-observation-evidence.mjs"
  );
  const value = fixture();
  value.endpointTrust.url = "ws://localhost:1234?tkn=secret";
  value.snapshots[0].channels[0].resource = "ahp-root://";
  value.hidden = { accessToken: "secret" };
  const result = validateAhpObservation(value);
  assert.equal(result.ok, false);
  assert.match(result.errors.join("\n"), /token query/);
  assert.match(result.errors.join("\n"), /raw AHP channel/);
  assert.match(result.errors.join("\n"), /secret-bearing key/);
});

test("AHP observation requires exact timing, continuity, and no-session text", async () => {
  const { validateAhpObservation } = await import(
    "../scripts/ahp-observation-evidence.mjs"
  );
  const value = fixture();
  value.snapshots[1].label = "+11s";
  value.protocol.generationDiscontinuity = true;
  value.noExistingSession = "none";
  const result = validateAhpObservation(value);
  assert.equal(result.ok, false);
  assert.match(result.errors.join("\n"), /initial, \+10s, \+60s/);
  assert.match(result.errors.join("\n"), /generation continuity/);
  assert.match(result.errors.join("\n"), /NO_EXISTING_SESSION/);
});

test("AHP observation config never carries a credential and schema exists", () => {
  const config = JSON.parse(
    fs.readFileSync(
      path.join(root, "config", "ahp-observation.example.json"),
      "utf8",
    ),
  );
  assert.equal(config.endpoint.allowRedirects, false);
  assert.equal(config.connectionToken.retention, "process-memory-only");
  assert.equal(Object.hasOwn(config, "token"), false);
  assert.equal(Object.hasOwn(config.connectionToken, "value"), false);

  const schema = JSON.parse(
    fs.readFileSync(
      path.join(root, "schema", "AHP-01-observation.schema.json"),
      "utf8",
    ),
  );
  assert.equal(schema.$id, "aro-ahp-observation/AHP-01/v1");
});

test("AHP terminal blocker remains no-operation and quota-free", async () => {
  const { validateAhpObservation } = await import(
    "../scripts/ahp-observation-evidence.mjs"
  );
  const value = {
    schema: "aro-ahp-observation",
    schemaVersion: 1,
    packet: "AHP-01",
    status: "terminal-blocker",
    observedAt: "2027-01-01T00:00:00.000Z",
    blocker: { kind: "endpoint-unavailable", reason: "No supported endpoint" },
    operations: {
      createSession: false,
      createChat: false,
      startTurn: false,
      invokeTool: false,
      approve: false,
      cancel: false,
      authenticateProvider: false,
      mutate: false,
    },
    quota: { consumed: false, units: 0, modelRequest: false },
  };
  assert.deepEqual(validateAhpObservation(value), { ok: true });
  value.operations.cancel = true;
  assert.equal(validateAhpObservation(value).ok, false);
});
