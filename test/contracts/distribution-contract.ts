type ObjectValue = Record<string, unknown>;

const RUNTIME_ALLOWLIST = [
  "README.md",
  "out/control-plane-lifecycle.js",
  "out/durable-lifecycle-ledger.js",
  "out/evidence.js",
  "out/extension.js",
  "out/probe-contract.js",
  "out/route-readiness-model.js",
  "out/route-readiness-view.js",
  "out/routing-planner.js",
  "package.json",
  "probe/versions.json",
] as const;

const ACTIVATION_EVENTS = [
  "onStartupFinished",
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
] as const;

const FORBIDDEN_FIELDS = [
  "authentication",
  "capabilities",
  "enabledApiProposals",
  "extensionDependencies",
  "extensionPack",
  "views",
] as const;

const SUPPORTED_TRANSITIONS = [
  "install-current",
  "uninstall-current",
  "reinstall-current",
] as const;

const NOT_EVIDENCED_TRANSITIONS = [
  "downgrade",
  "failed-install-recovery",
  "ledger-continuity",
  "migration",
  "rollback",
  "upgrade",
] as const;

const CLAIMS = [
  ["compatibility", "SUPPORTED"],
  ["support", "LIMITED"],
  ["privacy", "LIMITED"],
  ["security", "LIMITED"],
  ["provenance", "LIMITED"],
  ["signing", "UNSUPPORTED"],
  ["publication", "FORBIDDEN"],
] as const;

function isRecord(value: unknown): value is ObjectValue {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function exactKeys(value: ObjectValue, keys: readonly string[]): boolean {
  return Object.keys(value).length === keys.length &&
    keys.every((key) => Object.hasOwn(value, key));
}

function exactArray(actual: unknown, expected: readonly string[]): boolean {
  return Array.isArray(actual) &&
    actual.length === expected.length &&
    actual.every((value, index) => value === expected[index]);
}

export function validateDistributionContract(
  value: unknown,
):
  | { readonly ok: true }
  | { readonly ok: false; readonly code: "VERSION_MISMATCH" | "INVALID_CONTRACT" } {
  if (!isRecord(value)) return { ok: false, code: "INVALID_CONTRACT" };
  if (value.schemaVersion !== 1) {
    return { ok: false, code: "VERSION_MISMATCH" };
  }
  const items = value.items;
  const packageContract = value.package;
  const transitions = value.transitions;
  const prohibitions = value.prohibitions;
  if (
    !exactKeys(value, [
      "schemaVersion",
      "distributionReadiness",
      "items",
      "package",
      "transitions",
      "claims",
      "prohibitions",
    ]) ||
    value.distributionReadiness !== "P1-OPEN" ||
    !isRecord(items) ||
    !exactKeys(items, ["P050", "P051", "P052", "P053"]) ||
    items.P050 !== "P1-OPEN" ||
    items.P051 !== "SUPPORTED-SCOPE-COMPLETE" ||
    items.P052 !== "BOUNDED-SCOPE / P1-OPEN" ||
    items.P053 !== "SUPPORTED-SCOPE-COMPLETE" ||
    !isRecord(packageContract) ||
    !exactKeys(packageContract, [
      "extensionId",
      "version",
      "vscodeVersion",
      "packager",
      "runtimeAllowlist",
      "activationEvents",
      "forbiddenManifestFields",
    ]) ||
    packageContract.extensionId !== "aro-agent-roster-orchestrator.aro-vscode" ||
    packageContract.version !== "0.8.0" ||
    packageContract.vscodeVersion !== "1.151.1" ||
    packageContract.packager !== "@vscode/vsce@4.1.1" ||
    !exactArray(packageContract.runtimeAllowlist, RUNTIME_ALLOWLIST) ||
    !exactArray(packageContract.activationEvents, ACTIVATION_EVENTS) ||
    !exactArray(packageContract.forbiddenManifestFields, FORBIDDEN_FIELDS) ||
    !isRecord(transitions) ||
    !exactKeys(transitions, ["supported", "notEvidenced"]) ||
    !exactArray(transitions.supported, SUPPORTED_TRANSITIONS) ||
    !exactArray(transitions.notEvidenced, NOT_EVIDENCED_TRANSITIONS) ||
    !Array.isArray(value.claims) ||
    value.claims.length !== CLAIMS.length ||
    value.claims.some((claim, index) => {
      const expected = CLAIMS[index];
      return (
        !expected ||
        !isRecord(claim) ||
        !exactKeys(claim, ["area", "statement", "disposition"]) ||
        claim.area !== expected[0] ||
        claim.disposition !== expected[1] ||
        typeof claim.statement !== "string" ||
        claim.statement.length === 0 ||
        claim.statement.length > 500
      );
    }) ||
    !isRecord(prohibitions) ||
    !exactKeys(prohibitions, [
      "publication",
      "signing",
      "realAgentHostOperation",
      "modelOrToolQuota",
    ]) ||
    Object.values(prohibitions).some((prohibited) => prohibited !== true)
  ) {
    return { ok: false, code: "INVALID_CONTRACT" };
  }
  return { ok: true };
}
