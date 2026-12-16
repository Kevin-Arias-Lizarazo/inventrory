# Panorama del proyecto

## En una frase

**Inventario** es un sistema web para empresas de construcción y servicios que convierte el control de personal, materiales, herramientas, compras y proyectos en una operación centralizada, consultable y auditable, sin depender de hojas de cálculo dispersas.

## Objetivo y problema que resuelve

- **Problema:** la información operativa suele estar repartida entre planillas, hojas de cálculo y archivos personales. Eso dificulta saber qué material hay, a quién se entregó una herramienta, cuánto costó una compra o qué pasó en un proyecto.
- **Objetivo:** registrar esas operaciones en un solo lugar, con reglas de negocio aplicadas por la API y una interfaz web que permite consultarlas y mantenerlas.
- **Alcance:** empleados y contratos, prestaciones calculadas con catálogos, proveedores, inventario de materiales/consumibles/EPP/herramientas, movimientos y asignaciones, órdenes de compra, compras y pagos, proyectos, minutas, contratos, entregas y gastos.
- **Resultado verificable:** listados filtrados y paginados desde la base de datos, auditoría encadenada por hash, respaldos descargables y actualizaciones en vivo por SSE. Todo con autenticación y roles, en un despliegue on-premise o detrás de un proxy inverso.

## Para quién es

| Rol | Uso principal |
| --- | --- |
| **ADMIN** | Configura usuarios, catálogos y parámetros; consulta auditoría; descarga respaldos y ve el estado del sistema. |
| **SUPERVISOR** | Operación diaria con permisos de gestión según cada endpoint. |
| **USUARIO** | Registro y consulta de la operación cotidiana: inventario, asignaciones, compras y proyectos. |
| **LECTOR** | Solo lectura: puede navegar y consultar, pero no escribir. La API aplica la restricción, no solo la interfaz. |
| **ROOT** | Identidad raíz creada en la instalación. **No inicia sesión**: se identifica por `niveles_acceso.usuario_raiz_id`, no por nombre de usuario. |

La API es la autoridad de estos niveles y de las reglas de acceso; el cliente refleja los permisos en la navegación, pero no los define.

## Funcionalidades

### Backend (API)

| Dominio | Qué cubre |
| --- | --- |
| Personas y catálogos | Empleados, proveedores, contratos, tipos de contrato, prestaciones, matriz de prestaciones, parámetros legales, calculadora de costo, minutas y entregas de EPP/ropa. El detalle de empleado reúne equipamiento; el desglose de prestaciones se persiste como snapshot y no cambia al editar un parámetro. |
| Inventario | Materiales, consumibles, EPP y herramientas con movimientos propios, ajustes de stock, alertas de reposición y vencimiento, códigos y escaneo, asignaciones a empleados o proyectos y devoluciones. Las herramientas pueden repararse, desecharse por daño o pasarse a perdidas; el stock de materiales se escribe solo desde los casos de movimiento. |
| Compras | Órdenes de compra (sin mover stock), compras como factura de proveedor, pagos, saldo por documento, devoluciones y cuentas por pagar. El saldo es `total − pagos` en centavos y un pago no puede excederlo. Los documentos de negocio se anulan, no se borran. |
| Proyectos | Proyectos, detalle con empleados/materiales/consumibles/estado, asignaciones de materiales y consumibles, gastos extra y categorías de gasto. Cada asignación de material genera un egreso vinculado a su movimiento de stock. |
| Seguridad y operación | Instalación con token de un solo uso, login y renovación de sesión, CSRF, recursos bajo `/archivos` con URL firmada, auditoría y log de accesos, respaldos, importación CSV, búsqueda global, panel de sistema, reportes PDF y SSE. El acceso dura 10 minutos y la renovación 12 horas, con rotación en cada renovación. |

La lista completa de módulos está en [`api-inventario/api/src/modulos`](api-inventario/api/src/modulos/) y el mapa de composición en [`api-inventario/api/src/main.js`](api-inventario/api/src/main.js).

Alcance concreto y límites verificables:

- La orden de compra no modifica stock; la entrada se registra al facturar como compra.
- Anular un documento que afectó stock genera el movimiento compensatorio; los catálogos sin historia pueden borrarse y también se auditan.
- No existe endpoint HTTP de restauración. El respaldo se descarga, pero el reemplazo de archivos se hace con el servicio detenido.
- La auditoría es solo de inserción: no se edita ni se elimina desde la API.

### Cliente web

| Área | Pantallas y capacidades observables |
| --- | --- |
| Acceso | `Login` con recuperación de contraseña mediante secreto de root; pantalla de `Instalacion` para el primer arranque; renovación silenciosa de sesión y aviso cuando se pierde la conexión. |
| Navegación | Home y menú sectorizado en General, Inventario, Asignaciones y entregas, Personal y proyectos, Compras y Administración. Rutas definidas en `App.jsx` y submenús en `secciones.js`; las pantallas de administración e instalación se cargan bajo demanda. |
| Listados y formularios | Las tablas usan `useListaPaginada` con búsqueda, filtros y orden enviados a la API con debounce. Los formularios de alta y edición se resuelven dentro de cada pantalla; la API decide los permisos de escritura. |
| Empleados | Listados paginados, formularios, detalle por URL, contratos, calculadora de costo, minutas, entregas de ropa/EPP y asignaciones de herramientas. |
| Inventario | Herramientas con detalle por URL, EPP, materiales, consumibles, ajustes de stock, códigos QR y lector de códigos. |
| Proyectos | Proyectos, detalle por URL, asignaciones de materiales y consumibles. |
| Compras | Compras, órdenes de compra, cuentas por pagar y proveedores. |
| Administración | Usuarios, catálogos, auditoría, reportes y mantenimiento. Mantenimiento incluye descarga de backup y uploads, importación CSV de proveedores/materiales/consumibles/EPP y estado del sistema. La restauración se explica en la interfaz, pero se ejecuta manualmente con el servicio detenido. |
| Descargas | Las descargas protegidas pasan por `descargar()`, con petición autenticada, en lugar de enlaces directos a archivos privados. |
| Transversales | `MiCuenta`, búsqueda global, histórico de asignaciones y conexión SSE para recargar datos cuando cambia el servidor. |

Las pantallas viven en [`inventario-front-end-web/frontend/src/pages`](inventario-front-end-web/frontend/src/pages/); el cliente no contiene endpoints propios.

## Cómo funciona

1. **Instalación:** con la base vacía, la API publica un token de instalación de un solo uso en su carpeta de datos y en el log. La pantalla de instalación completa el alta inicial; el token se valida antes de aceptar la operación y se descarta al completarla.
2. **Alta inicial:** la instalación crea la identidad raíz y, si se solicita, un administrador con clave temporal. La clave de recuperación y esa clave temporal se muestran una sola vez.
3. **Login:** la API devuelve un token de acceso opaco en la respuesta y deja la cookie de renovación en el navegador. El cliente guarda el token de acceso y el token CSRF en memoria, nunca en almacenamiento persistente del navegador.
4. **Petición:** el cliente llama a `/api` y `/archivos`. En desarrollo, Vite redirige esos prefijos a `VITE_BACKEND_HOST` (por defecto `http://localhost:8080`). En producción, un proxy inverso o el propio servidor estático cumple el mismo papel.
5. **Validación:** la API aplica política de roles, regla de solo lectura para LECTOR, CSRF de doble envío firmado en escrituras y validación Zod de entrada y salida. El encabezado CSRF usa el token leído de la respuesta JSON de `/api/auth/csrf`, no el valor de la cookie.
6. **Persistencia y trazabilidad:** los casos de uso escriben en SQLite mediante Drizzle dentro de una transacción; la auditoría se inserta en esa misma transacción. Si falla la operación, se descarta tanto el cambio como su evento.
7. **Actualización en vivo:** tras el commit, la API publica un evento SSE por recurso. El cliente escucha `/api/cambios/suscripcion` con la cookie de sesión y recarga lo que corresponda; el stream se cierra si la sesión termina.
8. **Entrega de la interfaz:** el build de la SPA puede servirse con cualquier servidor estático o, de forma opcional, con la API si `SPA_DIR` apunta a una carpeta con `index.html`. Sin esa variable, la API responde únicamente a `/api` y `/archivos`.

```mermaid
flowchart LR
  U[Usuario] --> F[Cliente web React]
  F -->|/api y /archivos| A[API Express]
  A --> D[(SQLite)]
  A -->|SSE tras commit| F
```

## Arquitectura

### Backend

- [`src/main.js`](api-inventario/api/src/main.js) es la raíz de composición: configura dependencias, abre y migra bases, crea servicios de plataforma, conecta casos de uso mediante puertos y registra rutas. Es el único lugar donde se cablean módulos entre sí.
- `src/config/` valida variables con Zod. `src/nucleo/` contiene errores de dominio, tipos base, paginación y dinero sin dependencias. `src/dependencias/` envuelve librerías de terceros detrás de contratos propios: hash, registro, reloj, Decimal, PDF, CSV y ZIP.
- `src/plataforma/` agrupa HTTP, seguridad, auditoría, base de datos, archivos y SSE. Cada módulo en `src/modulos/<modulo>/` sigue `dominio.js`, `casos-de-uso.js`, `repositorio.js`, `esquemas.js` y `rutas.js`; los tipos de Drizzle y Zod se convierten con mapeadores explícitos antes de cruzar capas.
- Estilo de puertos y adaptadores: `dominio.js` y `nucleo/` no importan librerías; `casos-de-uso.js` recibe todo por parámetros; Express, Drizzle y Zod quedan encerrados en `plataforma/http`, `plataforma/db` y `esquemas.js`.
- Toda ruta se registra con `ruta()`, que declara `acceso`, `entrada` y `salida`. El servidor no arranca si falta alguno. El registro aplica política → regla LECTOR → CSRF → validación → handler → filtrado de salida; los errores de dominio se traducen a 400/401/403/404/409 con cuerpo `{"mensaje":"..."}`. Contrato normativo en [`docs/api-inventario/reglas.md`](docs/api-inventario/reglas.md) y ruta rápida en [`api-inventario/README.md`](api-inventario/README.md).
- Contratos de datos: listados `{contenido, pagina, tamano, total, totalPaginas}` con `tamano` máximo 100, filtros y orden aplicados en SQL; dinero en centavos enteros; documentos de negocio anulados en vez de borrados. Un filtro u orden desconocido responde 400.
- Los repositorios usan `consultaDesdeParams` y `paginar` con listas blancas de campos; las comparaciones de texto se hacen en SQL con escape de `%` y `_`, nunca filtrando en memoria.
- `better-sqlite3` es síncrono: el trabajo asíncrono, como bcrypt, se resuelve antes de abrir `db.transaction(...)`; la función de transacción no usa `await`.
- Lo persistente vive bajo `DATA_DIR`: `inventario.db`, `sesiones/sesiones.db`, `uploads/`, `logs/` y `backups/`. Los usuarios no se borran físicamente: se bloquean con `activo=false`; cambiar nivel, bloquear o cambiar contraseña revoca sus sesiones.
- La auditoría queda en la misma base y transacción del cambio, con cadena `sha256(canonico + hashPrevio)` y triggers de solo inserción. Las migraciones SQL se numeran y versionan en `drizzle/`; no se usa `drizzle-kit push`.
- La restauración de una base se prepara con el servicio detenido. Al arrancar, C03 valida firma, `integrity_check`, esquema, triggers, cadena de auditoría e identidad raíz antes de reemplazar la base actual; un staging inválido se aparta sin borrarse.
- SSE (C16) agrupa notificaciones por recurso dentro de la transacción y las publica una sola vez después del commit; con rollback no se publican. El detalle operativo está en [`DESPLIEGUE.md`](docs/api-inventario/DESPLIEGUE.md).

### Cliente

- SPA de React + Vite. `App.jsx` define las rutas con React Router; `secciones.js` define el menú; `pages/` contiene las pantallas y `components/` los componentes reutilizables. Las pruebas viven en `frontend/test/` con `node --test`.
- `auth/` mantiene sesión, token de acceso y token CSRF en memoria. `api.js` centraliza `fetch`: agrega `Authorization: Bearer`, `X-XSRF-TOKEN`, renueva ante 401 y convierte fallos en mensajes en español. `instalacion-api.js` es el único helper HTTP separado.
- `useListaPaginada` envía `pagina`, `tamano`, `q`, filtros, `orden` y `dir` a la API con debounce. El formato monetario se aplica en el cliente con `formato.js`; el dinero llega en centavos enteros.
- `hooks.js`, `eventos-contexto.js` y `eventos.jsx` sostienen el comportamiento compartido de listas y actualizaciones; `public/` contiene los recursos estáticos que acompañan al build.
- `sse-conexion.js` abre el canal solo con usuario autenticado, lo cierra al salir y reconecta con espera creciente tras la renovación de sesión.
- `vite.config.js` envía `/api` y `/archivos` al destino de `VITE_BACKEND_HOST` durante el desarrollo. `npm run build` genera `frontend/dist/`; ese directorio debe servirse con fallback a `index.html` y con `/api` y `/archivos` disponibles. La variable de proxy no se incluye en el bundle.
- Este repositorio no contiene servidor de aplicación, base de datos ni despliegue de la API. Convenciones en [`AGENTS.md`](inventario-front-end-web/AGENTS.md).

## Stack tecnológico

| API (`api-inventario/api`) | Cliente (`inventario-front-end-web/frontend`) |
| --- | --- |
| Node.js `26.13.0` (`engines`); pnpm `12.16.1` (`packageManager`). | Node 22 según README/AGENTS; `engines`: ver `package.json`. Gestor: npm, con `npm ci` como ruta documentada. |
| Express `5.3.0`, zod `4.6.7`, cors `2.8.6`, helmet `8.3.0`, express-rate-limit `8.7.1`, cookie-parser `1.4.7`, multer `2.5.0`. | React `^19.2.8`, react-dom `^19.2.8`, react-router-dom `^7.18.2`, qrcode.react `^4.2.0`. |
| Drizzle ORM `0.45.4`, drizzle-zod `0.8.3`, better-sqlite3 `13.0.3`, drizzle-kit `0.31.11`. | Vite `^8.2.4`, @vitejs/plugin-react `^6.0.4`; salida estática en `dist/`. |
| bcrypt `6.0.0`, decimal.js `10.6.0`, pino `10.4.0`, pino-http `11.0.0`, pdfkit `0.20.2`, csv-parse `7.0.3`, yauzl `3.4.0`. | Oxlint `^1.75.0` para lint; @types/react `^19.2.17` y @types/react-dom `^19.2.3` solo como tipos. |
| TypeScript `6.0.3` (`tsc --checkJs`), eslint `10.13.0`, @types/node `26.6.5`, @types/express `5.0.6`. | Sin TypeScript en código fuente; JavaScript y JSX. |
| Persistencia: SQLite con `better-sqlite3` síncrono; dos bases (`inventario.db` y sesiones) y migraciones SQL versionadas. | Sin base de datos local: todas las lecturas y escrituras van a la API. |
| Seguridad: bcrypt `6.0.0`, tokens opacos con hash SHA-256 en BD, CSRF firmado y URL de archivos firmadas. | Tokens en memoria; cookie HttpOnly de renovación gestionada por la API. |
| Reportes y archivos: pdfkit `0.20.2`, csv-parse `7.0.3`, yauzl `3.4.0`. | Muestras las descargas y los reportes; no genera PDFs ni ZIPs propios. |
| Ruta rápida local: `pnpm install` y `pnpm dev` desde `api/`. | Ruta rápida local: `npm ci` y `npm run dev` desde `frontend/`. |
| Scripts: `start`, `dev` (`node --watch`), `test` (`node --test test/`), `typecheck`, `lint`, `migraciones:generar`. | Scripts: `dev`, `build`, `lint`, `preview`, `test` (`node --test "test/*.test.js"`). |
| Registro documentado: 250/250 pruebas, 0 errores de `tsc` y `eslint`. | Registro documentado: 19/19 pruebas. |
| Versiones exactas en [`package.json`](api-inventario/api/package.json). | Versiones exactas en [`package.json`](inventario-front-end-web/frontend/package.json). |

## Estado actual

- La aplicación vive en dos repositorios independientes: la API en [`api-inventario/`](api-inventario/) y el cliente en [`inventario-front-end-web/`](inventario-front-end-web/). Este repositorio paraguas es índice y archivo histórico; no tiene build ni despliegue propios. Ver [`README.md`](README.md) y [`ROADMAP.md`](ROADMAP.md).
- Guías vigentes de desarrollo y pruebas: [API (`docs/api-inventario/GUIA-PRUEBAS.md`)](docs/api-inventario/GUIA-PRUEBAS.md) y [cliente (`docs/inventario-front-end-web/desarrollo-y-pruebas.md`)](docs/inventario-front-end-web/desarrollo-y-pruebas.md).
- Plan de mejoras y uso de skills del paraguas: [`PLAN-MEJORAS-SKILLS.md`](PLAN-MEJORAS-SKILLS.md).
- Los directorios de los repositorios hijos son entradas gitlink sin `.gitmodules`: un clon del paraguas no incluye su contenido. Cada repositorio se clona y se actualiza por separado.
- Arranque manual obligatorio: los compose vigentes declaran `restart: "no"`. No se registran contenedores ni scripts para inicio automático. Los compose de la raíz paraguas son históricos; los vigentes están en `api-inventario/api/` e `inventario-front-end-web/`.
- Perfiles de despliegue documentados para la API: equipo local/on-premise en `127.0.0.1:8080`, o servidor detrás de proxy inverso con TLS; la configuración inválida detiene el arranque.
- La SPA puede publicarse como sitio estático independiente o servirse desde la API mediante `SPA_DIR`; en ambos casos `/api` y `/archivos` deben resolver hacia la misma API.
- Documentación histórica de este nivel se conserva con aviso de no operativa; para decidir sobre código mandan los documentos de cada repositorio hijo.
- Documentación canónica: reglas de la API en [`docs/api-inventario/reglas.md`](docs/api-inventario/reglas.md), índice de la API en [`docs/api-inventario/README.md`](docs/api-inventario/README.md), operación en [`docs/api-inventario/DESPLIEGUE.md`](docs/api-inventario/DESPLIEGUE.md), instalación en [`docs/api-inventario/INSTALACION-SERVIDOR.md`](docs/api-inventario/INSTALACION-SERVIDOR.md) y despliegue estático del cliente en [`docs/inventario-front-end-web/despliegue-estatico.md`](docs/inventario-front-end-web/despliegue-estatico.md).
- Roadmaps por repositorio: [`docs/api-inventario/ROADMAP.md`](docs/api-inventario/ROADMAP.md) y [`docs/inventario-front-end-web/ROADMAP.md`](docs/inventario-front-end-web/ROADMAP.md). El roadmap paraguas conserva la intención de producto, no el estado de código.
- Contratos compartidos: la API es dueña de `/api`, `/archivos`, migraciones y reglas de seguridad; el cliente las consume. Un cambio de contrato exige coordinación entre ambos repositorios.
- Las cifras de pruebas de la tabla anterior son registros de los README hijos; esta pasada solo leyó archivos y no ejecutó suites.

**A confirmar antes de prometer alcance total:** cobertura completa de `/paginado` (el cliente registra `useListaPaginada` como completado, el roadmap de la API pide verificar cobertura); `Contratos.jsx` con panel de desglose; agregación final del costo de proyecto en el detalle; formato del archivo base de siembra (Fase B); y despliegue del build estático con router y menú sectorizado.
