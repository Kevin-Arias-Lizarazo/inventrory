# Reglas del cliente web (inventario-front-end-web)

El repositorio [`inventario-front-end-web`](../../inventario-front-end-web/) contiene únicamente el cliente web de Inventario: React + Vite. Consume una API REST externa bajo `/api` y archivos bajo `/archivos`. La API, la base de datos y el despliegue de esa API pertenecen a `api-inventario` y no se documentan ni se modifican desde el cliente.

Las rutas de código de este documento (`frontend/…`, `docker-compose.yml`) son relativas a la raíz del repositorio del cliente, es decir, a `../../inventario-front-end-web/` desde esta carpeta.

## Documento normativo

- Este `reglas.md` es el **único documento de reglas para agentes** del cliente web. El `AGENTS.md` del repositorio hijo es mínimo y solo remite aquí. No existe `CLAUDE.md` y no debe crearse uno: cualquier regla nueva se anota en este archivo.
- Las reglas de la API viven en [`../api-inventario/reglas.md`](../api-inventario/reglas.md).
- El [`AGENTS.md`](../../AGENTS.md) del repositorio paraguas aporta las reglas comunes; en particular, prohibido el arranque automático y documentación en español neutro.
- La réplica en la nube de solo lectura (`nube-inventario/`) es otro repositorio; sus documentos mandan sobre sus contratos. Lo que este cliente tendría que hacer para hablar con la nube está en [`ROADMAP.md`](ROADMAP.md) como propuesta, no como alcance decidido.

## Stack

- React 19, React Router 7, Vite 8 y Node 22. Dependencia adicional de ejecución: `qrcode.react`.
- JavaScript y JSX (sin TypeScript).
- Oxlint (`frontend/.oxlintrc.json`) para análisis estático y `node --test` para pruebas.
- Docker solo para el servidor de desarrollo del frontend (`frontend/Dockerfile`, `node:22-alpine`).
- `frontend/package.json` no declara `engines`: Node 22 es una regla del proyecto, npm no la impone.

## Estructura

```text
frontend/
  src/
    main.jsx              punto de entrada
    App.jsx               rutas principales y pantallas sin sesión
    pages/                pantallas y vistas de detalle
      compras/            modales y paneles de Compras
      escaneo/            lote, buffer y modales del lector de códigos
    components/           componentes reutilizables (Layout, SeccionTabs, Modal, diálogos…)
    auth/                 sesión, token de acceso y CSRF en memoria
    api.js                cliente HTTP central
    instalacion-api.js    helper del formulario de instalación
    sse-conexion.js       actualizaciones en tiempo real
    eventos.jsx           proveedor de eventos en vivo para las vistas
    hooks.js              useLista, useListaPaginada, useDebounce
    formato.js            dinero (centavos), números y fechas
    secciones.js          grupos del menú lateral y pestañas
  test/                   pruebas node --test
  public/                 recursos estáticos
  .oxlintrc.json          configuración de Oxlint
  .env.example            plantilla de VITE_BACKEND_HOST
  Dockerfile              imagen de desarrollo
  vite.config.js          puerto 5173, proxy y salida de build
docker-compose.yml        servicio frontend (restart: "no")
```

La documentación del cliente no vive en el repositorio hijo: está en esta carpeta del paraguas.

## Convenciones

- Las rutas viven en `src/App.jsx`; las pantallas, en `src/pages/`, y los componentes compartidos, en `src/components/`. El menú lateral y las pestañas se definen en `src/secciones.js`.
- `src/api.js` es el cliente HTTP central: agrega `Authorization: Bearer`, el encabezado `X-XSRF-TOKEN`, renueva la sesión ante un 401 y convierte fallos en errores con mensaje en español. Excepciones existentes: `src/instalacion-api.js` (instalación) y la petición inicial a `/api/auth/csrf` de `src/auth/AuthContext.jsx`. No añadir nuevos clientes `fetch` en componentes ni repetir cabeceras.
- La sesión se gestiona en `src/auth/`: el token de acceso y el token CSRF se guardan en memoria (`token.js`); la cookie de renovación la gestiona la API. Nunca guardar tokens en `localStorage` ni en `sessionStorage`. `localStorage` solo guarda estado de interfaz sin secretos: grupos plegados del menú (`Layout.jsx`) y el buffer del lector (`pages/escaneo/useBufferLotes.js`).
- Las actualizaciones en vivo pasan por `src/sse-conexion.js`: la conexión solo se abre con usuario autenticado y se cierra al finalizar la sesión.
- Los listados usan `useListaPaginada` (`hooks.js`) con filtros y orden en el servidor; el dinero se formatea con `formato.js`.
- **Código legible (regla del dueño):** intentar escribir código legible para no necesitar comentarios. Los comentarios existentes, en inglés, se conservan; no se añaden comentarios para explicar lo que un buen nombre o una función más pequeña puede decir.
- Los mensajes visibles para el usuario y los textos de documentación se escriben en español neutro. Los identificadores existentes se mantienen sin renombrar.
- Toda lógica nueva comprobable sin navegador lleva una prueba en `frontend/test/`.
- No se añaden dependencias nuevas sin consultar previamente.

## Pantallas y rutas

Sin sesión, `App.jsx` muestra, en este orden: "Cargando…", la pantalla "Sin conexión con el servidor" con "Reintentar", el asistente `Instalacion` (si `/api/instalacion/estado` indica instalación pendiente) o `Login`.

Con sesión, `Layout` aporta la barra lateral y la barra superior; `SeccionTabs` muestra las pestañas del grupo. Grupos de `secciones.js`:

| Grupo | Rutas |
| --- | --- |
| General | `/` (Home: `Dashboard` y `Alertas`), `/buscar`, `/historial` |
| Inventario | `/inventario/herramientas` (+ `/:id`), `/inventario/epp`, `/inventario/materiales`, `/inventario/consumibles`, `/inventario/ajustes`, `/inventario/codigos`, `/inventario/codigos/escaneo` |
| Asignaciones y entregas | `/empleados/asignaciones`, `/empleados/entregas/epp`, `/empleados/entregas/ropa`, `/proyectos/asignaciones-materiales`, `/proyectos/asignaciones-consumibles` |
| Personal y proyectos | `/proyectos` (+ `/:id`), `/empleados` (+ `/:id`), `/empleados/contratos`, `/empleados/minutas`, `/empleados/calculadora-costo` |
| Compras | `/compras`, `/compras/ordenes`, `/compras/cuentas-pagar`, `/compras/proveedores` |
| Administración (solo ADMIN) | `/admin/usuarios`, `/admin/catalogos`, `/admin/auditoria`, `/admin/mantenimiento`, `/admin/reportes` |

- `/mi-cuenta` no está en el menú; cualquier ruta desconocida muestra Home.
- Las rutas de Administración solo se registran si `usuario.nivel === 'ADMIN'`. Esas pantallas y `Instalacion` se cargan con `React.lazy`.
- Los detalles por URL (`DetalleEmpleado`, `DetalleHerramienta`, `DetalleProyecto`) deben conservar la ruta al recargar o al volver del login.
- `Login.jsx` ofrece "Recuperar contraseña" con `secretoRoot`.
- `Reportes.jsx` descarga cuatro PDF de la API local (`/api/reportes/inventario.pdf`, `valor-inventario.pdf`, `alertas-reposicion.pdf` y `facturas.pdf?desde&hasta`).
- Las descargas usan `descargar()` (fetch autenticado); nunca `<a href>` para archivos protegidos.

## Comandos

Desde `frontend/` (Node 22):

```bash
npm ci
npm run dev       # vite, puerto 5173
npm run lint      # oxlint
npm test          # node --test "test/*.test.js"
npm run build     # vite build -> dist/
npm run preview   # sirve dist/ sin proxy
```

Desde la raíz del repositorio del cliente (Docker):

```bash
docker compose up --build -d
docker compose down
```

`VITE_BACKEND_HOST` es la única variable de entorno: fija el destino del proxy de desarrollo (`http://localhost:8080` en local, `http://host.docker.internal:8080` en Docker) y no entra en el bundle. El build genera `frontend/dist/`. Para publicarlo, sirva ese directorio con un servidor estático que redirija las rutas desconocidas a `index.html`. La API debe estar disponible bajo `/api` y `/archivos`. Detalle completo en [`desarrollo-y-pruebas.md`](desarrollo-y-pruebas.md) y [`despliegue-estatico.md`](despliegue-estatico.md).

## Prohibido: arranque o reinicio automático (regla del dueño)

Ningún contenedor, servicio ni programa del proyecto puede levantarse solo. **No se habilita por ningún motivo**, ni en desarrollo ni en producción:

- En todos los `docker-compose*.yml` va `restart: "no"`. Prohibido `always`, `unless-stopped` y `on-failure`.
- Prohibido usar `docker run --restart` con cualquier valor que no sea `no`.
- Prohibido registrar Docker Desktop o cualquier script del proyecto en el inicio de Windows: clave `Run` del registro, carpeta de Inicio o tareas programadas.

Los contenedores se levantan y se detienen siempre a mano.

## Contratos de API que consume el cliente

- Los contratos bajo `/api` y `/archivos` son responsabilidad de `api-inventario` (reglas en [`../api-inventario/reglas.md`](../api-inventario/reglas.md)). Este cliente los consume: no redefine rutas del servidor, esquemas de base de datos ni reglas de autenticación del lado servidor. Un cambio de contrato se coordina primero con ese repositorio.
- Listados: `/paginado?pagina&tamano&q&campo&orden&dir` devuelve `{contenido,pagina,tamano,total,totalPaginas}`, con `tamano` ≤ 100. Filtrar y ordenar en el servidor con `useListaPaginada` y debounce; evitar filtros en memoria como los del antiguo `DetalleHerramienta`.
- El dinero llega como centavos enteros y se formatea en el cliente (`formato.js`).
- **Cantidades (regla del dueño):** siempre en milésimas. El cliente no cambia esa escala por su cuenta; hoy `formato.js` muestra los números con `fmtNumero`, con hasta tres decimales.
- `/api/compras` es el contrato unificado de compras: precios, totales, pagos y saldo. El cliente muestra esos valores; no reimplementa sus reglas.

## Política de build y dependencias

- El build se valida con Vite 8.x (`^8.2.4` en `frontend/package.json`; 8.2.4 fijado en el lockfile) y `source-map-js` 1.2.2, fijado en el lockfile tras avisos de seguridad.
- Último registro disponible: suite frontend 19/19. Repetir `npm test` antes de publicar.
- No subir dependencias nuevas sin revisión previa.
- Auditoría de dependencias vigente: [`vulnerabilidades-2026-12-16.md`](vulnerabilidades-2026-12-16.md). Registra 6 avisos de `react-router` 7.18.2 en producción (3 altos y 3 moderados, agrupados por `npm audit` en 2 entradas por `react-router-dom`), sin avisos de desarrollo, pendientes de decisión del dueño. Repetir `npm audit --json` antes de publicar y con cada cambio de versión; nunca `npm audit fix` automático.

## Documentación

Esta carpeta del paraguas es la documentación del cliente. El `README.md` del repositorio hijo solo explica de qué va el proyecto, su stack y cómo levantarlo, y remite aquí.

| Documento | Qué cubre |
| --- | --- |
| [`ROADMAP.md`](ROADMAP.md) | Estado de las tareas de interfaz y pendientes por la nube. |
| [`desarrollo-y-pruebas.md`](desarrollo-y-pruebas.md) | Entorno, proxy, pruebas Node, build y comprobación manual pendiente. |
| [`cliente-sesion.md`](cliente-sesion.md) | Errores visibles, renovación silenciosa y avisos de sesión. |
| [`sse-cliente.md`](sse-cliente.md) | Ciclo de vida y reintentos de las actualizaciones en vivo. |
| [`lector-codigos.md`](lector-codigos.md) | Captura de códigos por lotes y mini-formularios. |
| [`instalacion-cliente.md`](instalacion-cliente.md) | Asistente de primera instalación, solo interfaz. |
| [`despliegue-estatico.md`](despliegue-estatico.md) | Cómo servir `dist/`, proxy y cabeceras del sitio estático. |
| [`vulnerabilidades-2026-12-16.md`](vulnerabilidades-2026-12-16.md) | Auditoría de dependencias del cliente: avisos, severidad y decisión pendiente. |
| [`pantallas-admin.md`](pantallas-admin.md) | Mantenimiento, descargas y diagnóstico desde la interfaz. |

- Al cambiar rutas, pantallas, comandos o variables, actualizar en el mismo cambio este archivo y el documento afectado de esta carpeta; el `README.md` del hijo solo si cambian el stack o la forma de levantarlo.
- Un documento que deja de estar vigente se borra; su texto queda en el historial de git (regla del paraguas).

## Skills del proyecto

| Skill | Cuándo | Ruta |
| --- | --- | --- |
| `cliente-react-por-capas` | Nueva pantalla, componente, hook, ruta, menú o `api.js` | [`../../inventario-front-end-web/.claude/skills/cliente-react-por-capas/SKILL.md`](../../inventario-front-end-web/.claude/skills/cliente-react-por-capas/SKILL.md) |
| `entorno-pruebas-cliente` | `npm test`, Oxlint, `npm run build` y `preview` | [`../../inventario-front-end-web/.claude/skills/entorno-pruebas-cliente/SKILL.md`](../../inventario-front-end-web/.claude/skills/entorno-pruebas-cliente/SKILL.md) |
| `publicacion-estatica-spa` | Publicar `dist`: fallback a `index.html`, proxy `/api` y `/archivos`, CSP | [`../../inventario-front-end-web/.claude/skills/publicacion-estatica-spa/SKILL.md`](../../inventario-front-end-web/.claude/skills/publicacion-estatica-spa/SKILL.md) |
| `iterar-seguridad-usabilidad` | Iterar mejoras de seguridad y usabilidad del cliente React/Vite | [`../../inventario-front-end-web/.claude/skills/iterar-seguridad-usabilidad/SKILL.md`](../../inventario-front-end-web/.claude/skills/iterar-seguridad-usabilidad/SKILL.md) |
