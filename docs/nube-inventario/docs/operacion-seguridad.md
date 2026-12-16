# Operación de seguridad: primer arranque y comandos de emergencia

> **Estado: change `nube-v1` implementado (rama `feat/nube-v1-05-activacion`; tramo 5, comando `restablecer-admin` de la oleada A y comando `habilitar-cambio-instalacion` de la unidad D5, que reemplazó al `aceptar-instalacion` de D4, y comando `exportar-para-instalacion` de la unidad D6).** Este documento describe lo que el operador del servidor de la nube ve en la consola, las rutas del ADMIN para ver, emitir y revocar el token de arranque (sección 1.4), los tres comandos de emergencia, el comando de recuperación del administrador de la nube, los comandos del cambio de la instalación a una máquina nueva y el procedimiento completo de ese cambio (sección 3). Las rutas HTTP y los mensajes para el cliente web están en [`contrato-acceso-v1.md`](../../contratos/contrato-acceso-v1.md).
> Normas de origen: requisitos R1, R2, R13, R14 y R18 de `openspec/changes/nube-v1/specs/activacion-dispositivos/spec.md` y las decisiones del dueño en `odd/tasks/nube-v1-tramo5-activacion.md` (Log L2-L9 y L16).

## 1. Primer arranque

Los secretos del arranque salen **solo por la consola** del proceso de la nube (su salida estándar). Nunca van al registro JSON ni a una respuesta HTTP. La función que los imprime es `prepararConsola` (`src/modulos/activacion-dispositivos/consola.js`); el arranque (`src/main.js` → `src/arranque/componer.js`, función `iniciar`) la llama una vez, antes de empezar a escuchar.

### 1.1 Qué imprime la consola

| Momento | Líneas impresas | Vida del dato |
|---|---|---|
| Arranque sin instalación activa | `Token de arranque de la instalacion (un solo uso): <token>`<br>`El token de arranque vence el <fecha ISO>`<br>`Tambien quedo en <DATA_DIR>/bootstrap-token (solo lectura del propietario).` | Un solo uso; vence a los `TOKEN_ARRANQUE_TTL_DIAS` días (365 por defecto, mínimo 365); un reinicio lo reemplaza |
| Activación de la instalación (`POST /api/activacion/instalacion` correcto) | `Instalacion activada.` | — |
| Ídem, si todavía no existe el administrador de la nube | `Administrador de la nube: <usuario>`<br>`Clave temporal (debe cambiarla al iniciar sesion): <clave>`<br>`La clave temporal vence el <fecha ISO>` | 24 h (`CLAVE_TEMPORAL_HORAS`) |
| Ídem, siempre | `Codigo de activacion del primer dispositivo (un solo uso): <codigo>`<br>`El codigo vence el <fecha ISO>` | 15 min |
| Activación con un token de cambio de máquina (sección 2.7) | `Instalacion trasladada a una nueva maquina.` (no se imprime código de dispositivo ni clave temporal) | — |

- **Usuario del administrador:** `ADMIN_NUBE_USUARIO`, por defecto `admin.nube`. Es una cuenta propia de la nube: no viene de la réplica.
- **La respuesta HTTP de la activación** trae solo `{instalacionId, credencial}`. La clave temporal y el código **nunca** viajan por ahí (decisión del dueño: «Solo en la consola de la nube»).
- **Archivo del token:** `<DATA_DIR>/bootstrap-token`, permisos 0600, y a su lado `<DATA_DIR>/bootstrap-token.json` (0600) con `emitidoEn` y `expiraEn` para que el vencimiento sobreviva a un reinicio. En Docker, `DATA_DIR` es `/data` (volumen `api-data`). Ambos se borran cuando la instalación se activa o cuando el ADMIN revoca el token.
- **Duración del token:** `TOKEN_ARRANQUE_TTL_DIAS` (365 por defecto, rango 365 a 3650). La decisión del dueño (S3) exige un mínimo de un año; un valor menor impide arrancar y nombra la variable.

### 1.2 Qué se vuelve a emitir al reiniciar

Cada arranque revisa tres condiciones, en este orden:

| Condición al arrancar | Qué hace |
|---|---|
| No hay instalación activa | Genera un **token de arranque nuevo** con su vencimiento (`TOKEN_ARRANQUE_TTL_DIAS`), lo imprime con la fecha de vencimiento y lo escribe en el archivo y su sidecar. El token anterior deja de servir. |
| Hay instalación activa | No imprime token y borra un archivo `bootstrap-token` viejo si quedó. |
| El administrador de la nube todavía no cambió su clave temporal | Genera e imprime una **clave temporal nueva**. La anterior deja de servir. |
| Hay instalación activa y ningún dispositivo activo | Genera e imprime un **código de dispositivo nuevo** (15 min) y revoca los códigos de consola pendientes. |

Cada emisión deja un evento de auditoría, sin el secreto.

### 1.3 Pasos del operador

1. Arrancar la nube y copiar el token de arranque.
2. Activar la instalación desde el portal del servidor local (o con `curl`, ver [`contrato-acceso-v1.md`](../../contratos/contrato-acceso-v1.md) sección 3).
3. Copiar de la consola el usuario, la clave temporal y el código.
4. En el navegador del administrador: activar el equipo con el código, iniciar sesión con la clave temporal y crear la clave definitiva.
5. Si el código venció antes de usarlo, reiniciar la nube: sale un código nuevo.

### 1.4 Token de arranque por HTTP (ADMIN)

Decisión del dueño (S4/N7 de `odd/tasks/portal-conectar-nube.md`): un ADMIN de la nube puede ver o generar el token de arranque y deshabilitar uno anterior. Solo un usuario con nivel `ADMIN` (incluido el administrador propio de la nube, id negativo) puede usar estas rutas; cualquier otro rol recibe `403 {"mensaje":"Acceso denegado"}`.

| Método y ruta | Respuesta | Qué hace |
|---|---|---|
| `GET /api/activacion/token` | `200 {token, expiraEn, emitidoEn}` mientras el token esté pendiente y vigente; `404 {"mensaje":"No hay un token de arranque pendiente"}` si no hay ninguno | Muestra el token en claro leído del archivo 0600 (el proceso en memoria solo guarda su SHA-256), con `Cache-Control: no-store`. No consume ni rota el token. |
| `POST /api/activacion/token` | `201 {token, expiraEn, emitidoEn}` con `Cache-Control: no-store` | Revoca el token anterior (borra archivo y sidecar) y emite uno nuevo con la duración vigente. Es la ruta de emisión: el secreto solo se entrega una vez al ADMIN; la respuesta de activación nunca lo lleva (L16). |
| `DELETE /api/activacion/token` | `204` sin cuerpo; `404 {"mensaje":"No hay un token de arranque pendiente"}` si no hay ninguno | Revoca el token sin reemplazo: borra archivo y sidecar. |

- **Auditoría (R9):** `POST` y `DELETE` registran `arranque.token-emitido` y `arranque.token-revocado` (canal `nube`, actor el ADMIN, con `detalle` sin el token ni su hash) en la misma transacción que el cambio de archivos. Un `GET` no audita.
- **Token vencido:** la activación lo rechaza con el mismo `401 {"mensaje":"Token de arranque invalido"}` que un token inválido o consumido, sin consumir el archivo ni filtrar si existe o venció. `GET` responde `404` (no hay token pendiente vigente).
- **Tras reiniciar:** `prepararConsola` sustituye el token y su sidecar por unos nuevos si no hay instalación activa (R1.4); si la instalación ya está activa, borra ambos (R1.5).

## 2. Comandos de emergencia

Tres comandos independientes, que se ejecutan en el servidor de la nube, más `restablecer-admin` (sección 2.6) para recuperar la clave del administrador de la nube y `habilitar-cambio-instalacion` (sección 2.7) y `exportar-para-instalacion` (sección 2.8) para pasar la instalación a una máquina nueva. No pasan por HTTP, así que funcionan aunque no haya ningún ADMIN con sesión.

### 2.1 Reglas comunes

- **Invocación directa:** `node src/cli/<comando>.js [argumentos]` desde la raíz del repositorio. Los scripts `pnpm purga`, `pnpm cuarentena`, `pnpm revocar-dispositivo`, `pnpm restablecer-admin`, `pnpm habilitar-cambio-instalacion` y `pnpm exportar-para-instalacion` hacen lo mismo.
- **En Docker:** `docker compose run --rm api node src/cli/<comando>.js [argumentos]`. Usa la misma configuración y el mismo volumen `/data` que el servicio.
- **Configuración:** la misma que el servicio (`DATABASE_URL`, `MONGO_URL`, `DATA_DIR`, etc.). Se valida, pero los comandos solo abren Postgres; nunca se conectan a Mongo. Si la configuración es inválida, se imprime el mensaje de configuración (sin valores) y la salida es 2.
- **Ayuda:** `--ayuda` como único argumento imprime la ayuda del comando en la salida estándar y termina con 0, sin leer la configuración.
- **Argumentos incorrectos:** se imprime la línea `Uso: ...` en la salida de errores y la salida es 2. No se cambia nada.
- **Salidas:** los avisos van a la salida estándar; los errores y advertencias, a la salida de errores. Nunca se imprime una credencial, una cadena de conexión ni un mensaje del controlador de la base.

| Código de salida | Significado |
|---|---|
| 0 | Operación hecha |
| 1 | La operación falló o se rechazó (base caída, dispositivo o administrador inexistente, administrador revocado sin `--reactivar`, ninguna instalación registrada o identificador antiguo que no corresponde, instalación sin lotes aplicados, archivo no escrito) |
| 2 | Uso incorrecto o configuración inválida (en `purga`, también falta de `--confirmar`; en `habilitar-cambio-instalacion`, también un identificador mal formado) |

### 2.2 Qué comando usar

| Situación | Comando |
|---|---|
| Se perdió o robó **un** equipo de consulta | `revocar-dispositivo <id>` |
| Puede haber credenciales comprometidas (servidor, credencial de instalación, varios equipos) | `purga --confirmar` |
| Hay que cortar todo el acceso ya mismo, mientras se investiga | `cuarentena` (y, si hace falta, `purga --confirmar`) |
| El administrador de la nube olvidó su clave definitiva (o fue revocado) | `restablecer-admin` (con `--reactivar` si estaba revocado) |
| El servidor local cambia de máquina (la nueva recibe `409 Cambio de instalación no habilitado`) | `habilitar-cambio-instalacion <identificador-antiguo> <identificador-nuevo>` (procedimiento completo: sección 3) |
| La máquina nueva necesita los últimos datos y no hay un respaldo de la máquina antigua | `exportar-para-instalacion` (sección 2.8) |

La cuarentena y la purga son independientes: la cuarentena corta el tráfico durante un día y la purga anula las credenciales. Usadas juntas, ningún token anterior sirve cuando la cuarentena termina.

### 2.3 `purga`

```
$ node src/cli/purga.js --ayuda
Uso: purga [--confirmar]

Purga de emergencia, para cuando el servidor o sus clientes pueden estar comprometidos.
En una sola transacción revoca la instalación activa, todos los dispositivos, todas las sesiones,
los códigos de activación pendientes y las claves temporales; después rota el secreto CSRF.
Los datos replicados, el libro de lotes y las claves definitivas no se modifican.

Opciones:
  --confirmar  aplica la purga; sin esta opción solo explica qué haría y no cambia nada.
  --ayuda      muestra esta ayuda.

Códigos de salida: 0 purga aplicada; 1 la purga falló o no se pudo rotar el secreto CSRF;
2 uso incorrecto, configuración inválida o falta --confirmar.
```

- **Sin `--confirmar`:** explica qué haría, no abre la base y sale con 2.
- **Qué cambia,** en una sola transacción con un evento `purga.ejecutada` (canal `consola`, solo cantidades):
  - la instalación activa pasa a `revocada`;
  - todos los dispositivos activos pasan a `revocada`;
  - todas las sesiones vivas se revocan;
  - los códigos de activación pendientes pasan a `revocado`;
  - las claves temporales vigentes vencen en ese instante.
- **Después del commit** rota el secreto CSRF (`<DATA_DIR>/csrf-secreto`).
- **Qué conserva:** los datos replicados, el libro de lotes, las claves definitivas y los hashes de todas las claves.
- **Lo que imprime:** las cantidades revocadas (`Instalaciones revocadas: N`, `Dispositivos revocados: N`, `Sesiones revocadas: N`, `Códigos de activación revocados: N`, `Claves temporales vencidas: N`) y `Secreto CSRF rotado.`.
- **Si la base no responde:** sale con 1 y no rota el secreto.
- **Si la base se purgó pero el secreto no rotó:** sale con 1 y pide repetir el comando. Repetirlo es seguro: la segunda vez revoca 0 de todo y vuelve a rotar.

Después de una purga:

1. **Reiniciar el servicio.** El proceso en marcha sigue usando el secreto CSRF anterior hasta reiniciarse. Además, el arranque imprime un token de arranque nuevo, porque ya no hay instalación activa.
2. **Volver a activar la instalación** con ese token. La nube imprime un código de dispositivo nuevo. El administrador de la nube se conserva: si ya tenía clave definitiva, la sigue usando; si no, al reiniciar recibe una clave temporal nueva.
   **Si es la misma máquina** (el servidor local envía el mismo `identificador`), la reactivación continúa **la misma instalación**, sin ningún comando: mismo `instalacionId`, credencial nueva, y el servidor local sigue su cadena desde el último `seq` confirmado (el cursor y el libro no cambian). Si es otra máquina, la activación responde `409 Cambio de instalación no habilitado` hasta que el operador ejecute `habilitar-cambio-instalacion` (sección 2.7).
3. **Volver a activar los equipos** de consulta. Todos quedan en el estado `sin-dispositivo`.

### 2.4 `cuarentena`

```
$ node src/cli/cuarentena.js --ayuda
Uso: cuarentena [levantar | estado]

Sin argumentos activa la cuarentena durante 24 horas: toda petición, salvo GET /salud, recibe 503.
La marca queda en el archivo <DATA_DIR>/cuarentena, fuera de la base de datos.

Subcomandos:
  levantar  termina la cuarentena antes de tiempo.
  estado    indica si la cuarentena está activa y hasta cuándo.

Opciones:
  --ayuda   muestra esta ayuda.

Códigos de salida: 0 correcto (si la auditoría falla, se avisa por la salida de errores);
1 no se pudo escribir o borrar la marca; 2 uso incorrecto o configuración inválida.
```

- **Activar** (`cuarentena`): escribe `<DATA_DIR>/cuarentena` con el instante de fin (ahora + 24 h), permisos 0600. Imprime `Cuarentena activada hasta <fecha ISO>.`. El servicio en marcha lo nota en un segundo como máximo.
- **Efecto:** toda petición, salvo `GET /salud`, recibe 503 `{"mensaje":"Servicio en cuarentena"}` con `Retry-After`. Eso incluye los lotes del servidor local, que los conserva y los reenvía cuando la cuarentena termina.
- **Por qué un archivo:** vive fuera de la base, así que nadie con acceso de escritura a la base puede levantarla. Funciona aunque la base esté caída. El evento de auditoría (`cuarentena.activada`) se intenta después; si falla, se avisa por la salida de errores y la salida sigue siendo 0.
- **Marca ilegible:** si el archivo no se puede interpretar, el servicio sigue en cuarentena hasta que se corrija o se levante.
- **Levantar antes** (`cuarentena levantar`): borra el archivo y registra `cuarentena.levantada`. Si no había cuarentena, lo dice y sale con 0.
- **Consultar** (`cuarentena estado`): indica si está activa y hasta cuándo. No usa la base.
- **Qué conserva:** todo. La cuarentena no revoca credenciales ni toca datos; para eso está `purga`.

### 2.5 `revocar-dispositivo`

```
$ node src/cli/revocar-dispositivo.js --ayuda
Uso: revocar-dispositivo <id>

Revoca un dispositivo y cierra sus sesiones en una sola transacción, sin pasar por HTTP.
<id> es el UUID del dispositivo (campo id de GET /api/dispositivos).
Un dispositivo revocado no se puede reactivar: necesita un código de activación nuevo.

Opciones:
  --ayuda  muestra esta ayuda.

Códigos de salida: 0 revocado; 1 no existe, ya estaba revocado o la base no está disponible;
2 uso incorrecto, identificador inválido o configuración inválida.
```

- **Cómo obtener el `id`:** en `GET /api/dispositivos` (con sesión ADMIN) o, sin sesión, en la base: `SELECT id, etiqueta, ultimo_uso_en FROM seguridad.dispositivos WHERE estado = 'activa';`.
- **Qué cambia,** en una sola transacción: el dispositivo pasa a `revocada`, sus sesiones vivas se revocan y queda un evento `dispositivo.revocado` (canal `consola`). Imprime `Dispositivo <id> revocado. Sesiones revocadas: N.`.
- **Qué conserva:** los demás dispositivos y sus sesiones, la instalación y los datos.
- **Errores:** un `id` que no es UUID sale con 2 sin abrir la base. Un dispositivo inexistente o ya revocado sale con 1 y no cambia nada.
- **Último dispositivo:** se puede revocar. Al reiniciar la nube, si hay instalación activa y ningún dispositivo activo, la consola imprime un código nuevo.

### 2.6 `restablecer-admin`

```
$ node src/cli/restablecer-admin.js --ayuda
Uso: restablecer-admin [--reactivar]

Restablece la clave del administrador de la nube (ADMIN_NUBE_USUARIO) cuando la olvidó.
En una sola transacción le asigna una clave temporal generada (vence en CLAVE_TEMPORAL_HORAS),
revoca sus sesiones y registra el evento; después imprime el usuario y la clave temporal una sola vez.
Al iniciar sesión con la clave temporal debe crear una clave definitiva.

Opciones:
  --reactivar  también reactiva al administrador si estaba revocado.
  --ayuda      muestra esta ayuda.

Códigos de salida: 0 clave restablecida; 1 no existe el administrador, está revocado sin --reactivar
o la base no está disponible; 2 uso incorrecto o configuración inválida.
```

- **Para qué sirve:** es la vía de recuperación del administrador de la nube, que no tiene otro ADMIN que le genere una clave temporal por HTTP. Actúa sobre la fila de `seguridad.administradores` cuyo usuario es `ADMIN_NUBE_USUARIO` (por defecto `admin.nube`).
- **Qué cambia,** en una sola transacción:
  - la clave pasa a ser una clave temporal nueva, generada (16 símbolos, 80 bits) y guardada solo como hash bcrypt;
  - la clave temporal vence en `CLAVE_TEMPORAL_HORAS` (24 h por defecto) y obliga a crear una clave definitiva en el siguiente inicio de sesión;
  - la clave anterior deja de servir;
  - las sesiones vivas de ese administrador se revocan;
  - queda un evento `administrador.clave-restablecida` (canal `consola`) con el vencimiento, la cantidad de sesiones revocadas y si hubo reactivación; nunca la clave ni su hash.
- **Lo que imprime,** después de confirmar la transacción y una sola vez:

  ```
  Clave del administrador de la nube restablecida.
  Administrador de la nube: <usuario>
  Clave temporal (debe cambiarla al iniciar sesión): <clave>
  La clave temporal vence el <fecha ISO>
  Sesiones revocadas: N
  ```

  Con `--reactivar` sobre un administrador revocado, se agrega `Administrador reactivado.` después de la primera línea.
- **Administrador revocado:** sin `--reactivar` sale con 1 y no cambia nada. Con `--reactivar` vuelve a `activa` y recibe la clave temporal. Sobre un administrador activo, `--reactivar` solo restablece la clave.
- **Errores:** si no existe un administrador con ese usuario (la instalación nunca se activó o `ADMIN_NUBE_USUARIO` no coincide), sale con 1 y no escribe nada. Si la base no responde, sale con 1 (`Clave no restablecida: ...`). Argumentos desconocidos salen con 2 sin abrir la base.
- **Qué conserva:** los dispositivos, la instalación, las demás cuentas y los datos.
- **Después:** iniciar sesión desde un equipo activado con el usuario y la clave temporal, y crear la clave definitiva. Si la clave temporal vence sin usarse, repetir el comando. Si el servicio se reinicia antes de usarla, el arranque imprime otra clave temporal (sección 1.2) y la del comando deja de servir.

### 2.7 `habilitar-cambio-instalacion`

Decisión del dueño (oleadas L42-L43): la instalación lleva el identificador de la máquina del servidor local; una máquina nueva queda bloqueada hasta que el administrador habilite el cambio por comando, indicando el identificador antiguo y el nuevo, y recibe un token que no se reutiliza. Reemplaza al flujo de aprobación de la oleada D4 (`aceptar-instalacion`, retirado).

```
$ node src/cli/habilitar-cambio-instalacion.js --ayuda
Uso: habilitar-cambio-instalacion <identificador-antiguo> <identificador-nuevo>

Habilita el cambio de la instalación registrada a una máquina nueva (por ejemplo, el servidor local se
reemplazó y la máquina nueva se restauró desde un respaldo). Sin este comando, la nube rechaza la
activación de una máquina con otro identificador.
<identificador-antiguo> es el identificador de la máquina registrada; <identificador-nuevo>, el de la
máquina nueva (de 8 a 128 caracteres: letras, dígitos, punto, guion o guion bajo).
Imprime una sola vez un token de un solo uso que vence en 60 minutos; cada ejecución genera uno nuevo e
invalida el anterior. La máquina nueva se activa con ese token y su identificador: conserva la misma
instalación, su cadena de lotes, los usuarios, dispositivos y sesiones; la credencial de la máquina
antigua deja de funcionar.

Opciones:
  --ayuda  muestra esta ayuda.

Códigos de salida: 0 cambio habilitado; 1 no hay instalación registrada, el identificador antiguo no
corresponde o la base no está disponible; 2 uso incorrecto, identificador inválido o configuración inválida.
```

- **Cuándo usarlo:** el servidor local pasa a otra máquina (por ejemplo, se reemplazó el equipo y la máquina nueva se restauró desde un respaldo con los últimos datos, de la nube o de la máquina antigua). Sin el comando, la activación de la máquina nueva con el token de arranque responde `409 {"mensaje":"Cambio de instalación no habilitado"}` y no escribe nada. Para la **misma** máquina (por ejemplo, después de una purga) no hace falta: basta reactivarla con el token de arranque (sección 2.3).
- **Qué hace,** en una sola transacción, con el mismo bloqueo que la activación: comprueba que `<identificador-antiguo>` es el de la instalación registrada, guarda solo el SHA-256 de un token nuevo (32 bytes aleatorios) junto con el identificador nuevo y un vencimiento de 60 min, reemplazando cualquier token de cambio anterior, y escribe el evento `instalacion.cambio-habilitado` (canal `consola`; el detalle lleva el vencimiento y si reemplazó un token anterior, nunca el token). No abre Mongo y no toca la réplica, el libro, los usuarios, los dispositivos ni las sesiones.
- **Lo que imprime,** una sola vez:

  ```
  Cambio de instalación habilitado para la instalación <instalacionId>.
  Token de cambio de instalación (un solo uso): <token>
  El token vence el <fecha ISO>. Úselo en la máquina nueva con su identificador nuevo; cualquier token de cambio anterior quedó invalidado.
  ```
- **En la máquina nueva:** `POST /api/activacion/instalacion` con `{"token": "<token de cambio>", "etiqueta": "...", "identificador": "<identificador-nuevo>"}` responde 201 con el **mismo** `instalacionId` y una credencial nueva, aunque la instalación siga activa. La credencial de la máquina antigua deja de servir en la petición siguiente. La cadena, el cursor, el libro, la réplica, las claves de la nube de los usuarios, los dispositivos y las sesiones se conservan; la máquina nueva continúa desde el último `seq` confirmado. Queda el evento `instalacion.cambiada` y la consola imprime `Instalacion trasladada a una nueva maquina.`.
- **Token rechazado:** usado, vencido, reemplazado por una ejecución posterior o presentado con otro identificador, recibe la misma respuesta que cualquier token desconocido y no cambia nada.
- **Sin retroceso:** si la cadena de la máquina nueva no coincide con la de la nube (por ejemplo, se restauró un respaldo viejo), sus lotes reciben 409 con `esperado` y no se guarda nada. Restaure primero un respaldo con los últimos datos.
- **Errores:** argumentos incorrectos o un identificador mal formado salen con 2 sin abrir la base; identificadores iguales salen con 2 (`El identificador nuevo debe ser distinto del antiguo.`). Sin instalación registrada (`No hay una instalación registrada.`) o con un identificador antiguo que no corresponde (`El identificador antiguo no corresponde a la instalación registrada.`) sale con 1 y no cambia nada. Si la base no responde, sale con 1 (`Cambio no habilitado: ...`).

### 2.8 `exportar-para-instalacion`

Decisión del dueño (oleadas L44-L45): la nube crea, por comando y **sin publicarla**, una exportación con los últimos datos replicados para que una máquina local nueva continúe la instalación. Los usuarios viajan sin contraseñas. La descarga por HTTP llegará más adelante; hoy no hay ninguna ruta que la sirva. El formato, que es el contrato que importará `api-inventario`, está en [`exportacion-instalacion.md`](exportacion-instalacion.md).

```
$ node src/cli/exportar-para-instalacion.js --ayuda
Uso: exportar-para-instalacion
```

- **Qué hace:** en una sola instantánea de solo lectura, lee el `id` de la instalación registrada (nada más del esquema `seguridad`), su último `seq` aplicado y su `hash`, y las 45 tablas replicadas. Escribe `<RESPALDOS_DIR>/exportaciones/<marca>/`: un archivo NDJSON por tabla y `manifiesto.json` al final, todos con permisos `0600`. No abre Mongo y no cambia nada en la base.
- **En Docker:** se ejecuta en el servicio `respaldo`, que monta `/respaldos`: `docker compose --profile respaldo run --rm respaldo node src/cli/exportar-para-instalacion.js`.
- **Lo que imprime,** una sola vez:

  ```
  Exportación para la instalación <instalacionId> creada (sin publicar) en <ruta>
  Cabeza de la cadena: seq <n>
  ```
- **Errores:** sin instalación registrada (`No hay una instalación registrada: no hay datos que exportar.`) o sin lotes aplicados (`La instalación registrada todavía no tiene lotes aplicados: no hay datos que exportar.`) sale con 1. Si la base no responde o no se puede escribir, sale con 1 (`Exportación no creada: ...`). Cualquier argumento sale con 2 sin abrir la base. Ante cualquier fallo no queda ninguna exportación, ni completa ni parcial.
- **Antes de ejecutarlo:** la máquina antigua ya no envía lotes y `pendientesAplicar` vale 0 (`GET /api/replica/estado`). Si no, la cabeza exportada queda detrás del libro y la nube rechazará con `409` los lotes de la máquina nueva ([`exportacion-instalacion.md`](exportacion-instalacion.md) §6).

## 3. Cambio del servidor local a una máquina nueva

Decisión del dueño (oleadas L42): si se hace en este orden, no hay disparidad entre la máquina nueva y la nube.

1. **Los últimos datos para la máquina nueva,** de una de dos fuentes:
   - un respaldo de la máquina antigua con los últimos datos, restaurado en la máquina nueva; o
   - la exportación de la nube: `exportar-para-instalacion` (sección 2.8), con la máquina antigua detenida y `pendientesAplicar` en 0, importada en la máquina nueva según [`exportacion-instalacion.md`](exportacion-instalacion.md). Los usuarios llegan sin contraseñas y la instalación local las resuelve. La auditoría local empieza con una entrada inicial.
2. **Habilitar el cambio:** `habilitar-cambio-instalacion <identificador-antiguo> <identificador-nuevo>` (sección 2.7). El token de cambio se imprime una vez y vence en 60 minutos.
3. **Activar la máquina nueva** con el token de cambio y su identificador (`POST /api/activacion/instalacion`). Conserva el mismo `instalacionId` y la credencial de la máquina antigua deja de servir. La máquina nueva continúa la cadena desde el último `seq` confirmado (con la exportación: desde `cabeza.seq` + 1, encadenando con `cabeza.hash`).

Si la cadena de la máquina nueva no coincide con la de la nube (respaldo viejo o exportación con pendientes sin aplicar), sus lotes reciben `409` con `esperado` y no se guarda nada. No hay retroceso: hay que volver al paso 1 con datos al día.
