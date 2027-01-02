import { execFileSync } from "node:child_process";

const output = execFileSync("npm", ["pack", "--dry-run", "--json"], {
  encoding: "utf8",
});
const [report] = JSON.parse(output);
const allowedExact = new Set([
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
]);
const leaked = report.files
  .map(({ path }) => path)
  .filter((path) => !allowedExact.has(path));

if (leaked.length > 0) {
  throw new Error(
    `Package payload violates the runtime allowlist: ${leaked.join(", ")}`,
  );
}

const packaged = new Set(report.files.map(({ path }) => path));
for (const staleModule of [
  "out/artifact-catalog.js",
  "out/lifecycle-contract.js",
  "out/artifact-catalog-contract.js",
]) {
  if (packaged.has(staleModule)) {
    throw new Error(`Package payload includes stale contract module: ${staleModule}`);
  }
}
const missing = [...allowedExact].filter((path) => !packaged.has(path));
if (missing.length > 0) {
  throw new Error(`Package payload is missing required runtime files: ${missing.join(", ")}`);
}
console.log(
  `Package payload accepted: ${report.files.length} files, ${report.size} bytes`,
);
