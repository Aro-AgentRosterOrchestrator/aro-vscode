import { execFileSync } from "node:child_process";

const output = execFileSync("npm", ["pack", "--dry-run", "--json"], {
  encoding: "utf8",
});
const [report] = JSON.parse(output);
const allowedExact = new Set([
  "package.json",
  "README.md",
  "probe/versions.json",
]);
const leaked = report.files
  .map(({ path }) => path)
  .filter((path) => !allowedExact.has(path) && !/^out\/.*\.js$/.test(path));

if (leaked.length > 0) {
  throw new Error(
    `Package payload violates the runtime allowlist: ${leaked.join(", ")}`,
  );
}

const packaged = new Set(report.files.map(({ path }) => path));
const missing = [...allowedExact].filter((path) => !packaged.has(path));
if (missing.length > 0) {
  throw new Error(`Package payload is missing required runtime files: ${missing.join(", ")}`);
}
if (!packaged.has("out/extension.js")) {
  throw new Error("Package payload is missing the compiled extension entry point");
}

console.log(
  `Package payload accepted: ${report.files.length} files, ${report.size} bytes`,
);
