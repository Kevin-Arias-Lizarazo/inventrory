# Spec: cadena-hashes (change `nube-v1`)

Status: NEW capability. Repos: `nube-inventario` (this change) and `api-inventario` (follow-up change copies the same core).
Keywords MUST, MUST NOT, SHOULD, MAY follow RFC 2119. Code identifiers are Spanish; comments are English.

## 1. Purpose and scope

A storage-agnostic, dependency-free core that computes and verifies append-only hash chains. It is used by:

- the **sync chain** (cloud receipt ledger and the local outbox), canonicalized with RFC 8785 (JCS);
- the **legacy audit chain** of `api-inventario` (`auditoria` table), whose stored hashes MUST stay verifiable byte-for-byte.

Out of scope: persistence, transactions, HTTP, record field schemas, redaction, id/time generation, the `bitacora.js` refactor itself (follow-up change in `api-inventario`).

## 2. Definitions

- **Registro**: a plain JSON-data-model object representing one chain link. It carries `seq` (integer >= 1) and `hashPrevio` (string). Stored form additionally carries `hash`.
- **Registro sin hash**: a registro without the `hash` property; the only thing that is hashed.
- **Genesis hash** (`HASH_GENESIS`): the string of 64 characters `0` (`"0".repeat(64)`). It is the `hashPrevio` of the first link of every chain.
- **sha256 port**: `(texto: string) => string`. It MUST hash the UTF-8 encoding of `texto` and return 64 lowercase hex characters. It is injected; the core never imports a crypto library.
- **Canonicalization mode** (`modo`): one of exactly two literal names:
  - `'auditoria-legado'` (legacy mode)
  - `'jcs-rfc8785'` (JCS mode)
- **Reader port** (`LectorCadena`): `{ leerLote(despuesDeSeq: number, limite: number) => Registro[] | Promise<Registro[]> }`. It returns up to `limite` stored registros with `seq > despuesDeSeq`, ordered by `seq` ascending, empty when exhausted.

## 3. Requirements

### R1. Purity and portability

R1.1 The core MUST have zero runtime dependencies and MUST NOT import any library or `node:*` module. All I/O (hashing, reading records) enters through injected ports.
R1.2 The core MUST be plain ESM JavaScript with JSDoc and `// @ts-check` on every file, with no enums, so it type-checks under the sibling conventions.
R1.3 The core MUST be copied byte-identically into both repos (core files and the vector suite). Each repo MUST run the shared vector suite (R9) against its copy. A copy that fails any vector is non-conforming.
R1.4 The core MUST NOT reference any storage engine, table, column, or HTTP concept.

#### Scenario: no forbidden imports
- Given the core source files
- When their import statements are enumerated
- Then there are none (only relative imports inside the core are allowed)

### R2. Explicit canonicalization mode

R2.1 Every public function that canonicalizes or hashes (`canonico`, `calcularHash`, `verificarEslabon`, `verificarCadena`) MUST require a `modo` argument. There MUST be no default and no auto-detection from data.
R2.2 An unknown `modo` MUST fail with a `ErrorCadena` whose code is `modo-desconocido` and MUST NOT hash anything.
R2.3 The two modes MUST be exported as named constants (`MODO_AUDITORIA_LEGADO`, `MODO_JCS`) holding the literals above.
R2.4 The `modo` of a chain is a property of the chain, supplied by the caller (legacy audit chain: `'auditoria-legado'`; sync chain: `'jcs-rfc8785'`). It is not stored inside records.

#### Scenario: missing mode
- Given a call `calcularHash(registro, previo, sha256)` without `modo`
- When it executes
- Then it fails with `ErrorCadena` code `modo-desconocido` and no digest is produced

### R3. JCS mode (`jcs-rfc8785`) — sync chain

R3.1 `canonico(valor, 'jcs-rfc8785')` MUST produce exactly the output defined by RFC 8785: no insignificant whitespace; object members sorted by the UTF-16 code units of their names (a pure string sort, independent of JS property enumeration order); strings escaped per RFC 8785 section 3.2.2.2 (only `"`, `\`, and control characters U+0000-U+001F escaped, using `\b \t \n \f \r` short forms and lowercase `\u00xx` otherwise; all other characters, including `/`, U+007F, U+2028, U+2029 and non-BMP characters, emitted literally); numbers serialized per the ECMAScript `Number.prototype.toString` algorithm required by RFC 8785 section 3.2.2.3 (`-0` serializes as `0`).
R3.2 Integer-like keys (`"9"`, `"10"`, `"0"`) MUST be ordered like any other key, by UTF-16 code units (so `"10"` precedes `"9"`). An implementation MUST NOT rely on `Object` enumeration order, or on `JSON.stringify` of a rebuilt object, because JS places integer-like keys first in ascending numeric order.
R3.3 JCS mode MUST be strict. It MUST fail with `ErrorCadena` code `valor-no-canonico` for: `undefined` (as property value, array element, or root), functions, symbols, `bigint`, `NaN`, `+/-Infinity`, strings containing lone surrogates, and any non-plain object (e.g. `Date`, `Map`, class instances, objects with `toJSON`). Only `null`, boolean, finite number, string, array, and plain object are accepted. Silent coercion MUST NOT happen.
R3.4 `null` and an absent property MUST produce different canonical text (`{"a":null}` vs `{}`).
R3.5 The caller is responsible for ensuring record content is representable in JSON (e.g. money as integer cents, timestamps as ISO strings). Numbers beyond +/-(2^53-1) MAY be rejected by callers; the core only guarantees the double-precision semantics of RFC 8785.

#### Scenario: integer-like keys in JCS
- Given the value `{"b":1,"10":2,"9":3,"a":4}`
- When canonicalized in `jcs-rfc8785`
- Then the result is `{"10":2,"9":3,"a":4,"b":1}`

#### Scenario: UTF-16 ordering, not code point ordering
- Given an object with keys U+FF21, U+1F600 (surrogates D83D DE00) and U+00E9
- When canonicalized in `jcs-rfc8785`
- Then key order is U+00E9, U+1F600, U+FF21

#### Scenario: undefined rejected
- Given `{"a": undefined}`
- When canonicalized in `jcs-rfc8785`
- Then it fails with `valor-no-canonico` (it is never silently dropped)

### R4. Legacy mode (`auditoria-legado`) — existing audit chain

R4.1 `canonico(valor, 'auditoria-legado')` MUST be byte-for-byte identical to `jsonCanonico` of `api-inventario/api/src/nucleo/diff.js` as of repository commit `75fb653`: recursively rebuild each plain object with keys visited in default `Array.prototype.sort()` order and `undefined`-valued properties omitted, map arrays element-wise, then `JSON.stringify` the result.
R4.2 Consequently, legacy mode MUST reproduce the known non-JCS behaviors, because stored hashes depend on them: integer-like keys (canonical array-index strings) serialize first in ascending numeric order, followed by the remaining keys in sorted order; `undefined` array elements become `null`; `NaN` and `Infinity` become `null`; `-0` becomes `0`.
R4.3 Legacy mode MUST NOT be used for any new chain. Its sole purpose is verifying (and, until the follow-up migrates it, extending) the existing `auditoria` chain. This is documented in the core's JSDoc and in `modo` constant comments.
R4.4 The hash formula in legacy mode MUST remain `sha256(canonico(registroSinHash) + hashPrevio)` (R5), so existing rows verify unchanged.
R4.5 The core MUST NOT change the legacy canonical text for any input regardless of future JCS changes; the legacy vectors (R9) are frozen.

#### Scenario: integer-like keys in legacy mode differ from JCS
- Given the value `{"b":1,"10":2,"9":3,"a":4}`
- When canonicalized in `auditoria-legado`
- Then the result is `{"9":3,"10":2,"a":4,"b":1}`
- And it differs from the `jcs-rfc8785` result of the same value

#### Scenario: existing audit rows still verify
- Given rows exported unmodified from an `api-inventario` `auditoria` table (including rows whose `cambios` contain integer-like keys)
- When `verificarCadena` runs on them in `auditoria-legado`
- Then `valida` is `true` and every stored `hash` matches

#### Scenario: wrong mode is detected, not masked
- Given a chain whose integer-like keys make the two modes differ
- When it is verified with the other mode
- Then `valida` is `false` and `primerRoto` is the first affected `seq`

### R5. `calcularHash`

R5.1 Signature: `calcularHash(registroSinHash, hashPrevio, sha256, modo) => string`.
R5.2 Result: `sha256(canonico(registro, modo) + hashPrevio)` where `registro` is `registroSinHash` with `hashPrevio` set to the argument. Concatenation is of the canonical text and the 64-char hash string, with no separator.
R5.3 If `registroSinHash` already has a `hashPrevio` property that differs from the argument, it MUST fail with `ErrorCadena` code `hash-previo-inconsistente`. If it has a `hash` property, it MUST fail with `registro-con-hash` (the hash field is never part of its own input).
R5.4 `hashPrevio` MUST match `/^[0-9a-f]{64}$/`, else `hash-previo-invalido`.
R5.5 The function MUST validate the digest returned by the `sha256` port (64 lowercase hex chars) and fail with `sha256-invalido` otherwise.
R5.6 The function MUST be deterministic and side-effect free; it MUST NOT mutate its inputs.

#### Scenario: genesis link
- Given a registro with `seq` 1 and `hashPrevio` equal to `HASH_GENESIS`
- When `calcularHash` is called with `HASH_GENESIS`
- Then it returns the frozen digest recorded in the vector suite for that registro and mode

#### Scenario: field order is irrelevant
- Given two registros with the same members declared in different property order
- When hashed in either mode (with no integer-like keys involved)
- Then the digests are equal

### R6. `verificarEslabon`

R6.1 Signature: `verificarEslabon(registro, hashPrevioEsperado, sha256, modo) => { valido: boolean, motivo: null | 'hash-previo' | 'hash' }`.
R6.2 `registro` is the stored form (with `hash`). The link is valid only if `registro.hashPrevio === hashPrevioEsperado` AND `calcularHash(registroSinHash, hashPrevioEsperado, ...) === registro.hash`.
R6.3 The `hash-previo` mismatch MUST be reported before the `hash` mismatch when both apply.
R6.4 Verification MUST NOT throw for tampered data (return `valido: false`); it throws `ErrorCadena` only for programmer errors (unknown mode, missing hash port) or non-canonicalizable content in JCS mode, which MUST be reported as `valido: false, motivo: 'hash'`.

#### Scenario: tampered field
- Given a stored registro whose `motivo` was edited after hashing
- When `verificarEslabon` runs with the correct previous hash
- Then `valido` is `false` and `motivo` is `'hash'`

#### Scenario: forked link
- Given a stored registro whose `hashPrevio` is not the expected previous hash
- When `verificarEslabon` runs
- Then `valido` is `false` and `motivo` is `'hash-previo'`

### R7. `verificarCadena`

R7.1 Signature: `verificarCadena(lector, sha256, modo, opciones?) => Promise<ResultadoCadena>` with `opciones = { tamanoLote?: number (default 1000), desdeSeq?: number (default 0), hashInicial?: string (default HASH_GENESIS), contiguo?: boolean (default false) }` and `ResultadoCadena = { valida: boolean, total: number, primerRoto: number | null, ultimoHash: string, motivo: null | 'hash-previo' | 'hash' | 'seq-no-contiguo' | 'orden' }`.
R7.2 It MUST read through the reader port in batches of `tamanoLote`, advancing `despuesDeSeq` to the last `seq` of each batch, until an empty batch is returned. It MUST NOT assume a storage engine and MUST NOT load the whole chain in memory.
R7.3 It MUST verify each registro with `verificarEslabon`, chaining from `hashInicial` (genesis for a full verification; a trusted checkpoint hash plus `desdeSeq` for partial ones).
R7.4 On the first failing registro it MUST stop and return `valida: false`, `primerRoto: <seq of that registro>`, `total: <count of valid links before it>`, `ultimoHash: <hash of the last valid link, or hashInicial>`. This matches the existing `bitacora.js` result shape (`valida`, `total`, `primerRoto`, `ultimoHash`), plus `motivo`.
R7.5 On success it MUST return `valida: true`, `primerRoto: null`, `motivo: null`, `ultimoHash` of the final link (or `hashInicial` for an empty chain).
R7.6 If the reader returns `seq` values that are not strictly ascending, or a batch that includes `seq <= despuesDeSeq`, it MUST report `valida: false, motivo: 'orden'` at the offending `seq` (and never loop forever).
R7.7 When `contiguo` is `true`, the first registro MUST have `seq === desdeSeq + 1` and each next `seq` MUST be previous + 1; otherwise it reports `motivo: 'seq-no-contiguo'` at the offending `seq`. The sync chain callers SHOULD set `contiguo: true`; the legacy audit chain verifier keeps the default `false` (existing behavior).
R7.8 Reader failures (rejected promise/throw) MUST propagate unchanged and MUST NOT be reported as a broken chain.
R7.9 Two runs over the same data MUST give the same result.

#### Scenario: first broken link reported
- Given a chain of 2500 links where link `seq` 1730 has an altered field
- When `verificarCadena` runs with batches of 1000
- Then `valida` is `false`, `primerRoto` is `1730`, `total` is `1729`, `ultimoHash` is the hash of `seq` 1729, `motivo` is `'hash'`

#### Scenario: gap in the sync chain
- Given a sync chain missing `seq` 5 and `contiguo: true`
- When verified
- Then `valida` is `false`, `primerRoto` is `6`, `motivo` is `'seq-no-contiguo'`

#### Scenario: empty chain
- Given a reader returning an empty first batch
- When verified
- Then `valida` is `true`, `total` is `0`, `ultimoHash` is `HASH_GENESIS`

#### Scenario: misbehaving reader
- Given a reader that returns the same batch forever
- When verified
- Then the call ends with `valida: false, motivo: 'orden'` instead of looping

#### Scenario: storage failure
- Given a reader that rejects with an I/O error
- When verified
- Then the same error propagates and no `valida` value is returned

### R8. Errors

R8.1 The core MUST expose `ErrorCadena(codigo, mensaje)` with a stable machine `codigo` from the set used above (`modo-desconocido`, `valor-no-canonico`, `hash-previo-inconsistente`, `registro-con-hash`, `hash-previo-invalido`, `sha256-invalido`). It MUST NOT depend on the host app's `ErrorDominio`; host adapters map it.
R8.2 Error messages MUST NOT include record payload contents (records may hold sensitive data).

### R9. Shared fixed test-vector suite

R9.1 The suite is a single data file (`vectores.json`) plus a runner that depends only on the core, a SHA-256 implementation supplied by the host test, and the host's assertion facility. Both repos MUST include the identical `vectores.json` (byte-identical, verified by a recorded SHA-256 of the file in the core's version note).
R9.2 Each vector has: `id`, `modo`, `entrada` (JSON **text**, parsed by the runner with `JSON.parse` so integer-like keys and number literals are exercised as a host would receive them), and either `canonicoEsperado` (exact string) or `errorEsperado` (an `ErrorCadena` code). Chain vectors carry registros plus the frozen `hash` values.
R9.3 Expected canonical strings MUST be written literally in the file, never computed at test time. Expected digests MUST be generated once, cross-checked against an independent implementation (e.g. a second RFC 8785 library or the RFC's own examples for JCS, and the unmodified `api-inventario` code for legacy), then frozen. Frozen vectors MUST NOT be regenerated to make a failing copy pass.
R9.4 The suite MUST cover at least the following categories, each in JCS mode and, where behavior is defined, in legacy mode:

| Category | Minimum content | JCS expected | Legacy expected |
|---|---|---|---|
| Integer-like keys | `{"b":1,"10":2,"9":3,"a":4}`; `{"1":{"10":1,"2":2}}` | `{"10":2,"9":3,"a":4,"b":1}`; `{"1":{"10":1,"2":2}}` | `{"9":3,"10":2,"a":4,"b":1}`; `{"1":{"2":2,"10":1}}` |
| Key-order stability | same members, different property order | identical canonical text | identical canonical text |
| Unicode keys/values | keys U+FF21, U+1F600, U+00E9; value with `/`, U+007F, U+2028, `"\u0008"`, `"\u001f"`, accented text, emoji | keys ordered U+00E9, U+1F600, U+FF21; short escapes `\b`, lowercase `\u001f`; others literal | same as JCS for these (default sort is also UTF-16) |
| Nested arrays | `[[],[1,[2,{}]],null]`; arrays of objects with integer-like keys | order preserved | order preserved (objects inside follow legacy key rule) |
| Numbers | `1.0`, `-0`, `0.000001`, `1e-7`, `1e21`, `1E30`, `4.5`, `333333333.33333329`, `9007199254740993` | `1`, `0`, `0.000001`, `1e-7`, `1e+21`, `1e+30`, `4.5`, `333333333.3333333`, `9007199254740992` | same as JCS for finite values |
| null vs absent | `{"a":null}`, `{}`, `{"a":1,"b":null}` | `{"a":null}`, `{}`, `{"a":1,"b":null}` (distinct) | same |
| Empty containers | `{}`, `[]`, `{"a":{}}`, `{"a":[]}` | `{}`, `[]`, `{"a":{}}`, `{"a":[]}` | same |
| Rejections (host-constructed values) | `undefined` property, `undefined` array element, `NaN`, `Infinity`, lone surrogate string, `Date`, `bigint` | `errorEsperado: valor-no-canonico` | legacy-defined: property dropped; array element `null`; `NaN`/`Infinity` `null`; others as `JSON.stringify` does |
| Chain, JCS | 3-link sync chain from genesis, including a link with integer-like keys in its payload | frozen hashes; `verificarCadena` valid | n/a |
| Chain, legacy | at least 5 rows produced by the unmodified `bitacora.js` `registrar`, including `cambios` with integer-like keys, `null` motivo, and redacted fields | n/a | frozen stored hashes; `verificarCadena` valid |
| Tamper | one altered field; one forked `hashPrevio`; one removed link | `primerRoto` and `motivo` as specified | same |

R9.5 For vectors using values that JSON text cannot express (`undefined`, `NaN`, `Date`, `bigint`, lone surrogate), the runner MUST construct them from a named factory keyed by vector `id`, defined in the shared runner (same in both repos).
R9.6 A repo MUST NOT merge a change to its core copy unless the whole suite passes there, and any intentional change of vectors MUST be applied to both repos in lockstep.

#### Scenario: cross-repo equality
- Given the identical `vectores.json` and core copy in `nube-inventario` and `api-inventario`
- When each repo runs the suite with its own SHA-256 adapter
- Then every `canonicoEsperado` and every frozen `hash` matches in both repos (this is the success criterion "shared test vectors produce identical hashes in both repos")

#### Scenario: JCS conformance against the RFC
- Given the RFC 8785 appendix number-serialization samples included in the suite
- When canonicalized in `jcs-rfc8785`
- Then each output equals the RFC's published form

### R10. Non-goals and migration notes

R10.1 The core does not translate between modes. Moving the audit chain to JCS would require re-hashing history and is NOT part of this change; the legacy audit chain stays in `auditoria-legado` for its lifetime unless a separate change decides otherwise.
R10.2 A future record schema change that adds fields to registros MUST be hashed under the same `modo` rules; the core stays schema-agnostic.

## 4. Assumptions (flagged for review)

1. Sync records use the same formula `sha256(canonico(registroSinHash) + hashPrevio)` as the audit chain, differing only in canonicalization mode, so one `calcularHash` serves both.
2. JCS mode is strict (rejects `undefined`/`NaN`/non-plain objects) rather than lenient, because the sync chain is new and silent coercion would make cross-repo drift invisible. Legacy mode stays lenient because it must match history.
3. Strict `contiguo` is opt-in at the core level so the legacy verifier keeps its current behavior (no gap check); sync callers are expected to enable it.
4. The legacy reference is pinned to api-inventario commit `75fb653`; if `diff.js` changes before the follow-up, the legacy vectors still win.
5. `verificarCadena` is async-capable (reader may return a Promise) while the legacy sync `bitacora.js` call site can adapt with a synchronous reader wrapper; the follow-up change decides the adapter.

## Key Learnings

- `jsonCanonico` in `diff.js` is not JCS: rebuilding a sorted object makes the JS engine enumerate integer-like keys first in numeric order. The two modes therefore produce different bytes for the same data, which is why the mode must be explicit and never inferred.
- Legacy mode must replicate quirks (dropped `undefined`, `null` for `NaN`, array `undefined` to `null`) because stored hashes already depend on them, while JCS mode should reject the same inputs to stop drift.
- A verification with the wrong mode fails at the first row where the modes diverge, so a legacy-mode regression is detectable by the legacy chain vector.
- Expected hashes cannot be derived by the spec author without running code; they must be generated once during apply, cross-checked against an independent implementation, and frozen.
- The legacy chain does not check `seq` contiguity; the sync chain needs it (gap means 409 `{esperado}`), so contiguity is an explicit option rather than a silent behavior change.
