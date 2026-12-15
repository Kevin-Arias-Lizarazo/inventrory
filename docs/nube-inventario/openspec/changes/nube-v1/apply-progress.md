# Apply progress: nube-v1

## Current state (oleadas D3)

All tasks of phases 1-10 are done, including 2.8 (freeze of `test/vectores/vectores.json`, sha256 `96b88af497b563f371d0ed5cdf6b5920057fa36e425d832619711b7ae4237a73`, see «Task 2.8 freeze» at the end). Slices 1 and 2 below are the
original notes, kept as history: their "not executed" status was superseded once the lockfile existed (d536312) and the
suite ran in tramo 3. Last full suite on record: 749 tests, 749 pass, 0 skipped, with real Postgres and Mongo, tsc 0, eslint 0
(HEAD 6b628b3, oleadas L32). Later units D1 (b9fefe1) and D2 (5039a55) passed their focused tests, tsc and eslint; after both, the full suite ran 747/747 (oleadas L38; one earlier run had an unidentified intermittent failure).

| Slice | Branch | Key commits | Detail |
|---|---|---|---|
| 1 scaffolding | `feat/nube-v1-01-scaffolding` | 55ae5db | below |
| 2 nucleo | `feat/nube-v1-02-nucleo` | 68cf1ef, 73a3bd3 | below; 2.8 frozen (see «Task 2.8 freeze» at the end) |
| 3 dependencias, db, ledger | `feat/nube-v1-03-dependencias` | d536312, 29d3433, f58f0d1, d170184, 40c2121, dad9d38, 0bc8b08, 4b983c2 | `odd/tasks/nube-v1-tramo3-dependencias.md` |
| 4 http platform | `feat/nube-v1-04-http` | 6d7ee1e, 8ef59e9, 47c12b7, 687a862, 62d2013, 21cfb49 | `odd/tasks/nube-v1-tramo4-http.md` |
| 5 activacion, sesion, CLI | `feat/nube-v1-05-activacion` | 4ca5b27, d682e65, fecb2a3, bf923b4, 691104e, 13cba9b, 96c551c, f926e89, b41a559 | `odd/tasks/nube-v1-tramo5-activacion.md` |
| 6 sincronizacion, startup | same branch | 05c15e2 (receipt), 10c3f61 (applier), 0e2952f (main.js), fce6386 (MONGO_ADMIN_URL), 3a528f9 (password_hash anywhere) | `odd/tasks/nube-v1-oleadas.md` A1, A2, C1, C7 |
| 7-8 consulta | same branch | 995f218, bc5dd27, 829f902, ac1c6b5, c925db6, fac13d4, eb1f84a, 60f7c40, 44c910c, 0d4c4c1, 5039a55 | oleadas A3, B1-B5, C2, L33, D2 |
| 9 respaldos | same branch | b22797c, cda88f2, e97729c, 1936072, b9fefe1 | oleadas A4, C3, C6, L31, D1 |
| 10 e2e, docs | same branch | f35631f, 6147124, 87c673e, 1fe2c87 | oleadas A6, C4, C5, D3 |
| security extras | same branch | 9671e4b (`restablecer-admin`), 2776468 (append-only `seguridad.eventos`) | oleadas A5, A7 |

## Slice 1 (PR 1, branch feat/nube-v1-01-scaffolding): scaffolding, lint, Docker, config

Status: tasks 1.1-1.9 written, NOT executed (no pnpm/docker/node run, per slice rules).

Done: 1.1 package.json, 1.2 pnpm-workspace.yaml, 1.3 eslint.config.js, 1.4 jsconfig/.dockerignore/.gitignore,
1.5 Dockerfile (final + respaldo stages), 1.6 compose (prod/dev/test), 1.7 mongo-init/roles.js,
1.8 src/config/index.js, 1.9 test/config.test.js.

Decisions:
- Dependencies trimmed vs sibling: no better-sqlite3, multer, csv-parse, yauzl, pdfkit, decimal.js, express-rate-limit
  (rate limits live in Postgres). Added pg 8.23.1 and mongodb 7.10.0 only. No pnpm-lock.yaml yet (needs networked `pnpm install`).
- Dockerfile copies `drizzle/` and `src/`, which do not exist yet; `docker compose build` will fail until PR 2/3.
- Node digest copied from the sibling; postgres/mongo images are exact-ish tags without digest (TODO networked step).
- Respaldo stage copies the node binary from the pinned Node image onto the postgres image.

Unverified: lint, typecheck, tests, docker build, compose validity, mongosh init, pin age (7-day rule) for pg/mongodb.

Remaining: Phases 2-10.

## Slice 2 (PR 2, branch feat/nube-v1-02-nucleo): nucleo

Status: tasks 2.1-2.7, 2.9, 2.10 written; 2.8 PARTIAL. Nothing executed (only `node --check` on every file: OK).

Done: `src/nucleo/{errores,jcs,canonico-legado,cadena,paginacion}.js`; tests `test/nucleo/{jcs,cadena,paginacion,vectores,imports}.test.js`;
`test/sha256.js` (host port); `test/vectores/{vectores.json,ejecutor.js,generar-hashes.js,README.md}`.

Decisions:
- `canonico-legado.js` is a verbatim copy of `jsonCanonico` (diff.js @ 75fb653); legacy mode returns whatever it returns.
- `ErrorCadena` lives in `errores.js` (task 2.2) next to `ErrorDominio`; so the byte-identical core copy needs `errores.js`
  shipped with an `ErrorDominio` too (or split later). Extra code `opciones-invalidas` (bad `tamanoLote`/`desdeSeq`) added beyond R8 so
  `tamanoLote: 0` cannot silently verify an empty chain.
- Rejection vectors are one entry per mode with unique ids; factories in `ejecutor.js` are keyed by that id (R9.5).
- Legacy vectors of Date yield `{"d":{}}` and bigint throws TypeError (follows the code, not the spec table wording).
- (history) Frozen digests were `null` in `vectores.json`; the runner derived hashes and checked self-consistency until they were frozen at task 2.8.

### Task 2.8 pending: one-time generation/freeze (needs execution permission) — SUPERSEDED, executed: see «Task 2.8 freeze» at the end of this file
See `test/vectores/README.md`: (1) run tests, fix any hand-written canonical string error; (2) replace legacy rows with real
`bitacora.js registrar` output; (3) `node test/vectores/generar-hashes.js`; (4) cross-check with an independent RFC 8785 library
and unmodified api-inventario code; (5) record sha256 of vectores.json in the README table and freeze.

Unverified: all tests, lint, typecheck; hand-written expected strings (esp. RFC 8785 appendix B subset typed from memory,
unicode escapes, JSON double-escaping in vectores.json); `@ts-expect-error` placements; sparse-array eslint comment.

Remaining: 2.8 freeze, Phases 3-10.

## Task 2.8 freeze (owner authorization «puedes ejecutar», scoped to this task)

- `test/vectores/vectores.json` (nube-inventario): FROZEN. sha256 `96b88af497b563f371d0ed5cdf6b5920057fa36e425d832619711b7ae4237a73` (also recorded in
  `nube-inventario/test/vectores/README.md` and `docs/contratos/protocolo-sincronizacion.md` §4).
- `cadena-legado-1`: the 5 rows and their stored hashes were produced by the UNMODIFIED api-inventario `bitacora.js`
  `registrar` (worktree `api-inventario` @ 01cd42a, file untouched). Deterministic `reloj`/`aleatorio` ports and a minimal
  in-memory `bd` stub were injected because api-inventario has no `node_modules` installed; `drizzle-orm` was resolved from
  nube-inventario through a `node:module` `registerHooks` resolve hook. `bitacora.js`, `src/nucleo/diff.js`,
  `src/plataforma/db/esquema` and `src/dependencias/cripto-node.js` ran unmodified.
- `bitacora.verificar()` over the produced rows: `valida: true, total: 5, primerRoto: null`.
- Cross-check (58/58 checks pass): an independent RFC 8785 implementation (engine `JSON.stringify` for scalars, explicit
  UTF-16 comparator, own surrogate validation) matched all 19 JCS `canonicos`, all 14 JCS rejection vectors and the 3 frozen
  `cadena-jcs-1` digests; api-inventario's `jsonCanonico` + SHA-256 matched all 14 legacy `canonicos` and the 5 frozen
  `cadena-legado-1` digests; `numeros-rfc8785-jcs` satisfies `String(Number(s)) === s` for every sample (the published
  appendix B form is the ECMAScript canonical form of its double) and the independent canonicalizer reproduces it.
- Vector suite `node --test test/nucleo/vectores.test.js`: 66/66 pass against the frozen file (the cross-mode vector still
  breaks at `primerRoto: 3`; every tamper vector unchanged).
- `cadena-jcs-1` digests were already in HEAD (`dac8f87`); the independent implementation reproduced them, so they were
  kept byte-identical. `generar-hashes.js` refuses a file whose digests are filled; it was not run against the frozen file.
- Not updated here (outside this task's artifacts): `docs/contratos/puntos-abiertos-breve.md` P16 row still reads
  «Pendiente».
