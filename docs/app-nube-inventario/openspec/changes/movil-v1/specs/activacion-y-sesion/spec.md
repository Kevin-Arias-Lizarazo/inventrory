# Spec: activacion-y-sesion

Cambio: `movil-v1` | Repositorio: `app-nube-inventario` | Tipo: capacidad nueva

Abreviaturas de fuentes: ver `design.md` («Fuentes y abreviaturas»). El contrato de la nube manda: rutas, mensajes y códigos de estado se citan tal cual y no se redefinen aquí. El transporte nativo de las credenciales está resuelto por la Decisión del dueño (2026-12-09) (`design.md`, D1), que cierra `M2` y `M3`: «como vamos a hacer nativo podemos manejar las cookies como nos plasca al fin y al cabo es un header que podemos agregar en la peticion». La nube no cambia. Plataforma: Android nativo con `minSdk 31` (`design.md`, D4 y D6); el cambio de clave temporal se hace en la app (D7, cierra `M7`).

### R0. Transporte nativo de credenciales

1. **R0.1** El móvil MUST leer las cabeceras `Set-Cookie` de las respuestas de activación, login y refresh, y enviar él mismo `Cookie: dispositivo_token=…` en cada petición a la nube; `refresh_token` solo en rutas bajo `/api/auth` (`disp.js`; `ses.js`; Decisión del dueño (2026-12-09)).
2. **R0.2** ~~En las escrituras de sesión (`POST /api/auth/login`, `/refresh`, `/logout` y `/cambiar-clave`, que la app ofrece por D7), el móvil MUST enviar la cookie `csrf` y copiar su valor en la cabecera `X-CSRF-Token` (`csrf.js`; Decisión del dueño (2026-12-09)).~~ **AMENDED (L3, 2026-12-16; rigen las tablas de `CAV1` §5.2):** en `POST /api/auth/logout` y `POST /api/auth/cambiar-clave` (que la app ofrece por D7) el móvil MUST enviar la cookie `csrf` y copiar su valor en la cabecera `X-CSRF-Token`; `POST /api/auth/login` y `POST /api/auth/refresh` no llevan `X-CSRF-Token` (CSRF «No» en `CAV1` §5.2). Las escrituras de administración de `CAV1` §5.3 sí lo llevan (`specs/administracion` R1–R3).
3. **R0.3** El móvil MUST NOT enviar cabecera `Origin`; así pasa el control de origen de la nube por diseño (`app.js`; Decisión del dueño (2026-12-09)).
4. **R0.4** Como `HttpOnly` ya no protege los tokens, `dispositivo_token` y `refresh_token` MUST guardarse solo cifrados con una clave de Android Keystore y MUST NOT guardarse en preferencias planas, archivos ni registros (`design.md`, «Almacenamiento seguro»; `ACT` R12.2; Decisión del dueño (2026-12-09)).

#### Escenario: cierre con CSRF de doble envío
- GIVEN un usuario autenticado con la cookie `csrf` vigente en memoria
- WHEN la app envía `POST /api/auth/logout`
- THEN la petición lleva `Cookie` con `dispositivo_token` y `csrf`, `X-CSRF-Token` con el mismo valor de `csrf` y ninguna cabecera `Origin` AND la nube responde 204

## Requisitos

### R1. Estado inicial y detección del dispositivo

1. **R1.1** Al abrir la aplicación, el móvil MUST determinar su estado con `GET /api/auth/csrf`: 200 → `dispositivo-activo`; 401 `Dispositivo no activado` → `sin-dispositivo` (`CAV1` §4).
2. **R1.2** En `sin-dispositivo`, la única pantalla disponible MUST ser «Activar este equipo». MUST NOT mostrar datos, nombres de usuario ni listas de usuarios (`ACT` R6.5).
3. **R1.3** El móvil MUST NOT intentar login ni consultas sin dispositivo activado (`ACT` R6.1, R10.1).

#### Escenario: primer arranque
- GIVEN una instalación nueva de la app sin credencial de dispositivo
- WHEN se abre la app
- THEN `GET /api/auth/csrf` responde 401 `Dispositivo no activado` AND la app muestra solo «Activar este equipo»

### R2. Activación del equipo

1. **R2.1** La activación MUST enviar `POST /api/activacion/dispositivo` con `{codigo, etiqueta?}` (`CAV1` §5.1; contenido de `etiqueta`: `M16`).
2. **R2.2** Ante éxito (204, `Set-Cookie: dispositivo_token`), el móvil MUST leer el valor del `Set-Cookie`, guardarlo solo en el almacén cifrado con Android Keystore (R0.4) y pasar a `dispositivo-activo` (`ACT` R5.2, R5.3; Decisión del dueño (2026-12-09)).
3. **R2.3** Ante 401 `Codigo de activacion invalido o vencido`, MUST mostrar ese mensaje sin distinguir causas e indicar que se pida un código nuevo al ADMIN (`ACT` R5.4; `CAV1` §6).
4. **R2.4** Ante 429, MUST mostrar `Demasiados intentos. Espere unos minutos` con cuenta regresiva según `Retry-After` y MUST NOT reenviar el código antes de que termine (`ACT` R8.3).
5. **R2.5** El código MUST NOT guardarse ni registrarse después del envío (`ACT` R12.1).

#### Escenario: activación correcta
- GIVEN un código pendiente emitido hace 5 minutos
- WHEN el usuario lo ingresa
- THEN la nube responde 204 con `Set-Cookie: dispositivo_token` AND la app guarda el valor cifrado con Android Keystore AND pasa al login

#### Escenario: código vencido o usado
- GIVEN un código ya usado o vencido
- WHEN el usuario lo ingresa
- THEN la app muestra `Codigo de activacion invalido o vencido` AND sigue en «Activar este equipo»

#### Escenario: bloqueo por intentos
- GIVEN 5 fallos desde la misma IP en 15 minutos
- WHEN el usuario envía otro código
- THEN la app muestra la cuenta regresiva de `Retry-After` AND no envía nada hasta que termine

### R3. Login

1. **R3.1** ~~El login MUST enviar `POST /api/auth/login` `{username, password}` con `Cookie: dispositivo_token=…` y `X-CSRF-Token` (R0.1, R0.2; `CAV1` §5.2; `ACT` R10.1).~~ **AMENDED (L3, 2026-12-16; rige la tabla de `CAV1` §5.2):** el login MUST enviar `POST /api/auth/login` `{username, password}` con `Cookie: dispositivo_token=…`, sin `X-CSRF-Token` (R0.1, R0.2; `CAV1` §5.2; `ACT` R10.1).
2. **R3.2** Ante 200 `SesionIniciada`, MUST conservar `accessToken` y `csrfToken` solo en memoria y el `refresh_token`, leído del `Set-Cookie`, en el almacén cifrado con Android Keystore (`CAV1` §2; R0.4; Decisión del dueño (2026-12-09)), y mostrar el `usuario.nivel` recibido.
3. **R3.3** Ante 401 `Credenciales invalidas`, MUST mostrar un mensaje genérico sin indicar qué campo falló (`ACT` R10.4; `CAV1` §6).
4. **R3.4** Ante 429, MUST mostrar la cuenta regresiva según `Retry-After` (bloqueo por dispositivo: 10 fallos → 10 min, `CAV1` §5.2).
5. **R3.5** Ante 403 `Debe cambiar la clave temporal`, MUST pasar a `cambio-clave` y mostrar la pantalla «Crear clave» (S3 en `vistas.md`) dentro de la app, sin derivar al cliente web (`CAV1` §4; D7). Para el cambio MUST obtener un token CSRF con `GET /api/auth/csrf` justo antes de `POST /api/auth/cambiar-clave` (`CAV1` §5.2).
6. **R3.6** La contraseña MUST NOT guardarse en ningún almacén (`ACT` R12).
7. **R3.7** Flujo de clave temporal confirmado por la Decisión del dueño (2026-12-09): «la invitacion crea una contrase aleatoria para el primer login que en cuanto entre solo tienes acceso a cambiar clave». En `cambio-clave`, el móvil MUST NOT ofrecer pantallas de consulta ni pedir datos; la única salida es cambiar la clave en la app (D7) o cerrar sesión (`CAV1` §3 paso 5, §4).

#### Escenario: login correcto de un LECTOR
- GIVEN un dispositivo activado
- WHEN un LECTOR ingresa usuario y clave correctos
- THEN la nube responde 200 `SesionIniciada` con `nivel: "LECTOR"` AND la app muestra la pantalla inicial de consulta

#### Escenario: ROOT no entra
- GIVEN un dispositivo activado
- WHEN se ingresa el usuario ROOT con su clave local
- THEN la app muestra el mismo mensaje genérico que para un usuario desconocido (`ACT` R10.3)

#### Escenario: clave temporal
- GIVEN un usuario con clave temporal vigente
- WHEN hace login
- THEN la nube responde 403 `Debe cambiar la clave temporal` AND la app pasa a `cambio-clave` y muestra «Crear clave» sin mostrar datos (D7)

#### Escenario: primer login con clave de invitación
- GIVEN un usuario invitado con la clave aleatoria generada por la invitación
- WHEN entra por primera vez
- THEN la nube responde 403 `Debe cambiar la clave temporal` AND la app solo ofrece cambiar la clave en «Crear clave» (D7) AND ninguna pantalla de consulta está disponible

### R4. Uso y renovación de la sesión

1. **R4.1** Toda consulta MUST llevar `Authorization: Bearer <accessToken>` además de `Cookie: dispositivo_token=…` (R0.1); el token nunca va en la URL (`ACT` R6.7, R12.2).
2. **R4.2** Ante 401 `No autorizado`, el móvil MUST hacer **un solo** `POST /api/auth/refresh` compartido por todas las peticiones en curso; si falla, pasar al login (`CAV1` §4).
3. **R4.3** ~~El refresco MUST enviar `Cookie` con `dispositivo_token`, `refresh_token` y `csrf`, y `X-CSRF-Token` (R0.1, R0.2).~~ **AMENDED (L3, 2026-12-16; rige la tabla de `CAV1` §5.2, nota «Refresco sin CSRF»):** el refresco MUST enviar `Cookie` con `dispositivo_token` y `refresh_token`, sin `X-CSRF-Token` (R0.1, R0.2). Tras un refresco correcto, MUST leer el nuevo `Set-Cookie`, reemplazar `accessToken`, `csrfToken` y `refresh_token` (este en el almacén cifrado con Android Keystore) por los nuevos y MUST NOT reutilizar el `refresh_token` anterior, porque la nube revoca la sesión ante reutilización (`ses.js`; `ACT` R10.5).
4. **R4.4** Al alcanzar `sesionExpiraEn` (24 h como máximo desde el login), MUST pedir login de nuevo (`CAV1` §5.2).

#### Escenario: acceso vencido
- GIVEN una sesión con el token de acceso vencido y el refresco vigente
- WHEN tres pantallas piden datos a la vez
- THEN se hace un único refresco AND las tres peticiones se repiten con el token nuevo

#### Escenario: refresco rechazado
- GIVEN una sesión revocada
- WHEN el refresco responde 401
- THEN la app borra los tokens de sesión AND muestra el login sin borrar la credencial de dispositivo

### R5. Cierre de sesión

1. **R5.1** «Cerrar sesión» MUST llamar a `POST /api/auth/logout` con Bearer, `Cookie` con `dispositivo_token` y `csrf`, y `X-CSRF-Token` con el valor de `csrf` (`CAV1` §5.2; R0.2; Decisión del dueño (2026-12-09)).
2. **R5.2** Aunque la petición falle, el móvil MUST borrar de su lado el token de acceso, el token CSRF, el `refresh_token` (también del almacén seguro) y la caché de datos, y conservar la credencial de dispositivo (`CAV1` §4).

#### Escenario: cierre normal
- GIVEN un usuario autenticado
- WHEN pulsa «Cerrar sesión»
- THEN la nube responde 204 AND la app vuelve al login con el dispositivo aún activado

### R6. Dispositivo revocado o vencido

1. **R6.1** Ante cualquier 401 `Dispositivo no activado`, en cualquier estado, MUST borrar la credencial de dispositivo y el `refresh_token` del almacén seguro, la sesión y la caché, y pasar a `sin-dispositivo` (`CAV1` §4; `ACT` R7.3).
2. **R6.2** La revocación es inmediata: el móvil MUST NOT mostrar datos recibidos después de ese 401 (`ACT` R6.6).

#### Escenario: revocación desde la web
- GIVEN un usuario consultando en el móvil
- WHEN un ADMIN revoca ese dispositivo y el móvil hace su siguiente petición
- THEN la nube responde 401 `Dispositivo no activado` AND la app muestra «Activar este equipo» sin datos

### R7. Cuarentena y fallas del servicio

1. **R7.1** Ante 503 `Servicio en cuarentena`, MUST mostrar un aviso de mantenimiento y MUST NOT reintentar en bucle (`CAV1` §4, §6; `app.js`).
2. **R7.2** Ante 500 o 503 con `requestId`, MUST mostrar un mensaje genérico con ese `requestId` (`CAV1` §6).

#### Escenario: cuarentena
- GIVEN la nube en cuarentena
- WHEN la app pide cualquier ruta
- THEN recibe 503 `Servicio en cuarentena` AND muestra el aviso sin reintentos automáticos
