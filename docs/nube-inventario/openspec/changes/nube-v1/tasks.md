# Tasks: nube-v1 — Read-only cloud replica (nube-inventario only)

Out of scope (separate api-inventario change): outbox, sync client, `bitacora.js` refactor onto the copied core, copy of the vector file, local pending-upload view, ~~local endpoint issuing device codes and invites~~ (dropped, see AMENDED below; invites were replaced by temporary random passwords, protocolo P9, `drizzle/0002_sin_invitaciones.sql`). Apply writes ONLY inside `nube-inventario/`.
AMENDED (owner decision 2026-12-09, protocolo P9; tramo 5 L7): the local endpoint issuing device codes and invites is dropped, not deferred: a cloud ADMIN issues device codes and temporary passwords over HTTP (activacion-dispositivos R13-R18). The follow-up also covers the local "connect to the cloud" portal with the initial load (tramo 5 L16) and the four PDF reports rendered by the web client (oleadas L33).

## Review Workload Forecast

| Field | Value |
|-------|-------|
| Estimated changed lines | 8,500 - 11,000 (about 45% tests, 15% generated SQL and vectors) |
| 400-line budget risk | High |
| Chained PRs recommended | Yes |
| Suggested split | PR 1 → PR 10 (each <= 800 lines, see work units) |
| Delivery strategy | ask-on-risk |
| Chain strategy | pending |

Decision needed before apply: Yes
Chained PRs recommended: Yes
Chain strategy: pending
400-line budget risk: High

Decision needed: choose stacked-to-main, feature-branch-chain (PR n base = PR n-1 branch; PR 1 base = tracker branch) or size-exception.
Status (oleadas L32): tramos 1-4 have their own chained branches (`feat/nube-v1-01-scaffolding` ... `feat/nube-v1-04-http`); tramos 5-10 were all committed on `feat/nube-v1-05-activacion` with disjoint paths per unit, followed on the same branch by the post-wave units D1-D6 (oleadas L34-L48: backup connection condition, `auditoria` removed from the replica, docs sweep, D4 replaced by D5 installation identity and machine change, D6 export for a new machine). Splitting it into chained tramo branches, push and PR is a pending owner decision.

Spec/design conflicts, resolved here (binding unless the owner objects):
- Sync paths follow the spec: `/api/sincronizacion/{lotes,estado}`, body `{schemaVersion, eventos[]}`, 200 `{aceptadoHasta, hash, duplicado}`. Design sketch (`/api/sync`, `operaciones`) is superseded.
- Chain core follows the spec: exported functions with explicit `modo` (`MODO_JCS`, `MODO_AUDITORIA_LEGADO`), file `test/vectores/vectores.json`, no `crearCadena` factory.
- Cookie `dispositivo_token`, activation routes `/api/activacion/{instalacion,dispositivo}`, design TTLs (15 min code, 90 days cookie per spec, env-configurable).
- Config adds `STALE_UMBRAL_HORAS=24`, `SYNC_MAX_EVENTOS=500`. LECTOR sees money (parity, no filter).

### Suggested Work Units

| Unit | Goal | Likely PR | Focused test command | Runtime harness | Rollback boundary |
|------|------|-----------|----------------------|-----------------|-------------------|
| 1 | Scaffolding, lint layers, Docker, config | PR 1 | `docker compose -f docker-compose.test.yml run --rm api pnpm test test/config.test.js` | `docker compose build api` boots and exits on bad env | Delete repo root files |
| 2 | nucleo: errors, JCS, cadena, frozen vectors | PR 2 | `pnpm test test/nucleo` | N/A (pure code, no I/O) | `src/nucleo/`, `test/vectores/` |
| 3 | dependencias wrappers, Drizzle schema, migrations, ledger adapter | PR 3 | `pnpm test test/dependencias test/libro` | compose test stack: Mongo insert/find role check | `src/dependencias`, `src/plataforma/{db,libro}`, `drizzle/`, `mongo-init/` |
| 4 | http `ruta()` + credential gate + seguridad (csrf, limits) | PR 4 | `pnpm test test/http` | `curl` unauthenticated paths return uniform 401 | `src/plataforma/{http,seguridad}` |
| 5 | activacion-dispositivos + sesiones + invitaciones (AMENDED tramo 5 L4: temporary passwords, no invites) | PR 5 | `pnpm test test/activacion` | compose: bootstrap → device code → login | `src/modulos/activacion-dispositivos` |
| 6 | sincronizacion (receipt, applier, status) | PR 6 | `pnpm test test/sincronizacion` | compose: POST lotes S1-S6 with real Mongo+PG | `src/modulos/sincronizacion` |
| 7 | consulta infra + group A (catalogs, entregas, auth reads) | PR 7 | `pnpm test test/consulta/a` | compose: GET paginated parity | `src/modulos/consulta/{base,grupo-a}` |
| 8 | consulta group B (movements, alerts, dashboard, reportes, admin) | PR 8 | `pnpm test test/consulta/b` | compose: GET dashboard/reportes | `src/modulos/consulta/grupo-b` |
| 9 | respaldos module + one-shot job | PR 9 | `pnpm test test/respaldos` | `docker compose run --rm respaldo` on test stack | `src/respaldo.js`, `src/modulos/respaldos`, compose profile |
| 10 | e2e, docs, scheduler setup | PR 10 | `pnpm test test/e2e` | full compose-test run | `docs/`, `README.md`, `test/e2e` |

## Phase 1: Scaffolding (PR 1)

- [x] 1.1 `package.json`: exact pins from design (no `^`/`~`), `pg 8.23.1`, `mongodb 7.10.0`, `engines`, `packageManager`, scripts (`test` = `node --test`, `lint`, `typecheck`) (AMENDED d536312: `mongodb 7.9.1`, because 7.10.0 was inside the 7-day `minimumReleaseAge`; see design "Storage pins")
- [x] 1.2 `pnpm-workspace.yaml` with sibling hardening; `allowBuilds: bcrypt: true` only; if a pin is < 7 days old, use newest older pin
- [x] 1.3 `eslint.config.js` copied from api-inventario; add `pg`/`mongodb`/`node:child_process` rules, `SOLO_DEPENDENCIAS`, consulta GET-only `no-restricted-syntax`
- [x] 1.4 `jsconfig.json` (checkJs), `.dockerignore`, `.gitignore`
- [x] 1.5 `Dockerfile` (node:26.13.0-alpine by digest; second stage with postgres client tools for `respaldo`; non-root)
- [x] 1.6 `docker-compose.yml` (api read-only rootfs, 127.0.0.1 port, postgres, mongo, `respaldo` profile), all `restart: "no"`; `docker-compose.dev.yml`, `docker-compose.test.yml`
- [x] 1.7 `mongo-init/roles.js`: app user with insert+find only on `lotes`
- [x] 1.8 `src/config/index.js`: Zod env (design list + `STALE_UMBRAL_HORAS`, `SYNC_MAX_EVENTOS`, `PASSWORD_MIN`); exits on invalid
- [x] 1.9 Test: `test/config.test.js` invalid/missing env aborts, defaults applied

## Phase 2: nucleo (PR 2)

- [x] 2.1 RED: `test/nucleo/jcs.test.js` for integer-like keys `{"10","9","a","b"}`, UTF-16 order, `undefined`/NaN/lone surrogate/Date rejected (`valor-no-canonico`)
- [x] 2.2 `src/nucleo/errores.js`: `ErrorDominio(codigo, mensaje, tipo)`, `ErrorCadena` with codes of cadena spec R8
- [x] 2.3 `src/nucleo/jcs.js`: string-building RFC 8785 serializer (spec R3)
- [x] 2.4 `src/nucleo/canonico-legado.js`: byte-identical copy of `jsonCanonico` behavior (commit 75fb653)
- [x] 2.5 RED: `test/nucleo/cadena.test.js` for missing `modo`, `hash-previo-inconsistente`, `registro-con-hash`, tamper, fork, gap (`contiguo`), empty chain, looping reader (`orden`), reader error propagates
- [x] 2.6 `src/nucleo/cadena.js`: `HASH_GENESIS`, `MODO_*`, `canonico`, `calcularHash`, `verificarEslabon`, `verificarCadena`
- [x] 2.7 `src/nucleo/paginacion.js` (envelope, clamp `tamano`, LIKE escape) + `test/nucleo/paginacion.test.js`
- [x] 2.8 `test/vectores/vectores.json` per spec R9.4 categories + RFC 8785 samples; generate hashes once, cross-check with independent implementation and unmodified api-inventario code, freeze; record sha256 in `test/vectores/README.md` (FROZEN: `cadena-legado-1` rows and stored hashes come from the unmodified api-inventario `bitacora.js` `registrar`; sha256 `96b88af497b563f371d0ed5cdf6b5920057fa36e425d832619711b7ae4237a73` recorded in `test/vectores/README.md` and `docs/contratos/protocolo-sincronizacion.md` §4; see apply-progress)
- [x] 2.9 `test/vectores/ejecutor.js` + `test/nucleo/vectores.test.js` (named factories for `undefined`, NaN, Date, bigint, lone surrogate)
- [x] 2.10 Test: import audit asserts `src/nucleo/**` has no non-relative imports

## Phase 3: dependencias and db (PR 3)

Status: done on `feat/nube-v1-03-dependencias` (`odd/tasks/nube-v1-tramo3-dependencias.md`, T1-T6).

- [x] 3.1 `src/dependencias/contratos.js`: typedefs `Hasher`, `Registro`, `Reloj`, `Aleatorio`, `Resumen`, `LibroLotes`, `ClientePostgres` (29d3433)
- [x] 3.2 `cripto-node.js` (sha256, randomBytes, timingSafeEqual), `reloj-sistema.js`, `registro-json.js`, `hasher-bcrypt.js` (cost 12, async only, >72 bytes rejected) (29d3433, f5a5ac9, f58f0d1)
- [x] 3.3 `postgres-pg.js` (pool, transaction helper) and `libro-mongodb.js` (insertMany atomic via transaction-free single-doc-per-lote design, `ultimo`, `leerDesde`, E11000 mapping); `index.js` `crearDependencias(config)` (d170184, 40c2121)
- [x] 3.4 Re-derive replicated tables per `schemaVersion` from `api-inventario/api/src/plataforma/db/esquema`; write `src/plataforma/db/esquema/v1.js` (Drizzle pg-core, schema `replica`, centavos integers, no `password_hash`, no ROOT) (dad9d38; AMENDED oleadas L37, 5039a55: 45 tables, `auditoria` dropped by migration 0004)
- [x] 3.5 Drizzle schemas `seguridad` (instalaciones, dispositivos, codigos, invitaciones, credenciales_cloud, sesiones, intentos) and `sync_cursor`, `sync_error`, `respaldos_estado`; generate `drizzle/*.sql` (dad9d38; tramo 5: `invitaciones` dropped by 0002, administradores/alertas/eventos added by 0001, eventos made append-only by 0003)
- [x] 3.6 `src/plataforma/db/{conexion,migrador}.js`; migrator refuses unknown/modified migrations (dad9d38, 0bc8b08, 4b983c2)
- [x] 3.7 `src/plataforma/libro/`: collection/index setup (unique `{instalacionId, seq}`), role check at startup (d170184, 40c2121; the admin credential is `MONGO_ADMIN_URL`, fce6386)
- [x] 3.8 Tests: hasher (72-byte rule, dummy compare), libro (unique index, duplicate E11000, insert-only role cannot update/delete), migrator on empty DB (f58f0d1, d170184, dad9d38)

## Phase 4: http platform (PR 4)

Status: done on `feat/nube-v1-04-http` (`odd/tasks/nube-v1-tramo4-http.md`, T1-T5).

- [x] 4.1 RED: `test/http/ruta.test.js` for startup abort on missing `acceso`/`entrada`/`salida`/credential kind, non-GET in `consulta`, order device→policy→LECTOR→CSRF→Zod→handler→output (6d7ee1e)
- [x] 4.2 `src/plataforma/http/ruta.js` (only router caller) with credential gate first; kinds `publico|instalacion|dispositivo|sesion`; allowlist exactly activation routes + `GET /salud` (6d7ee1e, 8ef59e9; `GET /salud` registered by 6.7, 0e2952f)
- [x] 4.3 `errores.js` (map ErrorDominio→400/401/403/404/409/429, 500 with `requestId`), `app.js` (helmet CSP, CORS exact origins, foreign Origin write 403, 1 MB / 5 MB limits, uniform 401 for unmapped paths) (6d7ee1e, 8ef59e9, 21cfb49; lote 413 text oleadas L5)
- [x] 4.4 `seguridad/dispositivos.js`: gate lookup by SHA-256, revocation immediate, clears cookie on revoked (687a862, 62d2013)
- [x] 4.5 `seguridad/limites.js`: persistent counters in Postgres (per IP 5/15 min, global 50, gate throttling), `Retry-After` (687a862, 62d2013)
- [x] 4.6 `seguridad/csrf.js` (signed double-submit) and `seguridad/sesiones.js` (opaque tokens, access 10 min, refresh 12 h rotation, reuse revokes, bound to `dispositivo_id`) (47c12b7, 62d2013; AMENDED tramo 5 L5: 24 h absolute session)
- [x] 4.7 Tests: no login-attempt row for credential-less login; device credential cannot push; uniform timing/body; lockout survives restart; valid code during lockout not consumed (21cfb49 cross-cutting tests)

## Phase 5: activacion-dispositivos (PR 5)

- [x] 5.1 RED: `test/activacion/*.test.js` for each spec scenario (bootstrap rotate, replay 401/409, concurrent redeem exactly one, expired, revoke kills sessions, invite replay, ROOT absent, `password_hash` batch 400, no secrets at rest) (bf923b4, fecb2a3 `test/sesion`; invite replay superseded by temporary passwords; `password_hash` batch 400 belongs to phase 6)
- [x] 5.2 `plataforma/seguridad/token-arranque.js`: 0600 `/data/bootstrap-token`, startup log once, rotate on restart, none when activated (bf923b4, as `modulos/activacion-dispositivos/token-arranque.js`, printed through the console port)
- [x] 5.3 `modulos/activacion-dispositivos/dominio.js`, `esquemas.js`, `repositorio.js`: installation, codes (10 chars, 32-symbol), devices, invites; compare-and-set redemption (4ca5b27 schema, bf923b4; invites replaced by temporary passwords)
- [x] 5.4 `casos-de-uso.js`: activate installation (one active max), revoke installation, issue/revoke code (ADMIN, cap 20), redeem, list/revoke device (revokes sessions in same tx), emergency purge (bf923b4; purge as CLI `purga` in d682e65)
- [x] 5.5 Hash-chained activation audit events written in the same transaction (reuse `cadena` with `MODO_JCS`; aggregated failure events) (4ca5b27 `auditoria.js`, used by bf923b4, fecb2a3, d682e65)
- [x] 5.6 Login/refresh/logout/me/csrf use cases: cloud credential table (bcrypt 12), invite redeem, `Credenciales invalidas` uniform, progressive per-user delay, ROOT never (fecb2a3; temporary passwords with forced change and per-device lockout replace invites and the per-user delay; cookies 691104e)
- [x] 5.7 `rutas.js` for activation, devices, codes, invites, auth (CSRF except credential-less activation); installation-channel code/invite issuance route (bf923b4, fecb2a3; installation-channel issuance dropped, tramo 5 L7)

## Phase 6: sincronizacion (PR 6)

- [x] 6.1 RED: `test/sincronizacion/*.test.js` for S1-S18 (first lote, follow-up, duplicate, overlap, gap 409 `esperado`, fork "Cadena divergente", tampered 400, schemaVersion, shape, oversize 413, 501 eventos, revoked 401, apply failure S14, crash S15, rebuild S16) (05c15e2 `test/sincronizacion/recepcion`, 10c3f61 `test/sincronizacion/aplicador` for S14-S16)
- [x] 6.2 `modulos/sincronizacion/esquemas.js`: envelope Zod, per-`schemaVersion` row schemas (unknown keys kept inside hashed evento), reject `password_hash`, drop/reject ROOT (05c15e2; ROOT rows are dropped by the applier, 10c3f61, oleadas L15)
- [x] 6.3 `dominio.js` + `casos-de-uso.js` receipt: check order auth→size→shape→version→contiguity→chain→row shape; all-or-nothing append; ack after ledger durable (05c15e2; one ledger document per lote and in-process mutex, oleadas L4/L14)
- [x] 6.4 Applier: per-installation mutex, replay `cursor+1..head`, one PG transaction per evento with `WHERE ultimo_seq = s-1`, stop at failing seq and record `sync_error`, retry on timer/next lote/startup (10c3f61; startup, 60 s timer and per-lote triggers wired by 6.7, 0e2952f)
- [x] 6.5 User-change hook: apply of `usuarios`/`niveles` changes revokes cloud sessions (role, block, deactivate) (10c3f61)
- [x] 6.6 `estado` use case (R7.1 fields) and `rutas.js` (instalacion credential only, 429 rate limit per installation) (05c15e2)
- [x] 6.7 Wire startup applier and rebuild-from-empty command in `main.js` (0e2952f, consulta mounted 44c910c, MONGO_ADMIN_URL fce6386)

## Phase 7: consulta group A (PR 7)

- [x] 7.1 Re-derive GET route table from `api-inventario/api/src/modulos/*/rutas.js` into `src/modulos/consulta/catalogo.js` (path, roles, filter whitelist, sort whitelist) - parity reference (995f218; `/api/auditoria/exportar` excluded, oleadas L12)
- [x] 7.2 `plataforma/db/listados.js`: generic paginated list with whitelist filters/sort, LIKE escape, case-insensitive; RED tests for default page, `foo=x` 400, disallowed sort, `100%_oferta` (995f218)
- [x] 7.3 Freshness: `X-Replica-Seq`/`X-Replica-Fecha` headers read in the same snapshot-isolated transaction; `GET /api/replica/estado` (raw values, `umbralObsoleto` from config, null when empty) (995f218; CORS Expose-Headers 0e2952f, `confirmado` from the ledger head 44c910c)
- [x] 7.4 Resource modules (`rutas.js`, `esquemas.js`, `repositorio.js`) for proveedores, proyectos, empleados, compras, ordenes-compra, contratos, tipos-contrato, prestaciones, herramientas, inventario, categorias-gasto, parametros-legales, ajustes (bc5dd27, 829f902, ac1c6b5; each module exports `registrarRutas`, composed by `registrarConsulta` 60f7c40 and mounted at startup 44c910c)
- [x] 7.5 Entregas (epp with `/filtradas`, ropa) and sub-resources (empleados/:id/equipamiento, contratos/:id/prestaciones, herramientas/:id/asignaciones, compras/:id/devoluciones, proyectos/:id/{detalle,gastos}) (c925db6, 60f7c40)
- [x] 7.6 Tests: LECTOR 200, unknown id 404, centavos preserved, `fotoUrl`/`firmaUrl` null, annulled rows as local, write methods 405 with no ledger/DB change (c925db6, 60f7c40; AMENDED oleadas L17: write methods get the router's uniform 401, consulta spec R1)

## Phase 8: consulta group B (PR 8)

- [x] 8.1 Movements (inventario `/:id/movimientos`, movements base, `/paginado`), devoluciones, historial-asignaciones, matriz-prestaciones (c925db6, 60f7c40)
- [x] 8.2 Minutas (`recientes`, `filtradas`, `paginado`, `resumen-inasistencias`), alertas (`reposicion`, `epp-vencimiento`) (c925db6, 60f7c40)
- [x] 8.3 `dashboard`, `buscar`, `reportes/:nombre` (names from local source) computed from integer cents (fac13d4; PDF reports not served by the API: eb1f84a; AMENDED oleadas L33, 0d4c4c1: the web client renders them from JSON routes, `docs/contrato-acceso-v1.md` §5.5)
- [x] 8.4 Admin-only: `/api/usuarios` (no hash), `/api/auditoria` (+ `/fechas`, `/cambios`, `/verificar` over replicated audit rows, default page 30) (fac13d4; AMENDED oleadas L36-L37, 5039a55: the local `auditoria` is a log and is not replicated, so the four `/api/auditoria*` reads moved to `EXCLUIDAS` and their module was deleted; the admin-only reads are `/api/usuarios` and the cloud-only `/api/respaldos/estado`; catalogue 94 served / 16 excluded)
- [x] 8.5 Tests: SUPERVISOR 403 on admin-only; `usuarios` has no hash fields; every non-GET on catalogue paths rejected; revoked device/ROOT rejected; route-table parity test against `catalogo.js` (60f7c40 parity test)

## Phase 9: respaldos and job (PR 9)

- [x] 9.1 RED: `test/respaldos/*.test.js` for retention (8th daily, weekly protects, fifth weekly, skip on invalid), corrupted digest, interrupted write, restore fallback, gap/chain-break stop, no-snapshot full replay, ledger never pruned, idempotent resume (b22797c)
- [x] 9.2 `modulos/respaldos/dominio.js`: manifest, retention selection (7 daily + 4 ISO-week weekly), status flag (24h) (b22797c)
- [x] 9.3 `casos-de-uso.js` + adapters (`node:child_process`, `shell:false`, fixed argv, `PGPASSFILE`): `pg_dump -Fc`, ledger NDJSON export, manifest written last, sha256 over stored bytes (b22797c)
- [x] 9.4 Verify step: restore into scratch DB `verificacion`, replay ledger, compare per-table `huella`, run `verificarCadena` (`contiguo: true`) (b22797c; replay through the real applier since cda88f2; an applier rejection reports its seq, 1936072)
- [x] 9.5 `src/respaldo.js` one-shot entry point: one retry same UTC day, bounded, never blocks API; restore command (operator procedure) with fallback rules (b22797c; corrupt-newest fallback fix e97729c; AMENDED oleadas L34-L35, b9fefe1: the daily run backs up nothing and exits 0 until some installation has connected)
- [x] 9.6 ADMIN `GET /api/respaldos/estado` (metadata only, stale flag, seq lag) in `consulta`; persist status rows in `respaldos_estado` (cda88f2)
- [x] 9.7 Test against compose test stack: snapshot taken during push keeps snapshot seq; restore equals live huellas (b22797c, `test/respaldos/integracion.test.js`)

## Phase 10: e2e and docs (PR 10)

- [x] 10.1 `test/e2e/` full flow: bootstrap → activate installation → push lotes → device code → login → GET parity → backup → restore (1fe2c87 e2e)
- [x] 10.2 `README.md`: architecture, env vars, running tests in Docker (f35631f)
- [x] 10.3 `docs/despliegue.md`: first start, bootstrap token, reverse proxy / `TRUST_PROXY`, role-limited Mongo user (f35631f)
- [x] 10.4 `docs/respaldos.md`: host scheduler examples (Task Scheduler/cron) for `docker compose run --rm respaldo`, restore procedure, off-host copy notice (6147124; scheduler exception approved by the owner, oleadas L34, documented in b9fefe1)
- [x] 10.5 `docs/protocolo-sincronizacion.md`: contract for the api-inventario follow-up (paths, envelope, vectors sha256) (87c673e, adelantada a pedido del usuario; reconciled with the implemented receipt in oleadas D3; the emitter part awaits the owner's review; vectors sha256 recorded as pending until 2.8 freezes)
- [x] 10.6 Vulnerability report `reportes/vulnerabilidades-AAAA-MM-DD.md` before first test run (sibling norm) (6147124: `reportes/vulnerabilidades-2026-12-10.md`, production 0 advisories, 3 moderate development advisories accepted)
- [x] 10.7 Notificaciones v1 (contract `docs/contratos/notificaciones.md` §5, oleadas L49): contract fixed with the bodies of `POST /api/notificaciones` (installation credential, 204, standard errors, 600/min limit of the lotes family) and `GET /api/notificaciones` (any authenticated role, standard pagination, `leidoEn` on first read); module `src/modulos/notificaciones/**` (esquemas, dominio, casos-de-uso, repositorio, rutas); table `operacion.notificaciones` (cloud operational state, not replicated, `ESQUEMA_VERSION` stays 1) via `drizzle/0007_notificaciones.sql`; wired in `src/arranque/componer.js`; tests `test/notificaciones/**`. Only persists and exposes: email delivery stays pending N16. AMENDED oleadas L49: migration is 0007 (0003-0006 were taken).

## Key Learnings

- The sibling code and spec/design disagree on sync paths, field names and the chain API shape; the spec wins as the observable contract, and the design is the stale side. Confirm before apply.
- Chain core and frozen vectors come first because both repos copy them; generating hashes needs an independent implementation, so task 2.8 cannot be a pure spec exercise.
- The credential gate must precede everything in `ruta()`, so PR 4 must land before any module.
- The ~90 GET route table must be re-derived from the sibling source (task 7.1), not guessed.
- Tradeoff: 10 slices keep each PR under 800 lines but need a chain-strategy decision now.
