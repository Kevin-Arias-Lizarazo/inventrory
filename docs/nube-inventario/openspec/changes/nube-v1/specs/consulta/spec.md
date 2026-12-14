# Spec: consulta (read-only REST API of the cloud replica)

Change: `nube-v1` | Repo: `nube-inventario` | Type: new capability (full spec)

Related capabilities (referenced, NOT redefined here): `activacion-dispositivos` (device activation, credentials, login, user/role source), `sincronizacion` (apply, last applied seq/time), `respaldos`, `cadena-hashes`.

Reference contract: `api-inventario/AGENTS.md` (AMENDED: it replaces `api-inventario/CLAUDE.md`, retired on 2026-12-14) and `api-inventario/api/src/modulos/*/rutas.js`. Resource names, JSON field names, error messages and the pagination envelope are Spanish and MUST match the local API.

## 1. Purpose

Expose the replicated data (PostgreSQL, applied from the receipt ledger) through a strictly read-only REST API that the cloud UI consumes, with the same read contract as the local API, role-based visibility and an explicit data-freshness indicator.

## 2. Resource catalogue (parity with local GET routes)

The cloud MUST expose the following GET resources, with the same paths, query parameters, JSON field names and shapes as the local API. Paths marked `*` have a local access rule of "any authenticated user (LECTOR included)".

| Group | GET paths |
|---|---|
| Collections with list/`paginado`/`:id` | `/api/proveedores`*, `/api/proyectos`*, `/api/empleados`*, `/api/compras`*, `/api/ordenes-compra`*, `/api/contratos`*, `/api/minutas`*, `/api/asignaciones`*, `/api/tipos-contrato`*, `/api/prestaciones`*, `/api/herramientas`*, and the inventory base resource(s) of `inventario/rutas.js`* |
| Entregas | `/api/entregas-epp` (+ `/filtradas`, `/paginado`, `/:id`), `/api/entregas-ropa` (+ `/paginado`, `/:id`) |
| Movements | inventory `.../:id/movimientos` (+ `/paginado`), movements base (+ `/paginado`) |
| Sub-resources | `/api/empleados/:id/equipamiento`, `/api/contratos/:id/prestaciones`, `/api/prestaciones/tipo/:tipoContratoId`, `/api/herramientas/:id/asignaciones`, `/api/compras/:id/devoluciones`, `/api/proyectos/:id/detalle`, `/api/proyectos/:id/gastos` |
| Other reads | `/api/devoluciones` (+ `/paginado`), `/api/ajustes`, `/api/categorias-gasto`, `/api/matriz-prestaciones`, `/api/parametros-legales` (+ `/:id`), `/api/historial-asignaciones`, `/api/minutas/recientes`, `/api/minutas/filtradas`, `/api/minutas/paginado`, `/api/minutas/resumen-inasistencias`, `/api/alertas/reposicion`, `/api/alertas/epp-vencimiento`, `/api/dashboard`, `/api/buscar`, ~~`/api/reportes/:nombre`~~ (AMENDED oleadas L20, L33: the four PDF reports are not served by the cloud API. Owner decision: "yo prefiero en el frontend, porque asi reducimos la superficie de ataque del back" — the web client renders them from the JSON routes the user is already authorized to read; the API keeps no PDF dependency and no raw-bytes output. They are listed in `EXCLUIDAS` of `src/modulos/consulta/catalogo.js`) |
| Admin-only reads | ~~`/api/auditoria` (+ `/fechas`, `/cambios`, `/verificar`)~~ (AMENDED oleadas L36: not served, see below), `/api/usuarios` |

Out of the catalogue (MUST NOT exist as data routes in the cloud): `/api/backup`, `/api/instalacion/*` (local installation flow), `/api/sistema/estado` (local system state; replaced by the freshness/sync status of section 7), and every `/archivos/*` route unless a later decision replicates files (see Assumptions).

AMENDED (oleadas L12): `/api/auditoria/exportar` (local GET) is also excluded: the admin-only reads are `/api/auditoria` plus `/fechas`, `/cambios` and `/verificar` only. `src/modulos/consulta/catalogo.js` lists 102 served GET routes and 8 excluded ones, each with its api-inventario `rutas.js` line.

AMENDED (oleadas L36): the four audit reads `/api/auditoria`, `/api/auditoria/fechas`, `/api/auditoria/cambios` and `/api/auditoria/verificar` are NOT served. The local `auditoria` table is a log and is not replicated (owner decision 2026-12-09, `docs/protocolo-sincronizacion.md` §2.7), so the cloud has no rows to read; they move to `EXCLUIDAS` with motivo "Auditoría local: es un log y no se replica (decisión del dueño, protocolo de sincronización §2.7)". The only admin-only catalogue read is `/api/usuarios` (plus the cloud-only `/api/respaldos/estado`). The catalogue now serves 94 GET routes and excludes 16 (after L20/L33 removed the 4 PDF reports). Every mention of `/api/auditoria*` below (R3, its scenario, assumptions) is superseded by this note.

Note: the catalogue is derived from `rutas.js` at spec time. Design/tasks MUST re-derive the exact list per `schemaVersion` from the local API source and treat the local route table as the parity reference.

## 3. Requirements

### R1. Read-only surface (no writes)
The API MUST reject every `POST`, `PUT`, `PATCH` and `DELETE` request on data resources. The rejection MUST use status 405 (or 404 if no route exists) and a body `{"mensaje": "..."}` in Spanish (AMENDED (oleadas L17): implemented as the router's uniform 401 for every unmapped method and path, the same answer as an unknown path, so no write method is distinguishable from a missing route; the scenarios below expect 401 instead of 405), MUST NOT reach any handler that mutates Postgres, and MUST NOT write to the ledger. The only non-GET requests the service MAY accept are those owned by other capabilities (push receive in `sincronizacion`, activation/login/logout/refresh in `activacion-dispositivos`); they are not data resources and are not defined here. The server MUST NOT start if a route in the data-resource namespace is declared with a non-read method.

Scenario: write rejected
- Given an activated device and a logged-in ADMIN
- When the client sends `DELETE /api/proveedores/5`
- Then the response is 405 with `{"mensaje": "..."}`, and no row or ledger entry changes

Scenario: write rejected for every method
- Given any authenticated session
- When the client sends POST, PUT, PATCH or DELETE to any catalogue path
- Then each request is rejected and the replicated data is byte-identical afterwards

Scenario: local-only business actions absent
- Given the local API has `POST /api/simulador-costo/calcular` (a POST that does not mutate)
- When the client calls it on the cloud
- Then it is rejected like any other non-GET data route

### R2. Access requires activated device and logged-in user
Every data route MUST require BOTH (a) a valid, non-revoked device credential (per `activacion-dispositivos`) AND (b) a valid user session (access token) issued on that device. A request failing (a) MUST NOT reach login or any data route; failing (b) MUST yield 401. A revoked device credential MUST invalidate access immediately. Users MUST come from the replicated users/niveles (per `activacion-dispositivos`); ROOT MUST NOT be able to log in or be authorized.

Scenario: unactivated device
- Given a browser without a device credential
- When it requests `GET /api/proveedores`
- Then the response is 401 (or 403) with `{"mensaje": "..."}` and no data

Scenario: activated device without login
- Given an activated device and no user session
- When it requests any data route
- Then the response is 401

Scenario: revoked device
- Given a logged-in user on a device whose credential is then revoked
- When the user requests a data route
- Then the response is rejected and no data is returned

Scenario: ROOT
- Given the ROOT user of the local installation
- When ROOT credentials are submitted
- Then no session is issued and no data route is reachable as ROOT

### R3. Role-based visibility
Roles are ADMIN, SUPERVISOR, USUARIO, LECTOR (ROOT excluded). The cloud MUST mirror the local GET permissions:
- "authenticated" GET routes: any of the four roles (LECTOR included).
- Admin-only GET routes (`/api/auditoria*`, `/api/usuarios`): ADMIN only; other roles get 403 `{"mensaje": "..."}`.
- Routes local-restricted to `ADMIN`+`ROOT` (`/api/backup`, `/api/sistema/estado`) are not exposed as data routes (section 2).
The role used for authorization MUST be the replicated `nivel` of the logged-in user. Changing a user's nivel or blocking the user (replicated from local) MUST revoke that user's cloud sessions.

Scenario: LECTOR reads
- Given a logged-in LECTOR
- When `GET /api/empleados/paginado` is requested
- Then the response is 200 with the pagination envelope

Scenario: non-admin on admin-only route
- Given a logged-in SUPERVISOR
- When `GET /api/auditoria` or `GET /api/usuarios` is requested
- Then the response is 403 with `{"mensaje": "..."}`

Scenario: role downgrade
- Given a session for a user later replicated as blocked or with another nivel
- When that session's token is next used
- Then it is rejected (401) and a new login is required

### R4. Pagination, filtering, ordering parity
Paginated resources MUST return `{contenido, pagina, tamano, total, totalPaginas}`. Query: `pagina` (default 0), `tamano` (default 50, max 100; auditoria default 30), `q`, `orden`, `dir`, plus per-field filters from a whitelist per resource identical to the local one. An unknown filter MUST yield 400 `{"mensaje": "Campo de filtro desconocido: <campo>"}`; a disallowed sort field MUST yield 400 `{"mensaje": "Campo de orden no permitido: <campo>"}`. `LIKE` filtering MUST escape `%` and `_` and be case-insensitive. Error bodies MUST be `{"mensaje": "..."}` in Spanish using the local messages verbatim; 500 errors MUST NOT expose traces and MUST include a `requestId`.

Scenario: default page
- Given 120 replicated proveedores
- When `GET /api/proveedores/paginado` is requested without params
- Then `pagina=0`, `tamano=50`, `total=120`, `totalPaginas=3`, and `contenido` has 50 items

Scenario: unknown filter
- When `GET /api/proveedores/paginado?foo=x`
- Then 400 with `Campo de filtro desconocido: foo`

Scenario: LIKE escaping
- Given a proveedor named `100%_oferta`
- When `q=100%_` is requested
- Then only literal matches are returned, case-insensitively

### R5. Money in integer cents, quantities as local
All monetary fields in responses MUST be integer cents exactly as the replicated rows (no float, no string, no rescaling in the cloud); quantities MUST keep the local milli-unit convention. The UI formats. Aggregates computed by the cloud (dashboard, reportes, resumen) MUST be computed from integer values and returned as integer cents.

Scenario: cents exposed
- Given a compra with `total` stored as 1250075 cents
- When it is fetched via `GET /api/compras/:id`
- Then `total` is the integer 1250075

### R6. JSON field parity
For every resource in section 2 the response JSON field names, nesting and null handling MUST equal the local response for the same `schemaVersion`. Input query parameters for each route MUST equal the local ones. Local-only fields that are signed URLs (`fotoUrl`, `firmaUrl`) are governed by the Assumptions below.

Scenario: same shape
- Given the same data replicated from a local installation
- When the same GET is issued locally and in the cloud
- Then the JSON bodies are equal except for the freshness metadata (R7) and signed-URL fields

### R7. Data freshness exposure
Every data response MUST carry the freshness of the replica so the UI can mark stale data: `ultimoSeqAplicado` (last applied ledger seq), `ultimaAplicacion` (UTC timestamp when it was applied) and `ultimoSeqConfirmado`/last received seq if different, per `sincronizacion`. These MUST be delivered without altering the body shape of local-parity resources (response headers `X-Replica-Seq` / `X-Replica-Fecha` or equivalent, chosen in design), AND a dedicated read-only `GET /api/replica/estado` MUST return the same values plus pending/gap information from `sincronizacion`. The values MUST be read consistently with the data in the same response (no newer seq reported than the data reflects). If the replica has never applied a batch, the values MUST be explicit null/absent and the UI MUST treat the replica as empty-or-unsynced. The staleness threshold is a product decision and the cloud SHALL NOT hard-code it in responses; it MUST expose the raw seq/time only.

Scenario: freshness headers
- Given the last applied seq is 4812 at 2026-05-01T03:00:00Z
- When any data GET succeeds
- Then the response carries seq 4812 and that timestamp

Scenario: no data yet
- Given a freshly activated installation with no applied batch
- When `GET /api/replica/estado` is requested
- Then it returns null seq/time, and data routes return empty pages

Scenario: consistent snapshot
- Given a batch is being applied concurrently
- When a GET is served
- Then the reported seq is not greater than the seq reflected in the returned rows

### R8. Not-found and stale references
Detail routes (`/:id`) for rows not present in the replica MUST return 404 `{"mensaje": "..."}` with the local message. Rows annulled locally (C4: `anulado_en/anulado_por/motivo_anulacion`) MUST be returned or hidden exactly as the local API does for the same route (local rule wins), and the annulment fields MUST be visible where local exposes them.

Scenario: missing row
- When `GET /api/proveedores/999999` and that id was never replicated
- Then 404 with `{"mensaje": "..."}`

### R9. Security of the read surface
The API MUST use CORS with exact configured origins and credentials, never `*`; MUST set security headers (Helmet CSP, `x-powered-by` off); MUST rate-limit by device/IP; MUST NOT log passwords, tokens or secrets; MUST NOT expose password hashes, `secretoRecuperacion` or credential material in any response (including `/api/usuarios`, which returns the local user response shape without hash). Request access logging SHOULD follow the local JSONL fields plus `requestId`.

Scenario: no hashes
- Given a logged-in ADMIN
- When `GET /api/usuarios` is requested
- Then no response field contains a password hash or token

## 4. Money visibility for LECTOR — PENDING

PENDING (product decision, proposal question 4): whether LECTOR may see prices/money. Locally LECTOR sees everything the other roles see on GET routes. Until decided, the spec baseline is local parity (LECTOR sees money). If the decision is "quantities only", the design MUST specify a response filter that removes or nulls the monetary fields (list of fields per resource, including aggregates and reportes) for LECTOR only, and R6 parity MUST then be reduced for that role. This open item MUST NOT block other requirements.

## 5. Assumptions (flagged for review)

1. Signed file URLs (`fotoUrl`, `firmaUrl`, `/archivos/*`): the proposal does not state that file bytes are replicated. Assumed NOT replicated in v1; those fields are returned null (or omitted consistently) and the UI shows no image. To be confirmed in design/`sincronizacion`.
2. Staleness threshold (proposal question 3) is not defined here; only raw freshness is exposed (R7).
3. User/password replication model (proposal question 1) is owned by `activacion-dispositivos`; this spec only requires the cloud use that source.
4. The catalogue is a spec-time snapshot of `rutas.js`; `reportes/:nombre` names and the exact inventory base path are resolved in design from the local source.
5. Local `/api/auth/me` and `/api/auth/csrf` equivalents are owned by `activacion-dispositivos`; the cloud has no CSRF need for writes because there are none, but cookie-bound requests MUST still follow the SameSite/origin rules of R9.

## Key Learnings

- The local GET surface is large (about 90 routes); nearly all are "any authenticated user, LECTOR included", only `/api/auditoria*` and `/api/usuarios` are ADMIN-only, and `/api/backup` and `/api/sistema/estado` are ADMIN/ROOT local-only and must not be mirrored.
- Freshness is best exposed out-of-band (headers plus a dedicated `/api/replica/estado`) so response bodies stay byte-compatible with the local contract.
- Signed file URLs are an unresolved gap: the proposal says nothing about replicating uploads, so v1 assumes no files.
- LECTOR money visibility is the only true product blocker in this capability; default is local parity.
