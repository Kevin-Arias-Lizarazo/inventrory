# Diseño: movil-v1 — Cliente móvil nativo de solo consulta con administración acotada

> **AMENDED (dueño, 2026-12-16; S2; D8):** el título original era «Cliente móvil nativo de solo lectura». La app sigue siendo de solo lectura para los datos del negocio y suma la administración de la nube de `CAV1` §5.3 (solo `ADMIN`) y la lectura de notificaciones en primer plano (`specs/administracion`).

## Fuentes y abreviaturas

| Abreviatura | Fuente (en `nube-inventario/`) |
|---|---|
| `ACT` | `openspec/changes/nube-v1/specs/activacion-dispositivos/spec.md` |
| `CON` | `openspec/changes/nube-v1/specs/consulta/spec.md` |
| `NDES` | `openspec/changes/nube-v1/design.md` |
| `CAV1` | `docs/contrato-acceso-v1.md` (contrato de acceso vigente del tramo 5) |
| `NOT` | `docs/contratos/notificaciones.md` (contrato de notificaciones: canal en la aplicación, `GET /api/notificaciones` §5.3) |
| `PROT` | `docs/protocolo-sincronizacion.md` (sin confirmar en git; solo para semántica de frescura) |
| `disp.js`, `ses.js`, `csrf.js`, `app.js` | `src/plataforma/seguridad/{dispositivos,sesiones,csrf}.js`, `src/plataforma/http/app.js` |

Cuando `NDES` y `CAV1`/código no coinciden, se toma `CAV1` y el código como estado vigente y se anota la diferencia (ver «Diferencias detectadas en la nube»).

## Enfoque técnico

El móvil es un cliente HTTP de la nube con tres capas de acceso, en el mismo orden que exige la nube (`CAV1` §1; `NDES` «Request order»):

1. **Dispositivo activado** (credencial `dispositivo_token`).
2. **Sesión de usuario** (token de acceso Bearer de 10 min + `refresh_token` rotativo).
3. **Rol** (`ADMIN`, `SUPERVISOR`, `USUARIO`, `LECTOR`; ROOT nunca entra).

Todo lo demás es lectura `GET` sobre el catálogo de `CON` §2, salvo lo que la nube no recibe: auditoría ni intentos de login (ver «Decisiones del dueño», D3).

**AMENDED (dueño, 2026-12-16; S2; D8):** además de las escrituras de sesión, la app hace las escrituras de **administración de la nube** de `CAV1` §5.3 (códigos de activación, dispositivos y token de arranque), solo con rol `ADMIN`, con `X-CSRF-Token` y confirmación explícita; y lee las notificaciones en primer plano con `GET /api/notificaciones` (`NOT` §5.3). Sigue sin escribir datos del negocio.

## Opciones de arquitectura (decidido: D4 y D6)

Decisión vigente: Android nativo (D4) con Kotlin y las vistas clásicas de la plataforma (layouts XML), sin Jetpack Compose y con versión mínima Android 12, API 31 (D6). La tabla se conserva como historial de las opciones evaluadas antes de esas decisiones.

| # | Opción | Ventajas | Costos |
|---|---|---|---|
| A1 | Dos aplicaciones nativas (Kotlin/Android y Swift/iOS) | Acceso directo a Keystore/Keychain y a la pila HTTP de cada plataforma | Dos bases de código y dos juegos de pruebas |
| A2 | Una sola plataforma nativa primero (Android o iOS) | Menor costo inicial | Deja usuarios de la otra plataforma sin cliente |
| A3 | Núcleo compartido (por ejemplo Kotlin Multiplatform) con interfaz nativa por plataforma | Un solo cliente HTTP, una sola máquina de estados de sesión | Herramientas adicionales que aprobar |

Con cualquier opción, la estructura lógica es la misma:

```
interfaz (pantallas)  →  casos de consulta  →  cliente API (único)  →  almacén seguro de credenciales
                                              ↘  máquina de estados de sesión
                                              ↘  caché de lectura (si M4 lo permite)
```

- **Cliente API único**, como `src/api.js` del cliente web (`inventario-front-end-web/AGENTS.md`): agrega cabeceras, renueva la sesión ante 401 y traduce errores a mensajes en español. Ninguna pantalla hace peticiones por su cuenta.
- **Máquina de estados de sesión** con los estados de `CAV1` §4.

## Flujo de autenticación contra la nube

| Paso | Petición | Respuesta esperada | Fuente |
|---|---|---|---|
| 0. Detección | `GET /api/auth/csrf` | 200 → `dispositivo-activo`; 401 `Dispositivo no activado` → `sin-dispositivo` | `CAV1` §4, §5.2 |
| 1. Activación | `POST /api/activacion/dispositivo` `{codigo, etiqueta?}` | 204 + `Set-Cookie: dispositivo_token` (HttpOnly, Secure, SameSite=Strict, `Path=/`, 90 días); el cliente lee el `Set-Cookie` y guarda el valor en el almacén seguro | `CAV1` §5.1; `ACT` R5; `disp.js`; D1 |
| 2. Login | `POST /api/auth/login` `{username, password}` + `Cookie: dispositivo_token=…` ~~+ `X-CSRF-Token`~~ **AMENDED (L3, 2026-12-16; rige la tabla de `CAV1` §5.2):** sin `X-CSRF-Token` | 200 `SesionIniciada` + `Set-Cookie` de `refresh_token` (`Path=/api/auth`) y `csrf`, que el cliente lee | `CAV1` §5.2; `ses.js`; `csrf.js`; D1 |
| 2b. Clave temporal | 403 `Debe cambiar la clave temporal` → `GET /api/auth/csrf` → `POST /api/auth/cambiar-clave` | 200 `SesionIniciada` | `CAV1` §3 paso 5, §5.2; flujo confirmado en D2; la app ofrece S3 «Crear clave» (D7) |
| 3. Uso | `GET <recurso>` con `Authorization: Bearer <accessToken>` + `Cookie: dispositivo_token=…` | 200 | `CON` R2; `ACT` R6.7; D1 |
| 4. Renovación | 401 `No autorizado` → **un solo** `POST /api/auth/refresh` compartido, ~~con `Cookie: dispositivo_token=…; refresh_token=…; csrf=…` y `X-CSRF-Token`~~ **AMENDED (L3, 2026-12-16; rige la tabla de `CAV1` §5.2, nota «Refresco sin CSRF»):** con `Cookie: dispositivo_token=…; refresh_token=…`, sin `X-CSRF-Token` | 200 con par rotado (nuevo `Set-Cookie`); si falla, login | `CAV1` §4; `ses.js` (reutilizar un refresco revoca la sesión); D1 |
| 5. Cierre | `POST /api/auth/logout` con Bearer, cookies y `X-CSRF-Token` | 204, borra `refresh_token` | `CAV1` §5.2; `csrf.js`; D1 |
| — Revocación | Cualquier 401 `Dispositivo no activado` | Borrar todo el estado local → `sin-dispositivo` | `CAV1` §4; `ACT` R7.3 |

Límites de la sesión: acceso 10 min, sesión absoluta 24 h aunque se renueve (`CAV1` §5.2; `ses.js` `DURACION_REFRESCO_MS`).

## Consecuencias de ser un cliente nativo (resueltas por D1)

La nube fue pensada para un navegador. Decisión del dueño (2026-12-09) (D1): el cliente nativo maneja las cookies él mismo como cabeceras; la nube no cambia.

| Tema | Comportamiento de la nube | Resolución para el cliente nativo | Punto |
|---|---|---|---|
| Credencial de dispositivo | Solo se lee de la cookie `dispositivo_token` (`disp.js`, `dispositivoValido`); nunca va en el cuerpo (`ACT` R5.3) | El cliente lee el `Set-Cookie` de la activación, guarda el valor en el almacén seguro y envía `Cookie: dispositivo_token=…` en cada petición. `HttpOnly` deja de proteger el valor: la app lo ve, por eso vive solo en el almacén seguro, cifrado con Android Keystore | `M2` resuelto (D1) |
| `refresh_token` | Cookie con `Path=/api/auth` (`ses.js`) | El cliente lee el `Set-Cookie` de login y refresh, lo guarda en el almacén seguro y lo envía solo a rutas bajo `/api/auth`, respetando la ruta | `M2` resuelto (D1) |
| Atributo `Secure` | Las cookies exigen HTTPS (`CAV1` §2) | El móvil solo habla HTTPS con la nube, incluso en pruebas, salvo la excepción de desarrollo que decida la nube (URL y fijación de certificado: `M15`) | `M2` resuelto (D1) |
| SameSite=Strict | Pensado para contextos entre sitios del navegador | No aplica a un cliente nativo; no aporta ni quita protección. Sin acción | `M3` resuelto (D1) |
| CSRF doble envío | `logout` y `cambiar-clave` exigen cabecera `X-CSRF-Token` igual a la cookie `csrf` y firmada para dispositivo/sesión (`csrf.js`) | ~~El cliente lee el `Set-Cookie` de `csrf`, lo reenvía como cookie y copia su valor en `X-CSRF-Token` en las escrituras de sesión (`login`, `refresh`, `logout` y `cambiar-clave`, que la app ofrece por D7).~~ **AMENDED (L3, 2026-12-16; rigen las tablas de `CAV1` §5.2):** el cliente lee el `Set-Cookie` de `csrf`, lo reenvía como cookie y copia su valor en `X-CSRF-Token` en `logout` y `cambiar-clave` (que la app ofrece por D7); `login` y `refresh` no llevan `X-CSRF-Token`. **AMENDED (dueño, 2026-12-16; D8):** el mismo doble envío aplica a las escrituras de administración de `CAV1` §5.3 (`POST/DELETE /api/codigos`, `DELETE /api/dispositivos/:id`, `POST/DELETE /api/activacion/token`); si el `csrfToken` de sesión venció (12 h), la app lo renueva con `GET /api/auth/csrf` antes de escribir (`CAV1` §2, §5.2) | `M3` resuelto (D1) |
| CORS | Orígenes exactos de `CORS_ORIGENES` (`app.js`) | El cliente no envía cabecera `Origin`; por diseño pasa el control de origen de `app.js`, que solo rechaza cuando hay `Origin` ajeno | `M3` resuelto (D1) |
| Bloqueo por dispositivo | 10 logins fallidos seguidos desde el mismo dispositivo bloquean 10 min (`CAV1` §5.2) | Aplica igual; la app muestra la cuenta regresiva | — |

## Almacenamiento seguro de credenciales

| Dato | Dónde | Vida | Fuente |
|---|---|---|---|
| `dispositivo_token` | Almacén seguro de la plataforma, cifrado con Android Keystore, nunca en preferencias planas ni en un almacén de cookies sin cifrar. Obligatorio porque, sin `HttpOnly` efectivo, la app ve el valor | 90 días o hasta revocación | `CAV1` §2; D1 |
| `refresh_token` | Almacén seguro de la plataforma, cifrado con Android Keystore, por el mismo motivo | Hasta 24 h | `CAV1` §2, §5.2; D1 |
| `accessToken` | Solo en memoria | 10 min | `CAV1` §2 (mismo criterio que el cliente web) |
| `csrfToken` (valor de la cookie `csrf`) | Solo en memoria; se recupera con `GET /api/auth/csrf` al reabrir la app | 12 h | `CAV1` §2; `csrf.js`; D1 |
| Usuario y contraseña | Nunca se guardan | — | `ACT` R12 |

Reglas comunes: nada de credenciales en registros, capturas de pantalla de depuración ni URL (`ACT` R12.2). Las respuestas con tokens llegan con `Cache-Control: no-store` y la caché HTTP no las conserva (`CAV1` §5.2). Si se pide desbloqueo biométrico para abrir la app, es una decisión aparte (`M8`, ~~abierto~~ resuelto por S4 el 2026-12-16: sin PIN ni biometría). El código de activación emitido en A1 y el token de arranque de A3 tampoco se guardan ni se registran: viven solo en memoria mientras la pantalla está abierta y las respuestas que los traen llegan con `Cache-Control: no-store` (`CAV1` §2, §5.3; `specs/administracion` R1.6, R3.3).

## Política de caché y lectura sin conexión (decidido: C1 por S4; `M4` cerrado)

**AMENDED (dueño, 2026-12-16; S4 «Sí, todos»):** la política vigente es **C1, sin caché persistente**. Los datos viven solo en memoria mientras la app está abierta; al cerrarla, al cerrar sesión, al recibir 401 `Dispositivo no activado` o al cambiar de usuario se descartan. La tabla se conserva como historial de las opciones evaluadas.

| # | Opción | Qué ve el usuario sin red | Riesgo |
|---|---|---|---|
| **C1** (elegida) | Sin caché persistente: solo memoria mientras la app está abierta | Aviso «sin conexión», sin datos | Ninguno en reposo |
| ~~C2~~ (descartada) | Caché cifrada de las últimas pantallas vistas, con la antigüedad de la réplica guardada junto a cada respuesta | Datos marcados «guardados el …» y «réplica del …» | Datos en reposo en un teléfono que puede perderse; se borran al revocar o cerrar sesión |
| ~~C3~~ (descartada) | Copia sincronizada completa | Todo | Contradice el alcance de solo consulta en línea; no recomendada |

Con cualquier opción: la caché se vacía al cerrar sesión, al recibir 401 `Dispositivo no activado` y al cambiar de usuario. Nunca se muestra un dato de caché sin su antigüedad. Con C1 no hay caché que vaciar: el estado en memoria se descarta en esos mismos casos.

## Manejo de errores

Según el catálogo de `CAV1` §6 y los specs de la nube:

| Estado y mensaje | Acción del móvil | Fuente |
|---|---|---|
| 401 `Dispositivo no activado` | Borrar estado local y caché → «Activar este equipo» | `CAV1` §4, §6; `ACT` R6.4, R7.3 |
| 401 `No autorizado` | Un solo refresco compartido; si falla → login | `CAV1` §4; `ses.js` |
| 401 `Credenciales invalidas` | Mensaje genérico, sin decir qué campo falló | `CAV1` §6; `ACT` R10.4 |
| 401 `Codigo de activacion invalido o vencido` | Pedir un código nuevo al ADMIN | `ACT` R5.4 |
| 403 `Debe cambiar la clave temporal` | Pantalla S3 «Crear clave» con `POST /api/auth/cambiar-clave` (D7) | `CAV1` §5.2 |
| 403 `Acceso denegado` u otro 403 de rol | «Sin permiso»; la pantalla no se ofrece a ese rol | `CON` R3; `CAV1` §6 |
| 404 | «No encontrado» con el mensaje de la nube | `CON` R8 |
| 429 `Demasiados intentos. Espere unos minutos` | Cuenta regresiva con `Retry-After`; sin reintentos automáticos antes | `ACT` R8.3; `CAV1` §6 |
| 503 `Servicio en cuarentena` | Aviso de mantenimiento, sin reintentos en bucle | `CAV1` §4, §6; `app.js` |
| 500 / 503 con `requestId` | Mensaje genérico con el `requestId` para soporte | `CAV1` §5, §6; `CON` R4 |

Errores propios de administración (A1–A3) y notificaciones (N1): `specs/administracion` R1–R4 (`CAV1` §5.3; `NOT` §5.3).

## Diferencias detectadas en la nube

Sin decidir aquí; se informan al dueño de `nube-inventario`.

| # | Tema | Diferencia |
|---|---|---|
| D-1 | Vida de `dispositivo_token` | `NDES`: 180 días, cookie `dispositivo`. `ACT` R5.3 y `CAV1`: 90 días, cookie `dispositivo_token` (vigente en `disp.js`) |
| D-2 | Vida de la sesión | `ACT` R10.5: refresco de 12 h. `CAV1` y `ses.js`: 24 h absolutas |
| D-3 | Respuesta de activación | `ACT` R5 escenario: 200. `CAV1` §5.1: 204 sin cuerpo |
| D-4 | Estado de sincronización | `NDES`: `GET /api/sync/estado` para ADMIN/SUPERVISOR. `PROT` §2.6: `GET /api/sincronizacion/estado` con credencial de instalación, no de dispositivo |

## Decisiones del dueño

| # | Decisión | Palabras del dueño | Efecto |
|---|---|---|---|
| D1 | Decisión del dueño (2026-12-09): transporte nativo de cookies | «como vamos a hacer nativo podemos manejar las cookies como nos plasca al fin y al cabo es un header que podemos agregar en la peticion» | Resuelve `M2` y `M3`. El cliente envía `Cookie: dispositivo_token=…` (y `refresh_token`, `csrf` donde corresponda) él mismo; lee `Set-Cookie` de las respuestas de activación, login y refresh; copia el valor de la cookie `csrf` en `X-CSRF-Token` en las escrituras de sesión (AMENDED L3, 2026-12-16: solo `logout` y `cambiar-clave` y las escrituras de administración; `login` y `refresh` no llevan `X-CSRF-Token`, rigen las tablas de `CAV1` §5.2); no envía `Origin`, así que pasa el control de origen de la nube por diseño. Sin cambios en la nube. Consecuencia: los tokens ya no están protegidos por `HttpOnly` y deben vivir en el almacén seguro de la plataforma, cifrado con Android Keystore |
| D2 | Decisión del dueño (2026-12-09): clave temporal | «la invitacion crea una contrase aleatoria para el primer login que en cuanto entre solo tienes acceso a cambiar clave» | Confirma el flujo: la invitación genera una clave aleatoria para el primer login y, al entrar, lo único permitido es cambiar la clave (403 `Debe cambiar la clave temporal` en lo demás). La app ofrece la pantalla de cambio en la propia app (resuelto por D7) |
| D3 | Decisión del dueño (2026-12-09): alcance de datos | «se envian datos del inventario todo menos logs y claves» | La nube no tiene `auditoria` (historial de auditoría) ni `intentos_login`. El móvil no ofrece la pantalla de Auditoría ni llama a `/api/auditoria`; queda fuera de alcance |
| D4 | Decisión del dueño (2026-12-10): plataforma, nombre y peso | «debe ser nativo para android, debe poder funcionar en mui llamar app-nube-inventario, debe ser super ligera pero bien trabajada» | Resuelve la plataforma de `M1`: Android nativo (el lenguaje y el kit de interfaz quedaron resueltos por D6). Debe funcionar en MIUI (Xiaomi): no depender de trabajo en segundo plano ni de arranque automático, que MIUI restringe; toda consulta ocurre con la app en primer plano. Nombre de la app: `app-nube-inventario`. Requisito de calidad: tamaño mínimo y pocas dependencias, sin sacrificar acabado visual ni manejo de estados y errores |
| D5 | Decisión del dueño (2026-12-10): diseño aprobado | «luz verde para este diseño» | Aprueba la propuesta de pantallas de [`design/`](../../../design/README.md) (22 marcos de OpenPencil, capturas en `design/capturas/`, reconstruible con `design/fuentes/`) como referencia visual de la v1, sin aplicar `finalize_design` de OpenPencil (sus reparaciones con criterio iOS rompen el diseño Android) |
| D6 | Decisión del dueño (2026-12-10): kit de interfaz y versión mínima | «lo mas vanila posible, pero debe tener retrocompatibilidad, con androd 12» | Resuelve `M1`: Kotlin con las vistas clásicas de la plataforma (layouts XML), sin Jetpack Compose y con el mínimo de bibliotecas; Android 12 (API 31) como versión mínima soportada |
| D7 | Decisión del dueño (2026-12-10): cambio de clave temporal en la app | Elige «Sí, en la app» | Resuelve `M7`: la app ofrece la pantalla S3 «Crear clave» con `POST /api/auth/cambiar-clave`; no deriva al cliente web |
| D8 | Decisión del dueño (2026-12-16): administración en la app | «Códigos y dispositivos» y «Token de arranque» (S2 en `odd/tasks/app-nube-v1.md`) | Habilita en la app, **solo con rol `ADMIN`**, tres pantallas sobre `CAV1` §5.3: **A1 Códigos de activación** (`GET/POST /api/codigos`, `DELETE /api/codigos/:id`), **A2 Dispositivos** (`GET /api/dispositivos`, `DELETE /api/dispositivos/:id`) y **A3 Token de arranque** (`GET/POST/DELETE /api/activacion/token`), con `X-CSRF-Token` en las escrituras y confirmación explícita antes de revocar o rotar (`specs/administracion` R1–R3; `vistas.md` A1–A3). El gating es `usuario.nivel == ADMIN`, tomado del login, del refresco o de `GET /api/auth/yo` (`consulta` R2.2, R2.4). Quedan **fuera de la app**: claves temporales (`POST /api/usuarios/:id/clave-temporal`), alertas (`GET /api/alertas`, `POST /api/alertas/:id/vista`) y la activación de la instalación (`POST /api/activacion/instalacion`, `DELETE /api/instalacion`), que sigue en el portal local (`CAV1` §3). Las escrituras de administración no son datos del negocio: la regla 5 de `reglas.md` se enmienda en consecuencia. En la misma decisión entran las **notificaciones en primer plano** (N1; `NOT` §5.3) |

**Otras decisiones del dueño (2026-12-16), registradas en `odd/tasks/app-nube-v1.md`:** S1: la app es requisito de esta versión y en ella va la interfaz de la nube. S3: bibliotecas «Solo tests»: se aprueban **JUnit** y **androidx.test/Espresso**, solo para pruebas, y el cliente HTTP sigue con `HttpURLConnection` de la plataforma, **sin OkHttp** (regla 9 de `reglas.md`). S4: valores por defecto «Sí, todos»: sin caché persistente (C1, cierra `M4`), sin PIN ni biometría (cierra `M8`), datos viejos a las 24 h (cierra `M9`), etiqueta del dispositivo = modelo del teléfono (cierra `M16`) y todas las pantallas del diseño aprobado (cierra `M11`). S5: distribución «APK firmada interna»: keystore de release custodiado por el dueño, nunca en el repositorio (cierra `M14`).

## Puntos abiertos

| # | Punto | Por qué está abierto | Bloquea |
|---|---|---|---|
| ~~M1~~ | ~~Lenguaje y kit de interfaz en Android~~ | Resuelto por D6 | — |
| M2 | ~~**Transporte de credenciales para clientes nativos**~~ **Resuelto** por Decisión del dueño (2026-12-09) (D1): cookies enviadas como cabecera `Cookie` por el propio cliente, valores en el almacén seguro cifrado con Android Keystore, sin cambios en la nube | Antes: `disp.js` y `ses.js` leen solo cookies; `HttpOnly` y `SameSite` no tienen sentido en una app nativa | — |
| M3 | ~~**CSRF y origen para nativos**~~ **Resuelto** por Decisión del dueño (2026-12-09) (D1): el cliente copia la cookie `csrf` en `X-CSRF-Token` en las escrituras de sesión (AMENDED L3, 2026-12-16: `logout` y `cambiar-clave`, más las escrituras de administración; `login` y `refresh` no llevan `X-CSRF-Token`, rigen las tablas de `CAV1` §5.2) y no envía `Origin` | Antes: `csrf.js` lo exige sin distinguir cliente; CORS no aplica a nativos | — |
| M4 | ~~**Caché y lectura sin conexión:** C1, C2 o C3~~ **Resuelto** por Decisión del dueño (2026-12-16) (S4 «Sí, todos»): **C1, sin caché persistente**; los datos viven solo en memoria mientras la app está abierta | Antes: sin fuente en la nube; afectaba datos en reposo | — |
| M5 | ~~**Notificaciones push** (por ejemplo, réplica desactualizada)~~ **Obsoleto** (2026-12-16): el contrato `NOT` §5 define el canal **en la aplicación** con `GET /api/notificaciones`, que consume la pantalla N1 (`specs/administracion` R4) en primer plano. Las notificaciones del sistema y el push siguen fuera de v1 (D4: MIUI) | Antes: sin fuente en la nube; el cliente web usa SSE (`/api/cambios/suscripcion`, citado en `ACT` R6), sin contrato para móviles | Ninguno |
| M6 | ~~**Frescura de la réplica:** la nube aún no implementa las cabeceras ni `GET /api/replica/estado` de `CON` R7~~ **Obsoleto** (2026-12-16): la nube ya implementa `CON` R7 (`frescura.js`: cabeceras `X-Replica-Seq` y `X-Replica-Fecha` y `GET /api/replica/estado`); la frescura del móvil se rige por `specs/frescura-de-datos` (R1–R4). `GET /api/sincronizacion/estado` sigue exigiendo credencial de instalación (D-4) | Antes: sin esa entrega el móvil no podía mostrar la antigüedad | — |
| ~~M7~~ | ~~Cambio de clave temporal en el móvil~~ | Resuelto por D7 | — |
| M8 | ~~**Bloqueo local de la app** (PIN o biometría) al volver del segundo plano~~ **Resuelto** por Decisión del dueño (2026-12-16) (S4 «Sí, todos»): **sin PIN** ni biometría; el bloqueo local no se implementa en v1 | Antes: sin fuente; mitigaba el robo del teléfono (lo cubren el almacén seguro, la sesión de 24 h y la revocación del dispositivo) | — |
| M9 | ~~**Umbral de «desactualizado»:** la nube expone solo valores crudos (`CON` R7) y el umbral es decisión de producto~~ **Resuelto** por Decisión del dueño (2026-12-16) (S4): **24 h** por defecto, configuración del cliente (`specs/frescura-de-datos` R3; coincide con `umbralObsoleto` de la nube, `STALE_UMBRAL_HORAS`, `src/config/index.js:93`) | Antes: sin valor definido | — |
| M10 | **Dinero para LECTOR:** pendiente en la nube (`CON` §4); la base es paridad local (LECTOR ve dinero) | Decisión de producto | Ninguno (el móvil muestra lo que la nube envía) |
| M11 | ~~**Pantallas en v1:** qué subconjunto del catálogo de `CON` §2 entra en la primera versión y con qué navegación~~ **Resuelto** por Decisión del dueño (2026-12-16) (S4 «Sí, todos»): **todas las pantallas del diseño aprobado**, es decir las marcadas «Sí» en `vistas.md` (S1–S5, V1–V6, V9, V10, V14, V16, V18, V19, V20, V23, V25) más las nuevas de administración (A1–A3) y notificaciones (N1), pendientes de diseño visual. Las marcadas «No» (V7, V8, V11–V13, V15, V17, V21, V22, V24, V26) quedan fuera de v1 | Antes: el catálogo tiene unas 90 rutas y no había requisito de producto sobre el subconjunto | — |
| M12 | **Lector de códigos QR** (paridad con `/inventario/codigos/escaneo` del cliente web) | No existe ruta de consulta por código en `CON` §2 aparte de `/api/buscar` | Ninguno |
| M13 | **Imágenes** (`fotoUrl`, `firmaUrl`) | La nube no replica archivos en v1 (`CON` §5, supuesto 1) | Ninguno |
| M14 | ~~**Distribución** (tiendas, distribución interna) y gestión de versiones~~ **Resuelto** por Decisión del dueño (2026-12-16) (S5): **APK firmada interna**; el keystore de release lo custodia el dueño y **nunca** se guarda en el repositorio; la instalación es por adb o por archivo | Antes: sin fuente | — |
| M15 | **URL de la nube y fijación de certificado** — sigue abierto «hasta definir el hosting» (dueño, 2026-12-16) | Sin fuente; la nube solo exige HTTPS | Tramo 2 |
| M16 | ~~**Etiqueta del dispositivo** enviada en la activación (`etiqueta?`): texto fijo, modelo del teléfono o escrito por el usuario~~ **Resuelto** por Decisión del dueño (2026-12-16) (S4 «Sí, todos»): **modelo del teléfono** (`android.os.Build.MODEL`) | Antes: `CAV1` §5.1 la permite sin definir contenido | — |

## Pruebas (cuando exista código)

- Unidades: máquina de estados de sesión (cada transición de `CAV1` §4), refresco único compartido, traducción de errores.
- Administración: gating `ADMIN` en A1–A3, doble envío CSRF en las escrituras, confirmación antes de revocar o rotar y `no-store` sin persistencia del código ni del token (`specs/administracion` R1–R3). Notificaciones: paginado de `GET /api/notificaciones`, `leidoEn` en la primera y la segunda lectura, y aviso no bloqueante en Inicio (R4).
- Entorno de pruebas: **JUnit** y **androidx.test/Espresso**, aprobados por el dueño (2026-12-16, S3) **solo para tests**; el cliente HTTP sigue con `HttpURLConnection` de la plataforma, **sin OkHttp** (regla 9 de `reglas.md`).
- Integración contra el `docker-compose.test.yml` de `nube-inventario` (arranque manual, `restart: "no"`).
- Ninguna prueba guarda credenciales reales en el repositorio.
