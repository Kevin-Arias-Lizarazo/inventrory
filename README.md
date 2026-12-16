# Inventario

Sistema de inventario para una empresa: materiales, consumibles, herramientas, EPP, empleados, contratos, proyectos y su costo. Funciona en una instalación local y ofrece una réplica en la nube de solo lectura para consultar desde fuera.

Este repositorio paraguas es el **repositorio principal de documentación y reglas**. El código vive en cuatro repositorios hijos; cada uno solo explica qué es, su stack y cómo levantarlo, y remite aquí para todo lo demás.

## Proyectos

| Proyecto | Qué es | Stack | Estado | Documentación |
| --- | --- | --- | --- | --- |
| [`api-inventario/`](api-inventario/README.md) | API REST local, dueña de `/api`, la base, la autenticación y los respaldos. | Node.js 26, Express 5, Drizzle, SQLite. | En uso. | [`docs/api-inventario/`](docs/api-inventario/) |
| [`inventario-front-end-web/`](inventario-front-end-web/README.md) | Cliente web que consume `/api` y `/archivos`. | React 19, Vite 8, Node 22. | En uso. | [`docs/inventario-front-end-web/`](docs/inventario-front-end-web/) |
| [`nube-inventario/`](nube-inventario/README.md) | Réplica en la nube de solo lectura: libro de lotes encadenados por hash y modelo de consulta. La instalación local empuja; la nube nunca escribe en el local. | Node.js, Express, MongoDB, PostgreSQL. | `nube-v1` integrado en `main` (2026-12-16, merge `3da9e3d`). | [`docs/nube-inventario/`](docs/nube-inventario/) |
| [`app-nube-inventario/`](app-nube-inventario/README.md) | App Android de solo lectura que consulta la nube, nunca la API local. | Kotlin con vistas clásicas, Android 12 o superior. | Especificación y diseño aprobados; código en desarrollo (ver su repositorio). | [`docs/app-nube-inventario/`](docs/app-nube-inventario/) |

Cada carpeta `docs/<proyecto>/` contiene las reglas completas del proyecto (`reglas.md`) y sus artefactos de trabajo (openspec, tareas, diseño). Los contratos entre repositorios están en [`docs/contratos/`](docs/contratos/).

## Cómo navegar

| Necesito | Dónde |
| --- | --- |
| Reglas comunes para agentes | [`AGENTS.md`](AGENTS.md) |
| Reglas de un proyecto | `docs/<proyecto>/reglas.md` |
| Contratos entre repositorios | [`docs/contratos/`](docs/contratos/) |
| Fases del producto | [`ROADMAP.md`](ROADMAP.md) |
| Visión de producto y arquitectura | [`PANORAMA.md`](PANORAMA.md) |
| Decisiones pendientes del dueño | [`docs/issues-pendientes.md`](docs/issues-pendientes.md) |
| Levantar un proyecto | README del repositorio hijo |

## Contratos principales

- La API es dueña de `/api`, `/archivos`, las migraciones y las reglas de seguridad; el cliente las consume y no las redefine.
- Los listados usan `{contenido, pagina, tamano, total, totalPaginas}` con `tamano` máximo 100; el filtrado y el orden se hacen en la API.
- El dinero viaja en centavos enteros y las cantidades en milésimas; el formato se aplica en el cliente.
- API → nube: la nube define el formato de los lotes y la API será el emisor. La nube nunca llama a la instalación local y las contraseñas locales nunca viajan.
- Nube → app móvil: rutas, credenciales y mensajes son de `nube-inventario`; la app no los redefine.

Un cambio de contrato se coordina explícitamente entre los repositorios afectados.

## Repositorios y clonado

Los cuatro repositorios hijos están registrados como gitlinks sin `.gitmodules`: un clon del paraguas no trae sus archivos. Clonar cada uno por separado desde esta carpeta:

```bash
git clone https://github.com/Kevin-Arias-Lizarazo/api-inventario.git
git clone https://github.com/Kevin-Arias-Lizarazo/inventario-front-end-web.git
git clone https://github.com/Kevin-Arias-Lizarazo/nube-inventario.git
git clone https://github.com/Kevin-Arias-Lizarazo/app-nube-inventario.git
```

Decisión del dueño (2026-12-16): los gitlinks se mantienen tal cual y se documentan aquí — «no afecta al usuario final; solo a cómo se clona el paraguas».

En la raíz no hay build ni compose: cada proyecto se levanta desde su propio repositorio según su README. El arranque y la detención son siempre manuales.
