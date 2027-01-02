const assert = require("node:assert/strict");
const test = require("node:test");

const {
  OperationalHardeningGate,
} = require("../out/control-plane-lifecycle");

test("local load and soak remain bounded and zero-cost", async () => {
  const gate = new OperationalHardeningGate("1.151.1", {
    timeoutMs: 1_000,
    maxConcurrency: 1,
    maxQueue: 4,
    maxCostUnits: 0,
    maxQuotaUnits: 0,
    maxRetries: 0,
  });
  let active = 0;
  let maximumActive = 0;
  let calls = 0;
  for (let round = 0; round < 100; round += 1) {
    const batch = Array.from({ length: 5 }, (_, index) =>
      gate.execute(async () => {
        calls += 1;
        active += 1;
        maximumActive = Math.max(maximumActive, active);
        await Promise.resolve();
        active -= 1;
        return `${round}:${index}`;
      }),
    );
    const results = await Promise.all(batch);
    assert.equal(results.every(({ ok }) => ok), true);
  }
  assert.equal(calls, 500);
  assert.equal(maximumActive, 1);
  assert.equal(gate.mode(), "active");
});

test("adversarial backlog is rejected rather than retried or expanded", async () => {
  const gate = new OperationalHardeningGate("1.151.1", {
    timeoutMs: 100,
    maxConcurrency: 1,
    maxQueue: 4,
    maxCostUnits: 0,
    maxQuotaUnits: 0,
    maxRetries: 0,
  });
  let release;
  const blocker = new Promise((resolve) => {
    release = resolve;
  });
  const accepted = [
    gate.execute(() => blocker),
    ...Array.from({ length: 4 }, () => gate.execute(() => undefined)),
  ];
  const rejected = await Promise.all(
    Array.from({ length: 50 }, () => gate.execute(() => undefined)),
  );
  assert.equal(rejected.every(({ code }) => code === "QUEUE_FULL"), true);
  release();
  assert.equal((await Promise.all(accepted)).every(({ ok }) => ok), true);
});
