import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

import { ArtifactCatalogRuntime } from "../.task-temp/contract-out/test/contracts/artifact-catalog.js";
import { validateArtifactCatalogContract } from "../.task-temp/contract-out/test/contracts/artifact-catalog-contract.js";

const repositoryRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const fixturePath = path.join(
  repositoryRoot,
  "test",
  "fixtures",
  "catalog-contract.json",
);
const fixture = JSON.parse(fs.readFileSync(fixturePath, "utf8"));
const schemaPath = path.join(
  repositoryRoot,
  "schema",
  "control-plane",
  "artifact-catalog.v1.schema.json",
);
const schema = JSON.parse(fs.readFileSync(schemaPath, "utf8"));
const ajv = new Ajv2020({
  allErrors: true,
  strict: true,
});
addFormats(ajv);
const validateSchema = ajv.compile(schema);
const schemaArtifacts = [
  fixture.initialArtifact,
  fixture.replacementArtifact,
  fixture.externalSkill,
];
const invalidArtifact = schemaArtifacts.find(
  (artifact) => !validateSchema(artifact),
);
const contract = validateArtifactCatalogContract(fixture);
const runtime = new ArtifactCatalogRuntime();
runtime.register(fixture.initialArtifact);
runtime.register(fixture.externalSkill);
runtime.register(fixture.replacementArtifact);
const redacted = runtime.exportRedacted();
const spoofedAroOrigin = {
  ...fixture.initialArtifact,
  sourceId: "aro-marketplace/agents/spoofed",
};
const downgradedAroOrigin = {
  ...fixture.initialArtifact,
  trustState: "reviewable",
};
const invalidReviewDate = {
  ...fixture.initialArtifact,
  review: {
    ...fixture.initialArtifact.review,
    reviewedAt: "2027-02-30T00:00:00Z",
  },
};

if (!contract.ok) {
  console.error(
    `Artifact catalog contract failed: ${contract.code} (${path.relative(repositoryRoot, fixturePath)})`,
  );
  process.exitCode = 1;
} else if (invalidArtifact !== undefined) {
  console.error(
    `Artifact catalog contract failed: JSON Schema rejected ${
      invalidArtifact.schema ?? "unknown"
    }: ${JSON.stringify(validateSchema.errors)}`,
  );
  process.exitCode = 1;
} else if (!validateSchema(redacted)) {
  console.error(
    `Artifact catalog contract failed: JSON Schema rejected redacted export: ${JSON.stringify(validateSchema.errors)}`,
  );
  process.exitCode = 1;
} else if (
  validateSchema(fixture.verifiedSignatureAttempt) ||
  validateSchema(spoofedAroOrigin) ||
  validateSchema(downgradedAroOrigin) ||
  validateSchema(invalidReviewDate) ||
  JSON.stringify(redacted).includes(fixture.externalSkill.sourceId)
) {
  console.error(
    "Artifact catalog contract failed: unsupported signature or private source leaked through validation/export.",
  );
  process.exitCode = 1;
} else {
  console.log(
    "Artifact catalog contract passed: strict identities, trust, digest invalidation, reconciliation, signatures, and redacted catalog export.",
  );
}
