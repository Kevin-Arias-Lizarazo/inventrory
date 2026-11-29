# Inventario — repositorio paraguas

Este repositorio es el **índice del proyecto**, no la aplicación ejecutable. El sistema quedó dividido en dos repositorios independientes: la API y el cliente web. Aquí se conserva la documentación paraguas y el registro histórico; el código, los comandos y el despliegue vigentes están en cada repositorio hijo.

## Estado actual

| Aspecto | Situación |
| --- | --- |
| Organización | Dos repositorios separados, con contratos acordados entre ellos. |
| API | Node.js 26.13.0, Express 5, Drizzle y SQLite. Dueña de `/api`, la base, la autenticación y los respaldos. |
| Cliente | React 19 + Vite 8 con Node 22. Consume `/api` y `/archivos`; no incluye servidor ni base de datos. |
| Arranca desde la raíz | **No.** No hay compose operativo ni ruta de build aquí; los compose de la raíz son históricos. |
| Servir la SPA | La API solo sirve estáticos si `SPA_DIR` apunta a una carpeta con `index.html`; sin esa variable responde únicamente la API. |
| Arranque automático | Prohibido por regla del dueño: los compose vigentes declaran `restart: "no"`. El arranque y la detención son manuales. |

## Mapa de carpetas

| Carpeta | Qué contiene | Documentación de referencia |
| --- | --- | --- |
| [`api-inventario/`](api-inventario/) | Repositorio independiente de la API REST: Node.js, Express, Drizzle y SQLite. Remoto: `github.com/Kevin-Arias-Lizarazo/api-inventario.git`. | [README](api-inventario/README.md) · [AGENTS](api-inventario/AGENTS.md) · [CLAUDE (contrato vigente)](api-inventario/CLAUDE.md) · [Instalación en servidor](api-inventario/INSTALACION-SERVIDOR.md) · [Despliegue en Linux](api-inventario/INSTRUCCIONES_DESPLIEGUE_LINUX.md) · [Guía de despliegue](api-inventario/api/DESPLIEGUE.md) · [Guía del port](api-inventario/api/GUIA-PORT.md) · [Roadmap de la API](api-inventario/ROADMAP.md) |
| [`inventario-front-end-web/`](inventario-front-end-web/) | Repositorio independiente del cliente web React + Vite. Remoto: `github.com/Kevin-Arias-Lizarazo/inventario-front-end-web.git`. | [README](inventario-front-end-web/README.md) · [AGENTS](inventario-front-end-web/AGENTS.md) · [Roadmap del cliente](inventario-front-end-web/ROADMAP.md) · [Despliegue estático](inventario-front-end-web/docs/despliegue-estatico.md) |
| [`docs/`](docs/) | Registros de diseño del antiguo monolito. [`docs/diseno-port.md`](docs/diseno-port.md) quedó **superado** por la documentación de la API; no es fuente operativa. | Fuente vigente: [CLAUDE.md de la API](api-inventario/CLAUDE.md) y [GUIA-PORT.md](api-inventario/api/GUIA-PORT.md). |
| [`reportes/`](reportes/) | Informes históricos de integración, seguridad y usabilidad. Todavía no hay `reportes/README.md`; el índice disponible es [resumen-iteraciones.md](reportes/resumen-iteraciones.md). | Solo consulta histórica. |
| [`scripts/`](scripts/) | Scripts heredados del antiguo monorepo (Java + Vite). **No** son la ruta canónica de arranque ni de despliegue. | Los scripts vigentes están en `api-inventario/api/` y en `inventario-front-end-web/`. |
| `.claude/`, `.atl/` | Metadatos locales de skills y registro de skills. No definen el contrato operativo del proyecto. | No requieren lectura para trabajar en los repos hijos. |

## Cómo trabajar hoy

1. **Clonar o actualizar cada repositorio por separado.** Desde esta carpeta, `git -C api-inventario pull` y `git -C inventario-front-end-web pull` actualizan las copias locales si ya existen; si no, clonarlos desde sus remotos.
2. **API:** seguir la ruta rápida de su [README](api-inventario/README.md).

   ```bash
   cd api-inventario/api
   pnpm install
   pnpm dev
   curl http://127.0.0.1:8080/api/instalacion/estado
   ```

3. **Cliente:** seguir la ruta rápida de su [README](inventario-front-end-web/README.md).

   ```bash
   cd inventario-front-end-web/frontend
   npm ci
   npm run dev
   ```

   El proxy de Vite envía `/api` y `/archivos` a `VITE_BACKEND_HOST` (por defecto `http://localhost:8080`). Para construir: `npm run lint`, `npm test` y `npm run build`.

4. **Docker:** ejecutar los compose desde la raíz de cada repositorio hijo, nunca desde esta carpeta. Los vigentes están en [`api-inventario/api/`](api-inventario/api/) (`docker-compose.dev.yml`, `docker-compose.test.yml`, `docker-compose.prod.yml`) y en [`inventario-front-end-web/`](inventario-front-end-web/) (`docker-compose.yml`).

## Contratos entre repositorios

- La API es dueña de las rutas `/api`, de `/archivos`, de las migraciones y de las reglas de seguridad. El cliente las consume y no las redefine.
- Los listados usan `{contenido, pagina, tamano, total, totalPaginas}` con `tamano` máximo 100; el filtrado y el orden se hacen en la API.
- El dinero viaja en centavos enteros; el formato monetario se aplica en el cliente.
- Un cambio de contrato requiere coordinación explícita entre ambos repositorios. El detalle está en el [README de la API](api-inventario/README.md) y en el [README del cliente](inventario-front-end-web/README.md).

## Documentación histórica (no operativa)

Estos archivos se conservan por su valor de registro, pero describen el antiguo monolito Java + Vite y ya no deben usarse para levantar ni desplegar el sistema:

| Archivo | Estado |
| --- | --- |
| [CLAUDE.md](CLAUDE.md) | Plan histórico del port a Node.js; **no** es el contrato del repositorio paraguas. El contrato vigente está en [api-inventario/CLAUDE.md](api-inventario/CLAUDE.md). |
| [CONFIGURAR-CLIENTE.md](CONFIGURAR-CLIENTE.md) | Guía retirada de instalación on-premise del monolito. |
| [DEPLOY-WINDOWS.md](DEPLOY-WINDOWS.md) | Guía retirada de despliegue Windows con JAR. |
| [INSTRUCCIONES_DESPLIEGUE_LINUX.md](INSTRUCCIONES_DESPLIEGUE_LINUX.md) | Guía retirada de scripts `.sh` del monolito. |
| [HANDOFF.md](HANDOFF.md) | Handoff de la etapa Java; referencia histórica. |
| [idea_usuario.txt](idea_usuario.txt) | Registro de la idea original del producto. |
| `docker-compose.yml`, `docker-compose.dev.yml`, `docker-compose.prod.yml` | Compose retirados del monorepo; marcados como históricos en el encabezado. No usar. |

## Propiedad y seguimiento

- El repositorio paraguas registra `api-inventario/` e `inventario-front-end-web/` como entradas gitlink (modo `160000`) sin `.gitmodules`: no hay flujo de submódulos configurado y cada copia se clona y se actualiza por separado.
- Este repositorio versiona solo su propia documentación e historial. Una tarea de documentación paraguas **no** debe modificar archivos dentro de los repositorios hijos.
- El roadmap de producto de este nivel está en [ROADMAP.md](ROADMAP.md); el estado por módulo vive en el [roadmap de la API](api-inventario/ROADMAP.md) y en el [roadmap del cliente](inventario-front-end-web/ROADMAP.md).

## Comprobación rápida

- [ ] Los README de la API y del cliente abren y explican sus propios comandos.
- [ ] No se ejecuta `docker compose` ni build desde la raíz paraguas.
- [ ] Los repositorios hijos siguen sin estar ignorados por `.gitignore` (`git check-ignore -v api-inventario inventario-front-end-web` no devuelve coincidencias).
- [ ] Los archivos históricos conservan su aviso de no operativos.
