# Spec: sincronizacion (change nube-v1)

Capability: push protocol between an `api-inventario` installation (client, follow-up change) and `nube-inventario` (cloud, this change). This spec defines the cloud-side observable contract. Hash computation, canonicalization and chain verification are defined in `cadena-hashes` and are only referenced here. Credential issuance and revocation are defined in `activacion-dispositivos`.

Conventions: error bodies are `{"mensaje": "<Spanish text>"}` (plus extra fields where stated). RFC 2119 keywords apply. JSON field names are in Spanish.

## Glossary

- **Installation**: one activated `api-inventario` instance, identified by its installation credential.
- **Evento**: one entry of the local `auditoria` chain: `seq`, `hashPrevio`, `hash` and the fields covered by the hash.
  AMENDED (oleadas L4, L36; protocolo P12): the local `auditoria` table is not replicated, so an evento is no longer an `auditoria` row. An evento is `{seq, hashPrevio, hash, cambios: [{tabla, op, clave, fila}]}` plus any extra keys (kept and covered by the hash), chained in mode `jcs-rfc8785`; the applier applies each evento in one Postgres transaction. Which local writes one evento groups is the client's choice.
- **Lote** (batch): an ordered, contiguous run of eventos pushed in one request.
- **Receipt ledger**: the cloud's hash-chained, append-only record of accepted eventos (source of truth).
- **Cursor**: the `seq` of the last evento applied to PostgreSQL for an installation.

## Requirements

### R1. Endpoints

- R1.1 The cloud MUST expose `POST /api/sincronizacion/lotes` to receive a lote.
- R1.2 The cloud MUST expose `GET /api/sincronizacion/estado` returning sync status for the calling installation.
- R1.3 These MUST be the only routes of this capability that accept data from an installation. The cloud MUST NOT expose any route that lets a caller modify replicated business data other than through `POST /api/sincronizacion/lotes`.
- R1.4 Every route of this capability MUST be declared with explicit access, input and output schemas; the server MUST NOT start if one is missing (sibling `ruta()` convention).

### R2. Authentication

- R2.1 Both endpoints MUST require `Authorization: Bearer <installation credential>`.
- R2.2 The cloud MUST resolve the installation solely from the credential (hash lookup per `activacion-dispositivos`); the request MUST NOT be able to name a different installation.
- R2.3 A missing, malformed, unknown, or revoked credential MUST yield `401 {"mensaje": "Credencial de instalación inválida"}` and MUST NOT persist or apply anything.
  - AMENDED (oleadas L5): the credential gate of tramo 4 answers this 401 for every route, and its text is kept as implemented: `{"mensaje": "Credencial de instalacion invalida"}` (no accents, `MENSAJE_INSTALACION_INVALIDA` in `src/plataforma/seguridad/dispositivos.js`). The api-inventario client MUST match on the status, not on the text.
- R2.4 A viewer-device credential or a user session MUST NOT be accepted on these endpoints (401).
- R2.5 Credential checks SHOULD be rate limited; exceeding the limit MUST yield `429 {"mensaje": "Demasiadas solicitudes. Intente más tarde"}`.
  - AMENDED (oleadas L5, L14): two limits exist. The gate throttling of failed credential checks (tramo 4) answers `429 {"mensaje": "Demasiados intentos. Espere unos minutos"}` with `Retry-After`. The per-installation limit of the sync routes (after authentication) answers the text of this requirement, `429 {"mensaje": "Demasiadas solicitudes. Intente más tarde"}` (provisional 600 requests per 60 s).

### R3. Lote envelope

- R3.1 The request body MUST be a JSON object:
  - `schemaVersion` (integer >= 1, required): version of the row/event schema used by every evento in the lote.
  - `eventos` (array, required, 1..N items, ordered by ascending `seq`).
- R3.2 Each evento MUST contain `seq` (integer >= 1), `hashPrevio` (string), `hash` (string), and the evento fields covered by the hash as defined in `cadena-hashes`, including `cambios` (list of row-level changes). Each row-level change MUST identify its table, its operation, and carry the row image(s) required by that `schemaVersion`.
- R3.3 Unknown keys at the envelope level MAY be dropped (same behavior as api-inventario Zod objects). Unknown keys inside a hashed evento MUST NOT be dropped before hash verification, so that hashes are verified over exactly the received content.
- R3.4 The maximum request size MUST be configurable (default 5 MB) and the maximum number of eventos per lote MUST be configurable (default 500). The cloud MUST document both in its configuration.
- R3.5 The client SHOULD split work into lotes within those limits; the cloud MUST NOT require the lote to be the full backlog.

### R4. Acceptance rules

A lote is accepted only if ALL of the following hold; otherwise NOTHING from the lote is persisted (all-or-nothing).

- R4.1 **Authentication**: R2 satisfied.
- R4.2 **Known schemaVersion**: `schemaVersion` is one the cloud supports.
- R4.3 **Shape**: the envelope and every evento and row-level change validate against the schema for that `schemaVersion` (types, required fields, no business-rule checks).
- R4.4 **Contiguity**: the first evento's `seq` equals the installation's expected next seq (last accepted seq + 1; 1 if none), and each following evento's `seq` is exactly the previous + 1.
- R4.5 **Chain**: the first evento's `hashPrevio` equals the `hash` of the last accepted evento of that installation (the genesis value defined in `cadena-hashes` if none), each following evento's `hashPrevio` equals the previous evento's `hash`, and each `hash` recomputed per `cadena-hashes` equals the received `hash`.
- R4.6 The cloud MUST NOT revalidate business rules (stock, prices, uniqueness, role permissions of the actor, referential meaning) and MUST NOT reconcile or reject on business conflicts. It records what the installation reports.
- R4.7 Order of checks SHOULD be: authentication, size, JSON/envelope shape, schemaVersion, contiguity, chain/hash, row shape. The first failing check determines the response.
  - AMENDED (oleadas L36): the replicated tables of `schemaVersion` 1 are exactly the 45 of `docs/protocolo-sincronizacion.md` §2.7 (`TABLAS_V1` in `src/plataforma/db/esquema/v1.js`). The local `auditoria` table is NOT replicated (owner decision 2026-12-09: "Es un log; no se replica"), like `intentos_login`. A cambio naming `auditoria` is a row-shape violation: 400 `{"mensaje": "eventos.<i>.cambios.<j>.tabla: tabla no replicada en schemaVersion 1"}` and nothing is persisted; if such a cambio ever reached the ledger, the applier stops with `TABLA_DESCONOCIDA`. Migration `0004_sin_auditoria_replicada` drops `replica.auditoria`. The cloud's own security audit chain (`seguridad.eventos`) is unaffected; the evento hash chain (R4.5, mode `jcs-rfc8785` of `cadena-hashes`) is the sync mechanism, not a replicated table.
  - AMENDED (oleadas L42-L43, unit D5; supersedes the D4 note of L40, whose pending/approval state, 409 `Instalación pendiente de aprobación del operador` and `aceptar-instalacion` command were removed by migration `0006_identificador_instalacion`): the receipt has no installation-approval check. The machine identity rule lives in activation (`activacion-dispositivos` R3.7): a bootstrap activation from another machine is refused, the same machine re-activates the same installation, and a machine change enabled by `habilitar-cambio-instalacion` moves the SAME installation record (same `instalacionId`, so the same chain, ledger and apply cursor) to the new machine with a new credential. No rewind (L43 (6)): lotes of the new machine are checked against the cloud head like any other; a chain that does not continue it gets the existing 409 with `esperado` (`Lote fuera de secuencia` / `Cadena divergente`) and nothing is stored.
  - AMENDED (oleadas L14): implemented order is gate (authentication) → size (413) → envelope shape → per-installation rate limit (429, R2.5) → eventos count → schemaVersion → per-installation mutex → contiguity → fork/chain (JCS) → row shape → ledger append → ack. Row shape is strict per replicated column (the primary key inside `fila` equals `clave`, no `fila` on `borrar`, booleans as `true`/`false`); a `password_hash` anywhere is a 400 shape violation; unknown keys inside eventos and cambios are kept.

### R5. Responses to POST /api/sincronizacion/lotes

| Situation | Status | Body |
|---|---|---|
| Accepted, new eventos recorded | 200 | `{"aceptadoHasta": <seq>, "hash": "<hash of last evento>", "duplicado": false}` |
| Whole lote already accepted (idempotent resend) | 200 | `{"aceptadoHasta": <seq>, "hash": "<hash>", "duplicado": true}` |
| Lote partially overlaps accepted history, overlap identical, tail new | 200 | `aceptadoHasta` = last seq of lote, `duplicado: false` |
| Gap (first `seq` > expected) | 409 | `{"mensaje": "Lote fuera de secuencia", "esperado": {"seq": <n>, "hashPrevio": "<hash>"}}` |
| Fork (seq in range but `hashPrevio`/`hash` differs from stored) | 409 | same shape, `mensaje` "Cadena divergente" |
| Broken hash or broken internal chain in the lote | 400 | `{"mensaje": "Hash de evento inválido"}` |
| Malformed JSON / envelope or row shape invalid | 400 | `{"mensaje": "<Spanish description of the first violation>"}` |
| Unknown or unsupported `schemaVersion` | 400 | `{"mensaje": "Versión de esquema no soportada"}` |
| Too many eventos | 400 | `{"mensaje": "El lote excede el máximo de eventos"}` |
| Body over size limit | 413 | `{"mensaje": "El lote excede el tamaño máximo"}` (AMENDED (oleadas L5): only on `POST /api/sincronizacion/lotes`; every other 413 of the service keeps `La petición excede el tamaño permitido`) |
| Internal seq gap inside the lote (seq not previous + 1) | 409 | AMENDED (oleadas L14): `{"mensaje": "Lote fuera de secuencia", "esperado": {...}}`, same shape as a gap |
| Unauthenticated / revoked | 401 | see R2.3 |
| Unexpected server error | 500 | `{"mensaje": "Error interno", "requestId": "<id>"}` without trace |

- R5.1 `esperado.seq` MUST be the installation's last accepted seq + 1 and `esperado.hashPrevio` MUST be the `hash` of the last accepted evento (or the genesis value). This lets the client rewind or resend from the correct point.
- R5.2 The 409 response MUST NOT reveal data of any other installation and MUST NOT include row contents.
- R5.3 Accepted `200` MUST be returned only after the eventos are durably recorded in the receipt ledger (see R6.1); it MUST NOT wait for Postgres apply to finish.

### R6. Receipt ledger and ordered apply

- R6.1 On acceptance, the cloud MUST append every evento of the lote, in order, to the receipt ledger in a single atomic operation. The ledger is the source of truth; Postgres is derived.
  - AMENDED (oleadas L4): the single atomic operation is ONE ledger document per accepted lote (Mongo runs standalone, without multi-document transactions): `{instalacionId, seq: last evento seq, hashPrevio: first evento hashPrevio, hash: last evento hash, schemaVersion, canonico, recibidoEn}`, where `canonico` is the JCS JSON array of the newly appended eventos exactly as received. An overlapping resend (S4) stores only the new tail. Readers parse `canonico` and skip eventos with seq <= their cursor.
  - AMENDED (oleadas L14): receipt and apply are serialized per installation by an in-process mutex. v1 assumes ONE cloud API instance; running several instances against the same ledger is not supported until the mutex moves to shared storage.
- R6.2 The ledger MUST preserve received eventos unmodified and MUST keep the per-installation hash chain verifiable with `verificarCadena` (`cadena-hashes`).
- R6.3 The cloud MUST apply ledger eventos to PostgreSQL strictly in `seq` order per installation, and MUST track a per-installation cursor of the last applied seq.
- R6.4 Applying one evento and advancing the cursor MUST be atomic in PostgreSQL (one transaction): either both occur or neither.
- R6.5 Apply MUST be idempotent: re-applying an evento with `seq` <= cursor MUST be a no-op; applying after a crash MUST resume from `cursor + 1`.
- R6.6 If apply of an evento fails, the cloud MUST stop the apply for that installation at the failing seq (cursor unchanged), MUST keep accepting new lotes into the ledger, MUST log the failure (no secrets) and expose it in sync status (R7), and MUST retry on a later trigger (periodic retry and on next accepted lote) until it succeeds. Eventos already accepted MUST NOT be rejected or removed because of an apply failure.
- R6.7 Apply MUST NOT revalidate business rules (R4.6). A row-level change that cannot be executed (for example violating a database constraint) is an apply failure under R6.6.
- R6.8 Rebuilding Postgres from scratch (empty tables, cursor 0) and replaying the ledger MUST reproduce identical data.
- R6.9 The cloud MUST NOT write to any replicated business table through any path other than ledger apply.
- R6.10 AMENDED (oleadas L15): ROOT user rows are never stored in the replica. An upsert that makes a `usuarios` row ROOT deletes that row instead (and revokes its cloud sessions); the receipt keeps the evento unchanged in the ledger. Apply failures record fixed codes only (`POSTGRES_CONSULTA`+SQLSTATE, `TABLA_DESCONOCIDA`, `COLUMNA_DESCONOCIDA`, `CLAVE_INVALIDA`, `CAMBIO_INVALIDO`, `LOTE_ILEGIBLE`, `CADENA_DESCONECTADA`), never row contents.

### R7. Sync status

- R7.1 `GET /api/sincronizacion/estado` MUST return, for the calling installation, `200` with:
  - `ultimoSeqConfirmado` (integer, last accepted/acknowledged seq; 0 if none),
  - `ultimaConfirmacion` (ISO-8601 UTC timestamp of the last accepted lote, or `null`),
  - `ultimoSeqAplicado` (the apply cursor),
  - `pendientesAplicar` (`ultimoSeqConfirmado - ultimoSeqAplicado`),
  - `ultimoErrorAplicacion` (`null` or `{"seq": n, "mensaje": "...", "fecha": "..."}`),
  - `versionEsquemaSoportada` (list of supported `schemaVersion` values).
  - AMENDED (oleadas L42-L43, unit D5): the D4 field `pendienteAprobacion` (oleadas L40) was removed; the body has exactly the six fields above.
- R7.2 The status MUST be computed from ledger and cursor state, not from live queries to the installation. "Pending upload" (eventos produced locally but not yet pushed) is known only to the client and is out of the cloud's knowledge; the client computes it as `localMaxSeq - ultimoSeqConfirmado`.
- R7.3 Authentication failures follow R2.
- R7.4 Authorized viewers (roles per `consulta`) MAY see the same status through the read-only API; that exposure is specified in `consulta`, and MUST NOT expose the installation credential or ledger contents.

### R8. Audit and observability

- R8.1 Each rejected lote MUST be logged with `requestId`, installation id, reason, and offending seq if any; logs MUST NOT contain credentials or row contents.
- R8.2 Credential revocation MUST take effect on the next request (no caching beyond a short configurable interval, default 0).

## Scenarios

### S1. First lote on a fresh installation
- Given an activated installation with no accepted eventos
- When it POSTs a lote with `schemaVersion` 1 and eventos seq 1..3, seq 1 `hashPrevio` equal to the genesis value, valid hashes and chain
- Then the response is 200 `{"aceptadoHasta": 3, "hash": <hash of seq 3>, "duplicado": false}`
- And the three eventos are in the ledger and applied to Postgres in order, cursor = 3.

### S2. Contiguous follow-up lote
- Given the last accepted seq is 3
- When a lote with seq 4..10 and `hashPrevio` of seq 4 equal to hash of seq 3 is posted
- Then 200 with `aceptadoHasta` 10 and status shows `ultimoSeqConfirmado` 10.

### S3. Duplicate (idempotent resend)
- Given eventos 1..10 are accepted, and the client lost the 200 response
- When it resends the identical lote seq 4..10
- Then 200 `{"aceptadoHasta": 10, "hash": <hash of seq 10>, "duplicado": true}`
- And the ledger and Postgres are unchanged.

### S4. Overlapping resend with new tail
- Given eventos 1..10 are accepted
- When the client posts seq 8..14, where 8..10 are identical to stored eventos
- Then 200 with `aceptadoHasta` 14, only 11..14 are appended, `duplicado` false.

### S5. Gap
- Given the last accepted seq is 10
- When a lote starting at seq 13 is posted
- Then 409 `{"mensaje": "Lote fuera de secuencia", "esperado": {"seq": 11, "hashPrevio": <hash of seq 10>}}`
- And nothing is persisted
- And after the client resends from seq 11 the lote is accepted (convergence).

### S6. Fork (diverging history)
- Given eventos 1..10 are accepted
- When a lote contains seq 9 with a `hash` different from the stored seq 9 (or seq 11 whose `hashPrevio` differs from the stored hash of seq 10)
- Then 409 with `mensaje` "Cadena divergente" and `esperado` `{"seq": 11, "hashPrevio": <hash of seq 10>}`
- And nothing is persisted and the stored chain is untouched.

### S7. Tampered or miscomputed hash
- Given a lote whose seq 5 has an altered field but the original `hash`
- When it is posted
- Then 400 `{"mensaje": "Hash de evento inválido"}` and nothing from the lote is persisted (including valid earlier eventos of the same lote).

### S8. Broken internal chain
- Given a lote where evento seq 6 `hashPrevio` does not equal the `hash` of seq 5 in the same lote
- When posted
- Then 400 `{"mensaje": "Hash de evento inválido"}`, nothing persisted.

### S9. Unknown schemaVersion
- Given the cloud supports schemaVersion 1 only
- When a lote with `schemaVersion` 2 is posted
- Then 400 `{"mensaje": "Versión de esquema no soportada"}`, nothing persisted, and `GET /estado` lists `versionEsquemaSoportada` [1].

### S10. Row shape invalid
- Given a lote whose evento has a row-level change missing a required field for that `schemaVersion`
- When posted
- Then 400 with a Spanish `mensaje` naming the first violation, nothing persisted.

### S11. No business revalidation
- Given an evento that records a stock movement making a quantity negative, or a duplicated product name
- When it is posted in a lote that is chain-valid and shape-valid
- Then it is accepted (200) and recorded as reported, unless the database cannot execute it (then S14).

### S12. Oversized batch
- Given the maximum body size is 5 MB and max eventos is 500
- When a body larger than 5 MB is posted
- Then 413 `{"mensaje": "El lote excede el tamaño máximo"}`
- And when a body within 5 MB but with 501 eventos is posted, 400 `{"mensaje": "El lote excede el máximo de eventos"}`.

### S13. Revoked or invalid credential
- Given an installation credential that has been revoked
- When the installation posts a lote or requests `/estado`
- Then 401 `{"mensaje": "Credencial de instalación inválida"}`, nothing persisted
- And the same response for a missing header, a random token, or a viewer-device credential.

### S14. Apply failure and recovery
- Given eventos 1..20 are in the ledger and evento 12 fails to apply (cursor 11)
- When `GET /estado` is called
- Then `ultimoSeqConfirmado` is 20, `ultimoSeqAplicado` is 11, `pendientesAplicar` is 9 and `ultimoErrorAplicacion.seq` is 12
- And a new lote seq 21..25 is still accepted with 200 and not applied until 12 succeeds
- And after the cause is fixed, retry applies 12..25 in order and the error clears.

### S15. Crash between ledger append and apply
- Given the process stops after a lote was durably appended but before apply finished (cursor 14, ledger up to 20)
- When the service restarts
- Then apply resumes from seq 15, re-applying nothing at or below the cursor, and final data is identical to an uninterrupted run.

### S16. Rebuild from ledger
- Given Postgres is emptied (cursor 0) and the ledger holds 1..N
- When replay runs
- Then Postgres data equals the data before emptying, and `verificarCadena` over the ledger passes.

### S17. Status for a new installation
- Given an activated installation that has pushed nothing
- When it calls `GET /api/sincronizacion/estado`
- Then 200 with `ultimoSeqConfirmado` 0, `ultimaConfirmacion` null, `ultimoSeqAplicado` 0, `pendientesAplicar` 0, `ultimoErrorAplicacion` null.

### S18. Write attempts from other callers
- Given a user session or viewer-device credential
- When it calls `POST /api/sincronizacion/lotes`
- Then 401 and nothing is persisted; and any non-sync route attempting to modify replicated business data is rejected per `consulta`.

## Assumptions and open points (spec level)

1. Endpoint paths (`/api/sincronizacion/lotes`, `/api/sincronizacion/estado`) and the `esperado` shape `{seq, hashPrevio}` are spec decisions; the proposal only fixed "409 `{esperado}`". The client follow-up must adopt them.
2. The exact evento field set, row-image layout per table, and genesis `hashPrevio` value are owned by `cadena-hashes` and the per-`schemaVersion` schemas derived in design.
3. Default limits (5 MB, 500 eventos) are placeholders to be confirmed in design.
4. Overlap handling (S4) is a convergence convenience; if design prefers strict "first seq must equal expected" (exact match only), S4 becomes a 409 and S3 stays valid for fully-duplicate lotes only.
5. Acceptable sync lag before the UI flags staleness (proposal question 3) is not defined here; status exposes `ultimaConfirmacion` so `consulta` can decide.
