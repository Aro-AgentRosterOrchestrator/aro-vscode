import { canonicalJson, sha256Hex } from "./evidence";
import {
  runDispatchReadyDryRun,
  validateApproval,
  validateEvidence,
  validateOutcome,
  validateRoute,
  isDateTime,
  type ApprovalContract,
  type DispatchReadyDryRunResult,
  type EvidenceContract,
  type LifecycleState,
  type OutcomeContract,
  type RouteContract,
  reduceLifecycleState,
} from "./control-plane-lifecycle";

export const DURABLE_LIFECYCLE_SCHEMA_VERSION = 1 as const;
export const DURABLE_LIFECYCLE_STORAGE_KEY =
  "aro.controlPlane.durableLifecycle.v1";

export type DurableLifecycleErrorCode =
  | "INVALID_CONTRACT"
  | "VERSION_MISMATCH"
  | "LEDGER_CORRUPT"
  | "NOT_DISPATCH_READY"
  | "STALE_ATTEMPT"
  | "IDEMPOTENCY_CONFLICT"
  | "IDENTITY_CONFLICT"
  | "PERSISTENCE_FAILED"
  | "BACKUP_CORRUPT"
  | "RESTORE_CONFLICT";

export interface DurableLifecycleStorage {
  get<T>(key: string): T | undefined;
  update(key: string, value: unknown): PromiseLike<void>;
}

export interface DispatchReadyAttempt {
  readonly attemptId: string;
  readonly attemptNumber: number;
  readonly idempotencyKey: string;
}

export interface DurableLifecycleIdentity {
  readonly requestId: string;
  readonly taskId: string;
  readonly correlationId: string;
  readonly routeId: string;
}

export interface DurableLifecycleSnapshot {
  readonly outcome: OutcomeContract;
  readonly route: RouteContract;
  readonly approval: ApprovalContract;
  readonly evidence: readonly EvidenceContract[];
  readonly lifecycle: LifecycleState;
  readonly externalEffects: readonly [];
}

export interface DurableLifecycleAttempt {
  readonly schema: "aro-control-plane-attempt";
  readonly schemaVersion: 1;
  readonly attemptId: string;
  readonly attemptNumber: number;
  readonly idempotencyKey: string;
  readonly identity: DurableLifecycleIdentity;
  readonly inputDigest: string;
  readonly calculationDigest: string;
  readonly state: "DispatchReady";
  readonly snapshot: DurableLifecycleSnapshot;
}

export interface DurableLifecycleEvent {
  readonly schema: "aro-durable-lifecycle-event";
  readonly schemaVersion: 1;
  readonly eventId: string;
  readonly sequence: number;
  readonly occurredAt: string;
  readonly previousChecksum: string;
  readonly checksum: string;
  readonly attempt: DurableLifecycleAttempt;
}

export interface DurableLifecycleEnvelope {
  readonly schema: "aro-durable-lifecycle-ledger";
  readonly schemaVersion: 1;
  readonly events: readonly DurableLifecycleEvent[];
  readonly integrity: {
    readonly algorithm: "sha256";
    readonly eventCount: number;
    readonly headChecksum: string;
  };
}

export interface DurableLifecycleBackup {
  readonly schema: "aro-durable-lifecycle-backup";
  readonly schemaVersion: 1;
  readonly ledger: DurableLifecycleEnvelope;
  readonly integrity: {
    readonly algorithm: "sha256";
    readonly checksum: string;
  };
}

export type DurableLifecycleAppendResult =
  | {
      readonly ok: true;
      readonly duplicate: boolean;
      readonly event: DurableLifecycleEvent;
    }
  | {
      readonly ok: false;
      readonly code: DurableLifecycleErrorCode;
    };

type ObjectValue = Record<string, unknown>;

const ZERO_CHECKSUM = "0".repeat(64);
const HASH = /^[0-9a-f]{64}$/;
const ID = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)+$/;
const LEDGER_KEYS = [
  "schema",
  "schemaVersion",
  "events",
  "integrity",
] as const;
const EVENT_KEYS = [
  "schema",
  "schemaVersion",
  "eventId",
  "sequence",
  "occurredAt",
  "previousChecksum",
  "checksum",
  "attempt",
] as const;
const ATTEMPT_KEYS = [
  "schema",
  "schemaVersion",
  "attemptId",
  "attemptNumber",
  "idempotencyKey",
  "identity",
  "inputDigest",
  "calculationDigest",
  "state",
  "snapshot",
] as const;
const IDENTITY_KEYS = [
  "requestId",
  "taskId",
  "correlationId",
  "routeId",
] as const;
const SNAPSHOT_KEYS = [
  "outcome",
  "route",
  "approval",
  "evidence",
  "lifecycle",
  "externalEffects",
] as const;
const storageQueues = new WeakMap<object, Promise<void>>();

function isRecord(value: unknown): value is ObjectValue {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function exactKeys(value: ObjectValue, keys: readonly string[]): boolean {
  return (
    Object.keys(value).length === keys.length &&
    keys.every((key) => Object.hasOwn(value, key))
  );
}

function failure(
  code: DurableLifecycleErrorCode,
): { readonly ok: false; readonly code: DurableLifecycleErrorCode } {
  return { ok: false, code };
}

function emptyEnvelope(): DurableLifecycleEnvelope {
  return {
    schema: "aro-durable-lifecycle-ledger",
    schemaVersion: 1,
    events: [],
    integrity: {
      algorithm: "sha256",
      eventCount: 0,
      headChecksum: ZERO_CHECKSUM,
    },
  };
}

function sameIdentity(
  left: DurableLifecycleIdentity,
  right: DurableLifecycleIdentity,
): boolean {
  return canonicalJson(left) === canonicalJson(right);
}

function ledgerIsPrefix(
  earlier: DurableLifecycleEnvelope,
  later: DurableLifecycleEnvelope,
): boolean {
  return (
    earlier.events.length <= later.events.length &&
    earlier.events.every(
      (event, index) =>
        canonicalJson(event) === canonicalJson(later.events[index]),
    )
  );
}

type ApprovedDispatchReadyResult = Extract<
  DispatchReadyDryRunResult,
  { readonly ok: true }
> & {
  readonly disposition: "approved";
  readonly route: RouteContract;
  readonly lifecycle: LifecycleState;
};

function successfulDispatchReady(
  value: DispatchReadyDryRunResult,
): value is ApprovedDispatchReadyResult {
  return (
    value.ok &&
    value.disposition === "approved" &&
    value.route !== null &&
    value.lifecycle !== null
  );
}

function snapshotFromCalculation(
  input: unknown,
  calculation: ApprovedDispatchReadyResult,
): DurableLifecycleSnapshot | undefined {
  if (
    !isRecord(input) ||
    !isRecord(input.approval) ||
    calculation.route === null ||
    calculation.lifecycle === null
  ) {
    return undefined;
  }
  return {
    outcome: calculation.outcome,
    route: calculation.route,
    approval: input.approval as unknown as ApprovalContract,
    evidence: calculation.evidence,
    lifecycle: calculation.lifecycle,
    externalEffects: calculation.externalEffects,
  };
}

async function calculateChecksum(
  value: Omit<DurableLifecycleEvent, "checksum">,
): Promise<string> {
  return sha256Hex(canonicalJson(value));
}

async function validateEnvelope(
  value: unknown,
): Promise<
  | { readonly ok: true; readonly envelope: DurableLifecycleEnvelope }
  | { readonly ok: false; readonly code: DurableLifecycleErrorCode }
> {
  if (!isRecord(value)) return failure("LEDGER_CORRUPT");
  if (value.schemaVersion !== DURABLE_LIFECYCLE_SCHEMA_VERSION) {
    return failure("VERSION_MISMATCH");
  }
  if (
    value.schema !== "aro-durable-lifecycle-ledger" ||
    !exactKeys(value, LEDGER_KEYS) ||
    !Array.isArray(value.events) ||
    !isRecord(value.integrity) ||
    !exactKeys(value.integrity, ["algorithm", "eventCount", "headChecksum"]) ||
    value.integrity.algorithm !== "sha256" ||
    value.integrity.eventCount !== value.events.length ||
    !HASH.test(String(value.integrity.headChecksum))
  ) {
    return failure("LEDGER_CORRUPT");
  }

  const idempotencyKeys = new Set<string>();
  const attemptIds = new Set<string>();
  const eventIds = new Set<string>();
  let previousChecksum = ZERO_CHECKSUM;
  for (const [index, eventValue] of value.events.entries()) {
    if (
      !isRecord(eventValue) ||
      !exactKeys(eventValue, EVENT_KEYS) ||
      eventValue.schema !== "aro-durable-lifecycle-event" ||
      eventValue.schemaVersion !== DURABLE_LIFECYCLE_SCHEMA_VERSION ||
      eventValue.sequence !== index + 1 ||
      eventValue.eventId !== `ledger-event-${index + 1}` ||
      !isDateTime(eventValue.occurredAt) ||
      eventValue.previousChecksum !== previousChecksum ||
      !HASH.test(String(eventValue.checksum)) ||
      eventIds.has(String(eventValue.eventId))
    ) {
      return failure("LEDGER_CORRUPT");
    }
    const attempt = eventValue.attempt;
    if (!(await validAttempt(attempt))) return failure("LEDGER_CORRUPT");
    const valid = attempt as DurableLifecycleAttempt;
    if (
      idempotencyKeys.has(valid.idempotencyKey) ||
      attemptIds.has(valid.attemptId)
    ) {
      return failure("LEDGER_CORRUPT");
    }
    const unsigned = Object.fromEntries(
      Object.entries(eventValue).filter(([key]) => key !== "checksum"),
    ) as Omit<DurableLifecycleEvent, "checksum">;
    if ((await calculateChecksum(unsigned)) !== eventValue.checksum) {
      return failure("LEDGER_CORRUPT");
    }
    previousChecksum = eventValue.checksum as string;
    idempotencyKeys.add(valid.idempotencyKey);
    attemptIds.add(valid.attemptId);
    eventIds.add(String(eventValue.eventId));
  }
  if (value.integrity.headChecksum !== previousChecksum) {
    return failure("LEDGER_CORRUPT");
  }
  return { ok: true, envelope: value as unknown as DurableLifecycleEnvelope };
}

async function validAttempt(
  value: unknown,
): Promise<boolean> {
  if (
    !isRecord(value) ||
    !exactKeys(value, ATTEMPT_KEYS) ||
    value.schema !== "aro-control-plane-attempt" ||
    value.schemaVersion !== DURABLE_LIFECYCLE_SCHEMA_VERSION ||
    !ID.test(String(value.attemptId)) ||
    !ID.test(String(value.idempotencyKey)) ||
    !Number.isInteger(value.attemptNumber) ||
    Number(value.attemptNumber) < 1 ||
    !HASH.test(String(value.inputDigest)) ||
    !HASH.test(String(value.calculationDigest)) ||
    value.state !== "DispatchReady" ||
    !isRecord(value.identity) ||
    !exactKeys(value.identity, IDENTITY_KEYS) ||
    !Object.values(value.identity).every(
      (item) => typeof item === "string" && ID.test(item),
    ) ||
    !isRecord(value.snapshot) ||
    !exactKeys(value.snapshot, SNAPSHOT_KEYS) ||
    !Array.isArray(value.snapshot.evidence) ||
    value.snapshot.externalEffects === undefined ||
    !Array.isArray(value.snapshot.externalEffects) ||
    value.snapshot.externalEffects.length !== 0
  ) {
    return false;
  }

  const snapshot = value.snapshot as {
    readonly outcome: unknown;
    readonly route: unknown;
    readonly approval: unknown;
    readonly evidence: readonly unknown[];
    readonly lifecycle: unknown;
    readonly externalEffects: readonly unknown[];
  };
  if (
    !validateApproval(snapshot.approval).ok ||
    !validateRoute(snapshot.route).ok ||
    !validateOutcome(snapshot.outcome).ok ||
    snapshot.evidence.every((item) => validateEvidence(item).ok) === false
  ) {
    return false;
  }
  const approval = snapshot.approval as ApprovalContract;
  const route = snapshot.route as RouteContract;
  const lifecycle = snapshot.lifecycle as LifecycleState;
  const outcome = snapshot.outcome as OutcomeContract;
  const identity = value.identity as unknown as DurableLifecycleIdentity;
  if (
    approval.scope !== "prepare-route-to-dispatch-ready" ||
    approval.routeId !== route.routeId ||
    approval.taskId !== route.taskId ||
    approval.correlationId !== route.correlationId ||
    route.state !== "DispatchReady" ||
    route.approvalId !== approval.approvalId ||
    identity.taskId !== route.taskId ||
    identity.correlationId !== route.correlationId ||
    identity.routeId !== route.routeId ||
    outcome.outcome !== "APPROVED" ||
    outcome.taskId !== route.taskId ||
    outcome.correlationId !== route.correlationId ||
    !Array.isArray(lifecycle.history) ||
    lifecycle.state !== "DispatchReady" ||
    lifecycle.history.map((event) => event.successorState).join(",") !==
      "Prepared,Proposed,Approved,DispatchReady" ||
    lifecycle.requestId !== identity.requestId ||
    lifecycle.taskId !== identity.taskId ||
    lifecycle.correlationId !== identity.correlationId ||
    lifecycle.routeId !== identity.routeId
  ) {
    return false;
  }
  const snapshotEvidence = snapshot.evidence as readonly EvidenceContract[];
  if (
    snapshotEvidence.length !== 2 ||
    snapshotEvidence[0]?.kind !== "routing" ||
    snapshotEvidence[0]?.authority !== "aro" ||
    snapshotEvidence[1]?.kind !== "approval" ||
    snapshotEvidence[1]?.authority !== "aro"
  ) {
    return false;
  }
  if (
    snapshot.evidence.some((evidence) => {
      const item = evidence as EvidenceContract;
      return (
        item.requestId !== identity.requestId ||
        item.taskId !== identity.taskId ||
        item.correlationId !== identity.correlationId
      );
    })
  ) {
    return false;
  }
  const approvalEvent = lifecycle.history.find(
    (event) => event.successorState === "Approved",
  );
  if (
    approvalEvent === undefined ||
    canonicalJson(approvalEvent.approval) !== canonicalJson(snapshot.approval)
  ) {
    return false;
  }
  let state: LifecycleState | null = null;
  for (const event of lifecycle.history) {
    const reduced = reduceLifecycleState(state, event);
    if (!reduced.ok || reduced.duplicate) return false;
    state = reduced.state;
  }
  if (
    state === null ||
    canonicalJson(state) !== canonicalJson(lifecycle) ||
    (await sha256Hex(canonicalJson(snapshot))) !== value.calculationDigest
  ) {
    return false;
  }
  return true;
}

export class DurableLifecycleLedger {
  public constructor(private readonly storage: DurableLifecycleStorage) {}

  public async append(
    input: unknown,
    calculation: DispatchReadyDryRunResult,
    suppliedAttempt?: DispatchReadyAttempt,
  ): Promise<DurableLifecycleAppendResult> {
    return this.serialize(() =>
      this.appendSerialized(input, calculation, suppliedAttempt),
    );
  }

  private async appendSerialized(
    input: unknown,
    calculation: DispatchReadyDryRunResult,
    suppliedAttempt?: DispatchReadyAttempt,
  ): Promise<DurableLifecycleAppendResult> {
    if (!successfulDispatchReady(calculation)) {
      return failure("NOT_DISPATCH_READY");
    }
    const currentCalculation = runDispatchReadyDryRun(input);
    if (
      !successfulDispatchReady(currentCalculation) ||
      canonicalJson(currentCalculation) !== canonicalJson(calculation)
    ) {
      return failure("INVALID_CONTRACT");
    }
    const snapshot = snapshotFromCalculation(input, currentCalculation);
    if (snapshot === undefined) {
      return failure("INVALID_CONTRACT");
    }

    let envelope: DurableLifecycleEnvelope;
    try {
      const stored = this.storage.get<unknown>(DURABLE_LIFECYCLE_STORAGE_KEY);
      if (stored === undefined) {
        envelope = emptyEnvelope();
      } else {
        const validation = await validateEnvelope(stored);
        if (!validation.ok) return validation;
        envelope = validation.envelope;
      }
    } catch {
      return failure("PERSISTENCE_FAILED");
    }

    const route = currentCalculation.route;
    const task = isRecord(input) && isRecord(input.task) ? input.task : undefined;
    const request =
      isRecord(input) && isRecord(input.request) ? input.request : undefined;
    if (
      route === null ||
      task === undefined ||
      request === undefined ||
      typeof task.taskId !== "string" ||
      typeof request.requestId !== "string" ||
      typeof task.correlationId !== "string"
    ) {
      return failure("INVALID_CONTRACT");
    }
    const identity: DurableLifecycleIdentity = {
      requestId: request.requestId,
      taskId: task.taskId,
      correlationId: task.correlationId,
      routeId: route.routeId,
    };
    const inputDigest = await sha256Hex(canonicalJson(input));
    const calculationDigest = await sha256Hex(canonicalJson(snapshot));

    const exactDuplicate = envelope.events.find(
      (event) =>
        event.attempt.inputDigest === inputDigest &&
        event.attempt.calculationDigest === calculationDigest &&
        sameIdentity(event.attempt.identity, identity),
    );
    if (
      exactDuplicate !== undefined &&
      (suppliedAttempt === undefined ||
        (exactDuplicate.attempt.attemptId === suppliedAttempt.attemptId &&
          exactDuplicate.attempt.attemptNumber === suppliedAttempt.attemptNumber &&
          exactDuplicate.attempt.idempotencyKey === suppliedAttempt.idempotencyKey))
    ) {
      return { ok: true, duplicate: true, event: exactDuplicate };
    }

    const previousForIdentity = envelope.events
      .filter((event) => sameIdentity(event.attempt.identity, identity))
      .map((event) => event.attempt)
      .sort((left, right) => right.attemptNumber - left.attemptNumber)[0];
    const attempt: DispatchReadyAttempt =
      suppliedAttempt ?? (await this.defaultAttempt(identity, inputDigest, previousForIdentity));
    if (
      !ID.test(attempt.attemptId) ||
      !ID.test(attempt.idempotencyKey) ||
      !Number.isInteger(attempt.attemptNumber) ||
      attempt.attemptNumber < 1
    ) {
      return failure("INVALID_CONTRACT");
    }
    if (
      previousForIdentity !== undefined &&
      attempt.attemptNumber <= previousForIdentity.attemptNumber
    ) {
      return failure("STALE_ATTEMPT");
    }
    const idempotencyConflict = envelope.events.find(
      (event) => event.attempt.idempotencyKey === attempt.idempotencyKey,
    );
    if (idempotencyConflict !== undefined) {
      return failure("IDEMPOTENCY_CONFLICT");
    }
    const identityConflict = envelope.events.find(
      (event) => event.attempt.attemptId === attempt.attemptId,
    );
    if (identityConflict !== undefined) return failure("IDENTITY_CONFLICT");

    const eventAttempt: DurableLifecycleAttempt = {
      schema: "aro-control-plane-attempt",
      schemaVersion: 1,
      ...attempt,
      identity,
      inputDigest,
      calculationDigest,
      state: "DispatchReady",
      snapshot,
    };
    const occurredAt =
      eventAttempt.snapshot.lifecycle.history.at(-1)?.occurredAt;
    if (occurredAt === undefined || !isDateTime(occurredAt)) {
      return failure("INVALID_CONTRACT");
    }
    const sequence = envelope.events.length + 1;
    const previousChecksum = envelope.integrity.headChecksum;
    const unsigned: Omit<DurableLifecycleEvent, "checksum"> = {
      schema: "aro-durable-lifecycle-event",
      schemaVersion: 1,
      eventId: `ledger-event-${sequence}`,
      sequence,
      occurredAt,
      previousChecksum,
      attempt: eventAttempt,
    };
    const event: DurableLifecycleEvent = {
      ...unsigned,
      checksum: await calculateChecksum(unsigned),
    };
    const nextEnvelope: DurableLifecycleEnvelope = {
      ...emptyEnvelope(),
      events: [...envelope.events, event],
      integrity: {
        algorithm: "sha256",
        eventCount: sequence,
        headChecksum: event.checksum,
      },
    };
    const verification = await validateEnvelope(nextEnvelope);
    if (!verification.ok) return verification;
    try {
      await this.storage.update(DURABLE_LIFECYCLE_STORAGE_KEY, nextEnvelope);
    } catch {
      return failure("PERSISTENCE_FAILED");
    }
    return { ok: true, duplicate: false, event };
  }

  private async defaultAttempt(
    identity: DurableLifecycleIdentity,
    inputDigest: string,
    previous?: DurableLifecycleAttempt,
  ): Promise<DispatchReadyAttempt> {
    const attemptNumber = (previous?.attemptNumber ?? 0) + 1;
    const suffix = (
      await sha256Hex(
        canonicalJson({
          identity,
          inputDigest,
          attemptNumber,
        }),
      )
    ).slice(0, 16);
    return {
      attemptId: `attempt-${identity.taskId}-${attemptNumber}-${suffix}`,
      attemptNumber,
      idempotencyKey: `idempotency-${inputDigest}`,
    };
  }

  public async inspect(): Promise<
    | { readonly ok: true; readonly envelope: DurableLifecycleEnvelope }
    | { readonly ok: false; readonly code: DurableLifecycleErrorCode }
  > {
    try {
      const stored = this.storage.get<unknown>(DURABLE_LIFECYCLE_STORAGE_KEY);
      return stored === undefined
        ? { ok: true, envelope: emptyEnvelope() }
        : validateEnvelope(stored);
    } catch {
      return failure("PERSISTENCE_FAILED");
    }
  }

  public async exportBackup(): Promise<
    | { readonly ok: true; readonly backup: DurableLifecycleBackup }
    | { readonly ok: false; readonly code: DurableLifecycleErrorCode }
  > {
    return this.serialize(() => this.exportBackupSerialized());
  }

  private async exportBackupSerialized(): Promise<
    | { readonly ok: true; readonly backup: DurableLifecycleBackup }
    | { readonly ok: false; readonly code: DurableLifecycleErrorCode }
  > {
    const inspection = await this.inspect();
    if (!inspection.ok) return inspection;
    return {
      ok: true,
      backup: {
        schema: "aro-durable-lifecycle-backup",
        schemaVersion: 1,
        ledger: inspection.envelope,
        integrity: {
          algorithm: "sha256",
          checksum: await sha256Hex(canonicalJson(inspection.envelope)),
        },
      },
    };
  }

  public async restoreBackup(
    value: unknown,
  ): Promise<
    | {
        readonly ok: true;
        readonly restored: boolean;
        readonly disposition:
          | "RESTORED"
          | "ALREADY_CURRENT"
          | "CURRENT_AHEAD";
        readonly eventCount: number;
      }
    | { readonly ok: false; readonly code: DurableLifecycleErrorCode }
  > {
    return this.serialize(() => this.restoreBackupSerialized(value));
  }

  private async restoreBackupSerialized(
    value: unknown,
  ): Promise<
    | {
        readonly ok: true;
        readonly restored: boolean;
        readonly disposition:
          | "RESTORED"
          | "ALREADY_CURRENT"
          | "CURRENT_AHEAD";
        readonly eventCount: number;
      }
    | { readonly ok: false; readonly code: DurableLifecycleErrorCode }
  > {
    const validatedBackup = await this.validateBackup(value);
    if (!validatedBackup.ok) return validatedBackup;
    const backup = validatedBackup.backup;
    const inspection = await this.inspect();
    if (!inspection.ok) {
      return inspection;
    }
    const current = inspection.envelope;
    const serializedCurrent = canonicalJson(current);
    const serializedBackup = canonicalJson(backup.ledger);
    if (serializedCurrent === serializedBackup) {
      return {
        ok: true,
        restored: false,
        disposition: "ALREADY_CURRENT",
        eventCount: current.events.length,
      };
    }
    if (ledgerIsPrefix(backup.ledger, current)) {
      return {
        ok: true,
        restored: false,
        disposition: "CURRENT_AHEAD",
        eventCount: current.events.length,
      };
    }
    if (!ledgerIsPrefix(current, backup.ledger)) {
      return failure("RESTORE_CONFLICT");
    }
    try {
      await this.storage.update(
        DURABLE_LIFECYCLE_STORAGE_KEY,
        backup.ledger,
      );
    } catch {
      return failure("PERSISTENCE_FAILED");
    }
    return {
      ok: true,
      restored: true,
      disposition: "RESTORED",
      eventCount: backup.ledger.events.length,
    };
  }

  private async validateBackup(
    value: unknown,
  ): Promise<
    | { readonly ok: true; readonly backup: DurableLifecycleBackup }
    | { readonly ok: false; readonly code: DurableLifecycleErrorCode }
  > {
    if (
      !isRecord(value) ||
      !exactKeys(value, ["schema", "schemaVersion", "ledger", "integrity"]) ||
      value.schema !== "aro-durable-lifecycle-backup" ||
      value.schemaVersion !== 1 ||
      !isRecord(value.integrity) ||
      !exactKeys(value.integrity, ["algorithm", "checksum"]) ||
      value.integrity.algorithm !== "sha256" ||
      !HASH.test(String(value.integrity.checksum))
    ) {
      return failure("BACKUP_CORRUPT");
    }
    const ledgerValidation = await validateEnvelope(value.ledger);
    if (
      !ledgerValidation.ok ||
      (await sha256Hex(canonicalJson(ledgerValidation.envelope))) !==
        value.integrity.checksum
    ) {
      return failure("BACKUP_CORRUPT");
    }
    return {
      ok: true,
      backup: {
        schema: "aro-durable-lifecycle-backup",
        schemaVersion: 1,
        ledger: ledgerValidation.envelope,
        integrity: {
          algorithm: "sha256",
          checksum: value.integrity.checksum as string,
        },
      },
    };
  }

  private serialize<T>(operation: () => Promise<T>): Promise<T> {
    const storageKey = this.storage as object;
    const pending = storageQueues.get(storageKey) ?? Promise.resolve();
    const current = pending.then(operation);
    storageQueues.set(
      storageKey,
      current.then(
        () => undefined,
        () => undefined,
      ),
    );
    return current;
  }
}
