# Documentación de la API de Inventario (`api-inventario`)

Documentación vigente del repositorio [`api-inventario`](../../api-inventario/): la API REST de Inventario (Node.js 26.13.0, Express 5, Drizzle y SQLite). El repositorio hijo solo conserva código, un README con el arranque y un `AGENTS.md` que remite aquí. Las rutas de código son relativas a la raíz de `api-inventario`.

| Documento | Para qué sirve |
| --- | --- |
| [`reglas.md`](reglas.md) | **Único documento normativo:** modo de trabajo, contrato C1–C6, stack fijado, capas, seguridad, cantidades y reglas de ejecución. |
| [`ROADMAP.md`](ROADMAP.md) | Contratos de datos pendientes o presentes, por fase, y decisiones pendientes del dueño. |
| [`GUIA-PRUEBAS.md`](GUIA-PRUEBAS.md) | Comandos, variables, compose de pruebas y orden de las suites. |
| [`DESPLIEGUE.md`](DESPLIEGUE.md) | Variables, secretos, proxy inverso y operación en servidor. |
| [`INSTALACION-SERVIDOR.md`](INSTALACION-SERVIDOR.md) | Instalación on-premise, token de instalación y respaldos. |
| [`INSTRUCCIONES_DESPLIEGUE_LINUX.md`](INSTRUCCIONES_DESPLIEGUE_LINUX.md) | Despliegue manual en Linux con `api/docker-compose.prod.yml`. |
| [`sincronizacion-nube.md`](sincronizacion-nube.md) | Especificación del envío de cambios a `nube-inventario` (réplica de solo lectura). El emisor vive en la rama `feat/sincronizacion-nube-v1` (PR #2 abierto). |

## Archivos clave del código

| Ruta | Contenido |
| --- | --- |
| [`api/src/main.js`](../../api-inventario/api/src/main.js) | Raíz de composición: config, dependencias, BD, app y arranque. |
| [`api/src/config/index.js`](../../api-inventario/api/src/config/index.js) | Variables de entorno validadas con Zod. |
| `api/src/nucleo/` | Errores de dominio, tipos base, paginación, dinero; sin dependencias. |
| `api/src/dependencias/` | Contratos propios para bcrypt, pino, Decimal, PDF, CSV, ZIP, reloj y crypto. |
| `api/src/plataforma/` | HTTP (`ruta()`, SPA opcional), seguridad, auditoría, base de datos, archivos y SSE. |
| `api/src/modulos/<modulo>/` | `dominio.js`, `casos-de-uso.js`, `repositorio.js`, `esquemas.js`, `rutas.js`. |
| `api/drizzle/principal/` y `api/drizzle/sesiones/` | Migraciones SQL numeradas de `inventario.db` y `sesiones.db`. |
| `api/test/` | Pruebas unitarias y de integración con `node --test`. |
| `api/Dockerfile`, `api/docker-compose.*.yml` | Imagen base fijada por digest y perfiles dev/test/prod. |

La API solo sirve archivos estáticos de una SPA ya compilada si `SPA_DIR` apunta a una carpeta con `index.html` (`api/src/plataforma/http/spa.js`); sin esa carpeta responde únicamente la API.

## Persistencia

Todo lo persistente vive bajo `DATA_DIR` (`/data` en Docker, volumen `inventario-data`):

- `inventario.db`: base operativa; la auditoría está en la misma base y transacción.
- `sesiones/sesiones.db`: sesiones y tokens opacos (solo el hash SHA-256).
- `uploads/`: archivos subidos; `uploads-backups/`: copias del ZIP de imágenes.
- `logs/`: logs JSONL diarios; `backups/`: copias de la base.
- `install-token`: token de instalación de un solo uso.
- `secreto-firma` y `.env.auth`: clave HMAC y secreto de recuperación; nunca se versionan ni viajan en la imagen. Si existe el archivo anterior `.secreto-firma` y falta `secreto-firma`, la API lo lee por compatibilidad y avisa en el log para que se renombre.

`docker compose down` conserva el volumen; `down -v` lo elimina. La restauración es manual y se valida con C03 antes de abrir la base.

## Configuración

La plantilla de variables es [`api/example.txt`](../../api-inventario/api/example.txt); la configuración se valida en `api/src/config/index.js` y una variable inválida detiene el arranque. Los perfiles on-premise y servidor están en [`DESPLIEGUE.md`](DESPLIEGUE.md); la lista completa de variables, en [`GUIA-PRUEBAS.md`](GUIA-PRUEBAS.md) §4. El compose de desarrollo fija además `CORS_ORIGENES` para Vite (`http://localhost:5173`) y un `SECRETO_FIRMA` público que el arranque rechaza en producción.

## Sincronización con la nube (emisor en `feat/sincronizacion-nube-v1`, PR #2 abierto)

`nube-inventario` es un repositorio aparte: una réplica en la nube, de solo lectura, que recibe lotes encadenados por hash desde esta API. El emisor está implementado en la rama `feat/sincronizacion-nube-v1` de `api-inventario` (PR #2 abierto), no en `main`.

- Módulo: [`api/src/modulos/sincronizacion-nube/`](../../api-inventario/api/src/modulos/sincronizacion-nube/) con 20 archivos (16 en la raíz del módulo y 4 en `nucleo/`); cableado en [`api/src/main.js`](../../api-inventario/api/src/main.js) líneas 104-114.
- Commits de la rama: `1f85698` (T1, configuración `NUBE_*` y cola), `39b8d11` (T2, `ClienteNube`), `7539de3` (T3, captura en los 14 repositorios de escritura), `bf6f9f5` (T4, lotes y núcleo de cadena copiado), `6a5c676` (T5, proceso de 5 s, custodia y rutas), `b04ed5c` (T6, cableado en `main.js`), `8c2eb15` y `c1bc4d3` (correcciones), `824eea6` (migraciones bajo `drizzle/nube-cola` y `drizzle/nube-estado`), `7459c16` (`scripts/test-auth.mjs`), `33eb0e8` y `59ce537` (configuración de la URL de la nube y carga inicial desde `seq` 1).
- Suites registradas (`node --test` 460/460; contrato HTTP `test-auth.mjs` 25/0 y `test-api.mjs` 316/0; SSE OK) en [`odd/tasks/portal-conectar-nube.md`](../../odd/tasks/portal-conectar-nube.md) L6 y [`odd/tasks/api-sincronizacion-nube.md`](../../odd/tasks/api-sincronizacion-nube.md) L9-L11.
- Especificación y bitácora: [`sincronizacion-nube.md`](sincronizacion-nube.md) y [`odd/tasks/api-sincronizacion-nube.md`](../../odd/tasks/api-sincronizacion-nube.md) L1-L11. El seguimiento está en [`ROADMAP.md`](ROADMAP.md).
