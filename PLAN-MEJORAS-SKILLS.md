# Plan de mejoras y creación de skills

## Resultado esperado

Al ejecutar este plan, el repositorio paraguas deja claro qué documenta y qué delega a cada repositorio hijo, y la API y el cliente tienen una ruta verificable para descubrir, implementar, probar y operar cada cambio.

Las brechas marcadas como «a confirmar» pasan a tener evidencia en código, prueba o decisión registrada. Se crean solo skills de proyecto que faltan; las capacidades genéricas se reutilizan. El arranque manual sigue siendo la única forma válida de levantar contenedores.

## Principios

- No duplicar skills existentes: primero reutilizar, después crear.
- La documentación de cada repositorio es autoridad dentro de ese repositorio.
- El arranque y la detención son manuales; no automatizar contenedores ni scripts.
- Conservar el historial con aviso de no operativo; no borrar registros sin decisión.
- Verificar en código, prueba o documento antes de prometer estado «completado».
- Un cambio de contrato entre API y cliente exige coordinación explícita.

## Estado de partida

| Repositorio | Papel | Dolores/brechas principales | Estado de documentación |
| --- | --- | --- | --- |
| Paraguas | Índice, contratos compartidos y archivo histórico. | Gitlinks sin `.gitmodules`; clon reciente no trae el código hijo; compose y scripts raíz son históricos; roadmap mezcla intención de producto con estados antiguos. | [README.md](README.md), [AGENTS.md](AGENTS.md), [PANORAMA.md](PANORAMA.md), [ROADMAP.md](ROADMAP.md) e índices por proyecto de [docs/](docs/) vigentes (el índice raíz es el `README.md` de esta lista); los directorios `reportes/` y `scripts/` de la raíz están retirados y solo quedan en el historial de git. Se mantienen sin edición en esta pasada. |
| API | Dueña de `/api`, `/archivos`, base, seguridad, auditoría y respaldos. | Cobertura total de `/paginado` y verificación A.7 «a confirmar»; formato de siembra Fase B abierto; agregación final del costo de proyecto «a confirmar»; guía de pruebas en curso; suites que importan el cliente quedan fuera del flujo API-only. | autoridad en [reglas.md](docs/api-inventario/reglas.md) (sustituye al retirado `CLAUDE.md` del hijo) y [AGENTS.md](api-inventario/AGENTS.md); estado en [ROADMAP.md](docs/api-inventario/ROADMAP.md); implementación en [docs/api-inventario/README.md](docs/api-inventario/README.md) y la skill `modulo-api-drizzle` (el antiguo `GUIA-PORT.md` quedó retirado); operación en [DESPLIEGUE.md](docs/api-inventario/DESPLIEGUE.md). |
| Cliente | SPA React + Vite; consume contratos de la API. | `Contratos.jsx`, detalle de proyecto con costo, modales a páginas y despliegue estático «a confirmar»; verificación manual de SSE en navegador pendiente; `package.json` no fija `engines` aunque la documentación pide Node 22. | ruta rápida y contratos en [README.md](inventario-front-end-web/README.md) y [AGENTS.md](inventario-front-end-web/AGENTS.md); estado en [ROADMAP.md](docs/inventario-front-end-web/ROADMAP.md); detalle operativo en [despliegue-estatico.md](docs/inventario-front-end-web/despliegue-estatico.md). |

Lectura de la tabla:

- «A confirmar» no significa pendiente de implementación: significa pendiente de verificación.
- Las cifras de suites en README son registros históricos; repetir los comandos antes de citarlas como resultado actual.
- `api-inventario/api/GUIA-PRUEBAS.md` se cita como documento en curso, no como fuente cerrada.
- Los documentos históricos del paraguas se conservan con aviso; no se usan como ruta de arranque.
- Toda mejora que cruce la frontera API-cliente se registra en los dos repositorios.

## Matriz por repositorio y fase del SDLC

| Repositorio | Fase | Mejora concreta | Criterio de aceptación | Skill a crear/reutilizar | Prioridad | Esfuerzo |
| --- | --- | --- | --- | --- | --- | --- |
| Paraguas | Descubrimiento | Usar `PANORAMA.md` como entrada de producto y dejar `README.md` como índice operativo. | Un lector nuevo identifica API, cliente y contrato compartido sin leer legados. | `cognitive-doc-design` (reutilizar) | P0 | S |
| Paraguas | Requisitos | Separar intención de producto de estado de código en `ROADMAP.md`. | Ningún estado «COMPLETADA» sin enlace a evidencia en repo hijo. | `docs` (reutilizar) | P0 | S |
| Paraguas | Diseño | Fijar autoridad por repo y banners de archivo en `docs/`, `reportes/` y `scripts/`. | Los tres índices históricos declaran fuente vigente y no operatividad. | `docs` (reutilizar) | P0 | S |
| Paraguas | Implementación | Aplicar la regla «tareas paraguas no editan hijos» a cada cambio de documentación. | `git status --short` del paraguas no incluye archivos dentro de los hijos por esa tarea. | `work-unit-commits` (reutilizar) | P1 | S |
| Paraguas | Pruebas | Verificar enlaces relativos y limpieza de diff antes de cerrar cada cambio de docs. | `git diff --check` limpio y enlaces resueltos, con planes marcados como excepción. | `docs` (reutilizar) | P0 | S |
| Paraguas | Despliegue/operación | Documentar clon por separado de los gitlinks y prohibición de compose en la raíz. | La ruta de clon y la ruta de arranque de cada hijo quedan diferenciadas. | `docs` (reutilizar) | P0 | S |
| Paraguas | Mantenimiento/seguridad | Decidir gitlinks o submódulos y destino final de los scripts heredados. | Decisión del dueño registrada en `README.md` o `AGENTS.md` con consecuencias. | `systemic-issue-triage` (reutilizar) | P2 | M |
| API | Descubrimiento | Mantener `README.md` como ruta rápida y `HANDOFF.md` como mapa de módulos. | El lector llega a `CLAUDE.md` antes de decidir código o endpoints. | `cognitive-doc-design` (reutilizar) | P0 | S |
| API | Requisitos | Cerrar formato de siembra Fase B, cobertura A.5 y verificación A.7 con evidencia. | Cada ítem «a confirmar» tiene prueba, decisión o estado revisado en `ROADMAP.md`. | `contrato-api-y-paginacion` (crear) | P1 | M |
| API | Diseño | Aplicar lista de verificación de capas, `ruta()` y paginación en SQL a cada módulo nuevo. | `dominio.js`/`nucleo/` sin librerías; `acceso`, `entrada` y `salida` presentes. | `modulo-api-drizzle` (crear) | P0 | M |
| API | Implementación | Generar migraciones versionadas con LF y crear funcionalidad nueva en endpoints nuevos. | Sin `drizzle-kit push`; SHA de migraciones aplicadas intacto; sin cambios de contrato heredado sin pedirlo. | `modulo-api-drizzle` (crear) | P0 | M |
| API | Pruebas | Consolidar `pnpm test`, `typecheck`, `lint` y el compose de pruebas en una sola guía. | Orden `test-api`, `test-auth`, `test-sse`, `test-listados` documentado y ejecutable con autorización. | `entorno-pruebas-api` (crear) | P0 | M |
| API | Despliegue/operación | Verificar perfiles on-premise y servidor: `HOST`, `TRUST_PROXY`, `CORS_ORIGENES` y `SPA_DIR`. | Configuración inválida detiene arranque; compose declaran `restart: "no"`. | `despliegue-onpremise-api` (crear) | P1 | M |
| API | Mantenimiento/seguridad | Formalizar procedimiento de backup y restauración manual con validación C03. | Servicio detenido antes de staging; staging inválido se aparta, nunca se borra; sin endpoint HTTP de restauración. | `backup-restauracion-api` (crear) + `iterar-seguridad-usabilidad` (reutilizar) | P1 | M |
| Cliente | Descubrimiento | Usar `README.md` y `docs/` como mapa de pantallas, sesión, SSE y despliegue. | Cada pantalla crítica tiene documento de referencia y prueba asociada. | `cognitive-doc-design` (reutilizar) | P0 | S |
| Cliente | Requisitos | Contrastar `ROADMAP.md` con `App.jsx`, `Contratos.jsx` y detalle de proyecto antes de marcar estados. | Los ítems «a confirmar» quedan confirmados, descartados o con prueba manual pendiente fechada. | `docs` (reutilizar) | P1 | M |
| Cliente | Diseño | Mantener `api.js` como único cliente HTTP, sesión en memoria y listados con `useListaPaginada`. | No aparecen `fetch` nuevos en componentes ni filtros de tabla en memoria. | `cliente-react-por-capas` (crear) | P0 | M |
| Cliente | Implementación | Añadir prueba en `frontend/test/` a toda lógica comprobable sin navegador. | `npm run lint`, `npm test` y `npm run build` terminan sin errores. | `cliente-react-por-capas` (crear) + `work-unit-commits` (reutilizar) | P1 | M |
| Cliente | Pruebas | Separar verificación automática de la comprobación manual de SSE y fallback de router. | Suite registrada repetida en la sesión actual y listas de verificación de `docs/sse-cliente.md` cerradas. | `entorno-pruebas-cliente` (crear) | P0 | M |
| Cliente | Despliegue/operación | Publicar `frontend/dist/` con fallback a `index.html`, proxy de `/api` y `/archivos`, CSP sin CDN. | Recarga directa de ruta interna y fotos con URL firmada funcionan en el destino elegido. | `publicacion-estatica-spa` (crear) | P1 | M |
| Cliente | Mantenimiento/seguridad | Revisar dependencias y decidir fijar Node 22 en el proyecto. | `engines`/`.nvmrc` o decisión de no fijarlos queda documentada; sin dependencias nuevas sin revisión. | `iterar-seguridad-usabilidad` (reutilizar) | P2 | M |

Convención de la matriz:

- `P0` bloquea la comprensión o la verificación básica; `P1` mejora la ejecución repetible; `P2` endurece el sistema.
- `S` es una edición local acotada; `M` implica varias rutas y una verificación; `L` implica decisión, automatización o seguimiento entre repos.
- La columna de skill indica la primera opción, no una obligación de crear una skill por fila.
- Cuando una celda propone «crear», la entrada correspondiente del catálogo siguiente contiene el trigger y la salida esperada.
- Ninguna fila autoriza arranque automático, nuevos endpoints del cliente ni dependencias nuevas sin revisión.

Dependencias entre fases:

- Descubrimiento y Requisitos fijan qué se va a cambiar; sin ese acuerdo, Diseño no puede declarar criterio de aceptación.
- Diseño e Implementación se verifican con Pruebas; una tarea implementada sin prueba no se marca como completada.
- Despliegue/operación depende de Pruebas y de la documentación de configuración vigente.
- Mantenimiento/seguridad alimenta el Descubrimiento siguiente con decisiones y hallazgos registrados.

## Catálogo de skills propuestas

| Skill | Repo donde vive | Fase | Trigger | Cubre | Reutiliza / crea nueva | Entrada → salida |
| --- | --- | --- | --- | --- | --- | --- |
| `contrato-api-y-paginacion` | `api-inventario` | Requisitos, Diseño | «nuevo listado», `/paginado`, filtros, orden | Estructura `{contenido,pagina,tamano,total,totalPaginas}`, `tamano` ≤ 100, SQL con listas blancas, error 400 a campos desconocidos. | Crear; no existe skill equivalente. | Contrato previsto → lista de verificación de esquemas, consulta y prueba de contrato. |
| `modulo-api-drizzle` | `api-inventario` | Diseño, Implementación | «nuevo módulo», Drizzle, migración, puerto | Cinco archivos del módulo, dominio sin librerías, `main.js`, transacciones síncronas, auditoría y SSE en la transacción. | Crear; complementa `GUIA-PORT.md`. | Módulo a portar → estructura de archivos y verificación de capas. |
| `entorno-pruebas-api` | `api-inventario` | Pruebas | `pnpm test`, compose de pruebas, suites HTTP | Orden de suites, `/data` en tmpfs, token de instalación, URL firmadas, CSRF del cuerpo JSON. | Crear; `go-testing` no aplica a este stack. | Cambio en API → comandos de verificación y resultado registrado. |
| `despliegue-onpremise-api` | `api-inventario` | Despliegue/operación | «desplegar», proxy inverso, TLS, `SPA_DIR` | Perfiles A y B, validación de variables, secretos bajo `/data`, arranque manual. | Crear; `iterar-seguridad-usabilidad` solo guía iteraciones, no el procedimiento. | Perfil elegido → lista de verificación de variables, arranque y comprobación. |
| `backup-restauracion-api` | `api-inventario` | Mantenimiento, seguridad | «backup», «restaurar», C03, uploads | Descargas ADMIN/ROOT, staging con servicio detenido, rechazo y reversión, conservación de copias. | Crear; usa `iterar-seguridad-usabilidad` para el cambio de postura. | Escenario de recuperación → procedimiento ejecutable y evidencia de validación. |
| `cliente-react-por-capas` | `inventario-front-end-web` | Diseño, Implementación | «nueva pantalla», componente, hook, `api.js` | `App.jsx`, `pages/`, `components/`, sesión en memoria, `api.js` central, `useListaPaginada`. | Crear; no hay skill de arquitectura frontend en el registro. | Requisito de interfaz → cambios por capa y prueba correspondiente. |
| `entorno-pruebas-cliente` | `inventario-front-end-web` | Pruebas | `npm test`, Oxlint, `npm run build`, `preview` | `node --test`, lint, build, fallback de router, comprobación manual de SSE. | Crear; no duplica `go-testing`. | Cambio de UI → comandos de verificación y lista de verificación manual. |
| `publicacion-estatica-spa` | `inventario-front-end-web` | Despliegue/operación | «publicar `dist`», fallback, proxy, CSP | Salida `frontend/dist/`, fallback a `index.html`, `/api` y `/archivos`, cookies y sin recursos CDN. | Crear; `docs` publica el documento, pero no decide la configuración. | Destino de publicación → configuración verificada del sitio estático. |

Reutilizar, sin crear copias:

- `cognitive-doc-design`: guías, README, roadmap, arquitectura y notas de revisión.
- `docs`: documento editable que se comparte o se entrega.
- `skill-creator`: alta de las skills anteriores con frontmatter válido.
- `iterar-seguridad-usabilidad`: iteraciones de seguridad y usabilidad en ambos perfiles.
- `work-unit-commits`: división del trabajo en unidades revisables.
- `branch-pr` y `chained-pr`: preparación y segmentación de pull requests.
- `systemic-issue-triage`: incidentes o backlog por clase de causa raíz.

Ninguna de las ocho skills nuevas está cubierta por las anteriores: complementan convenciones de repo, no la documentación genérica ni la revisión de seguridad. `api-inventario/api/GUIA-PRUEBAS.md` se trata como documento en curso y no se usa como enlace verificable en este plan.

Cómo resolver solapamientos antes de crear:

- Si la tarea es redactar o estructurar un documento, cargar `cognitive-doc-design` o `docs`.
- Si la tarea es dividir cambios o preparar un PR, cargar `work-unit-commits`, `branch-pr` o `chained-pr`.
- Si la tarea es un incidente repetido, cargar `systemic-issue-triage` antes de proponer una skill nueva.
- Si la tarea es una iteración de seguridad o usabilidad, cargar `iterar-seguridad-usabilidad`.
- Solo crear una skill nueva cuando el patrón vuelva a aparecer y el registro del repo no tenga una entrada equivalente.

Salida mínima esperada de cada skill nueva:

- `contrato-api-y-paginacion`: lista de verificación de endpoint, errores 400 y prueba de listado.
- `modulo-api-drizzle`: lista de archivos creados y comprobación de reglas de capas.
- `entorno-pruebas-api`: comandos ejecutados y orden de suites HTTP.
- `despliegue-onpremise-api`: perfil aplicado y comprobación de arranque manual.
- `backup-restauracion-api`: procedimiento de contingencia y evidencia de C03.
- `cliente-react-por-capas`: cambios por capa y prueba añadida en `frontend/test/`.
- `entorno-pruebas-cliente`: resultado de lint, pruebas y build.
- `publicacion-estatica-spa`: lista de verificación de fallback, proxy, CSP y URLs firmadas.

## Convención para crear skills

- Aplicar `docs/skill-style-guide.md` si existe en el repo de destino; si no, usar la guía incluida en `skill-creator`.
- Frontmatter con `name` y `description` en una línea citada; la `description` empieza por `Trigger:` y contiene las palabras de activación.
- Documentación y mensajes en español neutro; identificadores de skills, rutas y comandos estables en inglés o en su forma existente.
- Cuerpo corto y operativo: Activation Contract, Hard Rules, Decision Gates, Execution Steps, Output Contract y References.
- Detalle conceptual y enlaces a documentos del repo en `references/`; plantillas y ejemplos en `assets/`; `scripts/` solo para ayudas deterministas.
- Registrar cada skill en `AGENTS.md` del repo y en `.atl/skill-registry.md` cuando aplique.

Lista de verificación antes de registrar una skill:

- [ ] El `name` coincide con el nombre de la carpeta y con el identificador usado en esta tabla.
- [ ] La `description` es una sola línea citada, empieza por `Trigger:` y nombra las palabras de activación.
- [ ] El cuerpo usa los encabezados exigidos y no supera el límite de tokens de la guía aplicable.
- [ ] No existe una skill con el mismo propósito en el registro global ni en `.atl/skill-registry.md` del repo.
- [ ] Los enlaces de `references/` apuntan a archivos locales presentes en ese repo.
- [ ] `assets/` contiene solo plantillas o ejemplos; `scripts/` solo ayudas deterministas.
- [ ] La salida puede verificarse con un comando, una ruta o una lista de verificación.
- [ ] La skill se añade a `AGENTS.md` del repo y al registro `.atl/skill-registry.md`.
- [ ] `git diff --check` queda limpio en el repo donde se creó.

## Secuenciación

### Oleada 1 — P0, documentación y consistencia (S)

- Publicar guías de inicio rápido, desarrollo y pruebas en los tres repositorios.
- Revisar enlaces relativos de `*.md` y marcar como en curso los documentos todavía no cerrados.
- Reforzar banners históricos en `docs/`, `reportes/`, `scripts/` y legados del paraguas.
- Alinear `README.md` y `ROADMAP.md` del paraguas con los roadmaps vigentes de los hijos.
- Contrastar los estados «a confirmar» de API y cliente con código o prueba.
- Resultado: un lector nuevo puede elegir repo, comando y fuente vigente sin leer documentos retirados.
- No toca código de aplicación.

### Oleada 2 — P1, skills y automatización segura (M)

- Crear las ocho skills del catálogo con la convención descrita.
- Añadir cada skill a `.atl/skill-registry.md` del repo aplicable y a su `AGENTS.md`.
- Enlazar cada skill a documentos ya estabilizados en la oleada 1.
- Añadir plantillas o ejemplos en `assets/` solo cuando se reutilicen literalmente.
- Usar `scripts/` únicamente para verificaciones deterministas.
- Mantener `restart: "no"` y sin registro de arranque automático.
- Dependencia: requiere la oleada 1; sin fuentes estables, las skills repetirían contradicciones.

Avance registrado (2026-12-15) — creación y registro completos:

- API (`api-inventario`, rama `feat/sincronizacion-nube-v1`): `contrato-api-y-paginacion`, `modulo-api-drizzle` y `entorno-pruebas-api` en el commit `ba8315a`; `despliegue-onpremise-api` y `backup-restauracion-api` en el commit `676b9e0`; `iterar-seguridad-usabilidad` ya existía en el repositorio y queda registrada en esta pasada.
- Cliente (`inventario-front-end-web`, rama `feat/portal-nube`): `cliente-react-por-capas`, `entorno-pruebas-cliente` y `publicacion-estatica-spa` en el commit `0f96271`; `iterar-seguridad-usabilidad` ya existía en el repositorio y queda registrada en esta pasada.
- Registro: cada `SKILL.md` figura con scope `project` en el `.atl/skill-registry.md` de su repositorio (regenerado con `gentle-ai skill-registry refresh --force`), en la tabla «Skills del proyecto» de su `AGENTS.md` y en la de `docs/<proyecto>/reglas.md`.

### Oleada 3 — P2, endurecimiento (L)

- Activar CI para `pnpm test`, `typecheck`, `lint` y el compose de pruebas de la API. (Decisión del dueño, 2026-12-16: todavía no.)
- Activar CI para `npm run lint`, `npm test` y `npm run build` del cliente. (Decisión del dueño, 2026-12-16: todavía no.)
- Ampliar cobertura en los puntos marcados como pendientes de verificación. (Decisión del dueño, 2026-12-16: la medición de cobertura de la API queda aplazada hasta que se retome el gate de Node 26.13.0 de `reglas.md` §3.0.4; «es para futuro, ahorita no».)
- Auditar dependencias sin aplicar `pnpm audit --fix` ni subir versiones sin revisión. (Aprobado el 2026-12-16 subir `react-router` a 7.18.7 en el cliente; en curso en ese repositorio.)
- Decidir gitlinks frente a submódulos reales y destino de los scripts heredados. (Decidido el 2026-12-16: los gitlinks se mantienen tal cual y se documenta el clonado en [`README.md`](README.md) — «no afecta al usuario final; solo a cómo se clona el paraguas»; los scripts heredados que no usa el compose se eliminaron en `api-inventario` commit `eea3ae6`.)
- Decidir `engines`/`.nvmrc` del frontend y registrar la consecuencia. (Decidido el 2026-12-16: no se fijan; el dueño actualizará la versión de Node próximamente.)
- Dependencia: requiere la oleada 2 y las decisiones del dueño; no habilita arranque automático.

## Decisiones pendientes del dueño

- Mantener los gitlinks actuales o migrar a submódulos reales con `.gitmodules`. Decidido el 2026-12-16: se mantienen los gitlinks tal cual y se documenta cómo se clona cada repositorio hijo por separado en [`README.md`](README.md) — «no afecta al usuario final; solo a cómo se clona el paraguas».
- Generar las skills físicamente ahora o conservar este documento solo como plan. (Resuelto por evidencia: las ocho skills están creadas y registradas; ver avance de la oleada 2.)
- Conservar los scripts heredados con aviso, archivarlos o eliminarlos. Decidido el 2026-12-16: se eliminaron los que no usa el compose de pruebas (`api-inventario` commit `eea3ae6`); quedan `scripts/auth-lib.mjs`, `test-api.mjs`, `test-auth.mjs`, `test-sse.mjs`, `test-listados.mjs` y `scripts/README.md`, y los borrados siguen en el historial de git.
- Fijar Node 22 en el frontend con `engines`/`.nvmrc` o dejar solo la documentación. Decidido el 2026-12-16: no se fijan; el dueño actualizará la versión de Node próximamente.
- Activar CI para la API y para el cliente. Decidido el 2026-12-16: todavía no.
- Gate de Node 26.13.0 de `reglas.md` §3.0.4, con los avisos de severidad alta corregidos en 26.13.1 y 26.15.0 registrados en [`docs/api-inventario/vulnerabilidades-2026-12-16.md`](docs/api-inventario/vulnerabilidades-2026-12-16.md). Decidido el 2026-12-16: el dueño dice «es para futuro, ahorita no»; queda como decisión aplazada y la medición de cobertura de la API queda aplazada hasta entonces.
- Subir `react-router` a 7.18.7 en el cliente. Aprobado el 2026-12-16; en curso en el repositorio del cliente.

## Cómo medir el avance

- [ ] Enlaces: `git grep -n -E '\]\([^)]+\)' -- '*.md'`; cada ruta existe. `api-inventario/api/GUIA-PRUEBAS.md` queda fuera mientras figure como en curso.
- [ ] Diff limpio: `git diff --check`, `git -C api-inventario diff --check` y `git -C inventario-front-end-web diff --check`.
- [ ] Árboles: `git status --short`, `git -C api-inventario status --short` y `git -C inventario-front-end-web status --short`; los hijos quedan sin cambios propios de esta tarea.
- [ ] Sin arranque automático: `git -C api-inventario grep -n -E 'restart:|always|unless-stopped|on-failure' -- 'api/docker-compose*.yml'` y `git -C inventario-front-end-web grep -n -E 'restart:|always|unless-stopped|on-failure' -- 'docker-compose.yml'`; solo aparece `restart: "no"`.
- [ ] API, solo con autorización para ejecutar: `cd api-inventario/api && pnpm test && pnpm typecheck && pnpm lint`.
- [ ] API, entorno efímero: `docker compose -f api-inventario/api/docker-compose.test.yml up --build --abort-on-container-exit --exit-code-from pruebas`, sin publicar puerto en el host.
- [ ] Cliente: `cd inventario-front-end-web/frontend && npm run lint && npm test && npm run build`.
- [x] Skills: cada `SKILL.md` creado está en `AGENTS.md` y en `.atl/skill-registry.md` del repo correspondiente, sin duplicar las skills reutilizables listadas. Verificado el 2026-12-15: seis skills en la API (commits `ba8315a` y `676b9e0`) y cuatro en el cliente (`0f96271`), todas con fila `project` en el registro y tabla «Skills del proyecto» en `AGENTS.md` y en `docs/<proyecto>/reglas.md`.
- [ ] Estado: ningún ítem «a confirmar» cambia de estado sin evidencia en código, prueba o decisión registrada.
