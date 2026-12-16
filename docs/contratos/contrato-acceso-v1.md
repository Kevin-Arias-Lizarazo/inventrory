# Contrato de acceso v1: dispositivos, sesiones y arranque inicial

> **Estado: implementado (change `nube-v1`, rama `feat/nube-v1-05-activacion`).** Las rutas y las formas de este documento son el contrato que sirve la nube. La tarea T5 del tramo 5 lo concilió con el código: `test/sesion/contrato.test.js` compara la tabla de rutas de la sección 5 con las rutas registradas y comprueba por HTTP el estado de éxito y las claves del cuerpo de cada una. Si algo cambia, se corrige **este archivo primero** y después esa prueba.
> Normas de origen: `openspec/changes/nube-v1/specs/activacion-dispositivos/spec.md` y las decisiones del dueño registradas en `odd/tasks/nube-v1-tramo5-activacion.md` (Log L2-L12).

## 1. Idea central

Conocer la URL no alcanza. Cada petición pasa, en este orden, por:

1. **Dispositivo activado.** El navegador lleva la cookie `dispositivo_token`.
2. **Sesión de usuario.** Solo en las rutas de consulta y administración. El token de acceso va en `Authorization: Bearer`.
3. **Rol.** Se requiere ADMIN, SUPERVISOR, USUARIO o LECTOR según la ruta. ROOT nunca entra a la nube.
4. **CSRF.** Rige la tabla de cada ruta (§5): `login` y `refresh` no exigen `X-CSRF-Token`; `logout`, `cambiar-clave` y las escrituras de administración (§5.3) sí. Va en la cabecera `X-CSRF-Token`.

La nube **no usa JWT**. Todos los tokens son valores opacos y aleatorios que la base guarda solo como SHA-256. Por eso revocar o purgar tiene efecto en la petición siguiente.

## 2. Credenciales

| Credencial | Quién la tiene | Cómo viaja | Vida | El frontend la… |
|---|---|---|---|---|
| Token de arranque | Operador del servidor (consola o archivo `DATA_DIR/bootstrap-token`) | Cuerpo de `POST /api/activacion/instalacion` | Un solo uso; vence a los `TOKEN_ARRANQUE_TTL_DIAS` días (365 por defecto, mínimo 365) | No la toca |
| Credencial de instalación | Servidor local (`api-inventario`) | `Authorization: Bearer <credencial>` | Hasta que se revoca | No la toca |
| `dispositivo_token` | Navegador activado | Cookie HttpOnly, Secure, SameSite=Strict, `Path=/` | 90 días (`DISPOSITIVO_TTL_DIAS`) | No la puede leer; solo la envía |
| Token de acceso | Aplicación web | `Authorization: Bearer <accessToken>` | 10 minutos | Lo guarda **solo en memoria** |
| `refresh_token` | Navegador | Cookie HttpOnly, Secure, SameSite=Strict, `Path=/api/auth` | Rota en cada refresco; la sesión dura **24 h como máximo** | No la puede leer |
| Token CSRF | Aplicación web | Cookie `csrf` (legible) y cabecera `X-CSRF-Token` | 12 h | Lo toma del cuerpo de login, refresco o `GET /api/auth/csrf` |

### Requisitos para el cliente web

- **Cookies en cada llamada.** Toda llamada usa `fetch(url, { credentials: 'include' })`.
- **Mismo sitio.** La aplicación web y la API comparten dominio registrable. Por ejemplo, `app.empresa.com` y `api.empresa.com` sirven; dos dominios distintos no, porque las cookies son SameSite=Strict.
- **CORS.** El origen exacto de la aplicación va en `CORS_ORIGENES`. Una escritura desde otro origen recibe 403 `Acceso denegado`.
- **Solo HTTPS.** Las cookies son `Secure`. En desarrollo, `COOKIE_SEGURA=false` quita ese atributo de las cookies `dispositivo_token`, `refresh_token` y `csrf`; en producción esa opción se rechaza.
- **Nunca en la URL.** Ninguna credencial viaja en la query string.

## 3. Arranque inicial: autenticar la máquina inicial

Hay dos máquinas que autenticar la primera vez: el **servidor local** (la instalación que sube datos) y el **primer equipo de consulta** (el navegador del administrador).

```
Operador            Nube (consola)                    Servidor local            Navegador del admin
   |  arranca la nube   |                                   |                          |
   |------------------->| imprime TOKEN DE ARRANQUE         |                          |
   |  copia el token al servidor local ------------------->|                          |
   |                    |<-- POST /api/activacion/instalacion {token, etiqueta, identificador}
   |                    |--> 201 {instalacionId, credencial} (una sola vez) -------->|
   |                    | imprime: usuario admin + CLAVE TEMPORAL + CÓDIGO DE DISPOSITIVO (15 min)
   |  lleva usuario, clave y código al navegador --------------------------------->|
   |                    |<------------------------- POST /api/activacion/dispositivo {codigo}
   |                    |--------------------------> 204 + cookie dispositivo_token
   |                    |<------------------------- POST /api/auth/login {username, password}
   |                    |--------------------------> 403 "Debe cambiar la clave temporal"
   |                    |<------------------------- POST /api/auth/cambiar-clave {username, claveActual, claveNueva}
   |                    |--------------------------> 200 sesión iniciada
```

### Pasos

1. **Arrancar la nube.** Si no hay ninguna instalación activa, la consola imprime una vez el **token de arranque** con su fecha de vencimiento y lo deja en `DATA_DIR/bootstrap-token` con permisos 0600, junto a `DATA_DIR/bootstrap-token.json` (0600) con `emitidoEn` y `expiraEn`. Vence a los `TOKEN_ARRANQUE_TTL_DIAS` días (365 por defecto; rango 365 a 3650, un valor menor impide arrancar y nombra la variable). Cada reinicio sin instalación activa genera uno nuevo.
2. **Activar la instalación.** El servidor local llama a `POST /api/activacion/instalacion` con `{token, etiqueta, identificador}` (el identificador de su máquina, ver más abajo) y guarda la `credencial` que recibe, que se entrega una sola vez. Hasta que exista el cliente de sincronización en `api-inventario`, el operador puede hacer esta llamada a mano con `curl`.
3. **Imprimir los datos del administrador.** En la misma operación, la nube crea el **administrador propio de la nube** (usuario `ADMIN_NUBE_USUARIO`, por defecto `admin.nube`) con una **clave temporal** que vence en 24 h. También emite el **primer código de dispositivo**, que vence en 15 min. Los tres datos salen por la consola, nunca por la respuesta HTTP.
4. **Activar el primer equipo.** En el navegador del administrador, la pantalla «Activar este equipo» envía el código a `POST /api/activacion/dispositivo` y recibe la cookie.
5. **Primer login.** El login con la clave temporal responde 403 `Debe cambiar la clave temporal`. La aplicación muestra «Crear clave» y llama a `POST /api/auth/cambiar-clave`, que fija la clave definitiva y abre la sesión.
6. **Activar el resto de los equipos.** Desde ahí, el administrador emite códigos para los demás equipos (`POST /api/codigos`) y claves temporales para los usuarios replicados (`POST /api/usuarios/:id/clave-temporal`).

### Desde el portal del servidor local (`api-inventario`, cambio de seguimiento)

- **Conexión.** El paso 2 lo hace el portal de administración local: el ADMIN local abre «Conectar a la nube» y pega el token de arranque. La API local llama a `POST /api/activacion/instalacion` y guarda la credencial sin mostrarla.
- **Datos del admin.** El usuario del administrador de la nube, su clave temporal y el primer código de dispositivo salen **solo por la consola de la nube**, nunca en la respuesta de activación (decisión del dueño).
- **Carga inicial.** Un servidor local con datos previos sube primero una carga inicial: una foto consistente de cada tabla, enviada en lotes desde el `seq` 1. Después siguen los cambios en vivo sin hueco. El portal muestra el avance con el `seq` local menos el último `seq` confirmado (`GET /api/sincronizacion/estado`).
- **Identificador de la máquina** (decisión del dueño, oleadas L42-L43; implementado en la unidad D5). Cada activación envía `identificador`: un id que el servidor local genera para su máquina y guarda fuera de su base (no viaja en sus respaldos), de 8 a 128 caracteres entre letras, dígitos, punto, guion y guion bajo. Es obligatorio; uno ausente o mal formado responde 400 `identificador: debe tener de 8 a 128 caracteres: letras, dígitos, punto, guion o guion bajo`, sin repetir el valor y sin contar intento. La nube lo guarda en la instalación.
- **Misma máquina.** Si la nube ya tiene una instalación registrada (activa o revocada, por ejemplo después de una purga), una activación con el token de arranque y el **mismo** `identificador` reactiva **la misma instalación**: responde 201 con el mismo `instalacionId` y una credencial nueva; la credencial anterior deja de servir. La cadena de lotes, el cursor y el libro siguen igual: el servidor local continúa desde el último `seq` confirmado.
- **Otra máquina sin habilitar.** Con el token de arranque y **otro** `identificador`, la activación se rechaza: `409 {"mensaje":"Cambio de instalación no habilitado"}`. No se entrega credencial ni se escribe nada; el intento cuenta para el límite de la ruta y queda un evento de fallo agregado. La primera instalación de la nube no tiene esta restricción.
- **Cambio de máquina** (por ejemplo, la máquina nueva se restauró desde un respaldo actualizado). El operador de la nube ejecuta `node src/cli/habilitar-cambio-instalacion.js <identificador-antiguo> <identificador-nuevo>`, que imprime una sola vez un **token de cambio** (un solo uso, vence en 60 min; cada ejecución genera uno nuevo e invalida el anterior). La máquina nueva llama a `POST /api/activacion/instalacion` con `{token: <token de cambio>, etiqueta, identificador: <identificador-nuevo>}` y recibe `201 {instalacionId, credencial}` con el **mismo** `instalacionId`; funciona aunque la instalación siga activa. La credencial de la máquina antigua deja de servir (401 `Credencial de instalacion invalida`). Se conservan la cadena, el cursor, el libro, la réplica, las claves de la nube de los usuarios, los dispositivos y las sesiones: la máquina nueva sigue enviando desde el último `seq` confirmado. Un token de cambio usado, vencido, reemplazado o presentado con otro `identificador` recibe la misma respuesta que cualquier token desconocido (409 `La instalacion ya esta activada` si la instalación está activa, 401 `Token de arranque invalido` si no) y no cambia nada ([`operacion-seguridad.md`](../nube-inventario/docs/operacion-seguridad.md) §2.7).
- **Sin retroceso** (L43 (6)). Si la cadena de la máquina nueva no coincide con la de la nube, la recepción responde `409` con `esperado` (`Lote fuera de secuencia` o `Cadena divergente`) y no guarda nada: la nube nunca vuelve atrás.

### Si algo vence o se pierde

- **Venció el código de consola** sin que haya ningún dispositivo activo: al reiniciar la nube se imprime un código nuevo y se revocan los anteriores de consola.
- **Venció el token de arranque:** la activación lo rechaza con el mismo `401 Token de arranque invalido` que un token desconocido, sin consumir el archivo ni revelar si venció. Se emite uno nuevo con `POST /api/activacion/token` (ADMIN) o reiniciando la nube si no hay instalación activa.
- **El administrador nunca cambió su clave temporal**: al reiniciar se imprime una clave temporal nueva.
- **Se perdió la credencial de instalación**: el ADMIN revoca la instalación (`DELETE /api/instalacion`). Al reiniciar aparece un token de arranque nuevo y se repite el paso 2. Los dispositivos de consulta siguen funcionando.

## 4. Estados del cliente web

| Estado | Cómo se detecta | Pantalla |
|---|---|---|
| `sin-dispositivo` | `GET /api/auth/csrf` responde 401 `Dispositivo no activado` | «Activar este equipo» (pide el código) |
| `dispositivo-activo` | `GET /api/auth/csrf` responde 200 y no hay token de acceso en memoria | Login |
| `cambio-clave` | El login responde 403 `Debe cambiar la clave temporal` | «Crear clave» |
| `autenticado` | Login, cambio de clave o refresco responden 200 | Aplicación |
| `bloqueado` | 429 con `Retry-After` | Aviso con cuenta regresiva |
| `cuarentena` | 503 `Servicio en cuarentena` | Aviso de mantenimiento, sin reintentos automáticos |

Transiciones que la aplicación debe respetar:

- **`autenticado` recibe 401 `No autorizado`:** llamar **una vez** a `POST /api/auth/refresh`. Si el refresco también falla, pasar a `dispositivo-activo` (login).
- **Cualquier estado recibe 401 `Dispositivo no activado`:** el dispositivo fue revocado o venció. Borrar el estado local y pasar a `sin-dispositivo`.
- **Refrescos simultáneos:** deben ser **uno solo**, compartido por todas las peticiones. Dos refrescos con el mismo token cuentan como reutilización y revocan la sesión.

## 5. Rutas

Convenciones comunes:

- Fechas en ISO-8601 UTC.
- Cuerpos en JSON de 1 MB como máximo.
- Todo error responde `{"mensaje": "..."}`. Los 500 y 503 agregan `requestId`.
- La cabecera `X-Request-Id` viene en toda respuesta.

Leyenda: **Cred.** = credencial que exige la ruta; **CSRF** = requiere la cabecera `X-CSRF-Token`.

### 5.1 Activación (sin sesión)

| Método y ruta | Cred. | CSRF | Cuerpo | Éxito | Errores |
|---|---|---|---|---|---|
| `POST /api/activacion/instalacion` | Ninguna | No | `{token, etiqueta, identificador}` (`token`: de arranque o de cambio de máquina) | 201 `{instalacionId, credencial}` | 400 `identificador: ...` · 401 `Token de arranque invalido` · 409 `La instalacion ya esta activada` · 409 `Cambio de instalación no habilitado` · 429 |
| `POST /api/activacion/dispositivo` | Ninguna | No | `{codigo, etiqueta?}` | 204, sin cuerpo, con `Set-Cookie: dispositivo_token` | 401 `Codigo de activacion invalido o vencido` · 429 |

- **Límites:** 5 fallos por IP cada 15 min y 50 globales cada 15 min, contados por ruta. Mientras dure el bloqueo, un código válido **no se consume**.
- **Errores uniformes:** todos los motivos de fallo dan el mismo 401, para no revelar si el código existe, venció o ya se usó. El token de arranque sigue la misma regla: un token vencido, revocado, consumido o desconocido responde el mismo `401 Token de arranque invalido`.
- **Vigencia del token de arranque:** vence a los `TOKEN_ARRANQUE_TTL_DIAS` días (365 por defecto; rango 365 a 3650). Al vencer no se consume el archivo, y el ADMIN puede verlo en `GET /api/activacion/token` mientras siga vigente (después responde 404).

### 5.2 Autenticación (requieren dispositivo)

| Método y ruta | Cred. | CSRF | Cuerpo | Éxito | Errores |
|---|---|---|---|---|---|
| `GET /api/auth/csrf` | dispositivo | No | — | 200 `{csrfToken}` y cookie `csrf` | 401 `Dispositivo no activado` |
| `POST /api/auth/login` | dispositivo | No | `{username, password}` | 200 `SesionIniciada` | 401 `Credenciales invalidas` · 403 `Debe cambiar la clave temporal` · 429 `Demasiados intentos. Espere unos minutos` |
| `POST /api/auth/cambiar-clave` | dispositivo | Sí, con el token de `GET /api/auth/csrf` | `{username, claveActual, claveNueva}` | 200 `SesionIniciada` | 400 `La clave debe tener al menos N caracteres` · 400 `La clave nueva debe ser distinta de la actual` · 401 `Credenciales invalidas` · 403 (CSRF) · 429 |
| `POST /api/auth/refresh` | dispositivo y cookie `refresh_token` | No (ver nota) | — | 200 `SesionIniciada` (tokens rotados) | 401 `No autorizado` |
| `POST /api/auth/logout` | sesión | Sí | — | 204, borra la cookie de refresco | 401 |
| `GET /api/auth/yo` | sesión | No | — | 200 `{usuario, sesionExpiraEn}` | 401 |

`SesionIniciada`:

```json
{
  "usuario": { "id": 12, "username": "maria", "nivel": "SUPERVISOR" },
  "accessToken": "<43 caracteres base64url>",
  "accesoExpiraEn": "2026-12-09T15:10:00.000Z",
  "sesionExpiraEn": "2026-12-10T15:00:00.000Z",
  "csrfToken": "<valor>.<emitido>.<firma>"
}
```

- **Administrador de la nube:** se reconoce por `usuario.id < 0`. Su `nivel` es `ADMIN`.
- **CSRF antes de `cambiar-clave`:** sin sesión, el token CSRF va atado solo al dispositivo. La aplicación llama a `GET /api/auth/csrf` justo antes de enviar el cambio de clave.
- **Refresco sin CSRF:** el refresco no exige `X-CSRF-Token`, porque el token CSRF de la sesión pudo haber vencido. Lo protegen la cookie `refresh_token` (SameSite=Strict, `Path=/api/auth`), el rechazo de escrituras desde otros orígenes y CORS.
- **Sin caché:** toda respuesta que trae un token o una clave temporal lleva `Cache-Control: no-store`.
- **Claves largas:** una clave de más de 72 bytes da 400 antes de buscar al usuario, así que la respuesta no revela si el usuario existe.
- **Reglas de la clave nueva:** al menos `PASSWORD_MIN` caracteres (por defecto 8), como máximo 72 bytes y distinta de la actual.
- **Al cambiar la clave** se cierran las demás sesiones de ese usuario.
- **Bloqueo por dispositivo:** 10 errores de login seguidos desde el mismo dispositivo, con cualquier usuario, bloquean el login de ese dispositivo durante 10 minutos y generan una alerta para el ADMIN. El décimo error ya responde 429 con `Retry-After: 600`. Mientras dura el bloqueo, la clave no se evalúa. Un login correcto reinicia la cuenta.
- **Duración de la sesión:** 24 h como máximo desde el login, aunque se siga refrescando. Después hay que volver a hacer login.

### 5.3 Administración (requieren sesión ADMIN)

| Método y ruta | CSRF | Cuerpo | Éxito | Errores |
|---|---|---|---|---|
| `POST /api/codigos` | Sí | `{etiquetaDispositivo?}` | 201 `{id, codigo, expiraEn}` | 403 `No tiene permiso para emitir codigos de activacion` · 409 (20 códigos pendientes como máximo) |
| `GET /api/codigos` | No | — | 200 `{codigos:[{id, etiquetaDispositivo, canal, creadoEn, expiraEn}]}` (solo pendientes) | 403 |
| `DELETE /api/codigos/:id` | Sí | — | 204 | 403 · 404 |
| `GET /api/dispositivos` | No | — | 200 `{dispositivos:[{id, etiqueta, estado, creadoEn, ultimoUsoEn, expiraEn}]}` | 403 |
| `DELETE /api/dispositivos/:id` | Sí | — | 204: revoca el dispositivo y cierra sus sesiones; no se puede reactivar | 403 · 404 |
| `DELETE /api/instalacion` | Sí | — | 204: revoca la credencial del servidor local | 403 · 404 |
| `GET /api/activacion/token` | No | — | 200 `{token, expiraEn, emitidoEn}` con `Cache-Control: no-store` (token pendiente y vigente; no lo consume ni lo rota) | 403 · 404 `No hay un token de arranque pendiente` |
| `POST /api/activacion/token` | Sí | — | 201 `{token, expiraEn, emitidoEn}` con `Cache-Control: no-store`: revoca el anterior y emite uno nuevo con `TOKEN_ARRANQUE_TTL_DIAS` | 403 |
| `DELETE /api/activacion/token` | Sí | — | 204: revoca el token sin reemplazo y borra `bootstrap-token` y su sidecar | 403 · 404 `No hay un token de arranque pendiente` |
| `POST /api/usuarios/:id/clave-temporal` | Sí | — | 201 `{claveTemporal, expiraEn}`, que se muestra **una sola vez** | 403 · 404 `Usuario no encontrado` (inexistente o ROOT) · 409 `El usuario no esta activo` |
| `GET /api/alertas` | No | — | 200 `{alertas:[{id, tipo, dispositivoId, creadaEn, vistaEn}]}` (primero las no vistas, 100 como máximo) | 403 |
| `POST /api/alertas/:id/vista` | Sí | — | 204 (repetirlo no cambia nada) | 403 · 404 `Alerta no encontrada` |

- **Permiso de las rutas de códigos:** `POST`, `GET` y `DELETE` de `/api/codigos` admiten cualquier sesión y comprueban el nivel ADMIN dentro de la ruta. Así, cualquier otro rol, también LECTOR, recibe 403 `No tiene permiso para emitir codigos de activacion`. Las demás rutas de esta sección responden 403 `Acceso denegado` a los otros roles.
- **Token de arranque (S4/N7):** `GET`, `POST` y `DELETE` de `/api/activacion/token` exigen sesión ADMIN, incluido el administrador propio de la nube (`usuario.id < 0`); SUPERVISOR, USUARIO y LECTOR reciben 403 `Acceso denegado`. `GET` muestra el token en claro leído de `DATA_DIR/bootstrap-token` (el proceso en memoria solo guarda su SHA-256) y no escribe auditoría. `POST` revoca el anterior y emite uno nuevo con el vencimiento en `TOKEN_ARRANQUE_TTL_DIAS` días; `DELETE` lo revoca sin reemplazo. Ambas escrituras registran `arranque.token-emitido` y `arranque.token-revocado` (canal `nube`, actor el ADMIN, sin el token ni su hash) en la misma transacción que escriben o borran `bootstrap-token` y `bootstrap-token.json` (0600). Un token vencido o revocado deja de servir en la activación de inmediato, con el mismo `401 Token de arranque invalido`.
- **Clave temporal:** sirve tanto para el alta como para recuperar una clave olvidada. Vence a las 24 h (`CLAVE_TEMPORAL_HORAS`) y cierra las sesiones vivas de ese usuario.
- **`ultimoUsoEn`:** se actualiza como máximo una vez por hora.

### 5.4 Salud

`GET /salud` es pública, responde `200 {"estado":"ok"}` sin consultar las bases y sigue respondiendo durante la cuarentena.

### 5.5 Reportes PDF (se generan en el cliente)

La API de la nube no sirve `/api/reportes/*.pdf`. Por decisión del dueño, el cliente web arma los cuatro reportes a partir de rutas JSON que el usuario ya puede leer, para no sumar al backend una dependencia de PDF ni una salida binaria. El contenido de cada reporte sigue al de la API local:

| Reporte local | Datos JSON en la nube |
|---|---|
| `inventario.pdf` | `/api/herramientas`, `/api/materiales`, `/api/consumibles`, `/api/epp` |
| `facturas.pdf` | `/api/compras` (con `desde`/`hasta`) |
| `valor-inventario.pdf` | Las mismas rutas de inventario: el cliente multiplica existencias por costo, en centavos enteros |
| `alertas-reposicion.pdf` | `/api/alertas/reposicion` |

Los montos llegan como centavos enteros y el cliente los formatea. La cabecera `X-Replica-Fecha` indica la fecha de los datos que debe imprimir el reporte.

## 6. Catálogo de errores para la interfaz

| Estado | `mensaje` | Qué hace la aplicación |
|---|---|---|
| 400 | `Cuerpo JSON inválido` o `campo: motivo` | Muestra el error del formulario |
| 401 | `Dispositivo no activado` | Pasa a `sin-dispositivo` |
| 401 | `No autorizado` | Refresca una vez; si falla, va al login |
| 401 | `Credenciales invalidas` | Muestra un mensaje genérico, sin decir qué campo falló |
| 401 | `Codigo de activacion invalido o vencido` | Pide un código nuevo al ADMIN |
| 403 | `Debe cambiar la clave temporal` (solo en el login) | Pasa a `cambio-clave` |
| 403 | `Acceso denegado` | Oculta la acción o muestra «sin permiso» |
| 413 | `La petición excede el tamaño permitido` | Error del formulario |
| 429 | `Demasiados intentos. Espere unos minutos` | Cuenta regresiva según `Retry-After` |
| 500 | Mensaje genérico, con `requestId` | Muestra el `requestId` para soporte |
| 503 | `Servicio en cuarentena`, o servicio no disponible con `requestId` | Aviso; sin reintentos en bucle |

## 7. Emergencias (solo por consola, sin HTTP)

| Comando | Efecto |
|---|---|
| `node src/cli/purga.js --confirmar` | Revoca la instalación, todos los dispositivos, las sesiones, los códigos pendientes y las claves temporales, y rota el secreto CSRF. Los datos no se tocan. Todos los equipos vuelven a `sin-dispositivo`. |
| `node src/cli/cuarentena.js` / `levantar` / `estado` | Durante 24 h toda petición, salvo `GET /salud`, recibe 503. La marca vive en un archivo de `DATA_DIR`, fuera de la base. |
| `node src/cli/revocar-dispositivo.js <id>` | Revoca un dispositivo y sus sesiones, aunque no haya ningún ADMIN disponible. |
| `node src/cli/restablecer-admin.js [--reactivar]` | Da una clave temporal nueva al administrador de la nube que olvidó la suya y cierra sus sesiones. |
| `node src/cli/habilitar-cambio-instalacion.js <identificador-antiguo> <identificador-nuevo>` | Habilita el cambio de la instalación a una máquina nueva: imprime una vez un token de un solo uso (60 min) con el que la máquina nueva se activa y conserva la misma instalación, su cadena, los usuarios, los dispositivos y las sesiones. |

En Docker: `docker compose run --rm api node src/cli/<comando>.js ...`.
