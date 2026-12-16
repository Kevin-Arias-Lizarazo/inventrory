# Reglas de la API de Inventario (`api-inventario`)

El repositorio [`api-inventario`](../../api-inventario/) contiene **solo la API de Inventario** (Node.js/Express/Drizzle/SQLite), en `api/`. El cliente HTTP vive en otro repositorio y no forma parte de ese árbol.

**Este archivo es el único documento normativo de la API y manda.** Si otro documento lo contradice, gana este archivo. El `AGENTS.md` del repositorio hijo solo remite aquí; `CLAUDE.md` no existe. La implementación en `api/src/` es la referencia de comportamiento. Salvo que se indique otra cosa, las rutas de código de este documento son relativas a la raíz del repositorio `api-inventario`.

> **Tareas pendientes:** los contratos de datos por fase están en [`ROADMAP.md`](ROADMAP.md). Revisar allí antes de empezar una sesión de desarrollo. El resto de la documentación de la API está indexado en [`README.md`](README.md).

## Skills del proyecto

| Skill | Cuándo | Ruta |
| --- | --- | --- |
| `contrato-api-y-paginacion` | Nuevo listado, `/paginado`, filtros u orden: contrato de listado paginado y su prueba | [`api-inventario/.claude/skills/contrato-api-y-paginacion/SKILL.md`](../../api-inventario/.claude/skills/contrato-api-y-paginacion/SKILL.md) |
| `modulo-api-drizzle` | Nuevo módulo, Drizzle, migración o puerto: capas hexagonales y cableado | [`api-inventario/.claude/skills/modulo-api-drizzle/SKILL.md`](../../api-inventario/.claude/skills/modulo-api-drizzle/SKILL.md) |
| `entorno-pruebas-api` | `pnpm test`, typecheck, lint, compose de pruebas y suites HTTP | [`api-inventario/.claude/skills/entorno-pruebas-api/SKILL.md`](../../api-inventario/.claude/skills/entorno-pruebas-api/SKILL.md) |
| `despliegue-onpremise-api` | Desplegar: on-premise, proxy inverso, TLS, `TRUST_PROXY`, `CORS_ORIGENES`, `SPA_DIR` | [`api-inventario/.claude/skills/despliegue-onpremise-api/SKILL.md`](../../api-inventario/.claude/skills/despliegue-onpremise-api/SKILL.md) |
| `backup-restauracion-api` | Backup, restauración manual, C03 y uploads | [`api-inventario/.claude/skills/backup-restauracion-api/SKILL.md`](../../api-inventario/.claude/skills/backup-restauracion-api/SKILL.md) |
| `iterar-seguridad-usabilidad` | Iterar mejoras de seguridad y usabilidad válidas para despliegue en servidor y on-premise (1 cliente + 1 servidor) | [`api-inventario/.claude/skills/iterar-seguridad-usabilidad/SKILL.md`](../../api-inventario/.claude/skills/iterar-seguridad-usabilidad/SKILL.md) |

## 0. Modo de trabajo (obligatorio)

1. **Modo actual: SOLO ESCRIBIR CÓDIGO.** No ejecutes `pnpm`, `npm`, `node`, `docker`, pruebas,
   migraciones, linters ni `git commit/push` hasta que el usuario escriba literalmente
   **"puedes ejecutar"**. Leer archivos (`cat`, `grep`, `ls`) sí está permitido. Los comandos de la
   sección 3.2 documentan cómo se ejecuta cuando ese permiso existe; no lo conceden.
2. Responde al usuario en **español**, corto y directo. Sin relatar cada paso.
3. Si una instrucción del usuario contradice este archivo, pregunta antes de hacerlo (una sola pregunta).
4. Si no estás seguro de un dato del contrato actual, **léelo del código en `api/src/`**; no lo inventes.
5. Al terminar una tarea: lista de archivos creados/cambiados, qué quedó pendiente y qué decisiones tomaste.
6. **No modifiques el contrato HTTP existente** salvo que el usuario lo pida expresamente: la
   funcionalidad nueva va en endpoints nuevos.
7. Convención del dueño: nombres de recursos, entidades y módulos en **español**;
   comentarios de código en **inglés**.
8. **Código legible antes que comentarios** (regla del dueño: «intentar hacer código legible para no
   necesitar comentarios»). Nombres claros y funciones cortas en lugar de comentarios que expliquen el
   código; el comentario queda para lo que el código no puede decir (una restricción externa, un porqué
   no evidente).

## 1. Qué se construye

La API en `api/` expone **el mismo contrato HTTP** heredado: mismas rutas, métodos, nombres de campos
JSON, códigos de estado y mensajes de error `{"mensaje": "..."}` en español. Los clientes HTTP no
deben notar cambios, salvo estos puntos deliberados:

| # | Cambio |
|---|---|
| C1 | `/archivos/*` exige URL firmada (HMAC, 10 min). La API devuelve `fotoUrl`/`firmaUrl` ya firmadas al serializar. |
| C2 | SSE `/api/cambios/suscripcion` exige sesión vía cookie HttpOnly `sse_token` (path `/api/cambios`), emitida en login/renovar. |
| C3 | `POST /api/instalacion/completar` exige un token de un solo uso escrito en `/data/install-token` y en el log de arranque. |
| C4 | `DELETE` de documentos de negocio **anula** (marca `anulado_en/anulado_por/motivo_anulacion`), responde 204 igual. |
| C5 | Todo el dinero en la API (entrada y salida) va en centavos enteros; el frontend formatea. |
| C6 | /api/facturas se unifica en /api/compras: la compra es la factura del proveedor (precios, total, pagos y saldo por documento); dinero guardado en centavos. |

Cualquier otra diferencia contra el contrato HTTP documentado es un error. El detalle de negocio de C4, C5 y C6 está en la sección 6.1.

## 2. Stack fijo (versiones exactas, sin `^` ni `~`)

| Paquete | Versión | Tipo |
|---|---|---|
| Node.js | 26.13.0 | runtime (imagen `node:26.13.0-alpine` fijada por digest) |
| pnpm | 12.16.1 | gestor (plan B: 11.28.9) |
| express | 5.3.0 | prod |
| zod | 4.6.7 | prod |
| cors | 2.8.6 | prod |
| bcrypt | 6.0.0 | prod (plan B: bcryptjs 3.0.3) |
| helmet | 8.3.0 | prod |
| express-rate-limit | 8.7.1 | prod |
| cookie-parser | 1.4.7 | prod |
| multer | 2.5.0 | prod |
| drizzle-orm | 0.45.4 | prod (NO usar 1.0 RC) |
| drizzle-zod | 0.8.3 | prod |
| better-sqlite3 | 13.0.3 | prod |
| decimal.js | 10.6.0 | prod |
| pino | 10.4.0 | prod |
| pino-http | 11.0.0 | prod |
| pdfkit | 0.20.2 | prod |
| csv-parse | 7.0.3 | prod |
| yauzl | 3.4.0 | prod |
| drizzle-kit | 0.31.11 | dev |
| typescript | 6.0.3 | dev (solo `tsc --checkJs`; NO 7.x todavía) |
| @types/node | 26.6.5 | dev |
| @types/express | 5.0.6 | dev |
| eslint | 10.13.0 | dev |

No agregues dependencias nuevas sin preguntar. Si hace falta una, propón versión exacta y por qué.

## 3. Normas

- **Todo corre en Docker** (dev, pruebas y producción con la misma imagen base). Nadie instala Node en el host.
- **pnpm**, nunca npm (npm solo para `npm install -g pnpm@12.16.1` dentro del Dockerfile).
  `package.json` con `"engines": {"node": "26.13.0"}` y `"packageManager": "pnpm@12.16.1"`.
- `pnpm-workspace.yaml` obligatorio:
  ```yaml
  minimumReleaseAge: 10080
  minimumReleaseAgeStrict: true
  trustPolicy: no-downgrade
  blockExoticSubdeps: true
  strictDepBuilds: true
  engineStrict: true
  saveExact: true
  allowBuilds:
    better-sqlite3: true
    bcrypt: true
    esbuild: false
  ```
  Una excepción a la cuarentena (por ejemplo, un parche de seguridad urgente) va en `minimumReleaseAgeExclude`
  con versión exacta y justificación en el reporte de vulnerabilidades.
- **JavaScript ESM + JSDoc**, `// @ts-check` en la primera línea de **todo** archivo `.js`.
  JSDoc en estilo compatible con TypeScript 7: `@typedef`, tipos de función `(a: string) => void`,
  **prohibidos** `@enum`, `@class` y la sintaxis Closure `function(string): void`.
- Nunca `pnpm audit --fix` automático. Nunca `drizzle-kit push`.

### 3.0 Verificación de vulnerabilidades antes de las pruebas

Antes de cada corrida de pruebas (cuando se permita ejecutar) y antes de cada despliegue. Si ya hay un reporte
de menos de 24 h para el mismo `pnpm-lock.yaml` y la misma imagen, se reutiliza.

1. **Verificación automática** (necesita internet; en desarrollo o CI, nunca en el equipo del cliente):
   `pnpm ci` (valida el lockfile contra la cuarentena y la política de confianza), `pnpm audit --prod --json`,
   `pnpm audit --json`, `osv-scanner` sobre `pnpm-lock.yaml`, consulta a `https://nodejs.org/dist/index.json`
   (falla si existe una 26.x más nueva marcada `security: true`) y `trivy image` sobre la imagen construida.
2. **Búsqueda en la web:** por cada fila de la sección 2, incluidos Node y pnpm, buscar
   `<paquete> <versión> vulnerability CVE` en fuentes oficiales (blog de vulnerabilidades de nodejs.org,
   Security Releases de expressjs.com, GitHub Security Advisories).
3. **Informar siempre:** reporte `vulnerabilidades-AAAA-MM-DD.md` en esta carpeta (`docs/api-inventario/` del paraguas) con una tabla: paquete, versión, aviso
   (CVE o GHSA con enlace), severidad, si llega a producción, versión corregida y acción propuesta. Si no hay
   hallazgos, el reporte lo dice y lista qué se consultó. El reporte nuevo reemplaza al anterior: los reportes
   vencidos se borran (su texto queda en el historial de git).
4. **Decidir:** severidad crítica o alta en producción, en Node o en pnpm detiene las pruebas hasta que el
   dueño decida actualizar o aceptar con justificación escrita. Media, baja o solo desarrollo: se informa y se sigue.
5. **Nunca arreglos automáticos:** ningún script ejecuta `pnpm audit --fix`; un cambio de versión entra con su reporte.

Última verificación registrada: [vulnerabilidades-2026-12-16.md](vulnerabilidades-2026-12-16.md). Riesgos aceptados
(solo desarrollo, no llegan a producción), según esa verificación: V1 `esbuild` ≤ 0.24.2 vía `drizzle-kit` y
V2 `minimatch` < 11.0.8 vía `eslint`. Pendiente de decisión del dueño, registrado en el mismo reporte:
`cross-spawn` 7.0.6 vía `eslint` (crítica y altas, solo desarrollo; no se acepta) y Node.js 26.13.0
(severidad alta en Node, §3.0.4 detiene las pruebas hasta que el dueño actualice el pin o acepte con
justificación escrita).

### 3.1 Prohibido: arranque o reinicio automático (regla del dueño)

Ningún contenedor, servicio ni programa del proyecto puede levantarse solo. **No se habilita por ningún motivo**, ni en desarrollo ni en producción:

- En todos los `docker-compose*.yml` va `restart: "no"`. Prohibido `always`, `unless-stopped` y `on-failure`.
- Prohibido usar `docker run --restart` con cualquier valor que no sea `no`.
- Prohibido registrar Docker Desktop o cualquier script del proyecto en el inicio de Windows: clave `Run` del registro, carpeta de Inicio o tareas programadas.

Los contenedores se levantan y se detienen siempre a mano.

### 3.2 Comandos

Solo con permiso de ejecución (sección 0, regla 1). Los compose files están en `api/`; ejecutar desde la raíz del repositorio `api-inventario`.

```bash
docker compose -f api/docker-compose.dev.yml up --build
docker compose -f api/docker-compose.test.yml up --build \
  --abort-on-container-exit --exit-code-from pruebas
docker compose -f api/docker-compose.prod.yml up --build -d
docker compose -f api/docker-compose.prod.yml down
```

Local, con Node 26.13.0 y pnpm 12.16.1:

```bash
cd api
pnpm install
pnpm dev
pnpm test
pnpm typecheck
pnpm lint
pnpm migraciones:generar
```

`pnpm migraciones:generar` produce SQL versionado; **nunca** `drizzle-kit push`. `GET /api/instalacion/estado` debe responder `{"pendiente":true}` en una base nueva. `docker compose down -v` borra base, uploads, sesiones, logs y backups: no ejecutarlo si hay datos que conservar. La guía de pruebas está en [`GUIA-PRUEBAS.md`](GUIA-PRUEBAS.md).

## 4. Arquitectura (hexagonal + interfaces de dependencias)

```text
api/
├── src/
│   ├── main.js                # raíz de composición: config, dependencias, BD, app y arranque
│   ├── config/                # variables de entorno validadas con Zod
│   ├── nucleo/                # ErrorDominio, tipos marcados (Centavos, Milesimas...), diff, paginación, dinero; SIN dependencias
│   ├── dependencias/          # INTERFACES DE DEPENDENCIAS (ver 4.1)
│   ├── plataforma/
│   │   ├── http/              # Express, ayudante ruta(), errores, cabeceras, CORS, SPA opcional
│   │   ├── seguridad/         # sesiones, CSRF, políticas, intentos de login, límites
│   │   ├── auditoria/         # bitácora encadenada por hash + log de accesos JSONL
│   │   ├── db/                # Drizzle: conexión, esquema, migrador, listados, integridad, respaldos, transacciones
│   │   ├── archivos/          # subidas (magic bytes) y URLs firmadas
│   │   └── cambios/           # SSE
│   └── modulos/<modulo>/
│       ├── dominio.js         # tipos, fábricas, reglas puras (solo importa src/nucleo)
│       ├── casos-de-uso.js    # orquesta; recibe puertos por inyección
│       ├── repositorio.js     # Drizzle + mapeo fila <-> dominio
│       ├── esquemas.js        # Zod + mapeo DTO <-> dominio
│       └── rutas.js           # registra rutas con ruta()
├── drizzle/principal/*.sql    # migraciones numeradas de inventario.db
├── drizzle/sesiones/*.sql     # migraciones de sesiones.db
└── test/                      # node --test
```

Módulos actuales en `api/src/modulos/`:

- **Personas y RRHH:** `empleados`, `contratos`, `catalogos-prestaciones`, `minutas`, `entregas`.
- **Inventario y compras:** `inventario`, `asignaciones`, `devoluciones`, `ordenes-compra`, `compras`, `proveedores`, `importacion`, `reportes`.
- **Proyectos:** `proyectos`, `detalle-proyecto`, `gastos-proyecto`.
- **Plataforma:** `auth`, `usuarios`, `instalacion`, `respaldo`, `auditoria`, `busqueda`, `dashboard`, `historial`, `sistema`.

Módulo de referencia completo: `api/src/modulos/proveedores/`.

### 4.1 `src/dependencias/` — interfaces de dependencias

Cada librería de terceros que usa la lógica de la app se envuelve aquí detrás de un contrato propio,
para poder cambiarla sin que el resto se entere.

- `contratos.js`: solo `@typedef` de las interfaces (`Hasher`, `Registro`, `Reloj`, `Aleatorio`,
  `Resumen`, y después `GeneradorPdf`, `LectorCsv`, `LectorZip`, `Decimal`).
- Una implementación por archivo: `hasher-bcrypt.js`, `registro-pino.js`, `reloj-sistema.js`,
  `cripto-node.js`, etc.
- `index.js`: `crearDependencias(config)` decide qué implementación se usa (único lugar a cambiar).
- **Solo `src/dependencias/` puede importar** `bcrypt`, `pino`, `decimal.js`, `pdfkit`, `csv-parse`, `yauzl`.
- Express, Drizzle y Zod NO se envuelven: son el adaptador mismo y quedan encerrados en
  `plataforma/http` + `rutas.js`, `plataforma/db` + `repositorio.js`, y `esquemas.js` + `config/`.

### 4.2 Reglas de capas (se verifican con `no-restricted-imports` en `eslint.config.js`)

1. `dominio.js` y `src/nucleo/` no importan librerías, `node:*`, `#plataforma`, `#dependencias` ni otros módulos.
2. `casos-de-uso.js` no importa librerías ni `#plataforma`; recibe todo por parámetros (puertos `@typedef`).
3. Los tipos inferidos (`z.infer`, `$inferSelect`) no salen de su adaptador. Mapeadores explícitos:
   `aComando(dto)`, `aSalida(entidad)`, `aDominio(fila)`, `aFila(entidad)`.
4. Ningún módulo importa a otro módulo; la composición se hace en `main.js`. Si un módulo necesita datos o
   acciones de otro (por ejemplo, asignaciones mueve stock de inventario), declara un puerto en su
   `casos-de-uso.js` y `main.js` lo conecta.
5. **Sin enums**: lo que el negocio cambia es tabla catálogo (como `niveles_acceso`); lo fijo es unión de
   literales en un `@typedef` del módulo dueño. Acciones de auditoría como texto `recurso.accion`.
6. Dinero siempre en centavos y cantidades **siempre en milésimas** (regla del dueño: «siempre en milésimas»),
   con tipos marcados (`Centavos`, `Milesimas`) y fábricas (`centavos()`, `milesimas()`, `aMilesimas()` en
   `src/nucleo/tipos.js`). Los cálculos de dinero se hacen con el puerto `Decimal`, nunca con `+` de floats.
7. Errores de dominio: `ErrorDominio(codigo, mensaje, tipo)`; el adaptador HTTP lo traduce
   (`invalido`→400, `no-autorizado`→401, `prohibido`→403, `no-encontrado`→404, `conflicto`→409).

### 4.3 Rutas: siempre con `ruta()`

```js
ruta({
  metodo: 'PUT', path: '/api/proveedores/:id',
  acceso: { roles: ['ADMIN', 'SUPERVISOR', 'USUARIO'] }, // o 'publico' | 'autenticado'
  entrada: { params: IdParams, body: ProveedorEntrada },  // esquemas Zod: z.object descarta claves desconocidas (contrato heredado)
  salida: ProveedorSalida,                                // schema Zod, o null si responde 204
  handler: async (datos, ctx) => ...,
});
```

- El servidor **no arranca** si falta `acceso`, `entrada` o `salida`.
- Prohibido `app.get/post/...` o `router.get/post/...` fuera de `plataforma/http/ruta.js`.
- `ruta()` aplica en orden: política → regla LECTOR (solo GET/HEAD/OPTIONS salvo `permiteLector: true`)
  → CSRF en escrituras (salvo `csrf: false`) → validación Zod → handler → filtrado con esquema de salida.
- Opciones adicionales: `precondicion(req)` (chequeo barato tras la política y **antes** de leer el cuerpo;
  puede leer cabeceras, nunca el cuerpo), `estado: 201` en los POST que crean, `multipart`, y
  `salida: 'crudo'` cuando el handler escribe en `ctx.res` (PDF, CSV, archivos).
- El registro ordena los paths de más específico a más general, así que los segmentos estáticos (`/paginado`, `/tipo/:id`) preceden a los parámetros.
- GET usa query params; POST/PUT/PATCH/DELETE usan JSON. Excepciones: `multipart/form-data` para subidas, `application/octet-stream` para descargas y `text/event-stream` para SSE.

### 4.4 Convenciones de implementación de un módulo

- `esquemas.js`: entradas con `z.object` (descarta campos desconocidos; nunca `z.strictObject`) e
  `id: z.unknown().optional()` en PUT/POST.
- Listados: `consultaDesdeParams(query)` + `paginar(c, CONFIG, { contar, listar, base? })` de
  `#plataforma/db/listados.js`; historiales con `movimientos: true` (orden `fecha desc, id desc` y
  validación de `fechaDesde/fechaHasta`); campos anidados (`proveedor.nombre`) con `leftJoin` en el repositorio.
- Transacción: puerto `transaccion(fn)` síncrono; el trabajo asíncrono (bcrypt, archivos) va **antes**.
- Auditoría dentro de la transacción: `auditor.registrar(ctx, { accion: 'recurso.accion', entidad: { tipo, id }, antes, despues, motivo })`,
  acciones en minúsculas.
- SSE (C16): el caso de uso llama `notificador.publicar('<recurso>')` dentro de la transacción. En `main.js`
  `transaccion` y `notificador` salen de `crearTransaccion({ sqlite, publicar: cambios.publicar })`; nunca se
  pasa `cambios` a un módulo. Cada stream queda ligado a su sesión y se cierra si la sesión se cierra, bloquea o vence.
- Archivos (C1): guardar `fotoUrl`/`firmaUrl` con `firmador.normalizar(url)` y devolverlas con `firmador.firmar(url)`.
- Anulación (C4): facturas, pagos, compras, devoluciones, órdenes de compra, ajustes, movimientos, asignaciones,
  entregas, contratos y minutas. Los listados y totales excluyen anulados y, si afecta stock, se genera
  **movimiento compensatorio**. Los catálogos sin historia se borran físicamente (y se audita).
- Cableado en `main.js`: `crearRepositorioX(...)` → `crearCasosX({ repo, transaccion, auditor, notificador, ... })`
  → `registrarRutasX(rutas.ruta, casosX)`.
- Base de datos: tablas Drizzle en `src/plataforma/db/esquema/<area>.js`, re-exportadas en `esquema/index.js`.
  Migraciones en `drizzle/principal/NNNN_nombre.sql` (siguiente número libre) con índices para los filtros del
  paginado. **Un archivo de migración ya aplicado no se edita jamás** (el migrador aborta si cambia su SHA-256), y
  los `.sql` requieren finales de línea LF (`*.sql text eol=lf` en `.gitattributes`).
- `GET /api/movimientos-*` no son endpoints muertos: alimentan las actualizaciones por SSE y las suites de contrato.
- Arranque: `HOST` vale `127.0.0.1` por defecto (Docker fuerza `0.0.0.0` dentro del contenedor y publica
  `127.0.0.1:8080`); los temporales viven en `DATA_DIR/tmp` (0700, se vacía al arrancar); los fallos de arranque
  se explican en una línea en español (`src/plataforma/diagnostico-arranque.js`).

## 5. Seguridad y auditoría (no negociable)

- Tokens opacos de 256 bits; en BD (`sesiones.db`) solo su SHA-256. Access 10 min (Bearer), refresh 12 h (cookie
  `refresh_token`, HttpOnly, SameSite=Strict, path `/api/auth`) **rotado en cada renovación**
  (`POST /api/auth/renovar`); reutilizar un refresh rotado revoca la sesión.
- Sesiones en `sesiones.db` aparte. Cambiar nivel, bloquear o cambiar contraseña revoca las sesiones del usuario.
- bcrypt costo 12 para hashes nuevos; verificar los hashes heredados `$2a$10$` y rehashear tras login correcto.
  Solo `hash`/`compare` asíncronos. Rechazar contraseñas > 72 bytes UTF-8. Usuario inexistente: comparar
  contra hash ficticio. Mínimo de longitud configurable (default 8 = comportamiento actual).
- Intentos de login persistentes en SQLite, por usuario (retardo progresivo hasta 30 s) y por IP (bloqueo temporal).
- CSRF doble envío firmado: `GET /api/auth/csrf` devuelve `{token}` y cookie firmada; header `X-XSRF-TOKEN`,
  que debe usar el token **del body**, no el de la cookie.
  Exentas: login, cambiar-contrasena-usuario, csrf, instalacion.
- Cambio de clave propio en `/api/auth/cambiar-contrasena`; para terceros, `/api/auth/cambiar-contrasena-usuario`
  (ADMIN cambia USUARIO/LECTOR; ROOT solo al admin; cambiar la clave de root → 400).
- CORS con `CORS_ORIGENES` exactos por entorno (dev: `http://localhost:5173`, `http://127.0.0.1:5173`),
  `credentials: true`, nunca `'*'`; escrituras con `Origin` ajeno → 403.
- `trust proxy` desactivado salvo lista explícita. Helmet con CSP. `x-powered-by` off.
- Body JSON máx 1 MB, multipart 10 MB. Errores 500 sin traza, con `requestId`.
- Instalación: `GET /api/instalacion/estado` → `{pendiente:true}` mientras no exista root. `POST /api/instalacion/completar`
  (multipart: `rootPassword`, opcional `adminPassword`, `db`, `uploads`) exige token de un solo uso (C3) en
  `X-Install-Token` o en el campo `tokenInstalacion`; el token se lee en `/data/install-token` y en el log, cambia en
  cada reinicio y se borra al completar. Devuelve `secretoRecuperacion` y, si aplica, `adminPasswordTemporal` una sola vez.
- SSE (C2): `/api/cambios/suscripcion` exige la cookie HttpOnly `sse_token`. C16: las notificaciones por recurso se
  acumulan en la transacción y se publican **una sola vez tras el commit**; si hay rollback se descartan.
- `/archivos/*` (C1): URL firmada HMAC con expiración de 10 min; la API serializa `fotoUrl`/`firmaUrl` ya firmadas.
- **Auditoría**: tabla `auditoria` en el MISMO archivo `inventario.db`, escrita **en la misma transacción**
  que el cambio (si falla, rollback). Solo inserción (triggers `RAISE(ABORT)` en UPDATE/DELETE).
  Cadena de hashes: `hash = sha256(json_canonico(evento sin hash) + hashPrevio)`.
  Campos: `seq, id, fecha, actor{usuarioId,username,nivel,sesionId}, origen{ip,requestId,ruta},
  accion, entidad{tipo,id}, cambios[{op,path,antes,despues}], motivo, resultado, hashPrevio, hash`.
  Redactar `passwordHash`, contraseñas, tokens y secretos. `GET /api/auditoria` es solo ADMIN.
- **Log de accesos** (depuración): conservar el formato actual — JSONL diario `log_dd_MM_yyyy.jsonl`
  y `log_get_dd_MM_yyyy.jsonl` con campos `fecha,usuario,rol,ip,metodo,ruta,recurso,accion,resultado,
  duracionMs,detalle`, más `requestId`. Nunca contraseñas ni secretos.
- better-sqlite3 es síncrono: el trabajo asíncrono (bcrypt) va ANTES de `db.transaction(tx => ...)`,
  y la función de la transacción es síncrona.

## 6. Datos del contrato actual que hay que respetar

- Tablas con columnas snake_case, definidas en `api/drizzle/`. `usuarios(id, username, password_hash, nombre, nivel_acceso,
  activo, fecha_creacion, ultimo_acceso, fecha_bloqueo, motivo_bloqueo)`;
  `niveles_acceso(id, codigo, nombre, usuario_raiz_id)`; `proveedores(id, nombre, telefono, correo, direccion)`.
- Niveles: ROOT, ADMIN, SUPERVISOR, USUARIO, LECTOR. Root se identifica por `niveles_acceso.usuario_raiz_id`
  de la fila ROOT, no por nombre. Root no inicia sesión (el actor operativo de respaldos es ADMIN; la regla ROOT
  es defensiva). Admin solo crea/gestiona SUPERVISOR, USUARIO, LECTOR;
  no se toca a sí mismo ni a root. **No existe borrado físico de usuarios**: bloquear es `activo=false` con
  `fechaBloqueo`/`motivoBloqueo`; desbloquear limpia esos campos.
- Paginación: `{contenido, pagina, tamano, total, totalPaginas}`; `pagina` default 0; `tamano` default 50,
  máx 100 (auditoría default 30). Query: `pagina, tamano, q, orden, dir` + filtros por campo con lista blanca;
  filtro desconocido → 400 `"Campo de filtro desconocido: <campo>"`; orden no permitido → 400
  `"Campo de orden no permitido: <campo>"`; LIKE con escape de `%` y `_`, insensible a mayúsculas.
  Filtros y orden en SQL, nunca en memoria.
- Respuesta de usuario: `{id, username, nombre, nivel, activo, fechaCreacion, ultimoAcceso, fechaBloqueo, motivoBloqueo}`.
- Login: `{accessToken, usuario}`. Instalación: `{usuario, secretoRecuperacion, adminPasswordTemporal}`.
- Mensajes: copiar textualmente los vigentes (p. ej. "Credenciales inválidas",
  "Demasiados intentos fallidos. Espere unos minutos", "No es posible cambiar la contraseña de root").
- El frontend envía en PUT el objeto completo (puede incluir `id`): los esquemas de entrada deben aceptar
  `id` opcional e ignorarlo.

### 6.1 Contratos de negocio

- C5: todo el dinero de entrada y salida va en **centavos enteros** (`*_centavos`) y las cantidades van **siempre en milésimas** (regla 6 de la sección 4.2). Los totales se calculan con Decimal y redondeo definido, nunca con `float` de punto binario.
- C6: `/api/compras` unifica el documento de compra/factura del proveedor: precios, total, pagos y saldo por documento. `saldo = total − pagos` en centavos; un pago no puede exceder el saldo. La compra es entrada a stock sin precio en las líneas de movimiento (`"Compra #<id>"`); `ultimoCosto` se fija al facturar y se recalcula al editar/anular.
- C4: `DELETE` de documentos de negocio **anula** (`anulado_en`, `anulado_por`, `motivo_anulacion`) y responde 204; no hay borrado físico.
- Órdenes de compra: CRUD `/api/ordenes-compra` con líneas (`tipo`, `productoId` o `descripcion`, `cantidad`, `costoUnitario`), total calculado; **no mueven stock**.
- Movimientos de stock: cada tipo de producto tiene su propia persistencia y endpoints `/api/movimientos-*`. Los ajustes pueden enviar `cantidadDisponible` como objetivo y la API calcula ingreso/egreso sin alterar unidades asignadas, dañadas o perdidas; el formato `tipoMovimiento` + `cantidad` sigue válido.
- Herramientas: `/api/herramientas/{id}/reparar` devuelve una unidad dañada a disponible; `/desechar-danada` la pasa a perdida; `/perdida` marca una unidad disponible como perdida.
- Asignaciones de materiales: CRUD `/api/asignaciones-materiales` (cantidad > 0, en milésimas según la regla 6 de la sección 4.2; `material`/`proyecto` embebidos; filtros `materialId`, `q`). Cada asignación crea un EGRESO `"Asignación #<id>"` vinculado por `movimientoId`. **Todo cambio de stock se delega en los métodos de movimiento de Material (único escritor)**; nunca se escribe `stock` directamente. Editar con el mismo material ajusta el delta; cambiar de material revierte el egreso anterior y crea el nuevo; eliminar restaura una sola vez (con autorreparación si el movimiento fue borrado). Borrar un material con movimientos queda bloqueado. La pila de cambios de `/api/materiales/{id}/movimientos` publica `materiales` + `movimientos-materiales`; la asignación publica `asignaciones-materiales`.
- Consultas transversales: `GET /api/dashboard?desde&hasta`, `GET /api/empleados/{id}/equipamiento` y `GET /api/buscar?q=...` → `[{recurso,id,etiqueta}]`. La mayoría de recursos tiene CRUD por id restringido por nivel; LECTOR solo lee. Los usuarios no tienen edición genérica ni borrado: se gestionan solo desde `/api/usuarios`.

### 6.2 Respaldos y restauración (C03)

- `GET /api/backup` descarga una copia en caliente de `inventario.db` y deja otra en `APP_BACKUPS_DIR` (`/data/backups`).
- `POST /api/backup/exportar-uploads` descarga un ZIP de `APP_UPLOADS_DIR` y lo conserva en `APP_UPLOADS_BACKUPS_DIR` (`/data/uploads-backups`).
- No hay endpoints HTTP de restauración: con el servicio detenido se copia el `.db` como `restaurar-pendiente.db` junto a la base y se extrae el ZIP sobre `/data/uploads`. Al arrancar se aplica la validación C03 completa (firma, `integrity_check`, tablas, `esquema_version` contra migraciones, objetos del esquema, triggers de auditoría, cadena y ROOT). Un staging inválido se renombra a `restaurar-pendiente.rechazado-<marca>.db`, nunca se borra. Si la base restaurada no migra y la anterior era legible se revierte desde `antes-de-restaurar-<marca>.db`; si la anterior estaba corrupta el arranque se detiene y se conservan ambos archivos.
- Todas las descargas requieren ADMIN o ROOT. No subir restauraciones por HTTP ni reemplazar archivos en caliente.

## 7. Prohibido

npm (salvo el bootstrap de pnpm) · enums · `^`/`~` en versiones · dependencias nuevas sin preguntar ·
`router.*`/`app.*` directo · `origin: '*'` · `bcrypt.*Sync` · `drizzle-kit push` · `pnpm audit --fix`
automático · borrar físicamente documentos de negocio · escribir en `auditoria` fuera de la transacción
del cambio · modificar el contrato HTTP existente sin pedirlo · ejecutar cualquier cosa sin "puedes ejecutar".

Además, según las secciones anteriores: cualquier política de reinicio distinta de `restart: "no"` o registro de
arranque automático (3.1) · `docker compose down -v` con datos que conservar (3.2) · editar una migración ya
aplicada (4.4) · borrar físicamente usuarios (6) · restaurar por HTTP o reemplazar archivos en caliente (6.2).
