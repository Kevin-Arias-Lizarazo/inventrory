# Spec: respaldos (nube-v1)

Capability: `respaldos`. Repo: `nube-inventario` only. Type: new (full spec, no prior baseline).

Scope: daily full snapshots of the cloud PostgreSQL replica, snapshot integrity verification, retention, restore by snapshot + ledger replay, failure handling, and backup-status visibility to ADMIN.

Out of scope: the manual file backups of `api-inventario`; the hash/chain rules (owned by `cadena-hashes`); the push protocol, ledger structure and apply semantics (owned by `sincronizacion`); the read-only API conventions (owned by `consulta`). This spec references those capabilities and MUST NOT be read as redefining them.

Terms:
- **Ledger**: the hash-chained receipt ledger defined by `sincronizacion`; the source of truth.
- **Snapshot**: a full logical copy of the cloud PostgreSQL data, stored with a metadata record.
- **Snapshot seq**: the last ledger `seq` whose batch was applied to PostgreSQL at the consistent point the snapshot represents.
- **Snapshot digest**: the sha256 of the snapshot content as stored.
- **Valid snapshot**: a snapshot whose recomputed digest equals its recorded digest and whose metadata is complete.

## Requirements

### R1. Daily full snapshot

The system MUST produce one full snapshot of the PostgreSQL replica per calendar day (UTC) without manual intervention.

The snapshot MUST be transactionally consistent: it MUST reflect the database state at a single point, such that its snapshot seq equals the last applied ledger seq at that point (no batch half-applied).

Taking a snapshot MUST NOT block, reject or reorder incoming pushes; pushes arriving during the snapshot are received into the ledger as usual (per `sincronizacion`) and simply have seq greater than the snapshot seq.

AMENDED (oleadas L34): trigger. The owner decided: "los respaldos del host seria la excepcion a dicha regla, mientras haya tenido una conexion con el servidor local". The host scheduler that runs `docker compose run --rm respaldo` once a day is the only exception to the no-auto-start rule, and the job enforces the condition itself: while no installation has ever connected (no ledger lote document for any activated installation and no `operacion.sync_cursor` row), the daily run creates no snapshot, writes no status row, prints one line explaining that there is nothing to back up yet and exits 0. A revoked installation that synced before still counts as connected. Restore and resume are not affected. So "without manual intervention" applies from the first connection on.

AMENDED (oleadas L16): the manifest records the applied cursor (seq and hash) and the ledger head of EVERY installation, read in the same transaction as the dump; `snapshotSeq` is the largest of those cursors (v1 assumes one installation, so it equals that installation's cursor). Restore links and replays per installation from its own recorded cursor. The ledger documents read are those of `sincronizacion` R6.1 (one document per lote).

#### Scenario: Scheduled daily snapshot
- GIVEN the service is running and the last applied ledger seq is 1200
- WHEN the daily snapshot time is reached
- THEN a snapshot is stored with snapshot seq 1200 and a recorded snapshot digest
- AND its metadata includes creation timestamp, snapshot seq, digest, size and kind (daily)

#### Scenario: Push arrives during snapshot
- GIVEN a snapshot is in progress at snapshot seq 1200
- WHEN a valid batch with seq 1201 is pushed
- THEN the batch is accepted and appended to the ledger normally
- AND the snapshot metadata still records seq 1200

### R2. Snapshot tagging and digest

Every snapshot MUST be tagged with its snapshot seq and its snapshot digest (sha256, lowercase hex) in a metadata record persisted outside the snapshot content it describes.

The digest MUST be computed over the snapshot bytes exactly as stored, so that verification needs no PostgreSQL instance.

The metadata record MUST be written only after the snapshot content is completely written; a snapshot without complete metadata MUST NOT be considered valid.

#### Scenario: Metadata completeness
- GIVEN a snapshot finished successfully
- WHEN its metadata is read
- THEN it contains snapshot seq, sha256 digest, creation timestamp, size, and kind
- AND the digest matches a fresh sha256 of the stored content

#### Scenario: Interrupted write leaves no valid snapshot
- GIVEN the process stops while snapshot content is being written
- WHEN the system next inspects stored snapshots
- THEN the partial snapshot has no complete metadata and is treated as not valid
- AND it is never selected for restore

### R3. Snapshot integrity verification

The system MUST verify a snapshot digest (recompute and compare) before it is used for restore.

The system SHOULD also verify the most recent snapshot immediately after creation, and MAY re-verify retained snapshots periodically.

A snapshot whose recomputed digest differs from its recorded digest, or whose content or metadata is missing, MUST be marked corrupted, MUST be reported in backup status (R9), and MUST NOT be used for restore.

#### Scenario: Digest matches
- GIVEN a retained snapshot with recorded digest D
- WHEN verification recomputes sha256 over its content and obtains D
- THEN the snapshot is reported valid

#### Scenario: Corrupted snapshot
- GIVEN a snapshot whose stored content was altered after creation
- WHEN verification recomputes its digest and it differs from the recorded one
- THEN the snapshot is marked corrupted
- AND it is excluded from restore selection
- AND backup status shows it as corrupted with the detection time

#### Scenario: Corrupted snapshot at restore time
- GIVEN the newest snapshot is corrupted and an older snapshot is valid
- WHEN a restore is requested
- THEN the restore uses the newest valid snapshot (the older one)
- AND replays all ledger batches after that older snapshot's seq (see R6)

### R4. Retention: 7 daily + 4 weekly

The system MUST retain the 7 most recent daily snapshots and, in addition, 4 weekly snapshots.

A weekly snapshot is the first valid snapshot of an ISO week (UTC week starting Monday). The 4 most recent weekly snapshots MUST be retained. A snapshot that is both among the latest 7 dailies and a weekly counts for both sets (it is stored once).

Snapshots outside both sets MUST be deleted after a new valid snapshot has been verified; deletion MUST NOT run if the new snapshot is not valid, so retention never reduces the count of valid snapshots because of a failed run.

Retention MUST apply to snapshots only. It MUST NOT delete, truncate, compact or otherwise alter the ledger (see R7).

#### Scenario: Retention boundary, eighth daily
- GIVEN 7 daily snapshots exist, none of them weekly-protected
- WHEN a new valid daily snapshot is verified (making 8)
- THEN the oldest daily snapshot not protected as one of the 4 weekly is deleted
- AND exactly 7 dailies remain in the daily set

#### Scenario: Weekly protects an aged daily
- GIVEN the snapshot of the first day of an ISO week is now older than the 7 latest dailies
- AND it is among the 4 most recent weeklies
- WHEN retention runs
- THEN that snapshot is retained

#### Scenario: Fifth weekly dropped
- GIVEN 4 weekly snapshots are retained outside the daily window
- WHEN a new ISO week starts and its first snapshot is verified
- THEN the oldest weekly snapshot is deleted and 4 weeklies remain

#### Scenario: Retention skipped on invalid new snapshot
- GIVEN a new snapshot fails verification
- WHEN retention would otherwise run
- THEN no snapshot is deleted by that run

### R5. Failure handling

When a snapshot attempt fails (error while dumping, writing, or verifying), the system MUST record the failure (timestamp, stage, reason without secrets), MUST keep all previously valid snapshots untouched, and MUST report the failure in backup status (R9).

A failed attempt MUST NOT leave a partial snapshot selectable for restore.

The system SHOULD retry a failed daily snapshot at least once within the same UTC day, and MUST NOT retry without bound. Failures MUST NOT stop the service from receiving or applying pushes.

#### Scenario: Snapshot fails, previous kept
- GIVEN valid snapshots exist from the previous 3 days
- WHEN today's snapshot fails with a write error
- THEN the 3 previous snapshots remain intact and valid
- AND backup status shows a failed attempt with stage and time
- AND no retention deletion occurs

#### Scenario: Failure does not affect sync
- GIVEN a snapshot attempt is failing
- WHEN a valid batch is pushed
- THEN it is received and applied as normal

### R6. Restore: latest valid snapshot + ledger replay

The restore procedure MUST be:
1. select the most recent valid snapshot (R3);
2. load it into an empty PostgreSQL;
3. replay, in `seq` order, every ledger batch with seq greater than the snapshot seq, applying them with the same ordered idempotent apply semantics defined by `sincronizacion`;
4. finish at the last ledger seq.

During replay the system MUST verify the hash chain over the replayed range using the `cadena-hashes` operations (`verificarEslabon` / `verificarCadena` through the ledger reader port), including that the first replayed entry links to the ledger entry at the snapshot seq. Verification rules are those of `cadena-hashes` and MUST NOT be reimplemented here.

If replay fails verification or hits a gap, the restore MUST stop at the last correctly applied seq, MUST report the failing seq and cause, and MUST NOT present the result as a completed restore.

A restore with no batches after the snapshot seq MUST succeed with the snapshot as the final state.

A restore MUST reproduce data identical to the replica state at the ledger's last seq (success criterion of the change).

#### Scenario: Normal restore
- GIVEN the latest valid snapshot has seq 1200 and the ledger holds batches up to seq 1250
- WHEN a restore is run
- THEN the snapshot is loaded and batches 1201..1250 are replayed in order
- AND the hash chain is verified across 1200..1250
- AND the final applied seq is 1250 and the data equals the pre-failure replica

#### Scenario: No batches after snapshot
- GIVEN the latest valid snapshot has seq 1250 and the ledger last seq is 1250
- WHEN a restore is run
- THEN the restore completes with final applied seq 1250 and no replay

#### Scenario: Ledger gap during replay
- GIVEN the snapshot seq is 1200 and the ledger lacks seq 1205 (1204 then 1206 present)
- WHEN replay reaches the gap
- THEN replay stops with last applied seq 1204
- AND the restore is reported failed, naming expected seq 1205
- AND batches after the gap are not applied

#### Scenario: Hash chain break during replay
- GIVEN entry 1210 has a `hashPrevio` that does not match the hash of entry 1209
- WHEN replay verifies the link
- THEN replay stops with last applied seq 1209
- AND the restore is reported failed naming seq 1210 and the verification failure

#### Scenario: Snapshot seq not linkable
- GIVEN the ledger has no entry at the snapshot seq, or its hash disagrees with the chain
- WHEN restore starts replay
- THEN the restore fails before applying any batch and reports the snapshot as inconsistent with the ledger
- AND the system falls back to the next older valid snapshot if one exists, otherwise to full replay from the ledger origin

#### Scenario: No valid snapshot exists
- GIVEN every snapshot is corrupted or none exists
- WHEN a restore is requested
- THEN the system rebuilds by replaying the whole ledger from its first seq into an empty PostgreSQL, with chain verification
- AND reports that no snapshot was used

#### Scenario: Idempotent replay after interruption
- GIVEN a restore stopped midway with last applied seq 1230
- WHEN it is resumed or re-run
- THEN already applied batches do not duplicate effects and the final state is identical to an uninterrupted restore

### R7. Ledger is never pruned by retention

The ledger MUST be retained in full independent of snapshot retention. No retention, snapshot, verification, or restore operation SHALL delete, rewrite, or truncate ledger entries. Consequently any seq after the oldest retained snapshot (and the whole history, for full replay) MUST remain available.

The system MUST NOT mark a snapshot as sufficient for restore on the assumption that earlier ledger entries may be discarded.

#### Scenario: Retention leaves ledger intact
- GIVEN the ledger holds seq 1..5000 and retention deletes snapshots older than the retained set
- WHEN retention completes
- THEN the ledger still holds seq 1..5000 unchanged and its chain verifies

### R8. Backup storage and secrets

Snapshots and their metadata MUST be stored in a location configured for the service and MUST NOT be exposed through any HTTP route other than the status endpoint of R9 (metadata only, never snapshot content).

Snapshots contain business data (and possibly replicated user data); the system MUST protect them with filesystem or storage permissions equivalent to the database itself and MUST NOT log snapshot content or database credentials.

Whether snapshots are additionally encrypted at rest or copied off the cloud host is a design/hosting decision (open item); this spec only requires that the restore procedure of R6 works from whatever stored form is chosen, with the digest computed over the stored bytes (R2).

#### Scenario: No content exposure
- GIVEN snapshots exist
- WHEN any HTTP route is called
- THEN no route returns snapshot content; only metadata via the status endpoint (ADMIN)

### R9. Backup status visibility (ADMIN, read-only API)

The read-only API MUST expose a backup status resource, reachable only by authenticated users with role ADMIN on an activated device, following the `consulta` conventions (read-only, no write routes for backups).

The status MUST include: last successful snapshot (timestamp, snapshot seq, digest, kind); the list of retained snapshots with kind (daily/weekly), snapshot seq, size, verification state (valid/corrupted/unverified) and last verification time; last failed attempt (timestamp, stage, reason) when any; and the lag between the last snapshot seq and the current last applied ledger seq.

The status SHOULD flag when no valid snapshot has been created in more than 24 hours. The API MUST NOT offer routes that start a snapshot, restore, delete or alter snapshots; restore is an operator procedure (R6), not an API action.

#### Scenario: ADMIN sees status
- GIVEN an ADMIN authenticated on an activated device
- WHEN the backup status resource is requested
- THEN it returns the last successful snapshot, retained list with verification states, last failure if any, and seq lag

#### Scenario: Non-ADMIN denied
- GIVEN an authenticated SUPERVISOR, USUARIO or LECTOR
- WHEN the backup status resource is requested
- THEN the request is rejected with 403 using the `{"mensaje": "..."}` error format

#### Scenario: Unauthenticated or unactivated device
- GIVEN no session, or a device that is not activated
- WHEN the backup status resource is requested
- THEN the request is rejected (401, or the activation rejection defined by `activacion-dispositivos`)

#### Scenario: Stale backup flag
- GIVEN the last valid snapshot is older than 24 hours
- WHEN ADMIN requests the status
- THEN the response flags the backup as stale

#### Scenario: No backup write routes
- GIVEN any role
- WHEN a POST, PUT, PATCH or DELETE is sent to the backup status resource
- THEN the request is rejected and nothing changes

## Assumptions and open items

1. "Daily" is evaluated in UTC; snapshot time-of-day is a design/config choice.
2. Snapshot format, dump mechanism, and storage location are left to design; only the digest-over-stored-bytes and metadata-outside-content properties are normative.
3. Encryption at rest and off-host copy of snapshots depend on the unresolved hosting decision.
4. Restore is an operator procedure (CLI/script), not an HTTP action; its packaging is a design decision.
5. The stale threshold (24 h) is a spec default, adjustable in design.
6. Replicated password hashes (proposal open risk) would be inside snapshots; this raises the sensitivity requirement of R8 but does not change this spec.
