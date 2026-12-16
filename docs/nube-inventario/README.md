# Documentación de nube-inventario

Réplica en la nube, **de solo lectura**, de una instalación local de `api-inventario`. El servidor local (detrás de NAT) sube su historial de cambios en lotes encadenados por hashes; la nube los guarda en un libro de solo anexar y los replica en una base de consulta. Desde la nube nunca se escribe ni se borra un dato del inventario.

Documentación vigente del repositorio [`nube-inventario`](../../nube-inventario/): el repositorio hijo conserva el código, un `README.md` con el arranque y un `AGENTS.md` que remite aquí. Las reglas para agentes son [`reglas.md`](reglas.md), el único documento normativo. Las rutas de código (`src/`, `drizzle/`, `test/`, `reportes/`, `docker-compose*.yml`, `package.json`) son relativas a la raíz de `nube-inventario`; las de documentación (`docs/`, `openspec/`, `odd/`) a esta carpeta del paraguas, y los contratos compartidos con los demás repositorios viven en [`../contratos/`](../contratos/).

> **Estado: change `nube-v1` entregado por tramos en PRs; el trabajo más reciente vive en la rama `feat/token-arranque-duracion` (PR #5).** Los diez tramos están construidos y probados. Los tramos 1 a 4 se entregaron en ramas propias encadenadas (`feat/nube-v1-01-scaffolding` … `feat/nube-v1-04-http`); los tramos 5 a 10 y las unidades posteriores D1 a D6 se entregaron en `feat/nube-v1-05-activacion` (integrada con el PR #4, commit `10f70d3`). Sobre esa base, `feat/token-arranque-duracion` (PR #5) añade el token de arranque con validez ≥ 365 días y las rutas ADMIN para verlo, rotarlo y revocarlo (`20fb10e`), las notificaciones de sincronización (`d30121c`) y los vectores congelados (`9c63df9`, tarea 2.8). Incluyen: andamiaje, núcleo de hashes, dependencias y base de datos, plataforma HTTP, activación de dispositivos, sesiones y comandos de emergencia, recepción de lotes y aplicador a Postgres, 94 rutas de consulta, respaldos con verificación, pruebas de punta a punta, identificador de máquina con cambio de instalación habilitado por comando (D5) y exportación para una máquina nueva (D6). `src/main.js` arranca el servidor completo a través de [`src/arranque/`](../../nube-inventario/src/arranque/). Quedan fuera de v1 los 4 reportes PDF (los arma el cliente web, [contrato §5.5](../contratos/contrato-acceso-v1.md#55-reportes-pdf-se-generan-en-el-cliente)) y las 4 lecturas de `/api/auditoria*` (la auditoría local no se replica). Pendientes: las decisiones del dueño de la sección [Pendiente](#pendiente).

Normas de origen: [`openspec/changes/nube-v1/proposal.md`](openspec/changes/nube-v1/proposal.md), [`design.md`](openspec/changes/nube-v1/design.md), [`tasks.md`](openspec/changes/nube-v1/tasks.md) y las specs de [`openspec/changes/nube-v1/specs/`](openspec/changes/nube-v1/specs/).

## Documentos

| Documento | Contenido |
|---|---|
| [`reglas.md`](reglas.md) | Reglas para agentes: autoridad, reglas del dueño, capas, errores, pruebas y comandos (reemplaza al `AGENTS.md` anterior y al `CLAUDE.md` retirado el 2026-12-14) |
| [`docs/despliegue.md`](docs/despliegue.md) | Primer arranque, proxy inverso, CORS, cookies, usuario de Mongo, volúmenes |
| [`docs/operacion-seguridad.md`](docs/operacion-seguridad.md) | Lo que imprime la consola al arrancar y los comandos de emergencia |
| [`docs/contrato-acceso-v1.md`](../contratos/contrato-acceso-v1.md) | Rutas de activación, sesión y administración para el cliente web |
| [`docs/protocolo-sincronizacion.md`](../contratos/protocolo-sincronizacion.md) | Contrato de sincronización con `api-inventario`: lo que la nube ya implementa y lo que debe hacer el emisor |
| [`docs/respaldos.md`](docs/respaldos.md) | Tarea única `respaldo`: respaldo diario, retención, restauración y reanudación |
| [`docs/exportacion-instalacion.md`](docs/exportacion-instalacion.md) | Formato de la exportación para una máquina local nueva (contrato que importará `api-inventario`) |
| [`test/vectores/README.md`](../../nube-inventario/test/vectores/README.md) | Vectores de prueba compartidos de la cadena de hashes |
| [`reportes/vulnerabilidades-2026-12-10.md`](../../nube-inventario/reportes/vulnerabilidades-2026-12-10.md) | Revisión de vulnerabilidades de las dependencias (tarea 10.6) |
| [`ESTADO-NUBE-V1.md`](../../nube-inventario/ESTADO-NUBE-V1.md) | Traspaso del dueño: decisiones, estado por tramo y pendientes |

## Arquitectura

### Dos almacenes

- **Libro de lotes (MongoDB, colección `lotes`):** fuente de verdad. Guarda cada lote aceptado, encadenado por hashes, y nunca se modifica. El usuario de la aplicación solo puede insertar y leer (rol `libroInsertarLeer` de [`mongo-init/roles.js`](../../nube-inventario/mongo-init/roles.js)); al arrancar se comprueba que no tenga más permisos ([`src/plataforma/libro/preparacion.js`](../../nube-inventario/src/plataforma/libro/preparacion.js)).
- **Modelo de lectura (PostgreSQL):** base reconstruible a partir del libro. Tiene tres esquemas:
  - `replica`: las 45 tablas replicadas de la instalación local (esquema v1, importes en centavos enteros, sin hashes de clave). La auditoría local (`auditoria`) y `intentos_login` no se replican porque son logs (decisión del dueño, [protocolo de sincronización §2.7](../contratos/protocolo-sincronizacion.md)); la migración `0004_sin_auditoria_replicada` borra `replica.auditoria`.
  - `seguridad`: instalaciones, dispositivos, códigos, sesiones, administradores de la nube, límites, alertas y eventos de auditoría encadenados.
  - `operacion`: cursor de aplicación, errores de sincronización y estado de los respaldos.

La nube confirma un lote cuando el libro lo guardó; el aplicador ([`src/modulos/sincronizacion/aplicador/`](../../nube-inventario/src/modulos/sincronizacion/aplicador/)) lleva Postgres al día desde su cursor, un evento por transacción. Las migraciones de Postgres están en [`drizzle/`](../../nube-inventario/drizzle/) y las aplica [`src/plataforma/db/migrador.js`](../../nube-inventario/src/plataforma/db/migrador.js), que se niega a arrancar si una migración aplicada cambió o falta en el disco.

### Capas

El código sigue las capas de `api-inventario`; [`eslint.config.js`](../../nube-inventario/eslint.config.js) hace cumplir las reglas de importación.

| Capa | Carpeta | Contenido | Puede importar |
|---|---|---|---|
| núcleo | [`src/nucleo/`](../../nube-inventario/src/nucleo/) | Errores de dominio, JSON canónico (RFC 8785), cadena de hashes, paginación | Nada fuera de `src/nucleo/` |
| dependencias | [`src/dependencias/`](../../nube-inventario/src/dependencias/) | Adaptadores de bcrypt, `pg`, `mongodb`, cripto, reloj y registro JSON | Únicas que importan `bcrypt`, `pg` y `mongodb` |
| configuración | [`src/config/index.js`](../../nube-inventario/src/config/index.js) | Variables de entorno validadas con Zod | — |
| plataforma | [`src/plataforma/`](../../nube-inventario/src/plataforma/) | `http/` (aplicación Express, `ruta()`, errores), `seguridad/` (compuerta de credenciales, CSRF, sesiones, límites, auditoría, cuarentena), `db/` (esquemas, conexión, migrador), `libro/` (preparación y control del rol) | núcleo, dependencias, configuración |
| módulos | [`src/modulos/`](../../nube-inventario/src/modulos/) | `activacion-dispositivos/`, `sesion/`, `sincronizacion/` (recepción y aplicador), `consulta/` (rutas `GET` y estado de respaldos) y `respaldos/` (tarea `respaldo`) | Un módulo no importa a otro; `dominio.js` solo importa el núcleo |
| arranque | [`src/arranque/`](../../nube-inventario/src/arranque/) | Composición del servidor (`componer.js`), manejo del proceso (`proceso.js`), montaje de la consulta, `GET /salud` y el comando `reconstruir` | Todas las capas |
| comandos | [`src/cli/`](../../nube-inventario/src/cli/) | Comandos de emergencia `purga`, `cuarentena`, `revocar-dispositivo`, la recuperación `restablecer-admin` y `habilitar-cambio-instalacion` y `exportar-para-instalacion` para pasar la instalación a una máquina nueva (ver [`docs/operacion-seguridad.md`](docs/operacion-seguridad.md)) | — |

Otras reglas:

- Las rutas se registran solo con `ruta()` ([`src/plataforma/http/ruta.js`](../../nube-inventario/src/plataforma/http/ruta.js)), que pone primero la compuerta de credenciales.
- `node:child_process` solo se permite en `src/respaldo.js` y `src/modulos/respaldos/`.
- Las rutas de `src/modulos/consulta/` solo pueden ser `GET`.
- `src/main.js` es el punto de entrada: llama a `ejecutarServidor` de [`src/arranque/proceso.js`](../../nube-inventario/src/arranque/proceso.js), que valida la configuración y compone el servidor con [`src/arranque/componer.js`](../../nube-inventario/src/arranque/componer.js) (tarea 6.7).

### Arranque

`componer` hace, en orden: dependencias; migraciones de Postgres (cliente propio de una conexión, con hasta 10 minutos por sentencia); preparación del libro con `MONGO_ADMIN_URL` (si falta, aviso `LIBRO_SIN_ADMINISTRADOR`) y comprobación del rol de `MONGO_URL`; secreto CSRF; lector de cuarentena; compuerta de credenciales; rutas de activación, sesión, sincronización, consulta (incluidas `GET /api/replica/estado` y `GET /api/respaldos/estado`) y `GET /salud`. Después, `iniciar` imprime los secretos de consola (`prepararConsola`), aplica lo pendiente del libro, programa el reintento del aplicador cada 60 s y escucha. Cada lote aceptado dispara el aplicador de su instalación.

Salidas del proceso: `2` si la configuración es inválida (no arranca nada), `1` si falla el arranque (`No se pudo arrancar el servidor: ...`) o hay un error no controlado, `0` al detenerse con `SIGTERM` o `SIGINT` (espera hasta 10 s a las peticiones en curso).

## Variables de entorno

Las valida [`src/config/index.js`](../../nube-inventario/src/config/index.js) al arrancar. Si alguna es inválida, el proceso no arranca e imprime, sin valores, qué variable corregir y una ayuda.

| Variable | Valor por defecto | Significado |
|---|---|---|
| `NODE_ENV` | `development` | `development`, `test` o `production`. En `production` se activa HSTS y se rechaza `COOKIE_SEGURA=false`. |
| `PORT` | `8080` | Puerto de escucha (1 a 65535). |
| `HOST` | `127.0.0.1` | Interfaz de escucha. Vacía equivale al valor por defecto. Las imágenes Docker usan `0.0.0.0` dentro del contenedor. |
| `TZ` | `America/Bogota` | Zona horaria del proceso. |
| `DATA_DIR` | `./data` | Carpeta de datos privados: token de arranque, secreto CSRF y marca de cuarentena. En Docker es `/data`. |
| `RESPALDOS_DIR` | `./respaldos` | Carpeta de los respaldos ([`docs/respaldos.md`](docs/respaldos.md)). En Docker es `/respaldos`. |
| `DATABASE_URL` | obligatoria | Cadena de conexión de PostgreSQL (`postgres://` o `postgresql://`). |
| `MONGO_URL` | obligatoria | Cadena de conexión de MongoDB (`mongodb://`) con el usuario de la aplicación (solo insertar y leer en `lotes`). |
| `MONGO_ADMIN_URL` | (vacía) | Cadena de conexión de MongoDB con un usuario administrador del libro (root o dbOwner de `MONGO_DB`). Solo se usa al arrancar para crear la colección `lotes` y su índice único; el cliente se cierra en seguida. Vacía: no se prepara el libro y se registra el aviso `LIBRO_SIN_ADMINISTRADOR`. |
| `MONGO_DB` | `nube_libro` | Base del libro: letras, números, guion y guion bajo. |
| `CORS_ORIGENES` | vacía | Orígenes exactos del cliente web, separados por coma (ej. `https://nube.empresa.com`), sin `*`, ruta ni barra final. |
| `TRUST_PROXY` | vacía | IP o rango CIDR del proxy inverso, o `loopback`, `linklocal`, `uniquelocal`. Nunca `true`, `*` ni un número. Vacía: no se confía en `X-Forwarded-For`. |
| `PASSWORD_MIN` | `8` | Largo mínimo de una clave nueva (8 a 72). |
| `LOG_NIVEL` | `info` | `fatal`, `error`, `warn`, `info`, `debug`, `trace` o `silent`. El registro JSON trata `debug` y `trace` como `info`. |
| `SYNC_MAX_BYTES` | `5242880` | Tamaño máximo del cuerpo de un lote en bytes (1024 a 52428800). |
| `SYNC_MAX_EVENTOS` | `500` | Máximo de eventos por lote (1 a 5000). |
| `STALE_UMBRAL_HORAS` | `24` | Horas sin sincronizar tras las cuales los datos se marcan desactualizados (1 a 8760). |
| `CODIGO_TTL_MIN` | `15` | Minutos de vigencia de un código de activación de dispositivo (1 a 60). |
| `DISPOSITIVO_TTL_DIAS` | `90` | Días de vigencia de la cookie de dispositivo (1 a 365). |
| `CLAVE_TEMPORAL_HORAS` | `24` | Horas de vigencia de una clave temporal sin usar (1 a 168). |
| `COOKIE_SEGURA` | `true` | `true` o `false`. `false` quita el atributo `Secure` de las cookies; solo para desarrollo sin HTTPS y rechazado en `production`. |
| `ADMIN_NUBE_USUARIO` | `admin.nube` | Usuario del administrador propio de la nube: 3 a 64 caracteres entre minúsculas, números, punto, guion y guion bajo. |

Las pruebas de integración leen además `MONGO_ROOT_URL` (credencial administrativa de Mongo del entorno de pruebas). No es una variable del servidor. Las variables propias de los archivos compose (`API_PUERTO`, `POSTGRES_*`, `MONGO_ROOT_*`, `MONGO_APP_*`) están en [`docs/despliegue.md`](docs/despliegue.md).

## Comandos

Scripts de [`package.json`](../../nube-inventario/package.json). Cada uno equivale a `node <archivo>`; en Docker, `docker compose run --rm api node <archivo> [argumentos]` (salvo `respaldo`, que es otro servicio).

| Script | Comando | Uso |
|---|---|---|
| `pnpm start` | `node src/main.js` | Arranca el servidor (es lo que ejecuta la imagen `api`, con `--permission`) |
| `pnpm dev` | `node --watch src/main.js` | Arranque con recarga, para desarrollo |
| `pnpm test` | `node --test "test/**/*.test.js"` | Conjunto de pruebas ([Pruebas](#pruebas)) |
| `pnpm typecheck` | `tsc --noEmit -p jsconfig.json` | Chequeo de tipos |
| `pnpm lint` | `eslint .` | Reglas de estilo y de capas |
| `pnpm migraciones:generar` | `drizzle-kit generate` | Genera una migración SQL en `drizzle/` a partir de los esquemas |
| `pnpm purga` | `node src/cli/purga.js [--confirmar]` | Purga de emergencia ([`operacion-seguridad.md`](docs/operacion-seguridad.md) §2.3) |
| `pnpm cuarentena` | `node src/cli/cuarentena.js [levantar \| estado]` | Cuarentena de 24 h (§2.4) |
| `pnpm revocar-dispositivo` | `node src/cli/revocar-dispositivo.js <id>` | Revoca un dispositivo (§2.5) |
| `pnpm restablecer-admin` | `node src/cli/restablecer-admin.js [--reactivar]` | Nueva clave temporal del administrador de la nube (§2.6) |
| `pnpm habilitar-cambio-instalacion` | `node src/cli/habilitar-cambio-instalacion.js <identificador-antiguo> <identificador-nuevo>` | Habilita el cambio de la instalación a una máquina nueva: imprime una vez un token de un solo uso (60 min) con el que la máquina nueva conserva la misma instalación y su cadena (§2.7) |
| `pnpm exportar-para-instalacion` | `node src/cli/exportar-para-instalacion.js` | Crea sin publicar, en `<RESPALDOS_DIR>/exportaciones/<marca>/`, la exportación con la que una máquina local nueva continúa la instalación: las 45 tablas replicadas (usuarios sin contraseñas) y la cabeza de la cadena; imprime la ruta y el `seq` de la cabeza (§2.8, formato en [`exportacion-instalacion.md`](docs/exportacion-instalacion.md)). En Docker, en el servicio `respaldo` |
| `pnpm respaldo` | `node src/respaldo.js [restaurar\|reanudar] [--instalacion <uuid>]...` | Respaldo diario, restauración y reanudación ([`respaldos.md`](docs/respaldos.md)); en Docker, `docker compose --profile respaldo run --rm respaldo` |
| `pnpm reconstruir` | `node src/arranque/reconstruir.js` | Vacía la réplica de Postgres y la vuelve a aplicar desde el libro, desde el seq 1. Detenga antes el servicio `api`. Salida: 0 completa, 1 se detuvo o falló, 2 uso o configuración |

Los comandos de `src/cli/`, `respaldo` y `reconstruir` aceptan `--ayuda` como único argumento. Con pnpm, los argumentos van después del nombre del script (`pnpm purga --confirmar`).

## Pruebas

Las pruebas usan `node:test`. Las de integración usan un Postgres y un Mongo reales de [`docker-compose.test.yml`](../../nube-inventario/docker-compose.test.yml) (sin volúmenes, credenciales publicadas solo para pruebas). Si faltan `DATABASE_URL`, `MONGO_URL` o `MONGO_ROOT_URL`, las pruebas que las necesitan se omiten.

### Todo en Docker

```sh
docker compose -f docker-compose.test.yml run --rm api pnpm test
docker compose -f docker-compose.test.yml down -v
```

El servicio `api` de ese archivo arranca antes `postgres` y `mongo` y espera a que estén sanos.

### Node en el equipo, bases en Docker

Requiere Node 26.13.0 (fijado en `.node-version` y en `engines`; con fnm: `fnm exec --using=26.13.0 -- node ...`) y las dependencias instaladas con pnpm 12.16.1 desde `pnpm-lock.yaml`.

1. Levantar solo las bases (puertos 55432 y 57017, ligados a 127.0.0.1):

   ```sh
   docker compose -f docker-compose.test.yml up -d --wait postgres mongo
   ```

2. Definir las variables (bash; en PowerShell, `$env:NOMBRE = "valor"`):

   ```sh
   export DATABASE_URL=postgres://nube:nube-test@127.0.0.1:55432/nube
   export MONGO_URL='mongodb://libro_app:libro-app-test@127.0.0.1:57017/nube_libro?authSource=nube_libro'
   export MONGO_ROOT_URL='mongodb://root:root-test@127.0.0.1:57017/?authSource=admin'
   ```

3. Ejecutar las pruebas, el chequeo de tipos y el lint:

   ```sh
   node --test "test/**/*.test.js"
   node node_modules/typescript/bin/tsc --noEmit -p jsconfig.json
   node node_modules/eslint/bin/eslint.js src test
   ```

   Son los comandos de los scripts `pnpm test`, `pnpm typecheck` y `pnpm lint` (este último revisa todo el repositorio). Los scripts necesitan pnpm 12.16.1; con un pnpm global más viejo, ejecutar los comandos directamente.

4. Al terminar, borrar las bases de prueba:

   ```sh
   docker compose -f docker-compose.test.yml down -v
   ```

Ningún archivo compose arranca solo: todos los servicios usan `restart: "no"`. La única excepción es el programador del anfitrión que lanza el respaldo diario, por decisión del dueño (oleadas L34): «los respaldos del host seria la excepcion a dicha regla, mientras haya tenido una conexion con el servidor local». Mientras no haya habido conexión, la tarea no respalda nada y termina con `0` ([`docs/respaldos.md`](docs/respaldos.md) sección 4).

## Estado por tramo

El change se entrega en diez tramos (tabla «Suggested Work Units» de [`tasks.md`](openspec/changes/nube-v1/tasks.md)).

| Tramo | Contenido | Estado | Detalle |
|---|---|---|---|
| 1 | Andamiaje, capas de lint, Docker, configuración | Hecho | [`tasks.md`](openspec/changes/nube-v1/tasks.md) fase 1 |
| 2 | Núcleo: errores, JCS, cadena de hashes, vectores | Hecho, salvo el congelado de los vectores (2.8) | [`test/vectores/README.md`](../../nube-inventario/test/vectores/README.md) |
| 3 | Dependencias, esquemas Drizzle, migrador, libro | Hecho | [`odd/tasks/nube-v1-tramo3-dependencias.md`](odd/tasks/nube-v1-tramo3-dependencias.md) |
| 4 | Plataforma HTTP: `ruta()`, compuerta, CSRF, sesiones, límites | Hecho | [`odd/tasks/nube-v1-tramo4-http.md`](odd/tasks/nube-v1-tramo4-http.md) |
| 5 | Activación de dispositivos, sesiones, claves temporales, purga y cuarentena | Hecho y verificado (sin bloqueos; correcciones de la verificación aplicadas) | [`odd/tasks/nube-v1-tramo5-activacion.md`](odd/tasks/nube-v1-tramo5-activacion.md) |
| 6 | Sincronización: recepción, aplicador, estado, arranque (`main.js`) | Hecho: recepción, aplicador, `reconstruir` y arranque completo | [`tasks.md`](openspec/changes/nube-v1/tasks.md) fase 6 |
| 7 | Consulta: catálogo de rutas, listados, frescura, grupo A | Hecho y montado en el arranque | [`tasks.md`](openspec/changes/nube-v1/tasks.md) fase 7 |
| 8 | Consulta: grupo B (movimientos, alertas, tablero, búsqueda, administración) | Hecho y montado; quedan fuera de v1 los 4 reportes PDF (los arma el cliente web) y las 4 lecturas de `/api/auditoria*` (la auditoría local no se replica). Catálogo: 94 rutas servidas y 16 excluidas | [`tasks.md`](openspec/changes/nube-v1/tasks.md) fase 8 |
| 9 | Respaldos y tarea única `respaldo` | Hecho: respaldo verificado, retención, restauración, reanudación, `GET /api/respaldos/estado` y la condición de conexión previa (excepción del programador del anfitrión) | [`docs/respaldos.md`](docs/respaldos.md) |
| 10 | Pruebas de punta a punta y documentación | Hecho: e2e (10.1), README, despliegue, respaldos y reporte de vulnerabilidades; el protocolo (10.5) sigue como borrador para el cambio de `api-inventario` | [`tasks.md`](openspec/changes/nube-v1/tasks.md) fase 10 |

Los tramos 6 a 10 se construyeron en oleadas paralelas: [`odd/tasks/nube-v1-oleadas.md`](odd/tasks/nube-v1-oleadas.md). Última corrida completa registrada: 757 pruebas, 757 correctas, con Postgres y Mongo reales, después de la unidad D5 (oleadas L47). La unidad D6 (exportación) pasó sus pruebas enfocadas (8/8 y 3/3), el chequeo de tipos y el lint (oleadas L48).

## Pendiente

- **Decisiones del dueño:** si se hace un *upsert* de la marca `corrupto` durante una restauración (hoy suele ser un `UPDATE` de 0 filas); la integración de las ramas abiertas (los tramos ya se entregaron como PRs; el trabajo más reciente está en `feat/token-arranque-duracion`, PR #5); qué roles emiten y revocan códigos (hoy, solo ADMIN); límites provisionales de sincronización ([protocolo](../contratos/protocolo-sincronizacion.md) P15); dónde se copian y cómo se cifran los respaldos fuera del equipo.
- **Puntos abiertos del protocolo** ([§6](../contratos/protocolo-sincronizacion.md#6-puntos-abiertos)), pendientes del dueño: forma definitiva de `cambios[]` (P1), 503 fuera del spec (P5), rotación de la credencial (P11), dinero y cantidades: el spec pide centavos enteros y la réplica guarda los `real` locales como `double precision` (P13), `schemaVersion` 1 inferido (P14) y detección de divergencias (P17).
- **Exportación (D6):** la ruta de descarga queda para después; que `pendientesAplicar` valga 0 está documentado pero no se exige (oleadas L48).
- **Prueba intermitente:** una falla sin identificar en una corrida completa (oleadas L38), que no se repitió (L41, L47).
- **Tarea 2.8:** hecha en `feat/token-arranque-duracion` (`9c63df9`, vectores congelados y digests cruzados); falta integrar la rama a `main`.
- **Cambio de seguimiento en `api-inventario`:** cola de salida y cliente de sincronización, migración de `bitacora.js` al núcleo `cadena`, copia de los vectores, vista local de pendientes y portal de conexión a la nube con carga inicial — implementado en `api-inventario` rama `feat/sincronizacion-nube-v1` (PR #2 abierto); los reportes PDF ya se generan en el cliente web. Evidencia: [`api-inventario/sincronizacion-nube.md`](../api-inventario/sincronizacion-nube.md) y [protocolo §5](../contratos/protocolo-sincronizacion.md#5-obligaciones-del-emisor-lista-para-el-change-de-api-inventario).
