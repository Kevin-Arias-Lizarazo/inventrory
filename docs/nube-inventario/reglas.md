# Reglas de nube-inventario

El repositorio [`nube-inventario`](../../nube-inventario/) es la réplica en la nube, **de solo lectura**, de una instalación local de `api-inventario`. La documentación de conjunto del proyecto está en [`README.md`](README.md).

**Este archivo es el único documento normativo para agentes de `nube-inventario`; el `AGENTS.md` del repositorio hijo solo remite aquí.** Las rutas de código (`src/`, `drizzle/`, `test/`, `reportes/`, `docker-compose*.yml`, `package.json`, `eslint.config.js`) son relativas a la raíz del repositorio hijo, es decir, a `../../nube-inventario/` desde esta carpeta del paraguas; las de documentación (`docs/`, `openspec/`, `odd/`) son relativas a esta carpeta. Los contratos compartidos con los demás repositorios viven en [`../contratos/`](../contratos/).

- Todas las reglas salen de fuentes que ya existen en el repositorio. Cada una cita su fuente; si una regla y su fuente no coinciden, manda la fuente y hay que corregir este archivo.
- `CLAUDE.md` quedó retirado el 2026-12-14, no es normativo y no debe crearse en ningún repositorio. El contrato de la API local, que la nube imita en las lecturas, es [`../api-inventario/reglas.md`](../api-inventario/reglas.md). Las reglas propias de nube-inventario están en este archivo.
- Convención de citas: `tramo3 Ln`, `tramo4 Ln`, `tramo5 Ln` y `oleadas Ln` son entradas del registro (`## Log`) de [`odd/tasks/nube-v1-tramo3-dependencias.md`](odd/tasks/nube-v1-tramo3-dependencias.md), [`nube-v1-tramo4-http.md`](odd/tasks/nube-v1-tramo4-http.md), [`nube-v1-tramo5-activacion.md`](odd/tasks/nube-v1-tramo5-activacion.md) y [`nube-v1-oleadas.md`](odd/tasks/nube-v1-oleadas.md). `Pn` son los puntos de la sección 6 de [`protocolo-sincronizacion.md`](../contratos/protocolo-sincronizacion.md).

## 1. Autoridad y orden de lectura

| Regla | Fuente |
|---|---|
| Fuentes normativas del change `nube-v1`, en este orden: los specs de `openspec/changes/nube-v1/specs/`, después `design.md` y después `tasks.md`. Si el spec y el diseño no coinciden, el spec es el contrato observable; el diseño es lo desactualizado, y se resuelve en `tasks.md`, sección «Spec/design conflicts». | `tasks.md` («Key Learnings», «Spec/design conflicts») |
| Los documentos de `docs/` describen el código. Si un documento contradice el código o el spec, mandan el código o el spec, y el documento se corrige. | Encabezados de `docs/despliegue.md` y `../contratos/protocolo-sincronizacion.md` |
| Las decisiones del dueño se registran textuales, con fecha o con su entrada del registro, y no se reinterpretan. Si el código no coincide con una decisión, el desajuste se registra y se corrige en una unidad propia; nunca se deja la documentación diciendo algo que el código no hace. | oleadas L36 (`auditoria` seguía replicándose), L39 |
| Repositorio paraguas: este repositorio tiene su propio historial. No se editan los repositorios hermanos (`api-inventario`, `inventario-front-end-web`, `app-nube-inventario`) desde una tarea de este. | `../../AGENTS.md` reglas 1-3; `proposal.md` («apply may not write outside `nube-inventario/`»); `tasks.md` línea 3 |
| Lo que le toca a `api-inventario` (cola de salida, cliente de sincronización, `bitacora.js` sobre el núcleo `cadena`, copia de los vectores, vista de pendientes, portal «Conectar a la nube», reportes PDF en el cliente web) es un change aparte en ese repositorio. | `proposal.md` «Out of Scope»; `state.yaml` `follow_up`; protocolo §5 |

## 2. Reglas del dueño que no se negocian

| Regla | Fuente |
|---|---|
| **Solo lectura.** Desde la nube nunca se escribe ni se borra un dato del inventario. Fuera de las rutas de sincronización, activación y sesión, todo es `GET`. | `README.md`; `design.md` «Technical Approach» |
| **Prohibido el arranque automático.** Todos los servicios de los tres archivos compose usan `restart: "no"`; ningún contenedor, servicio ni script se registra para arrancar solo. | `../../AGENTS.md` regla 6; `docker-compose*.yml`; `docs/despliegue.md` §7 |
| **Única excepción:** el programador del anfitrión que lanza una vez al día `docker compose run --rm respaldo`, «mientras haya tenido una conexion con el servidor local». Sin conexión previa, la tarea no respalda nada, lo explica en una línea y termina con `0`. | oleadas L34-L35; `docs/respaldos.md` §4 |
| **Lo que viaja:** «se envian datos del inventario todo menos logs y claves». Se replican exactamente 45 tablas (`TABLAS_V1`). No se replican `auditoria` ni `intentos_login` (son logs), ni `password_hash`, ni contraseñas temporales, ni filas ROOT, ni `esquema_version`, ni nada de `sesiones.db`. | Protocolo §2.7 (decisión del dueño, 2026-12-09); oleadas L36-L37 |
| **Libro de solo anexar.** El libro de lotes de Mongo (`lotes`) es la fuente de verdad: nunca se modifica ni se poda. El usuario de la aplicación solo puede insertar y leer, y el arranque se niega a seguir si tiene más permisos. Postgres es reconstruible a partir del libro. | `design.md` «Sync protocol»; `README.md` «Dos almacenes»; tramo3 L6 (F2) |
| **Una sola instancia.** v1 supone un solo proceso `api` por libro: la exclusión por instalación es un mutex dentro del proceso. | `design.md` «Applier» (AMENDED L14, L15); `docs/despliegue.md` §8 |
| **Cantidades siempre en milésimas** (enteros), en el código y en la documentación. La réplica guarda hoy los importes como `double precision` (los `real` locales): alinearla con centavos enteros está pendiente del dueño (P13) y, mientras siga abierto, se deja la nota «Pendiente del dueño» sin elegir una opción. | Dueño: «siempre en milésimas» (S2); `../../AGENTS.md` regla 6; `../contratos/protocolo-sincronizacion.md` §6 (P13) |
| **Lo más «vanilla» posible.** «me preocupa que una dependencia externa maneje secretos, me gustaria que fuera un poco mas vanila»: el registro JSON es propio (sin pino ni pino-http). No se agrega una dependencia sin la aprobación del dueño. | tramo3 L3; tramo4 L3; `design.md` «Storage pins» (fijaciones aprobadas el 2026-12-05) |
| **Reportes PDF en el cliente web.** La API no genera PDF ni sirve bytes crudos: «yo prefiero en el frontend, porque asi reducimos la superficie de ataque del back». | oleadas L33; `../contratos/contrato-acceso-v1.md` §5.5 |
| **Usuarios de la nube:** clave propia de la nube, nunca la local. La fija una clave temporal aleatoria de 24 h que emite un ADMIN de la nube y que obliga a cambiarla en el primer ingreso. No hay invitaciones (`drizzle/0002_sin_invitaciones.sql`). | Protocolo §3 (P9); tramo5 L4; spec `activacion-dispositivos` R13-R18 |
| **Identificador de máquina y cambio de instalación:** la instalación lleva el identificador de la máquina local. Una máquina distinta queda bloqueada hasta que el operador ejecute `habilitar-cambio-instalacion`. | oleadas L42-L43, L46; protocolo §1.1 |
| **Exportación para una máquina nueva:** la crea un comando de la CLI del administrador y no la publica. Lleva usuarios sin hashes de contraseña. La ruta de descarga queda para después. | oleadas L44-L45, L48; `docs/exportacion-instalacion.md` |

## 3. Stack y versiones

| Regla | Fuente |
|---|---|
| Node **26.13.0** (`.node-version`, `engines`), pnpm **12.16.1** (`packageManager`). Con fnm: `fnm exec --using=26.13.0 -- node ...`. | `package.json`; `.node-version`; `README.md` «Pruebas» |
| Versiones exactas, sin `^` ni `~`. `pnpm-workspace.yaml` exige 7 días de antigüedad (`minimumReleaseAge: 10080`, estricto); si una versión es más nueva, se fija la más reciente que tenga 7 días. Solo `bcrypt` tiene permiso de compilación (`allowBuilds`). `package.json` manda sobre las fijaciones. | `tasks.md` 1.1-1.2; `design.md` «Technical Approach» y «Storage pins»; `pnpm-workspace.yaml` |
| No se instalan dependencias ni se cambia el lockfile sin una autorización explícita del dueño. | tramo3 L2 (autorizó `pnpm install`); regla «vanilla» de la sección 2 |
| ESM con JSDoc `// @ts-check` (`jsconfig.json` con `checkJs`), Express 5, Zod, Drizzle con `pg`, driver `mongodb`, `node:test`. Sin enums: los objetos congelados que hacen de enum están prohibidos; se usan uniones literales en `@typedef` o tablas de catálogo. | `design.md`; `eslint.config.js` (`PROHIBIDO_ENUM`) |
| Solo Docker para desplegar. Los compose vigentes son `docker-compose.yml` (producción), `docker-compose.dev.yml` y `docker-compose.test.yml`. | `proposal.md` «Approach»; `docs/despliegue.md` |

## 4. Arquitectura y capas

Las hace cumplir [`eslint.config.js`](../../nube-inventario/eslint.config.js) solo con reglas del núcleo de ESLint, sin plugins. Están copiadas de las reglas de capas de `api-inventario` (`../api-inventario/reglas.md` §4.2), con los cambios de nube-v1.

| Regla | Fuente |
|---|---|
| Capas: `src/nucleo/` → `src/dependencias/` → `src/config/` → `src/plataforma/` → `src/modulos/<modulo>/` → `src/arranque/` (composición) y `src/cli/` (comandos). `src/main.js` es una entrada mínima que llama a `ejecutarServidor`. | `README.md` «Capas»; `design.md` «Layout» (AMENDED) |
| Solo `src/dependencias/` importa `bcrypt`, `pg` y `mongodb` (`SOLO_DEPENDENCIAS`). | `eslint.config.js` |
| `node:child_process` solo se permite en `src/respaldo.js` y `src/modulos/respaldos/` (`SOLO_RESPALDO`). Los subprocesos (`pg_dump`, `pg_restore`) usan argv fijo, `shell: false`, sin datos del usuario, y la clave va por `PGPASSFILE`, nunca en argv. | `eslint.config.js`; `design.md` «Threat Matrix»; `tasks.md` 9.3 |
| `src/nucleo/**` y `src/modulos/*/dominio.js` no importan librerías ni `node:*`, y solo importan `src/nucleo`. Los `casos-de-uso.js` reciben los puertos por inyección y no importan la plataforma. Un módulo no importa a otro. | `eslint.config.js` |
| Drizzle solo vive en `src/plataforma/db` y en los `repositorio.js`. | tramo3 «Specs» (reglas de capas); `design.md` «Storage pins» |
| Prohibidos `hashSync`, `compareSync` y `genSaltSync` de bcrypt, y `sql.raw` sobre datos del usuario. | `eslint.config.js` (`SINTAXIS_BASE`) |

## 5. Rutas HTTP

| Regla | Fuente |
|---|---|
| Toda ruta se registra con `ruta()` (`src/plataforma/http/ruta.js`), nunca con `app.get`/`router.post`, etc. `ruta()` pone primero la compuerta de credenciales. | `eslint.config.js` (`PROHIBIDO_ROUTER`); `README.md` «Otras reglas»; `tasks.md` «Key Learnings» |
| Cada módulo recibe su `ruta` de `rutas.grupo(nombre)`. Grupos: `sincronizacion`, `activacion-dispositivos`, `sesion`, `consulta` y `sistema`; solo los tres primeros pueden declarar métodos distintos de `GET`. | tramo4 L5 |
| Las rutas de `src/modulos/consulta/` solo pueden ser `GET` (regla `SOLO_GET` de lint y control al arrancar). | `eslint.config.js`; `design.md` «Layout and layer rules» |
| Orden fijo de la cadena: compuerta → sesión → política → regla LECTOR → CSRF → cuerpo JSON → Zod de entrada → controlador → filtro Zod de salida. `acceso` es `'credencial' \| 'autenticado' \| { roles }`. | tramo4 L6-L7 |
| Rutas públicas, lista exacta y sensible a mayúsculas: `GET /salud`, `POST /api/activacion/instalacion` y `POST /api/activacion/dispositivo`. Una ruta o un método sin mapear responde el mismo 401 uniforme. | tramo4 L7, L9, L12 |
| Rutas, cuerpos y mensajes visibles: los de los specs y de `../contratos/contrato-acceso-v1.md`, al pie de la letra. Las lecturas imitan el contrato de la API local (`../api-inventario/reglas.md` y `api-inventario/api/src/modulos/*/rutas.js`). | Spec `consulta` (contrato de referencia); `../contratos/contrato-acceso-v1.md` |

## 6. Errores, registro y conexiones

| Regla | Fuente |
|---|---|
| **Denegar por defecto.** Un único middleware final de errores: solo un `ErrorDominio` (y sus subclases `ErrorSecuencia` y `ErrorLimite`) muestra su `mensaje`. Cualquier otro error responde 500 con un texto genérico en español y `requestId`; el detalle va solo al registro. Un `ErrorInfraestructura` con `disponible: false` responde 503 genérico con `requestId`. | tramo4 L2, S8; tramo3 L4 (a) |
| Los errores de autenticación y de base de datos nunca se filtran: todo error de `pg` o `mongodb` que sale de `src/dependencias/` se envuelve en `ErrorInfraestructura`, cuyo mensaje nunca lleva host, puerto, URI, usuario, clave ni SQL, y su `cause` se guarda saneado (`{nombre, codigo}`). La única excepción es la clave duplicada del libro (`LIBRO_DUPLICADO`). | tramo3 L4 (a, b), L6 (F1) |
| Es obligatorio escuchar los errores de las conexiones inactivas con `pool.on('error', ...)` en `postgres-pg.js` y su equivalente en el `MongoClient`, y esos oyentes solo registran. Sin ellos, el proceso muere cuando reinicia la base. | tramo3 L4 (c); `src/dependencias/postgres-pg.js`, `libro-mongodb.js` |
| Todo código asíncrono se espera con `await`: nada de promesas sueltas. El último recurso del proceso (`unhandledRejection`, `uncaughtException`) registra y termina con 1. | tramo3 L4 (d); tramo4 L2 |
| **Registro propio con redacción.** `registro-json.js` no tiene dependencias y redacta por nombre de clave. La línea de cada petición usa una lista permitida (método, patrón de ruta, estado, duración, `requestId`, `dispositivo_id`) y nunca copia cabeceras, cookies, valores de query ni cuerpos. | tramo3 S2, L3; tramo4 S9, L3, L10 |
| Los secretos de consola (token de arranque, clave temporal del administrador, primer código de dispositivo, token de cambio) salen solo por la salida estándar, a través del puerto `consola`; nunca por el registro JSON ni por HTTP. | tramo5 L12, L16; `docs/despliegue.md` §9; `docs/operacion-seguridad.md` §1 |
| Ningún secreto se guarda en claro: tokens, credenciales y códigos se guardan como SHA-256 (las claves, con bcrypt de costo 12) y se comparan en tiempo constante. | Spec `activacion-dispositivos` R12; tramo3 L7 (3) |
| Una configuración inválida termina con 2 y nombra la variable, nunca su valor. | `README.md` «Variables de entorno»; `design.md` «Docker and config» |

## 7. Base de datos y migraciones

| Regla | Fuente |
|---|---|
| Las migraciones se generan con `pnpm migraciones:generar` (`drizzle-kit generate`) a partir de los esquemas de `src/plataforma/db/esquema/`. Una migración aplicada nunca se edita: el migrador se niega a arrancar si una cambió, falta en el disco o está fuera de orden. Su huella es el sha256 del archivo con fin de línea LF. | `README.md` «Dos almacenes»; tramo3 L7 (4) |
| Cada cambio de esquema es una migración nueva (`drizzle/0000` … `0006`), probada sobre una base vacía y como actualización. | oleadas L37, L46; tramo5 L11 |
| Las columnas de secretos son `*_sha256` con su CHECK; los instantes son `timestamptz`, y los ids, `uuidv7()`. | tramo3 L7 (3) |
| Solo se indexa lo que usan las consultas reales. | tramo3 L10-L11 |

## 8. Pruebas y disciplina de trabajo

| Regla | Fuente |
|---|---|
| **RED primero:** toda prueba de comportamiento se escribe antes que el código y se registra el fallo observado y luego el paso (RED → GREEN). Si una prueba se escribe después del código, se dice en el registro («no RED»). | Registros de `odd/tasks/*.md` (por ejemplo, tramo5 L11, L13; oleadas L29, L37) |
| **Nunca debilitar una comprobación** para que pase una prueba: se corrige el código. Las conclusiones del verificador independiente se corrigen con su propia prueba RED. | tramo5 L17 («no weakening»); tramo4 L12; oleadas L30 |
| Las pruebas de integración usan Postgres y Mongo reales de `docker-compose.test.yml` y se omiten con `t.skip(...)` si falta `DATABASE_URL`, `MONGO_URL` o `MONGO_ROOT_URL`. | `README.md` «Pruebas»; tramo3 T4; `test/**` |
| Los datos temporales de las pruebas se crean fuera del repositorio o en bases desechables, y cada prueba los borra al terminar. | tramo3 L7 (pruebas en bases de usar y tirar); oleadas L27 (stacks huérfanos eliminados) |
| Antes de una corrida de pruebas se revisan las vulnerabilidades de las dependencias y se deja el reporte en `reportes/vulnerabilidades-AAAA-MM-DD.md`. | `tasks.md` 10.6; `../api-inventario/reglas.md` §3 |
| Unidades de trabajo con rutas de escritura disjuntas: un solo dueño a la vez para `drizzle/**`, `src/plataforma/db/esquema/**`, `src/plataforma/http/{app,ruta,puertos}.js`, `src/main.js` y `package.json`. Los documentos de `odd/tasks/` y de `openspec/` los edita solo el coordinador. Un commit Conventional por unidad. | oleadas «Strategy (S0)» |
| Una prueba que falla de forma intermitente no se ignora: se registra y se sigue hasta reproducirla. | oleadas L38 |

## 9. Comandos

Scripts de `package.json`. Si el pnpm global no es 12.16.1, se ejecuta el comando directo (tramo5 L11).

| Uso | Script | Comando directo |
|---|---|---|
| Chequeo de tipos | `pnpm typecheck` | `node node_modules/typescript/bin/tsc --noEmit -p jsconfig.json` |
| Lint (estilo y capas) | `pnpm lint` | `node node_modules/eslint/bin/eslint.js .` (`src test` para solo el código) |
| Pruebas | `pnpm test` | `node --test "test/**/*.test.js"` |
| Servidor | `pnpm start` / `pnpm dev` | `node src/main.js` |
| Migración nueva | `pnpm migraciones:generar` | `drizzle-kit generate` |

Comandos de operación (`purga`, `cuarentena`, `revocar-dispositivo`, `restablecer-admin`, `habilitar-cambio-instalacion`, `exportar-para-instalacion`, `respaldo` y `reconstruir`): [`README.md`](README.md) «Comandos» y [`docs/operacion-seguridad.md`](docs/operacion-seguridad.md). Todos aceptan `--ayuda`.

**Bases de prueba** (puertos 55432 y 57017, ligados a 127.0.0.1):

```sh
docker compose -f docker-compose.test.yml up -d --wait postgres mongo
# definir DATABASE_URL, MONGO_URL y MONGO_ROOT_URL (valores de prueba en README.md «Pruebas»)
node --test "test/**/*.test.js"
docker compose -f docker-compose.test.yml down -v
```

Todo en Docker: `docker compose -f docker-compose.test.yml run --rm api pnpm test`.

Variables que leen las pruebas de integración: `DATABASE_URL`, `MONGO_URL` y `MONGO_ROOT_URL`. Variables del servidor: la tabla de [`README.md`](README.md#variables-de-entorno). Variables de los compose: [`docs/despliegue.md`](docs/despliegue.md) §2. Nunca se escribe un valor real de credencial en un documento ni en una prueba; los de `docker-compose.test.yml` son solo de pruebas.

## 10. Documentación

| Regla | Fuente |
|---|---|
| Español neutro en la documentación y en los mensajes visibles. Los identificadores y nombres de código existentes se conservan. | `../../AGENTS.md` regla 7 |
| En el código, los nombres van en español y los comentarios en inglés (convención del hermano adoptada en el diseño). | `design.md` «Technical Approach»; `proposal.md` «Approach» |
| **Código legible antes que comentarios.** Se busca código que se entienda sin comentarios: nombres claros, funciones cortas y estructura evidente; los comentarios quedan para lo que el código no puede expresar. | Dueño: «intentar hacer codigo legible para no necesitar comentarios» (S3); `../../AGENTS.md` regla 5 |
| El código cambia junto con su documentación: README, `docs/`, specs, `design.md`, `tasks.md` y `state.yaml`. Cada barrido se revisa con enlaces, variables, scripts y mensajes citados. | oleadas L39 (unidad D3) |
| En `openspec/`, el texto reemplazado no se borra: se marca `AMENDED` o `SUPERSEDED`, con su fuente (registro, commit o decisión del dueño). | `design.md`, `tasks.md` y specs (convención en uso) |
| Las decisiones y la evidencia (RED/GREEN, corridas completas, commits) se registran en el `## Log` del documento de `odd/tasks/` que corresponda. | `odd/tasks/*.md` |

## 11. Pendientes del dueño

Están en [`README.md`](README.md#pendiente), en `state.yaml` (`pending_owner_decisions`) y en los puntos abiertos de [`protocolo-sincronizacion.md`](../contratos/protocolo-sincronizacion.md) §6 (P1, P5, P11, P13, P14, P15, P16 y P17). Mientras sigan abiertos, ninguna tarea los da por resueltos: si el código y la documentación no coinciden en uno de ellos (por ejemplo, P13, dinero en `double precision` frente a centavos enteros), se deja una nota «Pendiente del dueño» y no se elige una opción.
