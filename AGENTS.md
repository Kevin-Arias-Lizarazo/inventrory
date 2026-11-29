# Instrucciones del repositorio paraguas

Este repositorio es el **índice y archivo histórico** del proyecto. La aplicación ya no vive aquí: la API está en `api-inventario/` y el cliente web en `inventario-front-end-web/`.

## Reglas para agentes

1. **Identificar el repositorio antes de actuar.** Si la tarea toca código, endpoints, migraciones o despliegue, trabajar dentro del repositorio hijo correspondiente y obedecer sus reglas.
2. **Los documentos de los repositorios hijos son autoridad.** Para la API mandan [`api-inventario/AGENTS.md`](api-inventario/AGENTS.md) y [`api-inventario/CLAUDE.md`](api-inventario/CLAUDE.md); para el cliente manda [`inventario-front-end-web/AGENTS.md`](inventario-front-end-web/AGENTS.md).
3. **No editar repositorios hijos en tareas de documentación paraguas.** Este repositorio versiona solo sus propios documentos e historial.
4. **No hay build ni despliegue en la raíz.** Los `docker-compose*.yml` y los scripts de aquí son históricos. Los compose vigentes están en `api-inventario/api/` y en `inventario-front-end-web/`.
5. **Conservar el historial con aviso.** Los documentos retirados se mantienen con un aviso de archivo en el encabezado; no se borran ni se presentan como instrucciones operativas.
6. **Prohibido el arranque automático.** Ningún contenedor, servicio ni script se registra para iniciarse solo; los compose vigentes usan `restart: "no"`.
7. **Idioma de los artefactos:** español neutro para documentación, mensajes visibles y comentarios de texto. Los identificadores y nombres de código existentes se conservan.

## Referencias

- Índice general y estado actual: [`README.md`](README.md).
- Roadmap de producto en este nivel: [`ROADMAP.md`](ROADMAP.md); el estado por módulo está en los roadmaps de los repositorios hijos.
- Reglas del dueño y contratos vigentes: documentación de `api-inventario/` e `inventario-front-end-web/`.
