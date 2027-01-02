import fs from "node:fs";
import crypto from "node:crypto";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { validatePhase12GateFixture } from "../.task-temp/gate-out/test/gates/control-plane-phase12-gate.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outputDirectory = path.join(root, ".task-temp", "phase12");
const fixture = JSON.parse(
  fs.readFileSync(path.join(root, "test", "fixtures", "phase-12-gate.json"), "utf8"),
);
const packageJson = JSON.parse(
  fs.readFileSync(path.join(root, "package.json"), "utf8"),
);
const packageLock = JSON.parse(
  fs.readFileSync(path.join(root, "package-lock.json"), "utf8"),
);

function run(script) {
  execFileSync(process.execPath, [path.join(root, "scripts", script)], {
    cwd: root,
    stdio: "inherit",
  });
}

function sha256File(file) {
  return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

run("phase12/build-package.mjs");
run("phase12/run-install-smoke.mjs");

const artifactManifest = JSON.parse(
  fs.readFileSync(
    path.join(outputDirectory, "artifact-manifest.json"),
    "utf8",
  ),
);
const installation = JSON.parse(
  fs.readFileSync(
    path.join(outputDirectory, "installation-state-report.json"),
    "utf8",
  ),
);
const sbom = JSON.parse(
  fs.readFileSync(path.join(outputDirectory, "sbom.cdx.json"), "utf8"),
);
const fixtureSchema = JSON.parse(
  fs.readFileSync(
    path.join(root, "schema", "control-plane", "distribution-gate.v1.schema.json"),
    "utf8",
  ),
);
const evidenceSchema = JSON.parse(
  fs.readFileSync(
    path.join(root, "schema", "control-plane", "phase12-evidence.v1.schema.json"),
    "utf8",
  ),
);
const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv);
const validateFixture = ajv.compile(fixtureSchema);
const validateEvidence = ajv.compile(evidenceSchema);
assert(
  validateFixture(fixture),
  `Phase 12 fixture schema failed: ${JSON.stringify(validateFixture.errors)}`,
);
assert(
  validatePhase12GateFixture(fixture).ok,
  "Phase 12 strict fixture contract failed",
);

const artifactPath = path.join(root, artifactManifest.artifact.path);
assert(
  sha256File(artifactPath) === artifactManifest.artifact.sha256,
  "VSIX hash does not match the integrity manifest",
);
assert(
  sha256File(path.join(root, "package-lock.json")) ===
    artifactManifest.integrity.packageLockSha256,
  "package-lock hash does not match the integrity manifest",
);
assert(
  sha256File(path.join(outputDirectory, "sbom.cdx.json")) ===
    artifactManifest.integrity.sbomSha256,
  "SBOM hash does not match the integrity manifest",
);
assert(
  artifactManifest.reproducibility.exactMatch &&
    artifactManifest.reproducibility.candidateSha256.every(
      (hash) => hash === artifactManifest.artifact.sha256,
    ),
  "two VSIX builds were not byte-identical",
);
assert(
  JSON.stringify(artifactManifest.integrity.runtimeAllowlist) ===
    JSON.stringify(fixture.package.runtimeAllowlist),
  "runtime payload does not match the exact fixture allowlist",
);
assert(
  artifactManifest.package.extensionId === fixture.package.extensionId &&
    artifactManifest.package.version === fixture.package.version &&
    artifactManifest.package.engines.vscode === fixture.package.vscodeVersion &&
    JSON.stringify(artifactManifest.package.activationEvents) ===
      JSON.stringify(fixture.package.activationEvents) &&
    artifactManifest.package.runtimeDependencies.length === 0,
  "packaged manifest, activation, or runtime dependency check failed",
);
assert(
  artifactManifest.provenance.publicationPerformed === false &&
    artifactManifest.provenance.publicationAuthorized === false &&
    artifactManifest.provenance.signature.status ===
      "UNSUPPORTED_UNCONFIGURED" &&
    artifactManifest.provenance.signature.signed === false,
  "signing or publication was overclaimed",
);
assert(
  packageJson.dependencies === undefined &&
    packageJson.devDependencies["@vscode/vsce"] === "4.1.1" &&
    packageLock.packages[""].devDependencies["@vscode/vsce"] === "4.1.1",
  "dependencies are not locked or runtime dependencies were introduced",
);
assert(
  sbom.components.length === Object.keys(packageLock.packages).length - 1,
  "SBOM package count differs from the locked dependency graph",
);
for (const component of sbom.components) {
  const lockPath = component.properties.find(
    ({ name }) => name === "cdx:npm:package:path",
  )?.value;
  assert(lockPath && lockPath !== "", "SBOM component is missing its lock path");
  const locked = packageLock.packages[lockPath];
  assert(
    locked && locked.version === component.version,
    `SBOM component ${lockPath} does not match package-lock.json`,
  );
}
assert(
  installation.runtime.version === "1.151.1" &&
    installation.extension.id === fixture.package.extensionId &&
    installation.extension.version === fixture.package.version &&
    installation.extension.artifactSha256 === artifactManifest.artifact.sha256 &&
    JSON.stringify(
      installation.transitions.map(({ operation }) => operation),
    ) === JSON.stringify(fixture.transitions.supported) &&
    installation.transitions.every(({ disposition }) => disposition === "PASS") &&
    installation.ledgerContinuity.disposition === "NOT_EVIDENCED",
  "install, uninstall, reinstall, or ledger-evidence boundary failed",
);
assert(
  installation.unsupportedTransitions.every(
    ({ disposition }) => disposition === "NOT_EVIDENCED",
  ) &&
    installation.unsupportedTransitions.length === 5,
  "upgrade, downgrade, migration, rollback, or failed-install recovery was claimed",
);

const claimEvidence = {
  compatibility: ["artifact.vscodeVersion", "installation.runtimeVersion"],
  support: ["distributionGate", "checks.installationTransitions"],
  privacy: ["checks.manifestAndPayload", "items.P050"],
  security: ["checks.manifestAndPayload", "items.P050"],
  provenance: ["artifact.sha256", "artifact.sourceRevision"],
  signing: ["artifact.signature"],
  publication: ["artifact.publication", "distributionGate"],
};
const evidence = {
  schemaVersion: 1,
  acceptanceBaseRevision: fixture.acceptanceBaseRevision,
  verdict: "SUPPORTED-SCOPE-COMPLETE",
  distributionGate: "P1-OPEN",
  items: fixture.items,
  artifact: {
    name: artifactManifest.artifact.name,
    sha256: artifactManifest.artifact.sha256,
    size: artifactManifest.artifact.size,
    reproducible: artifactManifest.reproducibility.exactMatch,
    candidateSha256: artifactManifest.reproducibility.candidateSha256,
    packageLockSha256: artifactManifest.integrity.packageLockSha256,
    sbomSha256: artifactManifest.integrity.sbomSha256,
    runtimeAllowlist: artifactManifest.integrity.runtimeAllowlist,
    extensionId: artifactManifest.package.extensionId,
    extensionVersion: artifactManifest.package.version,
    vscodeVersion: artifactManifest.package.engines.vscode,
    sourceRevision: artifactManifest.provenance.sourceRevision,
    signature: artifactManifest.provenance.signature,
    publication: {
      performed: artifactManifest.provenance.publicationPerformed,
      authorized: artifactManifest.provenance.publicationAuthorized,
    },
  },
  installation: {
    runtimeVersion: installation.runtime.version,
    transitions: installation.transitions,
    ledgerContinuity: installation.ledgerContinuity,
    unsupportedTransitions: installation.unsupportedTransitions,
  },
  claims: fixture.claims.map((claim) => ({
    ...claim,
    evidence: claimEvidence[claim.area],
  })),
  checks: {
    fixtureContract: "PASS",
    manifestAndPayload: "PASS",
    lockedDependencies: "PASS",
    artifactIntegrity: "PASS",
    reproducibility: "PASS",
    installationTransitions: "PASS",
    claimsReconciled: "PASS",
    quotaConsumption: 0,
    realAgentHostOperations: 0,
  },
};
function readEvidencePath(object, reference) {
  return reference.split(".").reduce((current, segment) => {
    if (current === null || typeof current !== "object" ||
        !Object.hasOwn(current, segment)) {
      return undefined;
    }
    return current[segment];
  }, object);
}
assert(
  evidence.claims.every((claim) =>
    claim.evidence.every((reference) => readEvidencePath(evidence, reference) !== undefined)),
  "A release claim references missing acceptance evidence",
);
assert(
  validateEvidence(evidence),
  `Phase 12 evidence schema failed: ${JSON.stringify(validateEvidence.errors)}`,
);
fs.writeFileSync(
  path.join(outputDirectory, "acceptance-evidence.json"),
  `${JSON.stringify(evidence, null, 2)}\n`,
);
const trackedEvidencePath = path.join(
  root,
  "evidence",
  "phase-12",
  "acceptance-evidence.json",
);
const trackedEvidenceFiles = [
  "acceptance-evidence.json",
  "artifact-manifest.json",
  "installation-state-report.json",
  "sbom.cdx.json",
];
const postAcceptanceEvidenceDirectory = path.join(
  root,
  "evidence",
  "phase-13",
  "package-acceptance",
);
for (const fileName of trackedEvidenceFiles) {
  const trackedPath = path.join(root, "evidence", "phase-12", fileName);
  const freshPath = path.join(outputDirectory, fileName);
  assert(
    fs.existsSync(trackedPath),
    `Tracked Phase 12 evidence is missing: ${fileName}`,
  );
  const tracked = JSON.parse(fs.readFileSync(trackedPath, "utf8"));
  const fresh = JSON.parse(fs.readFileSync(freshPath, "utf8"));
  if (JSON.stringify(tracked) !== JSON.stringify(fresh)) {
    const postAcceptancePath = path.join(
      postAcceptanceEvidenceDirectory,
      fileName,
    );
    assert(
      fs.existsSync(postAcceptancePath),
      `Tracked Phase 12 evidence differs from the current artifact: ${fileName}; current package evidence is missing`,
    );
    const postAcceptance = JSON.parse(
      fs.readFileSync(postAcceptancePath, "utf8"),
    );
    assert(
      JSON.stringify(postAcceptance) === JSON.stringify(fresh),
      `Post-acceptance package evidence is stale: ${fileName}; refresh it from .task-temp/phase12`,
    );
  }
}
if (fs.existsSync(trackedEvidencePath)) {
  const trackedEvidence = JSON.parse(
    fs.readFileSync(trackedEvidencePath, "utf8"),
  );
  assert(
    validateEvidence(trackedEvidence),
    `Tracked Phase 12 evidence schema failed: ${JSON.stringify(validateEvidence.errors)}`,
  );
}
console.log(
  fs.existsSync(postAcceptanceEvidenceDirectory)
    ? "Phase 12 historical acceptance evidence remains unchanged and the current post-acceptance package matches separately tracked Phase 13 evidence; P051/P053 stay supported-scope complete, P052/P050 and the Distribution Gate remain P1-OPEN, signing is unconfigured, and publication is forbidden."
    : "Phase 12 supported-scope gate passed: P051/P053 complete and P052 bounded to current install/uninstall/reinstall; P050 and the Distribution Gate remain P1-OPEN, signing is unconfigured, and publication is forbidden.",
);
