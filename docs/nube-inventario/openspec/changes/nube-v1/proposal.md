# Proposal: nube-v1 — Read-only cloud replica of an inventory installation

## Intent

On-premise `api-inventario` (behind NAT) cannot be viewed remotely, and its only off-site protection is manual file backups. Build `nube-inventario`: a cloud, strictly read-only replica that (1) lets authorized people see everything remotely by role, (2) keeps a verifiable daily backup trail, (3) shows sync state (pending batches, last confirmed seq/time).

## Scope

### In Scope (this change, `nube-inventario/` only)
- Push-receive endpoint: envelope validation, hash-chained receipt ledger (source of truth), ordered idempotent apply into PostgreSQL (schema ~1:1 with local SQLite).
- Installation and viewer-device activation, hashed revocable credentials, user login on activated devices.
- Read-only REST API (api-inventario pagination contract) and role-based read-only views.
- Daily Postgres snapshots with retention; restore = snapshot + ledger replay.
- Storage-agnostic `cadena` core + shared fixed test vectors; protocol contract both repos honor.

### Out of Scope
- Any write/delete from the cloud; live queries to local; business-rule re-validation or conflict reconciliation.
- api-inventario side (outbox, sync client, `bitacora.js` refactor onto `cadena`, local pending-upload view): **recommended separate follow-up change** in api-inventario (`apply` here may not write outside `nube-inventario/`).
- Replacing api-inventario manual backups.

## Capabilities

### New Capabilities
- `sincronizacion`: push protocol, envelope checks, receipt ledger, gap/`hashPrevio` rejection (409 `{esperado}`), ordered idempotent apply, sync status. Repos: both (cloud here; client in follow-up).
- `activacion-dispositivos`: installation + viewer-device activation tokens, credentials (hash only), revocation, rate limits, user/role source. Repos: both.
- `consulta`: read-only REST API, role-based views (ADMIN, SUPERVISOR, USUARIO, LECTOR; ROOT never logs in), pagination contract. Repo: nube.
- `respaldos`: daily snapshots, retention (7 daily + 4 weekly), verified restore by ledger replay. Repo: nube.
- `cadena-hashes`: pure core (`calcularHash`, `verificarEslabon`, `verificarCadena` over a reader port), RFC 8785 (JCS) canonicalization, cross-repo test vectors. Repos: both (copied core).

### Modified Capabilities
None (no existing specs).

## Approach

- Sibling conventions **adopted**: Docker-only, pnpm exact pins, ESM + JSDoc `@ts-check`, Express 5, Zod, hexagonal layers, no enums, Spanish names / English comments, `restart: "no"`. **Replaced**: better-sqlite3 → PostgreSQL + NoSQL ledger (drivers pending approval); Drizzle reuse decided in design.
- Row schemas derived per `schemaVersion` from api-inventario Drizzle schema.
- Defaults: single-use bootstrap token in `/data/bootstrap-token` + startup log activates the installation; viewer codes issued by local ADMIN (via installation credential, push direction) or cloud ADMIN; codes single-use, 15 min; device credential opaque 256-bit, HttpOnly, revocable.
- Users: replicated local users/niveles (ROOT excluded) — **security risk, needs explicit acceptance**. Alternative: replicate users without hashes; cloud password set via locally issued one-time invite.
- AMENDED (decided and implemented): users are replicated without hashes and get a separate cloud password (owner 2026-12-05), set through a 24 h temporary password issued by a cloud ADMIN instead of a local invite (tramo 5 L4); device codes are issued by a cloud ADMIN or printed on the cloud console, never through the installation channel (tramo 5 L7); a cloud-only ADMIN account is created at installation activation (tramo 5 L2). Detail: spec `activacion-dispositivos` R13-R18.

## Affected Areas

| Area | Impact | Description |
|------|--------|-------------|
| `nube-inventario/` | New | Whole service |
| `api-inventario/api/src/plataforma/auditoria/bitacora.js`, `src/nucleo/diff.js` | Follow-up | Refactor onto `cadena` |

## Risks

| Risk | Likelihood | Mitigation |
|------|------------|------------|
| Password hashes in cloud | Med | Explicit acceptance or invite alternative |
| `jsonCanonico` not fully JCS (integer-like keys enumerate first in JS objects) | Med | Test vectors; existing audit hashes must stay byte-identical |
| Ledger/Postgres non-atomic | Med | Last-applied seq, idempotent replay |
| Schema drift across `schemaVersion` | Med | Unknown version rejected |

## Rollback Plan

Cloud is additive and read-only: stop the container, revoke installation credential; local keeps all unacked batches, so nothing is lost. Rebuild Postgres from ledger.

## Dependencies (open items, need user approval)

- Postgres driver and NoSQL engine/driver (exact versions + reason), hosting, UI technology, password-hash replication decision.
- AMENDED: `pg` 8.23.1 and `mongodb` (approved 7.10.0, used 7.9.1 per the 7-day release-age rule) approved 2026-12-05; password-hash replication rejected (see Approach). Hosting and UI technology remain open.

## Success Criteria

- [x] Out-of-order/forked batch rejected with `{esperado}`; resend converges. (`test/sincronizacion/recepcion`, e2e 1fe2c87)
- [x] Cloud rejects every write route; unactivated device cannot reach login. (route parity test 60f7c40: writes get the uniform 401; tramo 4 cross-cutting tests)
- [x] Restore (snapshot + replay) reproduces identical data. (`test/respaldos/integracion.test.js`, e2e: equal huellas)
- [ ] Shared test vectors produce identical hashes in both repos. (pending: task 2.8 freeze and the api-inventario follow-up)

## Proposal question round

Not asked (auto mode). Assumptions for user review:
1. Should replicated users keep local passwords, or use the invite alternative?
2. Which viewer roles may issue/revoke device codes (ADMIN only assumed)?
3. Acceptable sync lag before the UI flags data as stale?
4. Do LECTOR users see prices/money, or quantities only?
