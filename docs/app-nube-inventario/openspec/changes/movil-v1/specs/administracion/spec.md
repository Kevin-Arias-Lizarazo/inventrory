# Spec: administracion

Cambio: `movil-v1` | Repositorio: `app-nube-inventario` | Tipo: capacidad nueva (AMENDED, dueño 2026-12-16; S2; D8)

Abreviaturas de fuentes: ver `design.md` («Fuentes y abreviaturas»). El contrato de la nube manda: rutas, cuerpos, mensajes y códigos de estado se citan tal cual de `CAV1` §5.3 (administración) y de `NOT` §5.3 (`GET /api/notificaciones`) y no se redefinen aquí.

**Origen:** Decisión del dueño (2026-12-16), S2 en [`odd/tasks/app-nube-v1.md`](../../../../../odd/tasks/app-nube-v1.md): «Códigos y dispositivos» y «Token de arranque» (D8 en `design.md`). En la misma decisión entra la lectura de notificaciones en primer plano (N1; Decisión del dueño (2026-12-15), `NOT` §2 y §5).

**Alcance:** la app administra la nube con rol `ADMIN` en tres pantallas nuevas (A1, A2 y A3 de `vistas.md`) y lee las notificaciones en una cuarta (N1). Siguen **fuera** de la app: las claves temporales (`POST /api/usuarios/:id/clave-temporal`), las alertas (`GET /api/alertas`, `POST /api/alertas/:id/vista`) y la activación de la instalación (`POST /api/activacion/instalacion`, `DELETE /api/instalacion`), que sigue en el portal local (`CAV1` §3). La app sigue sin escribir datos del negocio (`consulta` R1).

**Convenciones comunes a A1–A3:**

- **Gating de rol.** El rol se toma de `usuario.nivel` recibido en el login, el refresco o `GET /api/auth/yo` (`consulta` R2.4). Si un usuario no `ADMIN` llegara a la pantalla o a la ruta, la nube responde 403 y la app MUST mostrar «Sin permiso» con el mensaje recibido y MUST NOT reintentar (`consulta` R2.3; `CAV1` §6).
- **CSRF.** Toda escritura (`POST`, `DELETE`) de §5.3 MUST llevar `Cookie` con `csrf` y `X-CSRF-Token` con el mismo valor (R1.5).
- **Confirmación.** Toda acción destructiva (anular un código, revocar un dispositivo, rotar o revocar el token de arranque) MUST pedir confirmación explícita en un diálogo antes de enviar la petición; cancelar el diálogo MUST NOT enviar nada ni cambiar el estado local.
- **Credenciales emitidas.** El código de activación y el token de arranque son credenciales (`CAV1` §2): MUST NOT guardarse en el almacén seguro, preferencias, archivos ni registros, ni aparecer en la URL (`activacion-y-sesion` R0.4; `design.md`, «Almacenamiento seguro de credenciales»).

## Requisitos

### R1. Códigos de activación (A1)

1. **R1.1** La pantalla A1 «Códigos de activación» MUST ofrecerse en el menú Más solo cuando `usuario.nivel` es `ADMIN`, incluido el administrador de la nube (`usuario.id < 0`) (`CAV1` §5.2, §5.3; D8).
2. **R1.2** Listar MUST usar `GET /api/codigos` → 200 `{codigos: [{id, etiquetaDispositivo, canal, creadoEn, expiraEn}]}` con **solo los pendientes**; `codigo` no viene en la lista (`CAV1` §5.3).
3. **R1.3** Emitir MUST usar `POST /api/codigos` con `{etiquetaDispositivo?}` → 201 `{id, codigo, expiraEn}`. La app MUST mostrar `codigo` y `expiraEn` en el resultado de la emisión y `etiquetaDispositivo` es texto opcional que escribe el ADMIN: si lo deja vacío, la app MUST NOT inventar un valor ni enviar la clave `etiquetaDispositivo` en el cuerpo (`CAV1` §5.3).
4. **R1.4** Anular MUST usar `DELETE /api/codigos/:id` → 204, con confirmación explícita (convenciones comunes) y refresco de la lista al volver.
5. **R1.5** Las escrituras de §5.3 (`POST /api/codigos`, `DELETE /api/codigos/:id`, `DELETE /api/dispositivos/:id`, `POST /api/activacion/token`, `DELETE /api/activacion/token`) MUST enviar `Cookie: dispositivo_token=…; csrf=…` y `X-CSRF-Token` igual al valor de `csrf`, tomado del `csrfToken` de la sesión (`activacion-y-sesion` R0.2; `CAV1` §1, §5.3). Si el `csrfToken` venció (12 h), la app MUST obtener uno nuevo con `GET /api/auth/csrf` antes de escribir (`CAV1` §2; `design.md`, «Almacenamiento seguro de credenciales»).
6. **R1.6** El `codigo` emitido en R1.3 MUST NOT guardarse ni registrarse en ningún sitio: vive solo en memoria mientras la pantalla está abierta (`CAV1` §2; `activacion-y-sesion` R0.4; `design.md`, «Almacenamiento seguro de credenciales»). Las respuestas con credenciales llegan con `Cache-Control: no-store` y la app MUST NOT conservarlas en caché (`CAV1` §5.2).
7. **R1.7** Errores de A1: 403 `No tiene permiso para emitir codigos de activacion` (mensaje literal de `CAV1` §5.3, único para cualquier rol distinto de `ADMIN`); 409 cuando ya hay 20 códigos pendientes (`CAV1` §5.3); 404 y 400 con el `mensaje` que envíe la nube; 401, 429 y 503 según `activacion-y-sesion` R4, R6 y R7.

#### Escenario: el ADMIN emite un código
- GIVEN un ADMIN autenticado con `csrfToken` vigente
- WHEN emite un código con `etiquetaDispositivo` «Bodega»
- THEN la app envía `POST /api/codigos` con `{etiquetaDispositivo: "Bodega"}` y `X-CSRF-Token` AND la nube responde 201 `{id, codigo, expiraEn}` AND la app muestra `codigo` y `expiraEn` sin guardarlos AND la lista de pendientes se actualiza con el nuevo código

#### Escenario: veinte códigos pendientes
- GIVEN la nube con 20 códigos pendientes
- WHEN el ADMIN intenta emitir otro
- THEN la nube responde 409 AND la app muestra el mensaje recibido sin crear nada

#### Escenario: un SUPERVISOR no ve la pantalla
- GIVEN un SUPERVISOR autenticado
- WHEN abre Más
- THEN A1 no aparece en el menú AND, si la app llamara a `GET /api/codigos`, la nube respondería 403 `No tiene permiso para emitir codigos de activacion` (`CAV1` §5.3)

### R2. Dispositivos (A2)

1. **R2.1** La pantalla A2 «Dispositivos» MUST ofrecerse en el menú Más solo cuando `usuario.nivel` es `ADMIN` (`CAV1` §5.3; D8).
2. **R2.2** Listar MUST usar `GET /api/dispositivos` → 200 `{dispositivos: [{id, etiqueta, estado, creadoEn, ultimoUsoEn, expiraEn}]}` (`CAV1` §5.3). La app MUST mostrar esos seis campos tal como llegan. A1–A3 y N1 no son pantallas de datos de la réplica: MUST NOT mostrar la antigüedad de la réplica (`X-Replica-*` acompaña solo a las lecturas de consulta; `frescura-de-datos` R1).
3. **R2.3** Revocar MUST usar `DELETE /api/dispositivos/:id` → 204, con confirmación explícita que MUST nombrar el `etiqueta` del dispositivo y advertir que es irreversible: la revocación cierra sus sesiones y el dispositivo no se puede reactivar (`CAV1` §5.3).
4. **R2.4** Las escrituras de A2 MUST seguir el doble envío CSRF de R1.5.
5. **R2.5** Errores de A2: 403 `Acceso denegado` para cualquier rol distinto de `ADMIN`; 404 con el `mensaje` que envíe la nube; 401, 429 y 503 según `activacion-y-sesion` R4, R6 y R7 (`CAV1` §5.3, §6).
6. **R2.6** Si el ADMIN revoca **su propio** dispositivo, la petición siguiente recibe 401 `Dispositivo no activado` y la app MUST seguir `activacion-y-sesion` R6 (borrar el estado local y pasar a «Activar este equipo»).
7. **R2.7** Tras un 204, la app MUST volver a pedir la lista y MUST NOT ofrecer ninguna acción para reactivar un dispositivo revocado (`CAV1` §5.3: «no se puede reactivar»).

#### Escenario: revocar el teléfono de un empleado
- GIVEN un ADMIN autenticado y un dispositivo con `etiqueta` «Pixel 8»
- WHEN confirma «Revocar» en el diálogo de «Pixel 8»
- THEN la app envía `DELETE /api/dispositivos/:id` con `X-CSRF-Token` AND la nube responde 204 AND la lista se recarga y ese dispositivo ya no tiene sesiones (`CAV1` §5.3)

#### Escenario: cancelar la confirmación
- GIVEN el diálogo de confirmación de revocación abierto
- WHEN el ADMIN cancela
- THEN la app no envía ninguna petición AND la lista y el dispositivo quedan igual

#### Escenario: revocar el propio dispositivo
- GIVEN un ADMIN que revoca el dispositivo desde el que está conectado
- WHEN la app hace la siguiente petición
- THEN la nube responde 401 `Dispositivo no activado` AND la app borra el estado local y muestra «Activar este equipo»

### R3. Token de arranque (A3)

1. **R3.1** La pantalla A3 «Token de arranque» MUST ofrecerse en el menú Más solo cuando `usuario.nivel` es `ADMIN` (`CAV1` §5.3; D8).
2. **R3.2** Ver MUST usar `GET /api/activacion/token` → 200 `{token, expiraEn, emitidoEn}` con `Cache-Control: no-store`; la ruta no consume ni rota el token (`CAV1` §5.3). Ante 404 `No hay un token de arranque pendiente`, la app MUST mostrar el estado «Sin token de arranque» con ese mensaje y ofrecer emitir uno nuevo (`POST`).
3. **R3.3** Rotar MUST usar `POST /api/activacion/token` → 201 `{token, expiraEn, emitidoEn}` con `Cache-Control: no-store`, previa confirmación explícita que advierta que el token anterior deja de servir de inmediato (`CAV1` §5.3: «revoca el anterior y emite uno nuevo»). La app MUST mostrar el `token` recibido **una sola vez** en esa respuesta (lectura única hasta cerrar el resultado), MUST NOT guardarlo ni registrarlo (R1.6) y, cerrada esa vista, MUST NOT volver a mostrar el token emitido: para volver a verlo se consulta `GET /api/activacion/token` (R3.2).
4. **R3.4** Revocar MUST usar `DELETE /api/activacion/token` → 204, con confirmación explícita; el token queda revocado sin reemplazo y la nube borra `bootstrap-token` y su sidecar (`CAV1` §5.3). Ante 404 `No hay un token de arranque pendiente`, MUST mostrar ese mensaje y el estado «Sin token de arranque».
5. **R3.5** Las escrituras de A3 (`POST` y `DELETE /api/activacion/token`) MUST seguir el doble envío CSRF de R1.5.
6. **R3.6** Errores de A3: 403 `Acceso denegado` para cualquier rol distinto de `ADMIN`, incluido SUPERVISOR, USUARIO y LECTOR; 404 `No hay un token de arranque pendiente`; 401, 429 y 503 según `activacion-y-sesion` R4, R6 y R7 (`CAV1` §5.3, §6).
7. **R3.7** La app MUST NOT ofrecer ni llamar `POST /api/activacion/instalacion` ni `DELETE /api/instalacion`: la activación de la instalación y su revocación siguen en el portal local (`api-inventario`; `CAV1` §3; S2).

#### Escenario: rotar el token
- GIVEN un ADMIN autenticado y un token de arranque vigente
- WHEN confirma «Rotar token»
- THEN la app envía `POST /api/activacion/token` con `X-CSRF-Token` AND la nube responde 201 `{token, expiraEn, emitidoEn}` AND la app muestra el token nuevo una sola vez, sin guardarlo AND el token anterior responde 401 `Token de arranque invalido` en la activación (`CAV1` §5.3)

#### Escenario: no hay token pendiente
- GIVEN una nube con la instalación activa y sin token de arranque pendiente
- WHEN el ADMIN abre A3
- THEN `GET /api/activacion/token` responde 404 `No hay un token de arranque pendiente` AND la app muestra «Sin token de arranque» con ese mensaje y la acción de emitir uno nuevo

#### Escenario: revocar el token
- GIVEN un ADMIN autenticado con un token de arranque vigente
- WHEN confirma «Revocar token»
- THEN la app envía `DELETE /api/activacion/token` con `X-CSRF-Token` AND la nube responde 204 AND la app pasa a «Sin token de arranque»

#### Escenario: un LECTOR pide el token
- GIVEN un LECTOR autenticado
- WHEN la app pidiera `GET /api/activacion/token`
- THEN la nube responde 403 `Acceso denegado` (`CAV1` §5.3) AND la app muestra «Sin permiso» sin reintentar

### R4. Notificaciones en primer plano (N1)

1. **R4.1** La pantalla N1 «Notificaciones» MUST consultar `GET /api/notificaciones` con la sesión iniciada de **cualquier rol** (`ADMIN`, `SUPERVISOR`, `USUARIO`, `LECTOR`), sin CSRF porque es lectura, y solo con la app en primer plano: al completarse el login, al abrir N1 desde Más y al deslizar hacia abajo para actualizar. MUST NOT usar trabajo en segundo plano, servicios persistentes ni notificaciones del sistema (`NOT` §5.3; `consulta` R6b; `design.md`, D4).
2. **R4.2** La consulta MUST usar el paginado estándar de `NOT` §5.3: `pagina` (entero ≥ 0, por defecto 0) y `tamano` (1 a 100, por defecto 50); un valor no válido cae al valor por defecto. Orden: `ocurridoEn` descendente y, en empate, `id` descendente. Respuesta 200 `{avisos: [...], paginado: {pagina, tamano, total, totalPaginas}}`: la app MUST leer esa forma y MUST NOT confundirla con el sobre `{contenido, ...}` de los listados paginados de consulta (`vistas.md`, «Listados paginados»).
3. **R4.3** Campos de cada aviso: `id`, `tipo` (`divergencia`, `respaldo-fallo`, `lote-rechazado`), `motivo`, `mensaje`, `detalle` (objeto JSON; la app MUST mostrar `mensaje` y `motivo` en la fila y `detalle` como texto del detalle sin interpretarlo), `ocurridoEn` y `leidoEn` (`null` o instante) (`NOT` §5.1, §5.3).
4. **R4.4** Ciclo de `leidoEn`: en la misma operación que arma la página, la nube marca como leídos los avisos entregados que aún no lo estaban y la respuesta refleja el valor **previo** a esa lectura; por eso la primera lectura de un aviso lo devuelve con `leidoEn: null` y las siguientes con la fecha de esa primera lectura (`NOT` §5.3). La app MUST mostrar como «nuevo» el aviso con `leidoEn: null` y como leído el que trae fecha; MUST NOT inventar el estado leído ni llamar a ninguna ruta para marcar un aviso como leído.
5. **R4.5** Aviso no bloqueante en Inicio: si la primera página trae avisos con `leidoEn: null`, la app MUST mostrar en Inicio, **después del login**, un aviso (banner) no bloqueante y descartable con el `mensaje` del aviso más reciente y un acceso a N1. MUST NOT bloquear el login ni la consulta, y si la consulta de notificaciones falla o responde vacía, Inicio MUST seguir funcionando sin banner (`NOT` §6: aviso «no bloqueante»; `NOT` §5.3: la ruta exige sesión, así que el aviso se muestra al quedar autenticado).
6. **R4.6** N1 en Más: MUST mostrar la lista de avisos con `mensaje`, `motivo`, `ocurridoEn` y el indicador nuevo/leído (R4.4), paginada con «cargar más» mientras `pagina` < `totalPaginas - 1`, y el estado vacío «No hay notificaciones» cuando `total` es 0 (`NOT` §5.3).
7. **R4.7** Errores de N1: 401 `Dispositivo no activado` según `activacion-y-sesion` R6; 401 `No autorizado` según `activacion-y-sesion` R4; 500 y 503 con `requestId` según `activacion-y-sesion` R7 (`NOT` §5.3). Un error de notificaciones MUST NOT impedir el uso del resto de la app y MUST NOT reintentarse en bucle.
8. **R4.8** Con la caché C1 vigente (sin caché persistente; `design.md`, `M4` resuelto), la lista y el estado de novedad de N1 viven solo en memoria: al reabrir la app se vuelve a consultar y la marca de leído se refleja con las reglas de R4.4.

#### Escenario: primer aviso tras el login
- GIVEN un aviso de tipo `divergencia` con `leidoEn: null`
- WHEN un usuario inicia sesión
- THEN la app consulta `GET /api/notificaciones` AND muestra en Inicio un banner no bloqueante con el `mensaje` AND la lista de N1 muestra el aviso como nuevo AND el login y la consulta no se bloquean

#### Escenario: segunda lectura del mismo aviso
- GIVEN un aviso ya entregado una vez
- WHEN se vuelve a consultar `GET /api/notificaciones`
- THEN la nube devuelve `leidoEn` con la fecha de la primera lectura AND la app lo muestra como leído y ya no lo cuenta en el banner de Inicio

#### Escenario: sin notificaciones
- GIVEN una nube sin avisos
- WHEN se abre N1 desde Más
- THEN la nube responde 200 con `avisos: []` y `paginado.total: 0` AND la app muestra «No hay notificaciones» AND Inicio no muestra banner
