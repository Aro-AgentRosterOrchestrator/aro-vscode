# Operational hardening operational runbooks

**Status:** DRAFT / OPEN. These runbooks do not establish production support,
an SLA, authorization, or a tested rollback/downgrade path. Production release,
publication, and external telemetry remain forbidden.

## Incident response

1. Stop extension use and record the exact time, VS Code version, extension
   version, workspace identifier, and failing command without capturing secrets
   or protected content.
2. Classify locally: `S0` (suspected external effect or authority expansion),
   `S1` (corruption, unsupported host, timeout, or persistence failure), or
   `S2` (recoverable degraded local dry-run).
3. For `S0` or `S1`, do not retry. Preserve workspace state, relevant ledger
   export, and redacted error code as read-only evidence.
4. Use `DurableLifecycleLedger.inspect()`; never repair, clear, import, or
   replace corrupt state. A failed validation is terminal until an authorized
   owner reviews it.
5. Reproduce only on a fixture or isolated copy. Record quota and cost as zero.
6. Escalate with the evidence checklist below. Resume only after an exact
   owner-approved recovery decision names scope and version.

## Vulnerability response

1. Assign a private incident owner and severity; do not publish exploit details.
2. Capture affected versions, entry point, preconditions, deterministic
   reproduction, authority boundary, and whether protected data is exposed.
3. Disable the affected command or extension deployment locally for `critical`
   or `high` findings; do not add an unreviewed compatibility shim.
4. Create a minimal fix and tests for drift, corruption, adversarial input,
   timeout, queue pressure, and fault injection as applicable.
5. Rebuild and verify the exact artifact. Any external notification or patch
   publication requires separate exact-scope approval.
6. Keep the vulnerability and Operational hardening release evidence linked, but do not mark
   P060/P061 closed from local tests alone.

## Coordinated disclosure

1. Use a private security channel; include reporter, report timestamp, affected
   artifact hash, supported versions, impact, and known mitigations.
2. Acknowledge with no commitment to production support or a disclosure date.
3. Redact secrets, paths, user content, session data, model prompts, and
   workspace identifiers from public text.
4. Agree an embargo and release owner before disclosure. Publication remains
   forbidden until P061 exact target-and-scope approval is recorded.
5. Record notice, advisory, fix hash, reviewer, and residual limitations.

## Escalation and support

- `S0`: immediate Aro security and repository owner escalation; stop all use.
- `S1`: recovery owner plus extension maintainer; no retry or state overwrite.
- `S2`: maintainer triage during normal support window.
- Required packet: extension and host versions, strict error code, command,
  redacted timestamp, observed mode, ledger integrity result, artifact hash
  when applicable, reproduction fixtures, and confirmation of zero quota.
- Do not request or retain prompts, credentials, tokens, protected workspace
  files, model transcripts, or full diagnostics.
- Support contacts, hours, and response commitments remain **TBD / OPEN**.

## Service objectives

Draft local objectives are: exact host drift blocks before operation; queue
capacity is at most four; active concurrency is one; calculation deadline is
at most 1,000 ms; cooperative asynchronous overruns are aborted and
synchronous overruns are detected on completion; retries, cost, and quota are
zero; corruption never mutates state; no late state replaces a current-ahead
ledger. The deadline covers route calculation, not input selection or Memento
persistence. Availability, recovery time, incident response time, and
production SLOs are not established.

The non-runtime operational diagnostic contract is allowlisted to strict error
code, exact extension and host versions, command identifier, mode, queue and
active counts, timeout limit, zero cost/quota counters, ledger disposition, and
artifact hash. It excludes prompts, responses, tokens, credentials, workspace
paths, user/session identifiers, model content, tool arguments, and raw logs.
This is a redaction contract only; no production collection path exists.

## Rollback notice

Rollback is **NOT EVIDENCED**. A notice must state affected versions, artifact
hash, reason, data/state compatibility result, whether ledger continuity was
tested, containment action, support owner, and explicit user action. Do not
claim that uninstall, reinstall, or rollback preserves Memento state. Never
overwrite a later valid ledger with an older backup. Any rollback requires a
separate tested procedure and exact approval.

## Downgrade notice

Downgrade is **NOT EVIDENCED**. A notice must state that the unsupported
operation must not be attempted, identify the supported exact host/version
boundary, provide a stop-use instruction, and avoid compatibility claims.
Never clear or replace current state to enable downgrade. Re-enable only after
the downgrade path and ledger continuity have executable evidence.
