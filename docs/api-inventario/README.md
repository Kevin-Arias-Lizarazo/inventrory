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
| [`sincronizacion-nube.md`](sincronizacion-nube.md) | Borrador de especificación del envío de cambios a `nube-inventario` (réplica de solo lectura). Planificado, sin código. |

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

## Sincronización con la nube (planificada)

`nube-inventario` es un repositorio aparte: una réplica en la nube, de solo lectura, que recibe lotes encadenados por hash desde esta API. Del lado de la API todavía **no hay código**; la especificación en borrador está en [`sincronizacion-nube.md`](sincronizacion-nube.md) y el seguimiento en [`ROADMAP.md`](ROADMAP.md).
