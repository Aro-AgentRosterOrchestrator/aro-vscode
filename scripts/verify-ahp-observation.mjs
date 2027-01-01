import path from "node:path";
import { fileURLToPath } from "node:url";
import { readAndValidateAhpObservation } from "./ahp-observation-evidence.mjs";

async function main() {
  if (process.argv.length !== 3) {
    throw new Error(
      "Usage: npm run ahp:evidence:verify -- <AHP-01-observation.json>",
    );
  }
  const result = await readAndValidateAhpObservation(path.resolve(process.argv[2]));
  if (!result.ok) throw new Error(result.errors.join("\n"));
  process.stdout.write(
    `Verified AHP-01 ${result.value.status} evidence: ${path.resolve(process.argv[2])}\n`,
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  });
}
