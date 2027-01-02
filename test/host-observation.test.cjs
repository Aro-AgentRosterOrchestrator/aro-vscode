const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.resolve(__dirname, "..");
const matrix = () =>
  JSON.parse(
    fs.readFileSync(
      path.join(
        root,
        "evidence",
        "host-observation",
        "final-matrix.json",
      ),
      "utf8",
    ),
  );
const ahpEvidence = () =>
  JSON.parse(
    fs.readFileSync(
      path.join(__dirname, "fixtures", "ahp-observation-approved.json"),
      "utf8",
    ),
  );

const exactDispositions = [
  ["P001", "Supported"],
  ["P002-EH", "Unsupported"],
  ["P002-AHP", "Supported"],
  ["P002-CONTROL", "Excluded"],
  ["P003-REQUESTED", "Excluded"],
  ["P003-AVAILABLE", "Supported"],
  ["P003-EFFECTIVE", "Excluded"],
  ["P004", "Excluded"],
  ["P005", "Excluded"],
  ["P006-AHP", "Supported"],
  ["P006-RECOVERY", "Excluded"],
  ["P007", "Excluded"],
];

test("final Host observation matrix contains every exact row disposition", async () => {
  const { validateHostObservationMatrix } = await import(
    "../scripts/verify-host-observation.mjs"
  );
  const value = matrix();
  assert.deepEqual(
    value.rows.map(({ id, disposition }) => [id, disposition]),
    exactDispositions,
  );
  assert.equal(value.rows.length, exactDispositions.length);
  assert.deepEqual(validateHostObservationMatrix(value, ahpEvidence()), {
    ok: true,
    rowCount: exactDispositions.length,
  });
});

test("tracked host observation evidence is portable and complete", async () => {
  const { verifyEvidenceDirectory } = await import(
    "../scripts/verify-evidence.mjs"
  );
  const result = await verifyEvidenceDirectory(
    path.join(
      root,
      "evidence",
      "host-observation",
      "packet-2-vscode-1.151.1-copilot-0.79.0",
    ),
  );
  assert.deepEqual(result, {
    ok: true,
    artifacts: 7,
    tasks: ["P001", "P002", "P003", "P004", "P006", "P007", "P008"],
  });
});

test("final matrix has no Unknown and carries exact reviewer attribution", () => {
  const value = matrix();
  assert.equal(
    value.rows.some(({ disposition }) => disposition === "Unknown"),
    false,
  );
  assert.deepEqual(value.review, {
    reviewer: "Copilot",
    role: "Host observation Evidence Reviewer",
    reviewedAt: "2027-01-01",
    basis:
      "Independent review of exact-version Extension Host evidence, AHP-01 localhost observation/replay evidence, ADR-0006, no-operation records, and the declared Host observation evidence boundary.",
  });
});

test("P005 is a complete static no-operation exclusion", () => {
  const value = matrix();
  assert.equal(value.p005StaticExclusion.disposition, "Excluded");
  assert.deepEqual(value.p005StaticExclusion.operations, {
    modelRequest: false,
    toolInvocation: false,
    sessionMutation: false,
    liveMutation: false,
    lifecycleOperation: false,
    authentication: false,
    quotaConsumed: false,
  });
  assert.equal(
    value.rows.find(({ id }) => id === "P005").evidence[0],
    "evidence/host-observation/final-matrix.json#p005StaticExclusion",
  );
});

test("AHP supported rows link the exact observation evidence", async () => {
  const { validateHostObservationMatrix } = await import(
    "../scripts/verify-host-observation.mjs"
  );
  const value = matrix();
  const artifact =
    "evidence/host-observation/ahp-observation-vscode-1.151.1/AHP-01-observation.json";
  assert.equal(
    value.rows.find(({ id }) => id === "P002-AHP").evidence[0],
    artifact,
  );
  assert.equal(
    value.rows.find(({ id }) => id === "P006-AHP").evidence[0],
    artifact,
  );
  value.rows.find(({ id }) => id === "P006-AHP").evidence = [];
  const result = validateHostObservationMatrix(value, ahpEvidence());
  assert.equal(result.ok, false);
  assert.match(result.errors.join("\n"), /P006-AHP must link AHP-01/);
});

test("final matrix rejects substituted evidence linkage", async () => {
  const { validateHostObservationMatrix } = await import(
    "../scripts/verify-host-observation.mjs"
  );
  const value = matrix();
  value.rows.find(({ id }) => id === "P001").evidence = [
    "evidence/unreviewed.json",
  ];
  const result = validateHostObservationMatrix(value, ahpEvidence());
  assert.equal(result.ok, false);
  assert.match(result.errors.join("\n"), /P001 evidence linkage is not exact/);
});

test("closure validator rejects a changed disposition or performed P005 operation", async () => {
  const { validateHostObservationMatrix } = await import(
    "../scripts/verify-host-observation.mjs"
  );
  const value = matrix();
  value.rows.find(({ id }) => id === "P002-EH").disposition = "Supported";
  value.p005StaticExclusion.operations.modelRequest = true;
  const result = validateHostObservationMatrix(value, ahpEvidence());
  assert.equal(result.ok, false);
  assert.match(result.errors.join("\n"), /P002-EH disposition/);
  assert.match(result.errors.join("\n"), /P005.*operations false/);
});

test("closure validator rejects a changed final scope", async () => {
  const { validateHostObservationMatrix } = await import(
    "../scripts/verify-host-observation.mjs"
  );
  const value = matrix();
  value.rows.find(({ id }) => id === "P003-AVAILABLE").scope =
    "registered inventory plus selected state";
  const result = validateHostObservationMatrix(value, ahpEvidence());
  assert.equal(result.ok, false);
  assert.match(result.errors.join("\n"), /P003-AVAILABLE scope is not exact/);
});
