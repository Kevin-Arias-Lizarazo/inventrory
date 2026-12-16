# Despliegue de nube-inventario

> **Estado: change `nube-v1`, tarea 10.3.** Este documento describe el despliegue con [`docker-compose.yml`](../../../nube-inventario/docker-compose.yml). La imagen del servicio `api` ejecuta `src/main.js`, que compone y arranca el servidor completo (tarea 6.7 de [`tasks.md`](../openspec/changes/nube-v1/tasks.md)); el orden del arranque está en la [sección 8](#8-lo-que-hace-el-arranque-mainjs-tarea-67).
> Fuentes: [`docker-compose.yml`](../../../nube-inventario/docker-compose.yml), [`Dockerfile`](../../../nube-inventario/Dockerfile), [`mongo-init/roles.js`](../../../nube-inventario/mongo-init/roles.js), [`src/config/index.js`](../../../nube-inventario/src/config/index.js) y [`src/plataforma/http/app.js`](../../../nube-inventario/src/plataforma/http/app.js). Si este documento las contradice, mandan ellas.

## 1. Servicios

| Servicio | Imagen | Qué hace |
|---|---|---|
| `api` | `Dockerfile`, etapa `final` | Servidor de la nube. Sistema de archivos de solo lectura, usuario `node`, sin capacidades (`cap_drop: [ALL]`, `no-new-privileges`), `/tmp` en memoria. Puerto publicado solo en `127.0.0.1:${API_PUERTO:-8080}`. Node corre con `--permission`: solo lee `/app`, `/data` y `/tmp`, y solo escribe en `/data` y `/tmp`. |
| `postgres` | `postgres:18-alpine` | Modelo de lectura (esquemas `replica`, `seguridad` y `operacion`). Sin puerto publicado. |
| `mongo` | `mongo:8.0` | Libro de lotes, fuente de verdad. Sin puerto publicado. Al crearse por primera vez ejecuta `mongo-init/roles.js`. |
| `respaldo` | `Dockerfile`, etapa `respaldo` (perfil `respaldo`) | Tarea única de respaldo, `docker compose --profile respaldo run --rm respaldo`: respaldo diario verificado, retención, restauración y reanudación ([`respaldos.md`](respaldos.md)). |

`api` espera a que `postgres` y `mongo` estén sanos (`depends_on` con `condition: service_healthy`).

## 2. Archivo `.env`

`docker-compose.yml` no trae secretos. Los toma del entorno o de un archivo `.env` junto al compose, que Git ignora. Si falta una variable obligatoria, `docker compose` se detiene con `set <VARIABLE>`.

| Variable | Obligatoria | Uso |
|---|---|---|
| `POSTGRES_USER`, `POSTGRES_PASSWORD` | Sí | Usuario y clave de Postgres al crear la base |
| `POSTGRES_DB` | No (`nube`) | Nombre de la base de Postgres |
| `MONGO_ROOT_USER`, `MONGO_ROOT_PASSWORD` | Sí | Administrador de Mongo; solo lo usa el script de inicio |
| `MONGO_APP_USER`, `MONGO_APP_PASSWORD` | Sí | Usuario de la aplicación con rol limitado ([sección 5](#5-usuario-de-mongo-con-rol-limitado)) |
| `MONGO_DB` | No (`nube_libro`) | Base del libro; la usan Mongo y `api` |
| `DATABASE_URL` | Sí | Conexión de `api` a Postgres |
| `MONGO_URL` | Sí | Conexión de `api` a Mongo, **con el usuario de la aplicación** |
| `MONGO_ADMIN_URL` | No (vacía) | Conexión de administrador del libro, solo al arrancar ([sección 5](#5-usuario-de-mongo-con-rol-limitado)) |
| `CORS_ORIGENES` | No (vacía) | [Sección 4](#4-cors-y-cookies) |
| `TRUST_PROXY` | No (vacía) | [Sección 3](#3-proxy-inverso-y-trust_proxy) |
| `API_PUERTO` | No (`8080`) | Puerto del equipo anfitrión, ligado a `127.0.0.1` |

Ejemplo con valores de relleno (reemplazar cada `<...>`):

```sh
POSTGRES_USER=nube
POSTGRES_PASSWORD=<clave-postgres>
MONGO_ROOT_USER=root
MONGO_ROOT_PASSWORD=<clave-root-mongo>
MONGO_APP_USER=libro_app
MONGO_APP_PASSWORD=<clave-app-mongo>
DATABASE_URL=postgres://nube:<clave-postgres>@postgres:5432/nube
MONGO_URL=mongodb://libro_app:<clave-app-mongo>@mongo:27017/nube_libro?authSource=nube_libro
MONGO_ADMIN_URL=mongodb://root:<clave-root-mongo>@mongo:27017/?authSource=admin
CORS_ORIGENES=https://nube.empresa.com
TRUST_PROXY=172.18.0.1
```

- Dentro de la red del compose los servidores se llaman `postgres` y `mongo`.
- `authSource` es la base del libro (`MONGO_DB`), porque ahí crea el usuario el script de inicio.
- Una clave con caracteres especiales (`@`, `:`, `/`, `?`, `#`, `%`) va codificada en la URL (por ejemplo, `@` como `%40`).

**Variables que el compose no pasa.** El servicio `api` recibe solo `NODE_ENV=production`, `HOST`, `PORT`, `DATA_DIR`, `DATABASE_URL`, `MONGO_URL`, `MONGO_ADMIN_URL`, `MONGO_DB`, `CORS_ORIGENES` y `TRUST_PROXY`; `TZ` viene de la imagen (`America/Bogota`). Las demás variables del [README](../README.md#variables-de-entorno) (`PASSWORD_MIN`, `CODIGO_TTL_MIN`, `COOKIE_SEGURA`, `ADMIN_NUBE_USUARIO`, etc.) toman su valor por defecto. Para cambiar una, hay que agregarla a la sección `environment` del servicio `api`.

Si la configuración es inválida, el proceso no arranca e imprime qué variable corregir, sin mostrar su valor.

## 3. Proxy inverso y `TRUST_PROXY`

El puerto de `api` solo escucha en `127.0.0.1` del anfitrión. Para exponer la nube hace falta un proxy inverso en el mismo equipo (nginx, Caddy, etc.) que termine HTTPS y reenvíe a `http://127.0.0.1:8080`.

**Cabeceras que el proxy debe enviar:**

- `X-Forwarded-For` con la IP del cliente. Los límites por IP (por ejemplo, los de la activación y los de la compuerta de credenciales) y los eventos de auditoría usan esa IP.
- `X-Forwarded-Proto: https`. Una escritura con cabecera `Origin` solo se acepta si ese origen está en `CORS_ORIGENES` o es el mismo sitio (`<protocolo>://<host>`); sin esta cabecera el protocolo sería `http`.
- `Host` original.

**`TRUST_PROXY`.** Express solo cree en `X-Forwarded-*` si la conexión viene de una dirección de esta lista. Vacía (por defecto), se ignoran y todos los clientes parecen tener la IP del proxy, así que comparten los límites por IP.

- Use la IP o el rango CIDR desde el que el **contenedor** ve al proxy. Con el proxy en el anfitrión, suele ser la puerta de enlace de la red del compose (por ejemplo, `172.18.0.1`). Se consulta con `docker network inspect <proyecto>_default`, campo `Gateway`.
- `loopback` no sirve en ese caso: dentro del contenedor, el proxy no es `127.0.0.1`.
- Valores rechazados al arrancar: `true`, `*` y números de saltos. Se aceptan IP, CIDR y las palabras `loopback`, `linklocal` y `uniquelocal`, separadas por coma.

**Tamaño del cuerpo.** El servidor admite hasta 1 MB por petición y hasta `SYNC_MAX_BYTES` (5 MB por defecto) en `POST /api/sincronizacion/lotes`. El límite del proxy debe ser al menos ese (en nginx, el valor por defecto de `client_max_body_size` es 1 MB).

Ejemplo mínimo para nginx (adaptar nombre, certificados y puerto):

```nginx
server {
    listen 443 ssl;
    server_name api.empresa.com;
    # ssl_certificate y ssl_certificate_key según su certificado
    client_max_body_size 5m;

    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

En producción el servidor envía HSTS (un año, con subdominios).

## 4. CORS y cookies

- **`CORS_ORIGENES`:** origen exacto del cliente web (`https://nube.empresa.com`), varios separados por coma. Sin `*`, sin ruta y sin barra final; un valor inválido impide el arranque. Vacía: ningún origen ajeno puede leer las respuestas. Una escritura desde un origen que no está en la lista recibe 403 `Acceso denegado`.
- **Mismo sitio:** las cookies son `SameSite=Strict`, así que el cliente web y la API deben compartir dominio registrable (por ejemplo, `app.empresa.com` y `api.empresa.com`). Detalle en [`contrato-acceso-v1.md`](../../contratos/contrato-acceso-v1.md) sección 2.
- **`COOKIE_SEGURA`:** por defecto `true`, y las cookies `dispositivo_token`, `refresh_token` y `csrf` llevan `Secure` (solo viajan por HTTPS). `false` quita ese atributo y solo sirve para desarrollo sin HTTPS; con `NODE_ENV=production` se rechaza al arrancar. `docker-compose.yml` no la pasa, así que en producción siempre vale `true`. En [`docker-compose.dev.yml`](../../../nube-inventario/docker-compose.dev.yml), si hace falta, se agrega `COOKIE_SEGURA: "false"` al `environment` de `api`.

## 5. Usuario de Mongo con rol limitado

El libro de lotes solo se anexa. Para que ni la aplicación pueda reescribirlo, `api` se conecta con un usuario que solo puede **insertar y leer** en la colección `lotes`.

- **Creación:** [`mongo-init/roles.js`](../../../nube-inventario/mongo-init/roles.js) crea, en la base `MONGO_DB`, el rol `libroInsertarLeer` (acciones `insert` y `find` sobre `lotes`) y el usuario `MONGO_APP_USER` con ese rol. Sin `MONGO_APP_USER` o `MONGO_APP_PASSWORD`, el script falla.
- **Solo la primera vez:** la imagen de Mongo ejecuta los scripts de `/docker-entrypoint-initdb.d` únicamente cuando el volumen `libro-data` está vacío. Cambiar después `MONGO_APP_USER` o `MONGO_APP_PASSWORD` en `.env` no cambia el usuario creado; hay que hacerlo a mano con `mongosh` como administrador.
- **Nunca el administrador en `MONGO_URL`:** al arrancar, la nube comprueba que el usuario tenga exactamente `insert` y `find` sobre `lotes` (y solo lectura en lo demás), y además intenta modificar y borrar para confirmar que no puede. Si tiene más permisos, se niega a arrancar con `El usuario de la aplicación no tiene exactamente los permisos de insertar y leer sobre el libro de lotes; use un rol de solo insertar y leer` ([`src/plataforma/libro/preparacion.js`](../../../nube-inventario/src/plataforma/libro/preparacion.js)).
- **Colección e índice:** el usuario de la aplicación (`MONGO_URL`) puede crear la colección `lotes`, pero no su índice único `{instalacionId, seq}` ni listar colecciones. Para que el arranque cree el índice, defina `MONGO_ADMIN_URL` en el `.env` con un usuario root o dbOwner de `MONGO_DB`, por ejemplo `mongodb://<admin>:<clave>@mongo:27017/?authSource=admin`. Se usa solo al arrancar y el servidor cierra esa conexión antes de atender peticiones. Es idempotente: puede quedar definida o vaciarse después del primer arranque. Si un libro ya arrancó sin ella, arranque una vez con `MONGO_ADMIN_URL` para crear el índice.

## 6. Volúmenes

| Volumen | Montado en | Contenido |
|---|---|---|
| `api-data` | `/data` de `api` (`DATA_DIR`) | `bootstrap-token` (token de arranque, 0600, se borra al activar la instalación), `csrf-secreto` (secreto CSRF, lo rota `purga`), `cuarentena` (marca de cuarentena) |
| `pg-data` | `/var/lib/postgresql` de `postgres` | Modelo de lectura; reconstruible desde el libro |
| `libro-data` | `/data/db` de `mongo` | Libro de lotes: **fuente de verdad**, nunca se poda |
| `respaldos` | `/respaldos` de `respaldo` | Respaldos: volcado, exportación del libro y manifiesto de cada día ([`respaldos.md`](respaldos.md)) |

`docker compose down -v` borra los volúmenes del perfil activo, también el libro. El volumen `respaldos` solo se borra si el comando nombra el perfil: `docker compose --profile respaldo down --volumes` (comprobado en la [verificación real 2026-12-16](#verificación-real-2026-12-16)). En producción se usa `docker compose down` sin `-v`.

## 7. Sin arranque automático

Todos los servicios de los tres archivos compose tienen `restart: "no"`. Ningún contenedor vuelve a arrancar solo tras un fallo o un reinicio del equipo: el operador lo arranca con `docker compose up -d`. La única excepción es el respaldo diario. El dueño lo decidió así (oleadas L34): «los respaldos del host seria la excepcion a dicha regla, mientras haya tenido una conexion con el servidor local». El operador registra a mano en el anfitrión un programador que ejecuta `docker compose run --rm respaldo` una vez al día; el servicio `respaldo` sigue con `restart: "no"`, y nada lo reintenta fuera del único reintento del mismo día UTC. Mientras ninguna instalación se haya conectado, la tarea no respalda nada, lo explica en una línea y termina con `0` ([`respaldos.md`](respaldos.md) sección 4).

Tenga en cuenta que **cada arranque sin instalación activa genera un token de arranque nuevo** e invalida el anterior ([`operacion-seguridad.md`](operacion-seguridad.md) sección 1.2).

## 8. Lo que hace el arranque (`main.js`, tarea 6.7)

`src/main.js` llama a `ejecutarServidor` ([`src/arranque/proceso.js`](../../../nube-inventario/src/arranque/proceso.js)), que valida la configuración y compone el servidor con [`src/arranque/componer.js`](../../../nube-inventario/src/arranque/componer.js) en este orden. Si un paso falla, el proceso imprime `No se pudo arrancar el servidor: <motivo> (<nombre> <código>)` en la salida de errores, cierra lo que abrió y termina con 1; una configuración inválida termina con 2 sin abrir nada.

| Paso | Dónde está | Qué hace |
|---|---|---|
| Configuración | `src/config/index.js` | La valida e imprime el error sin traza si es inválida |
| Migraciones de Postgres | `src/plataforma/db/migrador.js`, `drizzle/` | Las aplica con un cliente propio de una conexión (hasta 10 minutos por sentencia); se niega a arrancar si una aplicada cambió o falta |
| Libro de lotes | `src/plataforma/libro/preparacion.js` | Crea colección e índice (`prepararLibro`, con `MONGO_ADMIN_URL`, y cierra esa conexión en seguida; sin ella, aviso `LIBRO_SIN_ADMINISTRADOR`) y comprueba el rol de `MONGO_URL` (`verificarRolLibro`) |
| Secreto CSRF | `leerOCrearSecretoCsrf` en `src/plataforma/seguridad/secreto-csrf.js` | Lee o crea `<DATA_DIR>/csrf-secreto` |
| Cuarentena | `crearLectorCuarentena` en `src/plataforma/seguridad/cuarentena.js` | Pasa el lector a la aplicación para que respete `<DATA_DIR>/cuarentena` |
| Rutas | `src/modulos/activacion-dispositivos/`, `src/modulos/sesion/`, `src/modulos/sincronizacion/`, `src/arranque/consulta.js`, `src/arranque/salud.js` | Activación, sesión, recepción de lotes, las 94 rutas `GET` del catálogo de consulta, `GET /api/replica/estado`, `GET /api/respaldos/estado` y `GET /salud` |
| Consola de arranque | `prepararConsola` en `src/modulos/activacion-dispositivos/consola.js` | Imprime token de arranque, clave temporal y código de dispositivo ([`operacion-seguridad.md`](operacion-seguridad.md) sección 1) |
| Aplicador | `src/modulos/sincronizacion/aplicador/` | Aplica lo pendiente de cada instalación, reintenta cada 60 s y corre tras cada lote aceptado |

La tarea `respaldo` es aparte (`src/respaldo.js`, `src/modulos/respaldos/`, [`respaldos.md`](respaldos.md)). Los comandos de `src/cli/` (`purga`, `cuarentena`, `revocar-dispositivo`, `restablecer-admin`, `habilitar-cambio-instalacion` y `exportar-para-instalacion`) no dependen de `main.js`, pero sí de que las migraciones ya estén aplicadas.

**Una sola instancia.** La recepción y el aplicador se serializan por instalación dentro del proceso. v1 supone **un solo proceso `api`** por libro: no levante réplicas del servicio.

**Reconstruir la réplica.** `docker compose stop api` y después `docker compose run --rm api node src/arranque/reconstruir.js`: vacía las tablas replicadas, los cursores y los errores de aplicación, y vuelve a aplicar el libro desde el seq 1. Termina con 0 si todas las instalaciones llegaron a la cabeza del libro y con 1 si alguna se detuvo.

## 9. Primer arranque


1. Crear el archivo `.env` ([sección 2](#2-archivo-env)).
2. Arrancar: `docker compose up -d`. La primera vez Mongo crea el usuario de la aplicación.
3. Leer la consola: `docker compose logs api`. Sin instalación activa, imprime el token de arranque:

   ```
   Token de arranque de la instalacion (un solo uso): <token>
   Tambien quedo en <DATA_DIR>/bootstrap-token (solo lectura del propietario).
   ```

4. Activar la instalación desde el servidor local con ese token. La consola imprime entonces el usuario del administrador de la nube (`ADMIN_NUBE_USUARIO`), su clave temporal y el código del primer dispositivo.
5. Seguir los pasos del operador de [`operacion-seguridad.md`](operacion-seguridad.md) sección 1.3.

Lo que imprime la consola en cada caso, y qué se vuelve a emitir en cada reinicio, está en [`operacion-seguridad.md`](operacion-seguridad.md) sección 1. Los secretos salen solo por la salida estándar del proceso, nunca por el registro JSON ni por HTTP; Docker conserva esa salida en el registro del contenedor, así que el acceso a `docker compose logs` debe limitarse a los operadores.

Comandos de emergencia en Docker: `docker compose run --rm api node src/cli/<comando>.js [argumentos]` ([`operacion-seguridad.md`](operacion-seguridad.md) sección 2).

`GET /salud` responde `200 {"estado":"ok"}` sin tocar las bases y también durante la cuarentena; sirve como sonda de vida del proxy o del monitoreo.

## Verificación real 2026-12-16

Primera corrida del compose de producción (`docker-compose.yml`, perfil por defecto y perfil `respaldo`) con Docker Desktop 29.10.1 y Docker Compose v5.8.1. Los secretos fueron un `.env` desechable fuera del repositorio (claves aleatorias, `CORS_ORIGENES=http://localhost:5173`, `TRUST_PROXY=loopback`, `API_PUERTO=8080`) pasado con `--env-file`. Al terminar se ejecutó `down --volumes`: no quedaron contenedores ni volúmenes del proyecto.

| Paso | Resultado |
|---|---|
| `docker compose --env-file <tmp> up -d --build` | Construyó la imagen `api` (32 s, con capas base en caché) y levantó `postgres` y `mongo`, ambos sanos. `api` **terminó con código 1** (bloqueo 1). |
| Migraciones de Postgres | Aplicadas las 8 (`0000_inicial` a `0007_notificaciones`) antes del fallo. |
| Libro de lotes (Mongo) | La colección `lotes` y su índice único `instalacion_seq_unico` sobre `{instalacionId, seq}` se crearon con `MONGO_ADMIN_URL`, sin aviso `LIBRO_SIN_ADMINISTRADOR`. El usuario `libro_app` existe con el rol `libroInsertarLeer` en `nube_libro`. |
| `GET /salud`, activación de la instalación, reinicio de `api` | **No verificados**: `api` nunca llegó a escuchar (bloqueo 1). |
| `docker compose --env-file <tmp> --profile respaldo run --rm --no-deps respaldo` | La imagen `respaldo` se construyó, pero el contenedor **terminó con código 127** (bloqueo 2). |
| `docker compose --env-file <tmp> down --volumes` | Quitó los contenedores, la red y los volúmenes `api-data`, `pg-data` y `libro-data`. El volumen `respaldos` queda y solo se borra con `--profile respaldo` ([sección 6](#6-volúmenes)). |

### Bloqueo 1: `api` no arranca con el modelo de permisos de Node

Después de aplicar las migraciones, la consola del contenedor imprime:

```text
No se pudo arrancar el servidor: fsync API is disabled when Permission Model is enabled. (Error ERR_ACCESS_DENIED)
```

El `CMD` de la imagen corre Node 26.13.0 con `--permission`, y ese modelo deshabilita `fsync`. El arranque escribe el secreto CSRF con `escribirPorTemporal` ([`secreto-csrf.js`](../../../nube-inventario/src/plataforma/seguridad/secreto-csrf.js)), que llama `await fd.sync()`. Se reprodujo dentro de la propia imagen: con los mismos permisos, `writeFileSync('/data/...')` funciona y `fsyncSync` falla con `ERR_ACCESS_DENIED` y ese mismo mensaje. El fallo es siempre el mismo en cada arranque y detiene el servidor antes de escuchar, así que con este compose no se puede activar la instalación ni atender consultas. El mismo patrón (`f.sync()`) está en `src/modulos/respaldos/almacen.js` y `src/modulos/exportacion/exportacion.js`, hoy fuera del modelo de permisos.

### Bloqueo 2: la imagen `respaldo` no ejecuta Node

El contenedor del respaldo termina con

```text
Error loading shared library libatomic.so.1: No such file or directory (needed by /usr/local/bin/node)
Error relocating /usr/local/bin/node: __atomic_compare_exchange: symbol not found
```

La etapa `respaldo` del `Dockerfile` copia `/usr/local/bin/node` desde `node:26.13.0-alpine` a `postgres:18-alpine` e instala solo `libstdc++`; el binario necesita además `libatomic`. El respaldo diario no corre hasta agregar ese paquete a la etapa `respaldo` ([`respaldos.md`](respaldos.md)).

### Lo que sí quedó verificado

El compose exige las variables obligatorias, construye las dos imágenes, `postgres` y `mongo` pasan su `healthcheck`, las migraciones se aplican, el índice único del libro se crea con `MONGO_ADMIN_URL` y el usuario de la aplicación existe con el rol limitado.
