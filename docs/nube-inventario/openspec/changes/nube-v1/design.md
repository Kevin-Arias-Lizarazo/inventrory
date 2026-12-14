# Design: nube-v1 — Read-only cloud replica

## Technical Approach

`nube-inventario` is a Node.js service built with the api-inventario layering. The layers are `nucleo` → `dependencias` → `plataforma` → `modulos/<modulo>`, and `src/main.js` is the composition root. The local installation pushes hash-chained batches. The cloud appends each batch to an append-only **ledger**, which is the source of truth, and then applies it in order to **PostgreSQL**. PostgreSQL is a rebuildable read model. Everything outside the sync, device, and session endpoints is GET-only.

Sibling conventions adopted: Node 26.13.0, pnpm 12.16.1 exact pins, `pnpm-workspace.yaml` hardening, ESM + JSDoc `// @ts-check`, Express 5.3.0, Zod 4.6.7, helmet 8.3.0, cors 2.8.6, cookie-parser 1.4.7, express-rate-limit 8.7.1, bcrypt 6.0.0, drizzle-orm 0.45.4, drizzle-kit 0.31.11, eslint 10.13.0, typescript 6.0.3, no enums, Spanish names with English comments, Docker-only, and `restart: "no"`. Dropped: better-sqlite3, multer, pdfkit, csv-parse, yauzl, decimal.js.

AMENDED (apply, slice 1 and tramo 3): `express-rate-limit` was dropped too (rate limits are persistent Postgres counters in `plataforma/seguridad/limites.js`), and `pino`/`pino-http` were replaced by an in-house JSON logger (f5a5ac9). `package.json` is the source of truth for the pins. pdfkit stays out: the four PDF reports are rendered by the web client (owner decision, oleadas L33).

## Architecture Decisions

| # | Topic | Options | Tradeoff | Decision |
|---|---|---|---|---|
| D1 | Layout and layers | flat Express app / hexagonal copy of api-inventario | The hexagonal copy needs more files, but its eslint rules already exist and can be reused | **Hexagonal copy** (section below) |
| D2 | Canonical JSON for the sync chain | reuse `jsonCanonico` / new JCS serializer / declared restriction only | Reuse breaks RFC 8785 for integer-like keys, such as `{"10":..,"9":..}`, because they are emitted first in numeric order | **New string-building JCS** at `nucleo/jcs.js`. The audit chain keeps `jsonCanonico` byte-for-byte |
| D3 | Chain core | per-chain code / `nucleo/cadena.js` parameterized by canonicalizer | Parameterizing adds one indirection | **`crearCadena({ canonizar, sha256 })`** over a reader port. AMENDED (tasks.md "Spec/design conflicts"): implemented as exported functions with an explicit `modo` (`MODO_JCS`, `MODO_AUDITORIA_LEGADO`), no factory |
| D4 | Ledger store | Postgres table / MongoDB / other document DB | Mongo adds a second engine, but it isolates the source of truth from read-model failures, and the proposal binds the ledger to NoSQL | **MongoDB** (*pending user approval*) |
| D5 | Postgres access | raw `pg` / Drizzle `node-postgres` / postgres.js | Drizzle reuses the sibling patterns, `drizzle-kit generate`, and SQL migrations | **drizzle-orm 0.45.4 + `pg`** (*pending user approval*) |
| D6 | Ack semantics | ack after Postgres apply / ack after ledger insert | Acking after the ledger insert can leave Postgres briefly behind | **Ack once the ledger is durable.** The applier catches Postgres up from its cursor |
| D7 | Backup runner | in-app scheduler that spawns `pg_dump` / one-shot compose job | The one-shot job needs a host scheduler but adds no subprocess to the API | **One-shot `respaldo` service** (compose profile) |
| D8 | Test runner | `node:test` / vitest | `node:test` adds no dependency and matches the sibling | **`node:test`** (*pending user approval*) |

### Storage pins (driver pins APPROVED 2026-12-05, subject to the 7-day `minimumReleaseAge`; if pnpm rejects a version, pin the newest one older than 7 days)

| Item | Pin | Reason | Alternative |
|---|---|---|---|
| PostgreSQL server | `postgres:18.x-alpine`, exact tag + digest fixed at apply | Current major, native `uuidv7`, long support window | 17.x LTS-like line |
| `pg` (node-postgres) | `8.23.1` (APPROVED; registry `latest` verified 2026-12-05) | Drizzle's first-class driver, pure JS, so it needs no `allowBuilds` entry | `postgres` (postgres.js) |
| MongoDB server | `mongo:8.0.x`, exact tag + digest fixed at apply | Unique compound index, journaled writes, and role-based privileges let the app user be insert/find only | FerretDB on Postgres (same driver; rejected because it would sit on the same failure domain) |
| `mongodb` driver | `7.9.1` (7.10.0 approved but published 2026-12-03, inside the 7-day `minimumReleaseAge`; newest mature pin used, bump later) | Official driver, pure JS | — |

`mongodb` and `pg` are wrapped in `dependencias/` (`libro-mongodb.js`, `postgres-pg.js`). Drizzle stays as the adapter inside `plataforma/db` and `repositorio.js`, as in the sibling.

## Layout and layer rules

```
nube-inventario/
├── src/main.js                       composition root
├── src/config/index.js               Zod-validated env
├── src/nucleo/                       errores.js, jcs.js, cadena.js, paginacion.js  (no imports)
├── src/dependencias/                 contratos.js, index.js, cripto-node.js, reloj-sistema.js,
│                                     registro-json.js, hasher-bcrypt.js, libro-mongodb.js, postgres-pg.js
├── src/plataforma/http/              app.js, ruta.js (only router caller), errores.js
├── src/plataforma/seguridad/         csrf.js, sesiones.js, dispositivos.js, limites.js, token-arranque.js
├── src/plataforma/db/                conexion.js, esquema/ (pg-core, per schemaVersion), migrador.js, listados.js
├── src/plataforma/libro/             ledger adapter (Mongo collections, indexes, role check)
├── src/modulos/sincronizacion/       recepcion + aplicador + estado
├── src/modulos/activacion-dispositivos/
├── src/modulos/consulta/             one read-only rutas.js per replicated resource group
├── src/modulos/respaldos/            snapshot manifest, retention, verification use cases
├── src/respaldo.js                   entry point of the one-shot backup job
├── drizzle/*.sql                     Postgres migrations
└── test/  (vectores/cadena-v1.json, *.test.js)
```

AMENDED (as implemented): `token-arranque.js` lives in `src/modulos/activacion-dispositivos/` (not `plataforma/seguridad/`), next to `consola.js` (`prepararConsola`); `plataforma/seguridad/` also holds `auditoria.js`, `politica.js`, `cuarentena.js` and `secreto-csrf.js`; `src/modulos/sesion/` holds login, password change, refresh, logout and temporary passwords; `src/arranque/` holds the composition (`componer.js`), the process handling (`proceso.js`), the consulta mount, `GET /salud` and the `reconstruir` command, so `src/main.js` is a thin entry; `src/cli/` holds `purga`, `cuarentena`, `revocar-dispositivo`, `restablecer-admin`, `habilitar-cambio-instalacion` (unit D5, f952f68) and `exportar-para-instalacion` (unit D6, 378975d); `src/modulos/consulta/` has one folder per resource group plus `catalogo.js`, `frescura.js` and `index.js` (`registrarConsulta`); the vector file is `test/vectores/vectores.json`.

The `eslint.config.js` rules are copied from api-inventario, with these changes:
- `LIBRERIAS` gains `pg`, `mongodb`, and `node:child_process`.
- `SOLO_DEPENDENCIAS` = `bcrypt`, `pg`, `mongodb`.
- `node:child_process` is allowed only in `src/respaldo.js` and `src/modulos/respaldos/` adapters.
- A new `no-restricted-syntax` rule applies to `src/modulos/consulta/**`: `ruta({ metodo })` must be `'GET'`.
- `ruta()` refuses to start when a non-GET route is defined outside `sincronizacion`, `activacion-dispositivos`, or the session routes.

## Hash chain (`nucleo/cadena.js`, `nucleo/jcs.js`)

**Canonical JSON (`jcs.js`)**
- The serializer builds the string directly and never rebuilds objects.
- Keys are sorted by UTF-16 code units, using the default `Array.prototype.sort` order.
- Strings are written with `JSON.stringify(s)`. Lone surrogates are rejected.
- Numbers are written with `JSON.stringify(n)`. Non-finite numbers and integers outside the safe range are rejected. Money stays in integer centavos.
- `undefined` is rejected rather than silently dropped.

**Core API**

```js
// cadena.js — pure; canonizar/sha256 injected
crearCadena({ canonizar, sha256 }) => {
  calcularHash(eslabonSinHash),            // sha256(canonizar(e) + e.hashPrevio), lowercase hex
  verificarEslabon(e, previo),             // { valido, motivo }
  verificarCadena(lector, desde?),         // async; lector: { leerDesde(seq, limite) => Promise<Eslabon[]> }
}
HASH_GENESIS = '0'.repeat(64)
```

**Profiles**
- Sync uses `canonizar = jcs`.
- The follow-up refactor of `bitacora.js` uses `canonizar = jsonCanonico` (legacy), so existing audit hashes stay verifiable.

**Shared vectors**
- File (AMENDED: implemented as `test/vectores/vectores.json` with `ejecutor.js`, cadena-hashes R9; freeze pending, task 2.8): `test/vectores/cadena-v1.json`, with shape `{ version, casos: [{ nombre, perfil: 'jcs'|'legacy', entrada, canonico, hashPrevio, hash }], cadenas: [{ nombre, perfil, eslabones, valida, primerRoto }] }`.
- The cases must include a divergence case with integer-like keys, where legacy and JCS produce different bytes.
- The sha256 of the vector file is recorded in its README. api-inventario copies the file byte-identical in the follow-up change.

## Sync protocol

**Request:** `POST /api/sync/lotes` with `Authorization: Bearer <credencialInstalacion>`. Body limit is 5 MB.

```json
{ "lote": { "protocolo": 1, "instalacionId": "uuid", "schemaVersion": 7, "seq": 42,
            "hashPrevio": "hex", "creadoEn": "ISO", "operaciones": [
              { "tabla": "proveedores", "op": "upsert|borrar", "clave": {"id": 3}, "fila": {} } ],
            "hash": "hex" },
  "meta": { "pendientesLocales": 3 } }
```

`hash = calcularHash(lote without hash)`. The `meta` block is outside the chain.

**Ledger document** (collection `lotes`):
- Unique index on `{instalacionId, seq}`.
- Fields: `{ _id: "<inst>:<seq>", instalacionId, seq, hashPrevio, hash, schemaVersion, canonico, recibidoEn }`.
- `canonico` stores the exact JCS string, so verification never depends on BSON number types.
- The app's Mongo role has `insert` and `find` only.

AMENDED (oleadas L4, as implemented): the sync paths and envelope are the spec's (`POST /api/sincronizacion/lotes`, `{schemaVersion, eventos[]}`, see tasks.md "Spec/design conflicts"), and the ledger stores **one document per accepted lote**, not one per evento:

```json
{ "instalacionId": "uuid", "seq": 14, "hashPrevio": "<hashPrevio of the first evento>", "hash": "<hash of the last evento>",
  "schemaVersion": 1, "canonico": "[{\"seq\":11,\"hashPrevio\":\"...\",\"hash\":\"...\",\"cambios\":[...]}, ...]", "recibidoEn": "ISO" }
```

- `seq` is the LAST evento seq of the lote; the unique index `{instalacionId, seq}` still rejects a concurrent duplicate.
- `canonico` is the JCS JSON array of the newly appended eventos exactly as received (each with `seq`, `hashPrevio`, `hash`, `cambios`); an overlapping resend stores only its new tail.
- Each evento carries `cambios: [{ tabla, op: 'upsert'|'borrar', clave: {<pk column>: value}, fila: {<SQL column>: value} }]`; `tabla` is a `TABLAS_V1` key and `fila` only appears on `upsert`.
- Mongo runs standalone (no multi-document transactions), so a single `insertOne` is what makes the append all-or-nothing.
- Readers call `libro.leerDesde(inst, cursor, n)`, which returns lote documents whose last seq > cursor, parse `canonico` and skip eventos with seq <= cursor.

**Postgres:**
- The cursor is stored as `sync_cursor(instalacion_id PK, ultimo_seq, ultimo_hash, aplicado_en)`.
- Replicated tables are about 1:1 with the local SQLite schema, in schema `replica`.
- AMENDED (oleadas L36): exactly 45 tables (`TABLAS_V1`, the list of `docs/protocolo-sincronizacion.md` §2.7). The local `auditoria` and `intentos_login` are logs and are not replicated (owner decision 2026-12-09); migration `0004_sin_auditoria_replicada` drops `replica.auditoria`, the receipt refuses a cambio on it (400 `tabla no replicada en schemaVersion 1`) and the applier answers `TABLA_DESCONOCIDA`. The consulta routes `/api/auditoria*` are therefore not served (consulta spec §2).

```
Local          API(recepcion)              Mongo(libro)        Postgres(aplicador)
 |-- lote ------->| auth, Zod, schemaVersion known?
 |                | recompute hash (400 if mismatch)
 |                | head = libro.ultimo(inst) ----->|
 |                | seq<=head & same hash -> 200 {seq,hash,duplicado:true}
 |                | seq!=head+1 | hashPrevio!=head.hash -> 409 {esperado:{seq,hashPrevio}}
 |                | insertOne ---------------------->| (E11000 -> re-read head, same rules)
 |<- 200 {seq,hash}                                  |
 |                | aplicar(inst) ------------------------------------>| BEGIN
 |                |   for s in cursor+1..head: replay ops (upsert ON CONFLICT / delete)
 |                |   UPDATE sync_cursor SET ultimo_seq=s WHERE ultimo_seq=s-1; COMMIT per lote
```

**Applier**
- Runs after each receipt and at startup.
- Is serialized per installation with an in-process mutex plus the `WHERE ultimo_seq = s-1` guard.
- AMENDED (oleadas L14, L15): the receipt also takes a per-installation in-process mutex around contiguity, chain check and append. **v1 assumes a single cloud API instance**: two instances on the same ledger would only be protected by the unique index (receipt) and the cursor guard (apply). Horizontal scaling needs a shared lock first.
- A Postgres failure does not lose data: the ledger still holds the batch, and the applier retries on the next trigger.

**Status:** `GET /api/sync/estado` (ADMIN, SUPERVISOR) returns `{ libro: {ultimoSeq, ultimoHash, recibidoEn}, aplicado: {ultimoSeq, aplicadoEn}, pendientesAplicar, pendientesLocales, ultimoRespaldo, cadenaVerificadaEn }`.

AMENDED (as implemented, protocolo P7): the installation reads `GET /api/sincronizacion/estado` (installation credential) with the spec R7.1 shape `{ultimoSeqConfirmado, ultimaConfirmacion, ultimoSeqAplicado, pendientesAplicar, ultimoErrorAplicacion, versionEsquemaSoportada}`, no `meta`; viewers read `GET /api/replica/estado` (any role) and ADMIN reads `GET /api/respaldos/estado` (consulta).

## Device auth

The binding contract (routes, bodies, messages, client states) is [`docs/contrato-acceso-v1.md`](../../../../contratos/contrato-acceso-v1.md); the
operator procedures are in [`docs/operacion-seguridad.md`](../../../docs/operacion-seguridad.md). Owner decisions of tramo 5 (cloud admin,
temporary passwords, per-device lockout, 24 h session, emergency commands) are requirements R13-R18 of the `activacion-dispositivos` spec.

AMENDED (oleadas L42-L46, unit D5, f952f68): the installation activation body is `{token, etiqueta, identificador}`; `identificador` is the local machine's id, stored in `seguridad.instalaciones.identificador` (migration `0006_identificador_instalacion`). The same identificador re-activates the same installation; another one gets 409 `Cambio de instalación no habilitado` until the operator runs `habilitar-cambio-instalacion`, whose single-use 60 min change token moves the same installation to the new machine (spec R3.7, `docs/operacion-seguridad.md` §2.7). The D4 approval flow (migration 0005, `aceptar-instalacion`) was removed.

| Credential | Issuance | Transport | Storage | Revocation |
|---|---|---|---|---|
| Bootstrap token | Single use. Written to `<DATA_DIR>/bootstrap-token` (0600) and printed on the console at startup while no installation is active | Body of `POST /api/activacion/instalacion` | sha256 in memory, consumed on use | Consumed; a restart issues a new one |
| Installation credential | Returned once at activation (256-bit opaque, `201 {instalacionId, credencial}`) | Bearer on `/api/sincronizacion/*` only. Requests with cookies are ignored | sha256 in `instalaciones` | Cloud ADMIN `DELETE /api/instalacion`, or operator `purga` |
| Cloud admin temporary password | Created with the installation activation; printed on the console only (never in the HTTP response); reissued on restart until changed | Body of `POST /api/auth/login` / `cambiar-clave` | bcrypt in `administradores` | Replaced at the first password change; expires after 24 h |
| Device code | Cloud ADMIN session (`POST /api/codigos`) or the console (first code, 15 min, reissued on restart while no device is active). Single use, 15 min (max 60). No installation channel | Body of `POST /api/activacion/dispositivo` | sha256 plus expiry | Expires, is consumed, or ADMIN revokes it |
| Device credential | Created at activation (256-bit opaque) | Cookie `dispositivo_token`: HttpOnly, Secure (unless `COOKIE_SEGURA=false` outside production), SameSite=Strict, path `/`, 90 days (`DISPOSITIVO_TTL_DIAS`) | sha256 in `dispositivos` | ADMIN `DELETE /api/dispositivos/:id`, operator `revocar-dispositivo` or `purga`; revoking it revokes the device's sessions |
| User session | Login, which requires a valid device | Access 10 min Bearer + rotating refresh cookie `refresh_token` (path `/api/auth`); 24 h absolute | sha256 in `sesiones` (Postgres, schema `seguridad`), bound to `dispositivo_id` | Logout, password change, temporary password issued, device revocation, `purga`, or user change in a replicated batch |

**Request order:**
0. Quarantine check (after CORS): every request except `GET /salud` gets 503 while `<DATA_DIR>/cuarentena` is active
1. Device check (every route except `publico` and sync)
2. Access policy
3. LECTOR rule
4. CSRF on writes (signed double-submit; exempt: login, refresh, device and installation activation, `/api/sincronizacion/*`)
5. Zod validation
6. Handler
7. Output filter

**Other controls:**
- CORS: exact `CORS_ORIGENES`, `credentials: true`; a write with a foreign Origin returns 403.
- Helmet with CSP. `trust proxy` stays off unless an explicit list is configured.
- Rate limits are persistent in Postgres: activation attempts per IP and globally, and sync per installation. Login is limited per device:
  10 consecutive failures lock that device's login for 10 minutes and raise an ADMIN alert.
- The CSRF HMAC secret lives in `<DATA_DIR>/csrf-secreto` and is rotated by `purga`. There is no JWT: every token is opaque and checked
  in the database, so revocation takes effect on the next request.

## Backups

The `respaldo` compose service (profile `respaldo`) runs once per invocation of `docker compose run --rm respaldo` from a host scheduler. Nothing auto-restarts. It reuses the Postgres image so the `pg_dump` and `pg_restore` versions match the server, and runs the node job through a second image stage.

1. `pg_dump -Fc` to `/respaldos/pg-YYYY-MM-DD.dump`, plus a ledger NDJSON export. Write a manifest `{ sha256, cursorSeq, libroHeadSeq, libroHeadHash, huellas }`.
2. **Verify:** restore into scratch database `verificacion`, replay the ledger from `cursorSeq+1` to `libroHeadSeq`, then compare per-table `huella` values. A `huella` is the sha256 of the JCS rows ordered by primary key, computed against the live database at the same cursor. Also run `verificarCadena` over the ledger.
3. **Retention:** keep the 7 most recent daily backups and 4 weekly backups; a weekly backup is the first valid snapshot of its ISO week (UTC, Monday to Sunday), as in spec `respaldos` R4 and `seleccionarRetencion` in `src/modulos/respaldos/dominio.js`. Deletion happens only after a verified newer snapshot exists.

Restore procedure: `pg_restore` the snapshot, then run the applier, which replays the ledger from the snapshot's `sync_cursor`.

## Docker and config

**`docker-compose.yml` services:**
- `api`: read-only rootfs, non-root, `restart: "no"`, port bound to `127.0.0.1`.
- `postgres`: volume `pg-data`.
- `mongo`: volume `libro-data`. The init script creates the insert/find role.
- `respaldo`: profile, volume `respaldos`.

Dev and test files mirror the sibling layout. `config/index.js` validates the following env vars with Zod: `PORT`, `HOST`, `DATABASE_URL`, `MONGO_URL`, `MONGO_DB`, `CORS_ORIGENES`, `DATA_DIR`, `RESPALDOS_DIR`, `TRUST_PROXY`, `SYNC_MAX_BYTES`, `CODIGO_TTL_MIN=15`, `DISPOSITIVO_TTL_DIAS=180`. The app exits on invalid config.

AMENDED (as implemented): `DISPOSITIVO_TTL_DIAS` defaults to 90 (spec R5); the full list of 22 variables, with defaults and ranges, is the README table (`NODE_ENV`, `PORT`, `HOST`, `TZ`, `DATA_DIR`, `RESPALDOS_DIR`, `DATABASE_URL`, `MONGO_URL`, `MONGO_ADMIN_URL`, `MONGO_DB`, `CORS_ORIGENES`, `TRUST_PROXY`, `PASSWORD_MIN`, `LOG_NIVEL`, `SYNC_MAX_BYTES`, `SYNC_MAX_EVENTOS`, `STALE_UMBRAL_HORAS`, `CODIGO_TTL_MIN`, `DISPOSITIVO_TTL_DIAS`, `CLAVE_TEMPORAL_HORAS`, `COOKIE_SEGURA`, `ADMIN_NUBE_USUARIO`). Invalid config exits with code 2 and names the variables, never their values. The backup job also reads `RESPALDO_BD_VERIFICACION` and `RESPALDO_REINTENTO_SEG`.

## File Changes

Everything is created under `nube-inventario/`: the tree above, plus `package.json`, `pnpm-workspace.yaml`, `eslint.config.js`, `jsconfig.json`, `Dockerfile`, `docker-compose{,.dev,.test}.yml`, and `mongo-init/roles.js`. Nothing is modified outside the repo.

## Testing Strategy

| Layer | What | Approach |
|---|---|---|
| Unit | `jcs`, `cadena`, domain rules | `node:test`. Shared vectors, including the legacy/JCS divergence case |
| Integration | Receipt: 409 `{esperado}`, duplicate idempotence, fork rejection, applier convergence after a Postgres failure, write routes rejected, unactivated device cannot log in | `docker-compose.test.yml` with real Postgres and Mongo |
| Backup | Snapshot, replay, and comparison of huellas | One-shot job against the test stack |
| Cross-repo | Identical hashes | The same `cadena-v1.json` sha256 is asserted in both repos |

## Threat Matrix

| Boundary | Applicability |
|---|---|
| Documentation-like paths | N/A: no file classification or execution |
| Git repository selection | N/A: no VCS automation |
| Commit state | N/A |
| Push state | N/A |
| PR commands | N/A |

The only subprocess is `pg_dump`/`pg_restore` in the backup job. They are called with fixed argv arrays, `shell: false`, and no user input. Credentials go through `PGPASSFILE`, never argv.

## Migration / Rollout

No migration (new service). Rollback: stop the containers and revoke the installation credential. The local side keeps unacknowledged batches. Postgres can be rebuilt from the ledger.

**Follow-up boundary (api-inventario, separate change):**
- Outbox table and sync client with 409 repair
- Move `bitacora.js` and `calcularHash` onto a copied `cadena.js` that uses `jsonCanonico`
- Copy `cadena-v1.json`
- Local pending-upload view
- Endpoint for issuing device codes (AMENDED: dropped; a cloud ADMIN issues codes and temporary passwords, tramo 5 L7)
- "Connect to the cloud" portal with the initial load from seq 1 (tramo 5 L16) and the PDF reports rendered by the web client (oleadas L33)

## Open Questions

- [x] Approve pins for Postgres, `pg`, MongoDB, the `mongodb` driver, and the `node:test` runner. APPROVED 2026-12-05 (see "Storage pins"; `mongodb` used at 7.9.1 per the release-age rule).
- [x] Users source: DECIDED 2026-12-05, invite-based separate cloud password (spec activacion-dispositivos R11.B). Replicated `usuarios` carry no `password_hash`; the cloud keeps its own credential table (bcrypt cost 12) isolated from replicated data. Auth0 rejected. AMENDED (tramo 5 L4): invites replaced by 24 h temporary passwords issued by a cloud ADMIN (R15).
- [x] Is the host scheduler for `respaldo` acceptable, given the no-auto-start rule? RESOLVED (oleadas L34): "los respaldos del host seria la excepcion a dicha regla, mientras haya tenido una conexion con el servidor local". The daily host scheduler is the single exception; the job backs up nothing (exit 0, one explanatory line) until some installation has connected (a received lote or a sync cursor).
- [x] What sync lag threshold should flag data as stale, and may LECTOR see money? DECIDED (orchestrator defaults 2026-12-06, state.yaml): 24 h, configurable (`STALE_UMBRAL_HORAS`); LECTOR sees money as in the local system.
