const assert = require("node:assert/strict");
const test = require("node:test");

const {
  OperationalGuard,
  OPERATION_LIMITS,
  validateSupportedHostVersion,
} = require("../out/control-plane-lifecycle");

const fastLimits = Object.freeze({
  timeoutMs: 20,
  maxConcurrency: 1,
  maxQueue: 4,
  maxCostUnits: 0,
  maxQuotaUnits: 0,
  maxRetries: 0,
});

test("host drift is detected exactly before operation startup", async () => {
  assert.deepEqual(validateSupportedHostVersion("1.151.1"), { ok: true });
  for (const version of ["1.151.0", "1.151.2", "1.152.0", "^1.151.1", ""]) {
    assert.deepEqual(validateSupportedHostVersion(version), {
      ok: false,
      code: "HOST_VERSION_UNSUPPORTED",
    });
    let calls = 0;
    const result = await new OperationalGuard(
      version,
      fastLimits,
    ).execute(() => {
      calls += 1;
    });
    assert.equal(result.ok, false);
    assert.equal(result.code, "HOST_VERSION_UNSUPPORTED");
    assert.equal(calls, 0);
  }
});

test("concurrency and queue are bounded and overload consumes no quota", async () => {
  const contract = new OperationalGuard("1.151.1", fastLimits);
  let release;
  const blocker = new Promise((resolve) => {
    release = resolve;
  });
  const active = contract.execute(() => blocker);
  const queued = Array.from({ length: 4 }, (_, index) =>
    contract.execute(() => index),
  );
  const overload = await contract.execute(() => "forbidden");
  assert.deepEqual(overload, {
    ok: false,
    code: "QUEUE_FULL",
    retryCount: 0,
    costUnits: 0,
    quotaUnits: 0,
  });
  release("released");
  const results = await Promise.all([active, ...queued]);
  assert.equal(results.every(({ ok }) => ok), true);
});

test("timeouts abort, degrade, clear queue, and never retry", async () => {
  const contract = new OperationalGuard("1.151.1", fastLimits);
  let calls = 0;
  let aborted = false;
  const timeout = await contract.execute((signal) =>
    new Promise((resolve) => {
      calls += 1;
      signal.addEventListener("abort", () => {
        aborted = true;
        resolve("late");
      }, { once: true });
    }),
  );
  assert.deepEqual(timeout, {
    ok: false,
    code: "OPERATION_TIMEOUT",
    retryCount: 0,
    costUnits: 0,
    quotaUnits: 0,
  });
  assert.equal(calls, 1);
  assert.equal(aborted, true);
  assert.equal(contract.mode(), "degraded");
  assert.deepEqual(await contract.execute(() => "retry"), {
    ok: false,
    code: "DEGRADED_MODE",
    retryCount: 0,
    costUnits: 0,
    quotaUnits: 0,
  });
});

test("synchronous timeout overruns are detected and never reported as success", async () => {
  const contract = new OperationalGuard("1.151.1", fastLimits);
  const result = await contract.execute(() => {
    const deadline = Date.now() + fastLimits.timeoutMs + 20;
    while (Date.now() < deadline) {
      // Synchronous work cannot be preempted, but completion must not bypass the deadline.
    }
    return "late";
  });
  assert.deepEqual(result, {
    ok: false,
    code: "OPERATION_TIMEOUT",
    retryCount: 0,
    costUnits: 0,
    quotaUnits: 0,
  });
  assert.equal(contract.mode(), "degraded");
});

test("faults fail closed without retry and adversarial limits are rejected", async () => {
  const contract = new OperationalGuard("1.151.1", fastLimits);
  let calls = 0;
  const failed = await contract.execute(() => {
    calls += 1;
    throw new Error("injected");
  });
  assert.equal(failed.code, "OPERATION_FAILED");
  assert.equal(calls, 1);
  assert.equal(failed.retryCount, 0);
  assert.equal(contract.mode(), "degraded");

  assert.throws(
    () =>
      new OperationalGuard("1.151.1", {
        ...OPERATION_LIMITS,
        maxRetries: 1,
      }),
    /safety ceiling/,
  );
  assert.throws(
    () =>
      new OperationalGuard("1.151.1", {
        ...OPERATION_LIMITS,
        timeoutMs: 1_001,
      }),
    /safety ceiling/,
  );
});
