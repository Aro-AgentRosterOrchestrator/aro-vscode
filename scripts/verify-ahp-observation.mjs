import path from "node:path";
import { fileURLToPath } from "node:url";
import { readAndValidateAhpObservation } from "./ahp-observation-evidence.mjs";

async function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const evidenceFile = path.resolve(
    process.argv[2] ??
      path.join(
        root,
        "evidence",
        "host-observation",
        "ahp-observation-vscode-1.151.1",
        "AHP-01-observation.json",
      ),
  );
  const result = await readAndValidateAhpObservation(evidenceFile);
  if (!result.ok) throw new Error(result.errors.join("\n"));
  process.stdout.write(
    `Verified AHP-01 ${result.value.status} evidence: ${evidenceFile}\n`,
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  });
}
