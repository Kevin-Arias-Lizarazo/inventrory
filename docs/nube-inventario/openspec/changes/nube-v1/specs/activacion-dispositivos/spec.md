# Spec: activacion-dispositivos

Change: `nube-v1` | Repos: nube (this change), api-inventario (client side, follow-up) | Type: new capability (full spec)

## Purpose

Knowing the cloud URL MUST NOT be enough to use anything. Every request is rejected unless it carries a valid
credential that was obtained through a single-use, out-of-band activation step. Two credential kinds exist:

- **Installation credential**: identifies one on-premise installation (the pushing side). Used by the sync client.
- **Device credential**: identifies one viewer device (browser). Required before the login screen is reachable.

User login (username + password) is a THIRD, later layer and is only reachable from an activated device.

Endpoint paths below are indicative; design MAY rename them. The observable behavior, status codes and messages are binding.
All errors use the shape `{"mensaje": "<Spanish text>"}`. Error codes map as in api-inventario: invalid 400, unauthenticated 401,
forbidden 403, not found 404, conflict 409, rate limited 429.

**Tramo 5 amendments.** The owner decisions recorded in `odd/tasks/nube-v1-tramo5-activacion.md` (Log L2-L9 and L16) amend
this spec. Superseded requirements keep their IDs with a `SUPERSEDED (tramo 5, Ln)` mark that names the replacement; new
behavior is in R13-R18. The implemented routes, bodies and messages are in `docs/contrato-acceso-v1.md`; the operator
procedures (first start, emergency commands) are in `docs/operacion-seguridad.md`.

## Definitions

- **Token de arranque** (`bootstrap token`): single-use secret that authorizes activating the installation.
- **Credencial de instalacion**: opaque secret, 256 bits, held by the on-premise installation.
- **Codigo de activacion**: single-use, short-lived code that authorizes activating ONE viewer device.
- **Credencial de dispositivo**: opaque secret, 256 bits, held by a viewer device in an HttpOnly cookie.
- **Administrador de la nube** (`cloud admin`): cloud-only ADMIN account, not replicated from the installation (R13).
- **Clave temporal**: generated password that must be replaced on the next login; it is both the onboarding and the recovery path (R15).
- **Consola**: the cloud process's own console output (stdout), separate from the JSON log; the only channel for the startup secrets (R14).
- **Compuerta de credencial** (`credential gate`): the first processing stage for every non-activation route.
- Opaque 256-bit value = 32 bytes from a CSPRNG, encoded for transport; the store keeps ONLY its SHA-256.

## Requirements

### R1. Bootstrap token (cloud first start)

1. While no installation is activated, on startup the service MUST generate a fresh bootstrap token from a CSPRNG, write it to
   `/data/bootstrap-token` with owner-only permissions (0600), and emit it once in the startup log (same pattern as api-inventario `token-instalacion.js`).
   Tramo 5 (L7, L12): "startup log" means the console output of R14, never the JSON log.
2. The service MUST keep only the SHA-256 of the token in memory/store and compare in constant time.
3. The token MUST be single-use: upon successful installation activation the file MUST be deleted and the hash discarded.
4. If the service restarts while still unactivated, it MUST issue a NEW token and invalidate the previous one.
5. If an installation is already activated, startup MUST NOT create a token or file.
6. The token MUST NOT appear in any response, audit event, or log after the startup emission.

#### Scenario: first start issues token
- GIVEN a fresh deployment with no activated installation
- WHEN the service starts
- THEN `/data/bootstrap-token` exists with mode 0600 and the startup log contains the token once

#### Scenario: restart rotates token
- GIVEN an unactivated service that issued token A
- WHEN the service restarts
- THEN token B replaces A AND activating with A returns 401 `{"mensaje":"Token de arranque invalido"}`

### R2. Installation activation

1. Route `POST /api/activacion/instalacion` MUST be reachable without credentials (it is an activation endpoint) and MUST be rate limited (R8).
2. It MUST accept the bootstrap token plus an installation label and, on success, return the installation credential ONCE in the response body.
   Tramo 5 (L2, L3, L16): the same transaction creates the cloud admin when none exists (R13) and the first console device code (R14);
   the admin's temporary password and that code are printed on the console only and MUST NOT appear in the response
   (owner: "Solo en la consola de la nube").
3. The store MUST keep only the SHA-256 of the credential, the label, creation time and state (`activa` | `revocada`). The plaintext MUST NOT be recoverable.
4. At most ONE installation MAY be active per cloud deployment in v1. A second activation attempt while one is `activa` MUST fail with 409 `{"mensaje":"La instalacion ya esta activada"}`.
5. Success MUST consume the bootstrap token (R1.3) and write an audit event (R9).
6. A missing, malformed, wrong or already-consumed token MUST return 401 `{"mensaje":"Token de arranque invalido"}` with an identical body and comparable timing for all failure causes (no oracle).

#### Scenario: successful installation activation
- GIVEN an unactivated service and the correct bootstrap token
- WHEN the client POSTs the token and a label
- THEN 201 returns an installation credential once (`{instalacionId, credencial}`), the token file is deleted, and the store holds only the credential hash

#### Scenario: replaying a consumed bootstrap token
- GIVEN the installation was activated with token T
- WHEN anyone POSTs T again
- THEN the response is 409 (installation exists) or 401 (token consumed) AND no new credential is issued

#### Scenario: wrong bootstrap token
- GIVEN an unactivated service
- WHEN a client POSTs a random token
- THEN 401 `{"mensaje":"Token de arranque invalido"}` AND the attempt counts toward lockout (R8)

### R3. Installation credential use and revocation

1. The sync client MUST present the installation credential on every push/status request (header form decided in design; MUST NOT be accepted in the query string).
2. The credential gate MUST validate by hashing the presented value and constant-time comparing against the stored hash with state `activa`.
3. The cloud MUST allow revoking the installation (cloud ADMIN or operator action, design decides the surface). Revocation MUST take effect on the very next request (no cache window).
   DECIDED (tramo 5, L6): "segun entendi revocar es para el servidor donde originalmente se instala el inventario, si es asi acepto esa directriz".
   The surface is a cloud ADMIN session over HTTP, `DELETE /api/instalacion` (CSRF, 204; 404 `No hay una instalacion activa`); the operator
   command `purga` (R18.1) also revokes it.
4. A revoked installation credential MUST be rejected with 401 `{"mensaje":"Credencial de instalacion invalida"}`; it MUST NOT be reactivatable. Re-activation requires a new bootstrap token issued by the operator (restart with the installation marked revoked MUST issue a new bootstrap token, R1).
5. Revoking the installation MUST NOT delete replicated data or the ledger.
6. Revoking the installation MUST NOT invalidate device credentials or viewer sessions: devices keep viewing already replicated data unless explicitly revoked (R7). The revoked installation can no longer push, and the UI MUST show sync as disconnected.
7. (tramo 5, L16) A new installation activated over existing cloud data from a previous installation MUST have its batches refused until
   the operator decides through a CLI command (owner: "Bloquear hasta que el operador decida por CLI"). The rule and the command belong
   to `sincronizacion` (tramo 6).
   AMENDED (oleadas L42-L43, unit D5; supersedes the D4 note of L40: the pending/approval state, the 409
   `Instalación pendiente de aprobación del operador`, `pendienteAprobacion` and `aceptar-instalacion` are removed by migration
   `0006_identificador_instalacion`). Owner: "debe poder llevar un identificador la instalacion ... ante una nueva instalacion que se
   intente conectar ... debe ser directamente bloqueada ... para hacer este cambio de instalacion debe habilitarlo el administrador, de
   momento por cli"; "No, se rechaza también la activación".
   a. `POST /api/activacion/instalacion` takes `{token, etiqueta, identificador}`. `identificador` (required, 8-128 characters of
      `[A-Za-z0-9._-]`) is the machine id the local server generates and keeps outside its database (not carried by its backups); it is
      stored in `seguridad.instalaciones.identificador`. A missing or malformed one is 400
      `{"mensaje":"identificador: debe tener de 8 a 128 caracteres: letras, dígitos, punto, guion o guion bajo"}` that never echoes the
      value and counts no attempt.
   b. With an installation recorded (the most recently created row, active or revoked), a bootstrap-token activation with another
      identificador MUST be refused with 409 `{"mensaje":"Cambio de instalación no habilitado"}`: no credential, nothing written, the
      attempt counts for the R8 activation limit and an aggregated failure event `instalacion.cambio-rechazado` is audited. The same
      identificador re-activates the SAME installation record (same `instalacionId`, new credential; the old one is invalid; chain,
      cursor and ledger untouched), also after a purge. The very first installation is unrestricted; a row recorded before migration 0006
      (no identificador) adopts the identificador of its next bootstrap activation.
   c. The operator command `habilitar-cambio-instalacion <identificador-antiguo> <identificador-nuevo>` (R18) checks that the old
      identificador is the recorded installation's, stores only the SHA-256 of a fresh single-use token (CSPRNG, 60 minutes) with the new
      identificador, invalidating any previous change token, audits `instalacion.cambio-habilitado` (canal `consola`, no token) and
      prints the token once.
   d. Activation with `{token: <change token>, etiqueta, identificador: <nuevo>}` MUST answer 201 `{instalacionId, credencial}` with the
      same `instalacionId`, whether or not the installation is active, rotating the credential and the identificador
      (`instalacion.cambiada`); the old machine's credential gets 401 `Credencial de instalacion invalida`. Chain, cursor, ledger,
      replica, users' cloud credentials, devices and sessions are kept (no device code nor admin password is issued). A used, expired,
      superseded or wrong-pair change token MUST get the same refusal as any unknown token (409 `La instalacion ya esta activada` while
      an installation is active, 401 `Token de arranque invalido` otherwise) and change nothing.
   e. No rewind (L43 (6)): the receipt checks the new machine's lotes against the cloud head (`sincronizacion` R4, R5).

#### Scenario: revoked installation credential
- GIVEN an active installation credential C
- WHEN the operator revokes the installation and the client then pushes with C
- THEN the push gets 401 `{"mensaje":"Credencial de instalacion invalida"}` and nothing is stored

### R4. Viewer-device activation codes (issuance)

1. A code MUST be issued only by an authenticated ADMIN, by either path: (a) cloud ADMIN session on an activated device, or
   (b) local ADMIN through the installation credential on the push channel (the code request travels in the push direction and the code is returned to the local ADMIN).
   Other roles MUST receive 403 `{"mensaje":"No tiene permiso para emitir codigos de activacion"}`. (Role scope is an open assumption: ADMIN only, see Open Decisions.)
   Path (b) is SUPERSEDED (tramo 5, L7): installation-channel issuance is dropped in v1. Codes are issued by any ADMIN session
   (replicated ADMIN or the cloud admin of R13) through `POST /api/codigos`, and the first one by the console (R14).
2. A code MUST be generated from a CSPRNG with at least 40 bits of entropy per attempt-space considering the rate limit (default: 10 characters from a 32-symbol unambiguous alphabet = 50 bits; design MAY choose longer). It MUST be displayed once to the issuer.
3. The store MUST keep only the SHA-256 of the code, issuer id, optional device label, creation time, expiry and state (`pendiente` | `usado` | `expirado` | `revocado`).
4. Default lifetime 15 minutes, configurable, with a hard upper bound of 60 minutes. Expiry MUST be evaluated against the server clock.
5. A code authorizes exactly ONE device activation. Issuing a code MUST write an audit event (R9).
6. An ADMIN MAY revoke a `pendiente` code; a revoked code behaves as invalid.
7. There MUST be a cap on simultaneous `pendiente` codes (default 20) to bound the guessing surface.

#### Scenario: non-ADMIN requests a code
- GIVEN a logged-in USUARIO on an activated device
- WHEN they request an activation code
- THEN 403 `{"mensaje":"No tiene permiso para emitir codigos de activacion"}` AND no code exists

#### Scenario: local ADMIN issues a code via the installation channel (SUPERSEDED, tramo 5, L7; see R4.1)
- GIVEN a valid installation credential and a request made on behalf of a local ADMIN
- WHEN the request is processed
- THEN a code valid for 15 minutes is returned once AND the audit event records the issuer and channel `instalacion`

### R5. Viewer-device activation (redeem)

1. Route `POST /api/activacion/dispositivo` MUST be reachable without credentials and MUST be rate limited (R8).
2. On a valid, unused, unexpired code the service MUST: mark the code `usado` atomically (compare-and-set, so concurrent redemptions of the same code yield exactly one success),
   generate a device credential, store only its SHA-256 with device label, user-agent summary and creation time, and set it in a cookie.
3. The cookie MUST be `HttpOnly`, `Secure` (except an explicit local-dev override), `SameSite=Strict`, `Path=/`, named `dispositivo_token`, with a bounded absolute lifetime (default 90 days, design MAY adjust) .
   The credential MUST NOT be returned in the response body or be readable by scripts.
4. Redemption failure for ANY reason (unknown, wrong, used, expired, revoked code) MUST return the identical 401 `{"mensaje":"Codigo de activacion invalido o vencido"}`; timing MUST NOT differ by cause.
5. A used code MUST never become valid again, including after restart.
6. The activation response carries no user data; it only confirms the device is activated.

#### Scenario: successful device activation
- GIVEN a pendiente code issued 5 minutes ago
- WHEN a browser POSTs it
- THEN 204 without a body, a `dispositivo_token` HttpOnly cookie is set, and the code state becomes `usado`

#### Scenario: replaying a used code
- GIVEN a code already redeemed by device A
- WHEN device B POSTs the same code
- THEN 401 `{"mensaje":"Codigo de activacion invalido o vencido"}` AND no second device credential exists

#### Scenario: expired code
- GIVEN a code issued 16 minutes ago with a 15-minute lifetime
- WHEN it is POSTed
- THEN 401 with the same message as any other invalid code AND its state is `expirado`

#### Scenario: concurrent redemption
- GIVEN one pendiente code
- WHEN two requests redeem it simultaneously
- THEN exactly one receives 204 and a credential, the other receives 401

#### Scenario: guessing codes
- GIVEN an attacker who knows the URL
- WHEN they submit many random codes
- THEN responses are all identical 401s until the rate limit triggers 429 (R8), and no valid code is confirmed

### R6. Credential gate (nothing works without activation)

1. The credential gate MUST run BEFORE routing to authentication/login, CSRF, validation and handlers for every route except the explicit activation allowlist.
2. The activation allowlist is exactly: `POST /api/activacion/instalacion`, `POST /api/activacion/dispositivo`, and the health probe (`GET /salud`, returning no data beyond liveness). Anything else is gated. New routes MUST default to gated (a route that does not declare its credential kind MUST prevent the server from starting).
3. Push/status routes MUST require a valid installation credential. Read/UI routes (including the login route, session refresh, static UI assets beyond the activation page) MUST require a valid device credential. A device credential MUST NOT authorize push routes and an installation credential MUST NOT authorize viewing routes.
4. Requests without a valid credential MUST receive 401 `{"mensaje":"Dispositivo no activado"}` (device routes) or `{"mensaje":"Credencial de instalacion invalida"}` (push routes), without revealing whether the route exists, and MUST NOT reach login attempt accounting or user lookup.
5. The only unauthenticated UI surface is the activation page (code entry) and its static assets; it MUST expose no business data, no user names and no list of users.
6. The gate MUST re-check credential state on every request (revocation is immediate).
7. `Authorization: Bearer` user access tokens (R10) are valid only IN ADDITION TO a valid device credential, never instead of it.

#### Scenario: URL knowledge only
- GIVEN a client with no credentials
- WHEN it requests `POST /api/auth/login`, `GET /api/proveedores`, `GET /api/cambios/suscripcion` or `POST /api/sync/lotes`
- THEN every request returns 401 and none reaches login or business logic (verified: no login attempt row is written)

#### Scenario: unknown routes do not leak
- GIVEN no credentials
- WHEN a client requests an unmapped path
- THEN the response is the same 401 as for a mapped gated path

#### Scenario: device credential cannot push
- GIVEN a valid device credential
- WHEN it is used on a push route
- THEN 401 `{"mensaje":"Credencial de instalacion invalida"}`

#### Scenario: undeclared route fails startup
- GIVEN a route registered without a declared credential kind
- WHEN the server starts
- THEN startup aborts with a configuration error

### R7. Revocation of devices

1. A cloud ADMIN MUST be able to list devices (label, created, last seen, state) and revoke any device. In v1 revocation is restricted to ADMIN (open decision 2).
   Tramo 5 (L8, L9): the operator can also revoke one device from the server console without HTTP (`revocar-dispositivo`, R18.3).
   Last seen (`ultimoUsoEn`) is updated at most once per hour per device (L7).
2. Revoking a device MUST, in the same transaction, set its state `revocada` and revoke every user session/refresh token tied to that device.
3. After revocation the next request carrying the device cookie MUST get 401 `{"mensaje":"Dispositivo no activado"}` and the response MUST clear the cookie (`Max-Age=0`).
4. A revoked device MUST NOT be reactivatable; a new code and a new credential are required.
5. Revoking the last device MUST be allowed; lockout is prevented because a local ADMIN can always issue a new code through the installation channel (R4.1b).
   The lockout argument is SUPERSEDED (tramo 5, L3, L7): R4.1b no longer exists. Revoking the last device stays allowed; recovery is a
   restart of the cloud service, which prints a new console device code while an installation is active and no device is (R14.3).
6. Revocation MUST write an audit event (R9).

#### Scenario: stolen device cookie after revocation
- GIVEN an attacker holds a copy of a device cookie and the ADMIN revokes that device
- WHEN the attacker replays the cookie
- THEN 401 `{"mensaje":"Dispositivo no activado"}`, no data is returned, and prior user sessions of that device are dead

#### Scenario: revoke device kills its sessions
- GIVEN a logged-in session on device D
- WHEN D is revoked
- THEN the session's next call (even with a valid access token) returns 401

### R8. Rate limiting and lockout of activation

1. Activation routes MUST be rate limited per source IP and globally. Defaults: per IP at most 5 failed redemptions per 15 minutes then 429 for 15 minutes; global at most 50 failed activation attempts per 15 minutes then 429 for all sources.
2. Counters MUST be persistent (survive restart) and MUST count FAILED attempts for both installation and device activation, separately per route.
3. Lockout responses MUST be 429 `{"mensaje":"Demasiados intentos. Espere unos minutos"}` with a `Retry-After` header and MUST NOT be distinguishable by whether the submitted value was valid (a valid code during lockout MUST also fail and MUST NOT be consumed).
4. Exceeding the global threshold MUST write a security audit event; the bootstrap token and pending codes remain valid (lockout MUST NOT invalidate them, to avoid a denial-of-service that burns codes).
5. Client IP is taken from the socket address unless an explicit trusted-proxy list is configured (same rule as api-inventario: `trust proxy` off by default).
6. Gated routes without credentials (R6.4) MUST ALSO be throttled per IP so that credential guessing against the gate is bounded.

#### Scenario: brute force locks out
- GIVEN an attacker from IP X
- WHEN X submits 6 wrong codes within 15 minutes
- THEN the 6th receives 429 with `Retry-After`

#### Scenario: valid code during lockout
- GIVEN IP X is locked out and holds a valid code
- WHEN X submits the valid code
- THEN 429 AND the code remains `pendiente`

#### Scenario: lockout survives restart
- GIVEN IP X is locked out
- WHEN the service restarts
- THEN X is still locked until the window ends

### R9. Audit of activation events

1. The cloud MUST record append-only audit events for: bootstrap token issued (no value), installation activated, installation revoked, code issued, code revoked, code redeemed, code expired (on first detection), device activated, device revoked, activation failure (aggregated per IP and reason class), lockout started, credential-gate rejection bursts (aggregated).
2. Each event MUST carry: timestamp, event type, actor (user id/username when known, else `anonimo`), source IP, request id, target (installation/device/code id, never the secret), channel (`nube` | `instalacion`), result.
   Tramo 5 (L10): the channel also takes `consola` (startup output and operator commands, R14 and R18).
3. Events MUST NOT contain tokens, codes, credentials, cookie values or their hashes.
4. Events MUST be hash-chained consistently with the `cadena-hashes` capability and be written in the same transaction as the state change (a state change without its event MUST NOT commit).
5. Failure events MUST be aggregated or rate-limited so an attacker cannot flood the audit store.

#### Scenario: activation is audited atomically
- GIVEN a successful device activation
- WHEN the transaction commits
- THEN exactly one `dispositivo.activado` event exists, referencing the device id and issuing code id, with no secret material

#### Scenario: audit write fails
- GIVEN the audit write fails
- WHEN a device activation is attempted
- THEN the activation is rolled back and no credential is issued

### R10. User login only on an activated device

1. `POST /api/auth/login` and session renewal MUST pass the credential gate (R6) first; only then is the user-level logic reached.
2. A user session MUST be bound to the device credential id it was created on; using that session from a different device (or without a device credential) MUST fail with 401.
3. ROOT MUST NOT log in (same as api-inventario). Roles that may log in: ADMIN, SUPERVISOR, USUARIO, LECTOR.
4. User login failures MUST follow api-inventario semantics (progressive per-user delay up to 30 s, per-IP temporary block) and use the message `Credenciales invalidas`, with a dummy-hash comparison for unknown users.
   The per-user delay and per-IP block are SUPERSEDED (tramo 5, L5) by the per-device lockout of R16. The uniform message
   `Credenciales invalidas` and the dummy-hash comparison stay.
5. Cloud sessions MUST follow api-inventario token rules: opaque 256-bit tokens, only SHA-256 stored, access 10 min (Bearer), refresh 12 h in an HttpOnly cookie rotated on renewal, reuse of a rotated refresh revokes the session.
   The 12 h refresh lifetime is SUPERSEDED (tramo 5, L5) by the 24 h absolute session of R17; the other token rules stay.
6. Changing a user's role, blocking or deactivating the user (replicated from the installation) MUST revoke that user's cloud sessions on the next applied batch.

#### Scenario: login without activation
- GIVEN a browser with no device cookie
- WHEN it submits valid user credentials to login
- THEN 401 `{"mensaje":"Dispositivo no activado"}` and no login attempt is recorded

#### Scenario: session stolen to another device
- GIVEN a valid access token created on device A
- WHEN it is used with device B's cookie
- THEN 401

#### Scenario: ROOT cannot log in
- GIVEN an activated device
- WHEN the ROOT username logs in with the correct password
- THEN the response is the same `Credenciales invalidas` as an unknown user

### R11. Users and roles source (DECIDED: Option B, separate cloud password; invite mechanism SUPERSEDED, tramo 5, L4)

Decided by the owner on 2026-12-05: cloud users have a password DIFFERENT from their local one, set through a locally issued one-time invite (Option B). Password hashes are NEVER replicated. Option A (replicated hashes) and third-party identity providers (Auth0) were evaluated and rejected.

Tramo 5 (L4): the separate cloud password and the no-replicated-hashes rule stay; the one-time invite is replaced by temporary
passwords issued by a cloud ADMIN (R15). Owner: "clave generada por automaticamente (se le da al admin al crear la invitacion) y al
siguiente login se le pide que cree una clave, tambien que este sea el metodo de recuperar contraseña".

**Common rules (R11.0):**
1. ROOT MUST NOT be replicated, may not exist in the cloud user store, and MUST NOT log in.
2. Cloud user records are replicated from the installation (read-only from the cloud; users are never created or edited in the cloud).
3. User role and state (`activo`, blocked) MUST be updated by applied batches and enforced (R10.6).
4. Password material MUST never appear in API responses, audit events, logs, ledger exports shown to users, or snapshots shown in the UI.

**Invite-based cloud password, no hashes replicated (R11.B).**
1. The sync stream MUST NOT carry `password_hash`; users are replicated with id, username, name, level, state only. A batch carrying `password_hash` MUST be rejected 400 (defense in depth against a misconfigured client).
2. A cloud password for a user is set through a one-time invite issued locally by an ADMIN (delivered over the installation channel, like device codes): single-use, 15-minute default, only its SHA-256 stored, rate limited as R8, audited as R9.
   SUPERSEDED (tramo 5, L4, L7) by R15: a cloud ADMIN issues a 24 h temporary password over HTTP; no installation channel.
3. The cloud stores its OWN password hash (bcrypt cost 12, passwords over 72 bytes UTF-8 rejected, length minimum configurable default 8). This is the only password write permitted in the cloud and it is isolated from replicated data.
4. A user without an accepted invite cannot log in in the cloud (`Credenciales invalidas`).
   SUPERSEDED (tramo 5, L4) in its wording: a replicated user without a cloud password (no temporary password issued) cannot log in
   (`Credenciales invalidas`); see R15.
5. Local password change does NOT change the cloud password; revoking or blocking the user locally revokes cloud sessions.

#### Scenario: local password is not accepted in the cloud
- GIVEN a SUPERVISOR who accepted an invite and set cloud password P2, with local password P1
- WHEN they log in in the cloud with P1
- THEN 401 `Credenciales invalidas`

#### Scenario: batch carrying password_hash
- GIVEN a push batch whose usuarios row includes `password_hash`
- WHEN it is validated
- THEN 400 and nothing is written to the ledger

#### Scenario (B): login before invite (SUPERSEDED in wording, tramo 5, L4: "no cloud password issued yet")
- GIVEN a replicated user with no accepted invite
- WHEN they log in on an activated device
- THEN 401 `Credenciales invalidas`

#### Scenario (B): replayed invite (SUPERSEDED, tramo 5, L4; see R15 scenarios)
- GIVEN an invite already used
- WHEN it is submitted again
- THEN 401 `{"mensaje":"Invitacion invalida o vencida"}`

#### Scenario (both): ROOT absent
- GIVEN any option
- WHEN a batch contains the ROOT user
- THEN the ROOT row is not stored in the cloud user store (or the batch is rejected per `sincronizacion`; design decides) and ROOT login never succeeds

### R12. Secret handling and cross-cutting rules

1. All secrets (bootstrap token, installation credential, codes, device credential, invites) MUST be compared via hash and constant-time comparison; plaintext is never persisted nor logged (except the single startup emission of the bootstrap token).
   Tramo 5: "invites" reads "temporary passwords" (bcrypt, R15); the console emissions of R14 (bootstrap token, cloud admin temporary
   password, first device code) are the only plaintext outputs, never in the JSON log.
2. Credentials MUST NOT be accepted in query strings or URLs; they MUST NOT be echoed in error messages.
3. Responses to credential-less requests MUST NOT vary in body, status or timing so as to reveal whether the credential format, existence, expiry, or revocation applied (except R3.4 / R6.4 messages that name only the credential kind).
4. CORS MUST allow only configured exact origins with credentials; writes with a foreign `Origin` MUST be rejected 403 (same as api-inventario).
5. Cloud-originating state-changing routes that remain (activation, code issuance/revocation, device revocation, invite redemption) are the ONLY non-read, non-push routes and MUST use CSRF double-submit protection except the credential-less activation routes (which are protected by single-use secrets and rate limits).
   Tramo 5: "invite redemption" reads `POST /api/auth/cambiar-clave` (CSRF token bound to the device); the session routes of R15-R17,
   temporary password issuance, installation revocation and alert acknowledgement are also CSRF-protected writes. Login and refresh are
   exempt as listed in `docs/contrato-acceso-v1.md` section 5.2.
6. Every credential or code table MUST support an operator-side emergency purge (revoke all devices and codes) via the installation/operator channel; effect is immediate.
   DECIDED (tramo 5, L8, L9): the operator channel is the server console, command `purga` (R18.1); no installation-channel purge.

#### Scenario: no secrets at rest
- GIVEN a database dump after activations
- WHEN inspected
- THEN no bootstrap token, installation credential, code, device credential or invite appears in plaintext

#### Scenario: foreign origin write
- GIVEN a device cookie and a request with a foreign `Origin` to a state-changing route
- WHEN processed
- THEN 403

### R13. Cloud administrator account (tramo 5, L2)

Owner: "me pareceria interesante que a este usuario que administre las invitaciones se le autocree la credencial y qiede en consola y se
cambie despues cuando ya se autentique mediante http"; choice "Cuenta propia de la nube (recomendado)".

1. The cloud MUST have its own ADMIN account, independent of replicated users and never replicated, created in the installation
   activation transaction (R2) only when no cloud admin exists. Its username is `ADMIN_NUBE_USUARIO` (default `admin.nube`).
2. It MUST receive a generated temporary password (CSPRNG, at least 80 bits, bcrypt-stored) printed on the console only (R14), valid
   `CLAVE_TEMPORAL_HORAS` (default 24), and MUST change it on its first login (R15.4-R15.6).
3. While it has not changed its temporary password, every restart MUST print a NEW temporary password (the previous one stops working).
4. Its sessions act with level ADMIN and are recognised by `usuario.id < 0`. On login its username is resolved before replicated users
   (a replicated user with the same username is shadowed).
5. Its creation and every console reissue MUST write an audit event (R9) without the password.

#### Scenario: activation creates the cloud admin
- GIVEN an unactivated cloud with no cloud admin
- WHEN the installation is activated
- THEN the console prints `admin.nube`, a temporary password and its expiry, AND the HTTP response carries neither

#### Scenario: restart before the first password change
- GIVEN a cloud admin that never changed its temporary password P1
- WHEN the service restarts
- THEN the console prints a new temporary password P2 AND a login with P1 answers 401 `Credenciales invalidas`

### R14. Console output at startup (tramo 5, L3, L7, L16)

Owner: "La consola también muestra un código (recomendado)"; "Solo en la consola de la nube".

1. The startup secrets (bootstrap token R1, cloud admin temporary password R13, first device code) MUST be written only to the console
   port, never to the JSON log and never to an HTTP response.
2. Installation activation (R2) MUST also issue a console device code (channel `consola`, 15 minutes, single use) and revoke older
   pending console codes, in the same transaction.
3. On every start, while an installation is active and no device is active, the service MUST issue and print a new console device
   code (older pending console codes revoked). While no installation is active it prints a new bootstrap token instead (R1.4); while
   one is active it prints none and removes a stale token file (R1.5).
4. Every console issuance MUST write an audit event (R9) without the secret.

#### Scenario: console code renewed on restart
- GIVEN an active installation, no active device and an expired console code
- WHEN the service restarts
- THEN the console prints a new 15-minute code AND the old pending console codes are `revocado`

### R15. Temporary passwords and forced change (tramo 5, L4)

Owner: "sea mediante el admin le crea una nueva que al siguiente login le pide cambiarla"; validity choice "24 horas (recomendado)".

1. An ADMIN session MUST be able to issue a temporary password for an active, non-ROOT replicated user
   (`POST /api/usuarios/:id/clave-temporal`, CSRF). It is shown once in the response (`Cache-Control: no-store`), stored only as bcrypt,
   and expires after `CLAVE_TEMPORAL_HORAS` (default 24, range 1-168). An unused expired one requires issuing another.
2. Issuing one MUST revoke the user's live cloud sessions and write an audit event (R9) without the password. Unknown or ROOT users get
   404 `{"mensaje":"Usuario no encontrado"}`; inactive users 409 `{"mensaje":"El usuario no esta activo"}`.
3. The same mechanism is the onboarding AND the recovery path: there is no self-service reset.
4. A login with a valid temporary password MUST answer 403 `{"mensaje":"Debe cambiar la clave temporal"}` and create NO session.
   A login with an expired temporary password answers 401 `Credenciales invalidas`.
5. `POST /api/auth/cambiar-clave` (device credential, CSRF token bound to the device) takes `{username, claveActual, claveNueva}`,
   checks the new password (at least `PASSWORD_MIN`, at most 72 bytes UTF-8, different from the current one), replaces the hash by
   compare-and-set, revokes the user's other sessions and then creates the session as login does.
6. A failed `cambiar-clave` counts toward the device lockout of R16 like a failed login.

#### Scenario: first login with a temporary password
- GIVEN a user with a valid temporary password T on an activated device
- WHEN they log in with T
- THEN 403 `{"mensaje":"Debe cambiar la clave temporal"}` and no session exists; after `cambiar-clave` with a new password, 200 with a session

#### Scenario: expired temporary password
- GIVEN a temporary password issued 25 hours ago and never used
- WHEN the user logs in with it
- THEN 401 `{"mensaje":"Credenciales invalidas"}`

### R16. Device login lockout and admin alert (tramo 5, L5, L7)

Owner: "10 errores seguidos del mismo, bloquea el dispositivo por 10 minutos y lanza advertencia al admin, recordemos que el dispositivo
debe tener un identificador unico, este se uso cada vez que se loguea".

1. Failed logins MUST be counted per device credential (any username). Ten consecutive failures lock login on that device for 10 minutes;
   a successful login resets the count.
2. The 10th failure and every attempt during the lockout MUST answer 429 `{"mensaje":"Demasiados intentos. Espere unos minutos"}` with
   `Retry-After`. During the lockout the password MUST NOT be evaluated and nothing more is counted.
3. Starting a lockout MUST write, in the same transaction, an alert row of type `login-bloqueado` that ADMIN can list
   (`GET /api/alertas`) and acknowledge (`POST /api/alertas/:id/vista`), plus an audit event (R9).

#### Scenario: ten failures lock the device
- GIVEN an activated device
- WHEN it submits 10 wrong passwords in a row
- THEN the 10th answers 429 with `Retry-After: 600`, an 11th with the right password also answers 429, AND ADMIN sees one `login-bloqueado` alert

### R17. Session lifetime (tramo 5, L5)

Owner: "la sesion dura maximo un dia".

1. A session MUST end 24 hours after its login (absolute), however often it is refreshed; afterwards a new login is required.
   The access token keeps its 10-minute lifetime and the refresh token keeps rotating (R10.5).

### R18. Operator emergency commands (tramo 5, L6, L8, L9)

Owner: "purga es por si se compromete el servidor ... ademas de esto un modo cuarentena donde el servidor no escucha peticiones de usuarios
de ningun tipo durante un dia para que expire, se activa por cli cuarentena y tambien purga"; "tambien tener para revocar un dispositivo
especifico ... la clave es que el usuario puede hacerlo de forma rapido al tenerlo preparado"; choice "Purga separada de la cuarentena".

Three independent console commands, run on the server (`node src/cli/<comando>.js`), never over HTTP. Exit codes: 0 done, 1 failed or
refused, 2 usage or configuration error. Each prints its help with `--ayuda` (stdout, exit 0).

1. `purga --confirmar`: in ONE transaction revokes the active installation, every device, every live session, every pending code and every
   unexpired temporary password, with one audit event (channel `consola`, counts only); then rotates the CSRF secret file in `DATA_DIR`.
   Replicated data, the ledger and permanent passwords MUST NOT change. Without `--confirmar` it changes nothing and exits 2.
2. `cuarentena`: for 24 hours every request except `GET /salud` MUST answer 503 `{"mensaje":"Servicio en cuarentena"}` with
   `Retry-After`, installation pushes included. The state lives in a marker file in `DATA_DIR`, outside the database, written before a
   best-effort audit event; an unreadable marker keeps the quarantine on (fail closed). `cuarentena levantar` lifts it early;
   `cuarentena estado` reports it.
3. `revocar-dispositivo <id>`: revokes one device and its live sessions in one audited transaction (same effect as R7.2).

#### Scenario: purge after a compromise
- GIVEN an active installation, two active devices with sessions and a pending code
- WHEN the operator runs `purga --confirmar`
- THEN the next request with any old installation credential, device cookie or access token gets 401, the pending code is `revocado`,
  and replicated data is unchanged

#### Scenario: quarantine
- GIVEN the operator ran `cuarentena`
- WHEN any client calls any route other than `GET /salud` within 24 hours
- THEN 503 `{"mensaje":"Servicio en cuarentena"}`, and `GET /salud` still answers

## Open Decisions (need user input)

| # | Decision | Default used here |
|---|----------|-------------------|
| 1 | Replicated users keep local passwords (Option A) or invite alternative (Option B) | DECIDED 2026-12-05: Option B (separate cloud password via invite); Auth0 rejected |
| 2 | Which roles may issue/revoke codes and revoke devices | ADMIN only |
| 3 | Device cookie lifetime (90 days assumed) and code length/alphabet | 90 days; 10 chars, 32-symbol |
| 4 | Revocation of the installation: operator surface (cloud ADMIN vs. console) | DECIDED tramo 5 (L6, L9): cloud ADMIN over HTTP; `purga` also revokes it |
| 5 | Whether more than one installation per cloud is ever needed | no, exactly one in v1 |

## Out of scope

- Push envelope, ledger and apply (`sincronizacion`), read endpoints and role views (`consulta`), snapshots (`respaldos`), hash core (`cadena-hashes`), the local-side sync client and local ADMIN UI to request codes (api-inventario follow-up).
- Multi-factor auth, device fingerprinting beyond a label and user-agent summary, IP allowlists.

## Key Learnings

- The ordering is the heart of the spec: the credential gate precedes login, CSRF and validation, so an unactivated device never reaches user accounting (no oracle, no lockout side effects on real users).
- Two distinct credential kinds (installation vs. device) that are not interchangeable keep a stolen browser cookie from pushing data and a stolen installation credential from viewing it.
- Lockout must not burn valid codes or tokens, otherwise rate limiting becomes a denial-of-service on activation; failure counters, not secret state, absorb the attack.
- Uniform failure responses (identical body and timing for unknown, used, expired, revoked) are needed because 15-minute codes with ~50 bits stay safe only while the attacker gets no signal.
- The users/roles decision only touches R11; R1-R10 and R12 hold unchanged under either option, so the pending decision does not block design of the rest.
- Revoking the installation deliberately leaves device credentials valid (viewing replicated data continues, sync shows disconnected); revoking a device kills its sessions. Different blast radii, stated explicitly.
