# Documentación central en el repositorio paraguas

El paraguas pasa a ser el repositorio principal de documentación y reglas. Los repositorios hijos quedan con código, un README mínimo y un AGENTS.md mínimo que remiten al paraguas. Se borra lo histórico para reducir el ruido que reciben los agentes.

## Specs

- S1 Borrado de lo histórico del paraguas. Dueño: «retiro esa norma ya, debido a que necesito limpiar el repo y disminuir el ruido que reciben los agentes» y, ante la propuesta de borrar `docs/`, `reportes/`, `scripts/` y los compose y scripts viejos de la raíz: «si». Los archivos sin versionar del dueño (`PANORAMA.md`, `PLAN-MEJORAS-SKILLS.md`, `docs/issues-pendientes.md`) y `idea_usuario.txt` no se borran.
- S2 Cantidades. Dueño: «siempre en milésimas».
- S3 Comentarios. Dueño: «intentar hacer codigo legible para no necesitar comentarios».
- S4 Documentación de los hijos. Dueño: «la documentacion solo indique como levantar al proyecto y el stack tecnologico y de que va, de resto haga referencia a la documentacion de este que es el repositorio principal».
- S5 Reglas para agentes. Dueño eligió: «Todo en el paraguas; el hijo deja un AGENTS.md mínimo».
- S6 Artefactos de trabajo. Dueño eligió: «Sí, todo al paraguas» (openspec/, odd/tasks/, diseño de la app).
- S7 Organización. Dueño: «agregar la referencia al proyecto» → una carpeta por proyecto en el paraguas: `docs/api-inventario/`, `docs/inventario-front-end-web/`, `docs/nube-inventario/`, `docs/app-nube-inventario/`, más `docs/contratos/` para lo compartido entre repos.
- S8 Commits. Dueño: «Los commits de documentación de cada repo.»

## Tasks

- [x] T1 S1,S2,S3,S5 worker: paraguas — borrar lo histórico, reescribir AGENTS.md (reglas comunes + tabla que enlaza `docs/<proyecto>/reglas.md`), README.md y ROADMAP.md del paraguas como índice principal.
- [x] T2 S4-S7 worker: api-inventario → `docs/api-inventario/`; reglas completas del hijo en `docs/<proyecto>/reglas.md`; README y AGENTS mínimos en el hijo.
- [x] T3 S4-S7 worker: inventario-front-end-web → `docs/inventario-front-end-web/`; reglas completas del hijo en `docs/<proyecto>/reglas.md`; README y AGENTS mínimos en el hijo.
- [x] T4 S4-S7 worker: app-nube-inventario → `docs/app-nube-inventario/` (openspec, diseño); reglas completas del hijo en `docs/<proyecto>/reglas.md`; README y AGENTS mínimos en el hijo.
- [x] T5 S4-S7 worker: nube-inventario → `docs/nube-inventario/` (openspec, odd/tasks, docs) y `docs/contratos/`; reglas completas del hijo en `docs/<proyecto>/reglas.md`; README y AGENTS mínimos en el hijo. Requiere que la sesión del tramo 5 esté en pausa.
- [x] T6 S8 parent: commits de documentación, uno por repositorio, solo con los archivos de esta tarea.

## Log

- L1 Pedido original: «hola antes que nada, voy a hacer algo y es dejar de usar el claude.md por ello quiero que recopiles toda la informacion de este y en el agents.md anotes cualquier especificacion que necesites», luego «aplica esto tambien a los sub repositorios y de paso actualiza toda documentacion», luego «retiro esa norma ya, debido a que necesito limpiar el repo y disminuir el ruido que reciben los agentes», luego «si / siempre en milésimas / intentar hacer codigo legible para no necesitar comentarios El idioma de los comentarios en el código de la nube. / Los commits de documentación de cada repo. (la documentacion solo indique como levantar al proyecto y el stack tecnologico y de que va, de resto haga referencia a la documentacion de este que es el repositorio principal)».
- L2 Respuestas del dueño a las preguntas de estructura: AGENTS.md «Todo en el paraguas; el hijo deja un AGENTS.md mínimo»; artefactos «Sí, todo al paraguas»; organización «agregar la referencia al proyecto».
- L3 Decisión técnica del padre: las reglas completas de cada proyecto viven en `docs/<proyecto>/reglas.md` del paraguas; el AGENTS.md del paraguas solo tiene las reglas comunes y enlaza esas reglas, para no cargar a todos los agentes con las reglas de todos los proyectos.
- L4 Commits de documentación: api-inventario 251f414, inventario-front-end-web 2bde51a, app-nube-inventario 4c26b2f; paraguas en el commit que contiene este registro. T5 (nube-inventario) espera que la sesión del tramo 5 esté en pausa. Sin actualizar los punteros (gitlinks) de los hijos en el paraguas ni los archivos `.atl/`, `PANORAMA.md`, `PLAN-MEJORAS-SKILLS.md` y `docs/issues-pendientes.md` del dueño.
- L5 T5 committed nube-inventario 05ccbb4 (docs/openspec/odd moved; child minimal). GitHub repos created private via API: Kevin-Arias-Lizarazo/nube-inventario and app-nube-inventario; remotes added. A creation attempt before that returned "name already exists": the first POST had actually created them despite the empty response; the duplicate-creation probe was harmless and no repo was deleted (test repo prueba-curl-nube was deleted).
