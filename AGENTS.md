# Reglas para agentes

Este repositorio paraguas es el **repositorio principal de documentación y reglas** del producto Inventario. Los repositorios hijos guardan el código, un README mínimo (qué es, stack y cómo levantarlo) y un `AGENTS.md` mínimo que remite aquí.

## Reglas por proyecto

Antes de trabajar en un proyecto, leer sus reglas completas:

| Proyecto | Qué es | Reglas |
| --- | --- | --- |
| `api-inventario/` | API REST local: Node.js, Express, Drizzle y SQLite. | [`docs/api-inventario/reglas.md`](docs/api-inventario/reglas.md) |
| `inventario-front-end-web/` | Cliente web: React y Vite. | [`docs/inventario-front-end-web/reglas.md`](docs/inventario-front-end-web/reglas.md) |
| `nube-inventario/` | Réplica en la nube de solo lectura: Node.js, PostgreSQL y MongoDB. | [`docs/nube-inventario/reglas.md`](docs/nube-inventario/reglas.md) |
| `app-nube-inventario/` | App Android nativa de solo lectura: Kotlin. | [`docs/app-nube-inventario/reglas.md`](docs/app-nube-inventario/reglas.md) |

- Los contratos compartidos entre repositorios están en [`docs/contratos/`](docs/contratos/).
- Los artefactos de trabajo de cada proyecto (openspec, tareas ODD, diseño) viven en `docs/<proyecto>/`.

## Reglas comunes

1. **Identificar el proyecto antes de actuar.** El código se cambia en el repositorio hijo; la documentación y las reglas, aquí.
2. **Prohibido el arranque automático.** Ningún contenedor, servicio ni script se registra para iniciarse solo; los compose usan `restart: "no"`.
3. **Los documentos retirados se borran.** Su texto queda en el historial de git (`git log -- <archivo>`); no se conservan copias con aviso de archivo.
4. **Idioma:** español neutro en documentación y mensajes visibles. Los identificadores y nombres de código existentes se conservan.
5. **Código legible antes que comentarios.** Intentar escribir código que no necesite comentarios; comentar solo el porqué que no es evidente.
6. **Cantidades siempre en milésimas** (enteros).
7. **`CLAUDE.md` no existe** y no se crea en ningún repositorio; las reglas viven en este `AGENTS.md` y en `docs/<proyecto>/reglas.md`.

## Referencias

- Índice del producto: [`README.md`](README.md).
- Roadmap de producto: [`ROADMAP.md`](ROADMAP.md).
