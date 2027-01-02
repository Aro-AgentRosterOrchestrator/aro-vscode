const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const {
  DurableLifecycleLedger,
  DURABLE_LIFECYCLE_STORAGE_KEY,
} = require("../out/durable-lifecycle-ledger");
const {
  runDispatchReadyDryRun,
} = require("../out/control-plane-lifecycle");

const fixture = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, "fixtures", "control-plane-dry-run.json"),
    "utf8",
  ),
);

class MemoryStorage {
  values = new Map();

  get(key) {
    return this.values.get(key);
  }

  async update(key, value) {
    this.values.set(key, structuredClone(value));
  }
}

function approved(input = fixture.input) {
  const result = runDispatchReadyDryRun(input);
  assert.equal(result.ok, true);
  assert.equal(result.disposition, "approved");
  return result;
}

const firstAttempt = {
  attemptId: "attempt-task-control-plane-001-1-ab12cd34ef56ab12",
  attemptNumber: 1,
  idempotencyKey: "idempotency-task-control-plane-001-1",
};

test("workspace ledger survives restart and exact redelivery is a no-op", async () => {
  const storage = new MemoryStorage();
  const first = await new DurableLifecycleLedger(storage).append(
    fixture.input,
    approved(),
    firstAttempt,
  );
  assert.equal(first.ok, true);
  assert.equal(first.duplicate, false);
  assert.equal(first.event.sequence, 1);

  const duplicate = await new DurableLifecycleLedger(storage).append(
    fixture.input,
    approved(),
  );
  assert.equal(duplicate.ok, true);
  assert.equal(duplicate.duplicate, true);
  assert.equal(duplicate.event.checksum, first.event.checksum);
  const inspection = await new DurableLifecycleLedger(storage).inspect();
  assert.equal(inspection.ok, true);
  assert.equal(inspection.envelope.events.length, 1);
  assert.equal(inspection.envelope.integrity.eventCount, 1);
  assert.equal(inspection.envelope.integrity.headChecksum, first.event.checksum);
});

test("new attempts append while preserving the exact prior history", async () => {
  const storage = new MemoryStorage();
  const first = await new DurableLifecycleLedger(storage).append(
    fixture.input,
    approved(),
    firstAttempt,
  );
  assert.equal(first.ok, true);

  const input = structuredClone(fixture.input);
  input.request.submittedAt = "2027-01-01T20:00:00Z";
  input.approval.approvedAt = "2027-01-01T20:01:00Z";
  const second = await new DurableLifecycleLedger(storage).append(
    input,
    approved(input),
    {
      attemptId: "attempt-task-control-plane-001-2-cd34ef56ab12cd34",
      attemptNumber: 2,
      idempotencyKey: "idempotency-task-control-plane-001-2",
    },
  );
  assert.equal(second.ok, true);
  assert.equal(second.duplicate, false);

  const inspection = await new DurableLifecycleLedger(storage).inspect();
  assert.equal(inspection.ok, true);
  assert.equal(inspection.envelope.events.length, 2);
  assert.equal(inspection.envelope.events[0].checksum, first.event.checksum);
  assert.equal(
    inspection.envelope.events[1].previousChecksum,
    first.event.checksum,
  );
  assert.deepEqual(
    inspection.envelope.events.map(
      ({ attempt }) => attempt.snapshot.lifecycle.history.map(
        ({ successorState }) => successorState,
      ),
    ),
    [
      ["Prepared", "Proposed", "Approved", "DispatchReady"],
      ["Prepared", "Proposed", "Approved", "DispatchReady"],
    ],
  );
  assert.doesNotMatch(
    JSON.stringify(inspection.envelope),
    /Dispatched|Completed|Outcome Unknown|sessionHistory/,
  );
});

test("ledger instances sharing one workspace storage serialize concurrent appends", async () => {
  const storage = new MemoryStorage();
  const changed = structuredClone(fixture.input);
  changed.request.constraints.push("concurrent-attempt");
  const changedCalculation = approved(changed);
  const firstLedger = new DurableLifecycleLedger(storage);
  const secondLedger = new DurableLifecycleLedger(storage);
  const [first, second] = await Promise.all([
    firstLedger.append(fixture.input, approved(), firstAttempt),
    secondLedger.append(changed, changedCalculation, {
      attemptId: "attempt-task-control-plane-001-2-cd34ef56ab12cd34",
      attemptNumber: 2,
      idempotencyKey: "idempotency-task-control-plane-001-2",
    }),
  ]);
  assert.equal(first.ok, true);
  assert.equal(second.ok, true);
  const inspection = await firstLedger.inspect();
  assert.equal(inspection.ok, true);
  assert.equal(inspection.envelope.events.length, 2);
  assert.deepEqual(
    inspection.envelope.events.map(({ sequence }) => sequence),
    [1, 2],
  );
});

test("fractional-second Lifecycle contracts timestamps persist without precision loss", async () => {
  const input = structuredClone(fixture.input);
  input.request.submittedAt = "2027-01-01T20:00:00.123Z";
  input.approval.approvedAt = "2027-01-01T20:00:01.456Z";
  const storage = new MemoryStorage();
  const result = await new DurableLifecycleLedger(storage).append(
    input,
    approved(input),
    firstAttempt,
  );
  assert.equal(result.ok, true);
  assert.equal(
    result.event.occurredAt,
    "2027-01-01T20:00:01.456Z",
  );
});

test("stale attempt and idempotency key reuse fail closed", async () => {
  const storage = new MemoryStorage();
  const ledger = new DurableLifecycleLedger(storage);
  assert.equal(
    (await ledger.append(fixture.input, approved(), firstAttempt)).ok,
    true,
  );

  const changed = structuredClone(fixture.input);
  changed.request.constraints.push("stale-attempt-test");
  const stale = await ledger.append(
    changed,
    approved(changed),
    {
      attemptId: "attempt-task-control-plane-001-stale-00",
      attemptNumber: 1,
      idempotencyKey: "idempotency-task-control-plane-001-stale",
    },
  );
  assert.deepEqual(stale, { ok: false, code: "STALE_ATTEMPT" });

  const conflict = await ledger.append(
    changed,
    approved(changed),
    {
      attemptId: "attempt-task-control-plane-001-3-ab12",
      attemptNumber: 2,
      idempotencyKey: firstAttempt.idempotencyKey,
    },
  );
  assert.deepEqual(conflict, { ok: false, code: "IDEMPOTENCY_CONFLICT" });
});

test("corrupt or unknown-version durable state is never repaired or replayed", async () => {
  const storage = new MemoryStorage();
  const ledger = new DurableLifecycleLedger(storage);
  assert.equal(
    (await ledger.append(fixture.input, approved(), firstAttempt)).ok,
    true,
  );
  const corrupt = structuredClone(
    storage.get(DURABLE_LIFECYCLE_STORAGE_KEY),
  );
  corrupt.events[0].attempt.snapshot.route.reason = "tampered";
  await storage.update(DURABLE_LIFECYCLE_STORAGE_KEY, corrupt);
  assert.deepEqual(await ledger.inspect(), {
    ok: false,
    code: "LEDGER_CORRUPT",
  });
  assert.deepEqual(
    await ledger.append(fixture.input, approved(), firstAttempt),
    { ok: false, code: "LEDGER_CORRUPT" },
  );

  const unknownVersion = structuredClone(corrupt);
  unknownVersion.schemaVersion = 2;
  await storage.update(DURABLE_LIFECYCLE_STORAGE_KEY, unknownVersion);
  assert.deepEqual(await ledger.inspect(), {
    ok: false,
    code: "VERSION_MISMATCH",
  });
});

test("planning snapshots and host-private input are not persisted", async () => {
  const storage = new MemoryStorage();
  const ledger = new DurableLifecycleLedger(storage);
  const planningInput = structuredClone(fixture.input);
  planningInput.candidates.push({
    ...planningInput.candidates[0],
    routeId: "route-code-alternate",
  });
  assert.deepEqual(
    await ledger.append(
      planningInput,
      runDispatchReadyDryRun(planningInput),
      firstAttempt,
    ),
    { ok: false, code: "NOT_DISPATCH_READY" },
  );

  const privateInput = structuredClone(fixture.input);
  privateInput.request.sessionHistory = [];
  assert.deepEqual(
    await ledger.append(
      privateInput,
      runDispatchReadyDryRun(privateInput),
      firstAttempt,
    ),
    { ok: false, code: "NOT_DISPATCH_READY" },
  );
  assert.equal(storage.get(DURABLE_LIFECYCLE_STORAGE_KEY), undefined);
});

test("strict durable ledger schema validates persisted envelope", async () => {
  const Ajv2020 = require("ajv/dist/2020").default;
  const addFormats = require("ajv-formats").default;
  const schema = JSON.parse(
    fs.readFileSync(
      path.join(
        __dirname,
        "..",
        "schema",
        "control-plane",
        "durable-lifecycle.v1.schema.json",
      ),
      "utf8",
    ),
  );
  const storage = new MemoryStorage();
  await new DurableLifecycleLedger(storage).append(
    fixture.input,
    approved(),
    firstAttempt,
  );
  const ajv = new Ajv2020({ allErrors: true, strict: true });
  addFormats(ajv);
  const validate = ajv.compile(schema);
  const envelope = storage.get(DURABLE_LIFECYCLE_STORAGE_KEY);
  assert.equal(validate(envelope), true, JSON.stringify(validate.errors));
  assert.equal(
    validate({
      ...envelope,
      schemaVersion: 2,
    }),
    false,
  );
});

test("ledger backup is checksum-bound and restores safely into empty state", async () => {
  const source = new MemoryStorage();
  const target = new MemoryStorage();
  await new DurableLifecycleLedger(source).append(
    fixture.input,
    approved(),
    firstAttempt,
  );
  const exported = await new DurableLifecycleLedger(source).exportBackup();
  assert.equal(exported.ok, true);
  assert.match(exported.backup.integrity.checksum, /^[0-9a-f]{64}$/);

  const restored = await new DurableLifecycleLedger(target).restoreBackup(
    exported.backup,
  );
  assert.deepEqual(restored, {
    ok: true,
    restored: true,
    disposition: "RESTORED",
    eventCount: 1,
  });
  assert.deepEqual(
    target.get(DURABLE_LIFECYCLE_STORAGE_KEY),
    source.get(DURABLE_LIFECYCLE_STORAGE_KEY),
  );
  assert.deepEqual(
    await new DurableLifecycleLedger(target).restoreBackup(exported.backup),
    {
      ok: true,
      restored: false,
      disposition: "ALREADY_CURRENT",
      eventCount: 1,
    },
  );
});

test("backup corruption and divergent or later authoritative state are never overwritten", async () => {
  const storage = new MemoryStorage();
  const ledger = new DurableLifecycleLedger(storage);
  const first = await ledger.append(fixture.input, approved(), firstAttempt);
  assert.equal(first.ok, true);
  const original = await ledger.exportBackup();
  assert.equal(original.ok, true);

  const changed = structuredClone(fixture.input);
  changed.request.submittedAt = "2027-01-01T20:00:00Z";
  changed.approval.approvedAt = "2027-01-01T20:01:00Z";
  await ledger.append(changed, approved(changed), {
    attemptId: "attempt-task-control-plane-001-2-cd34ef56ab12cd34",
    attemptNumber: 2,
    idempotencyKey: "idempotency-task-control-plane-001-2",
  });
  const later = structuredClone(
    storage.get(DURABLE_LIFECYCLE_STORAGE_KEY),
  );
  assert.deepEqual(await ledger.restoreBackup(original.backup), {
    ok: true,
    restored: false,
    disposition: "CURRENT_AHEAD",
    eventCount: 2,
  });
  assert.deepEqual(storage.get(DURABLE_LIFECYCLE_STORAGE_KEY), later);

  const corrupt = structuredClone(original.backup);
  corrupt.ledger.events[0].attempt.snapshot.route.reason = "tampered";
  assert.deepEqual(await ledger.restoreBackup(corrupt), {
    ok: false,
    code: "BACKUP_CORRUPT",
  });
  assert.deepEqual(storage.get(DURABLE_LIFECYCLE_STORAGE_KEY), later);

  const divergentStorage = new MemoryStorage();
  const divergentLedger = new DurableLifecycleLedger(divergentStorage);
  const divergent = structuredClone(fixture.input);
  divergent.request.constraints.push("divergent");
  await divergentLedger.append(
    divergent,
    approved(divergent),
    firstAttempt,
  );
  assert.deepEqual(
    await divergentLedger.restoreBackup(original.backup),
    { ok: false, code: "RESTORE_CONFLICT" },
  );
});

test("concurrent append remains authoritative over an older restore", async () => {
  const storage = new MemoryStorage();
  const ledger = new DurableLifecycleLedger(storage);
  await ledger.append(fixture.input, approved(), firstAttempt);
  const older = await ledger.exportBackup();
  assert.equal(older.ok, true);

  const changed = structuredClone(fixture.input);
  changed.request.constraints.push("concurrent-authoritative-state");
  const append = ledger.append(changed, approved(changed), {
    attemptId: "attempt-task-control-plane-001-2-cd34ef56ab12cd34",
    attemptNumber: 2,
    idempotencyKey: "idempotency-task-control-plane-001-2",
  });
  const restore = ledger.restoreBackup(older.backup);
  assert.equal((await append).ok, true);
  assert.deepEqual(await restore, {
    ok: true,
    restored: false,
    disposition: "CURRENT_AHEAD",
    eventCount: 2,
  });
  assert.equal(
    storage.get(DURABLE_LIFECYCLE_STORAGE_KEY).integrity.eventCount,
    2,
  );
});
