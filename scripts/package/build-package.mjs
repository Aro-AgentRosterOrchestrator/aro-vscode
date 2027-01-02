import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import JSZip from "jszip";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const outputDirectory = path.join(root, ".task-temp", "distribution");
const sourceDateEpoch = 1704067200;
const sourceDate = new Date(sourceDateEpoch * 1000).toISOString();
const runtimeAllowlist = [
  "package.json",
  "README.md",
  "probe/versions.json",
  "out/extension.js",
  "out/control-plane-lifecycle.js",
  "out/routing-planner.js",
  "out/durable-lifecycle-ledger.js",
  "out/route-readiness-model.js",
  "out/route-readiness-view.js",
  "out/evidence.js",
  "out/probe-contract.js",
];
const activationEvents = [
  "onCommand:aro.controlPlane.dryRun",
  "onCommand:aro.routeReadiness.open",
  "onCommand:aro.probe.identity",
  "onCommand:aro.probe.boundary",
  "onCommand:aro.probe.capabilities",
  "onCommand:aro.probe.mutation",
  "onCommand:aro.probe.cost",
  "onCommand:aro.probe.lifecycle-decision",
  "onCommand:aro.probe.skills-mcp-support-decision",
  "onCommand:aro.probe.host-boundary",
  "onCommand:aro.probe.capture-evidence",
  "onCommand:aro.probe.capture-host-observation-evidence",
];

function run(command, args, options = {}) {
  return execFileSync(command, args, {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    ...options,
  });
}

async function sha256File(file) {
  return crypto.createHash("sha256").update(await fs.readFile(file)).digest("hex");
}

function sha256(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function canonicalize(value) {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.keys(value).sort().map((key) => [key, canonicalize(value[key])]),
    );
  }
  return value;
}

async function inspectVsix(vsixPath) {
  const zip = await JSZip.loadAsync(await fs.readFile(vsixPath));
  const files = Object.keys(zip.files)
    .filter((name) => !zip.files[name].dir)
    .sort();
  const controlFiles = ["[Content_Types].xml", "extension.vsixmanifest"];
  const archivePayloadFiles = files
    .filter((name) => name.startsWith("extension/"))
    .map((name) => name.slice("extension/".length))
    .sort();
  const payloadFiles = archivePayloadFiles.map((name) =>
    name === "readme.md" ? "README.md" : name
  ).sort();
  const unexpectedControls = files.filter(
    (name) => !name.startsWith("extension/") && !controlFiles.includes(name),
  );
  if (unexpectedControls.length > 0) {
    throw new Error(`VSIX contains unexpected control files: ${unexpectedControls.join(", ")}`);
  }
  if (JSON.stringify(payloadFiles) !== JSON.stringify([...runtimeAllowlist].sort())) {
    throw new Error(
      `VSIX payload differs from exact runtime allowlist: ${payloadFiles.join(", ")}`,
    );
  }

  const secretPatterns = [
    /-----BEGIN [A-Z ]*PRIVATE KEY-----/u,
    /\bgh[pousr]_[A-Za-z0-9_]{20,}\b/u,
    /\bAKIA[0-9A-Z]{16}\b/u,
    /\b(?:password|client_secret|api_key)\s*[:=]\s*["'][^"']+["']/iu,
  ];
  const packagedManifest = JSON.parse(
    await zip.file("extension/package.json").async("string"),
  );
  for (const payload of archivePayloadFiles) {
    const content = await zip.file(`extension/${payload}`).async("nodebuffer");
    for (const pattern of secretPatterns) {
      if (pattern.test(content.toString("utf8"))) {
        throw new Error(`VSIX payload failed secret scan: ${payload}`);
      }
    }
  }

  const manifestForbidden = [
    "extensionDependencies",
    "extensionPack",
    "enabledApiProposals",
    "capabilities",
    "authentication",
    "views",
  ];
  for (const field of manifestForbidden) {
    if (Object.hasOwn(packagedManifest, field)) {
      throw new Error(`Packaged manifest unexpectedly declares ${field}`);
    }
  }
  if (packagedManifest.engines?.vscode !== "1.151.1") {
    throw new Error("Packaged manifest does not pin VS Code 1.151.1 exactly");
  }
  if (
    packagedManifest.main !== "./out/extension.js" ||
    packagedManifest.browser !== undefined ||
    JSON.stringify(Object.keys(packagedManifest.contributes ?? {}).sort()) !==
      JSON.stringify(["commands", "views"])
  ) {
    throw new Error("Packaged manifest extends the approved runtime/content entry points");
  }
  if (
    JSON.stringify(packagedManifest.activationEvents) !==
    JSON.stringify(activationEvents)
  ) {
    throw new Error("Packaged activation events differ from the approved command allowlist");
  }
  if (!packagedManifest.activationEvents.every((event) => event.startsWith("onCommand:"))) {
    throw new Error("Packaged manifest contains non-command activation");
  }
  const contributedCommands = packagedManifest.contributes.commands.map(
    ({ command }) => command,
  );
  if (
    JSON.stringify(contributedCommands) !==
    JSON.stringify(
      packagedManifest.activationEvents
        .filter((event) => event.startsWith("onCommand:"))
        .map((event) => event.slice("onCommand:".length)),
    )
  ) {
    throw new Error("Packaged commands and activation events do not match exactly");
  }
  if (packagedManifest.dependencies && Object.keys(packagedManifest.dependencies).length) {
    throw new Error("VSIX declares runtime npm dependencies outside the self-contained allowlist");
  }

  return {
    controlFiles,
    payloadFiles,
    manifest: {
      extensionId: `${packagedManifest.publisher}.${packagedManifest.name}`,
      version: packagedManifest.version,
      engines: packagedManifest.engines,
      activationEvents: packagedManifest.activationEvents,
      commands: contributedCommands,
      runtimeDependencies: [],
      forbiddenFieldsAbsent: manifestForbidden,
    },
  };
}

function normalizedUuid(hash) {
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-${hash.slice(12, 16)}-${hash.slice(16, 20)}-${hash.slice(20, 32)}`;
}

function normalizeSbom(raw) {
  const sbom = JSON.parse(raw);
  sbom.metadata.timestamp = sourceDate;
  delete sbom.metadata.lifecycles;
  sbom.components.sort((left, right) =>
    String(left["bom-ref"]).localeCompare(String(right["bom-ref"])),
  );
  if (Array.isArray(sbom.dependencies)) {
    sbom.dependencies.sort((left, right) =>
      String(left.ref).localeCompare(String(right.ref)),
    );
  }
  const withoutIdentity = structuredClone(sbom);
  delete withoutIdentity.serialNumber;
  sbom.serialNumber = `urn:uuid:${normalizedUuid(
    sha256(JSON.stringify(canonicalize(withoutIdentity))),
  )}`;
  return canonicalize(sbom);
}

async function packageOnce(candidatePath) {
  const vsce = path.join(root, "node_modules", ".bin", "vsce");
  run(
    vsce,
    [
      "package",
      "--no-dependencies",
      "--allow-missing-repository",
      "--skip-license",
      "--no-rewrite-relative-links",
      "--out",
      candidatePath,
    ],
    {
      env: {
        ...process.env,
        SOURCE_DATE_EPOCH: String(sourceDateEpoch),
      },
      stdio: ["ignore", "ignore", "pipe"],
    },
  );
}

async function main() {
  const packageInputPaths = [
    "README.md",
    "package.json",
    "package-lock.json",
    "probe",
    "src",
    "tsconfig.json",
    ".npmignore",
    "scripts/package",
    "scripts/check-package.mjs",
  ];
  const dirtyInputs = run("git", [
    "status",
    "--porcelain",
    "--",
    ...packageInputPaths,
  ]).trim();
  if (dirtyInputs !== "") {
    throw new Error(
      `Package evidence requires committed package inputs; dirty paths:\n${dirtyInputs}`,
    );
  }
  const packageJson = JSON.parse(
    await fs.readFile(path.join(root, "package.json"), "utf8"),
  );
  await fs.mkdir(outputDirectory, { recursive: true });
  const candidateA = path.join(outputDirectory, "candidate-a.vsix");
  const candidateB = path.join(outputDirectory, "candidate-b.vsix");
  const artifactPath = path.join(
    outputDirectory,
    `${packageJson.publisher}-${packageJson.name}-${packageJson.version}.vsix`,
  );
  await fs.rm(candidateA, { force: true });
  await fs.rm(candidateB, { force: true });

  run("npm", ["run", "build"]);
  await packageOnce(candidateA);
  run("npm", ["run", "build"]);
  await packageOnce(candidateB);
  const hashA = await sha256File(candidateA);
  const hashB = await sha256File(candidateB);
  if (hashA !== hashB) {
    throw new Error(`VSIX reproducibility failed: ${hashA} != ${hashB}`);
  }
  await fs.copyFile(candidateA, artifactPath);

  const packageInspection = await inspectVsix(artifactPath);
  const lockPath = path.join(root, "package-lock.json");
  const lockHash = await sha256File(lockPath);
  const sbom = normalizeSbom(
    run("npm", ["sbom", "--sbom-format", "cyclonedx", "--package-lock-only"]),
  );
  const sbomPath = path.join(outputDirectory, "sbom.cdx.json");
  const sbomBytes = `${JSON.stringify(sbom, null, 2)}\n`;
  await fs.writeFile(sbomPath, sbomBytes);

  const fixture = JSON.parse(
    await fs.readFile(
      path.join(root, "test", "fixtures", "distribution-contract.json"),
      "utf8",
    ),
  );
  const sourceRevision = run(
    "git",
    [
      "log",
      "-1",
      "--format=%H",
      "--",
      ...packageInputPaths,
    ],
  ).trim();
  const artifactStat = await fs.stat(artifactPath);
  const manifest = {
    schemaVersion: 1,
    artifact: {
      name: path.basename(artifactPath),
      path: `.task-temp/distribution/${path.basename(artifactPath)}`,
      sha256: hashA,
      size: artifactStat.size,
    },
    reproducibility: {
      sourceDateEpoch,
      sourceDate,
      candidateSha256: [hashA, hashB],
      exactMatch: true,
      packager: `@vscode/vsce@${packageJson.devDependencies["@vscode/vsce"]}`,
    },
    integrity: {
      packageLockSha256: lockHash,
      sbomSha256: sha256(sbomBytes),
      runtimeAllowlist: packageInspection.payloadFiles,
    },
    package: packageInspection.manifest,
    provenance: {
      sourceRevision,
      node: process.version,
      npm: run("npm", ["--version"]).trim(),
      publicationPerformed: false,
      publicationAuthorized: false,
      signature: {
        status: "UNSUPPORTED_UNCONFIGURED",
        signed: false,
      },
    },
  };
  const manifestPath = path.join(outputDirectory, "artifact-manifest.json");
  await fs.writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  await fs.rm(candidateA, { force: true });
  await fs.rm(candidateB, { force: true });
  process.stdout.write(
    `Reproducible VSIX built: ${manifest.artifact.name} sha256=${manifest.artifact.sha256}\n`,
  );
}

main().catch((error) => {
  process.stderr.write(`${error.stack ?? error.message}\n`);
  process.exitCode = 1;
});
