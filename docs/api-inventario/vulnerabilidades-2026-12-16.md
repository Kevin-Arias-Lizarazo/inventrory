# Reporte de vulnerabilidades: 2026-12-16

Verificación de [§3.0 de `reglas.md`](reglas.md#30-verificación-de-vulnerabilidades-antes-de-las-pruebas) sobre la API. Sustituye a la verificación registrada el 2026-11-01, que solo constaba como línea en `reglas.md` sin reporte propio en esta carpeta. Este reporte no aplica `pnpm audit --fix` ni cambia versiones.

## Resumen

**Producción: 0 avisos conocidos en dependencias npm. Desarrollo: 6 avisos (1 crítica, 2 altas, 3 moderadas), todos `dev: true`, no llegan a producción.**

**Hallazgo bloqueante fuera de npm: Node.js 26.13.0, la versión fijada en `engines` y en la imagen `node:26.13.0-alpine@sha256:c6ad9e9c…`, tiene avisos de severidad alta corregidos en las versiones de seguridad 26.13.1 (2026-11-11) y 26.15.0 (2026-12-09).** La consulta a `https://nodejs.org/dist/index.json` exigida por §3.0.1 falla: existe una 26.x más nueva, `v26.15.0` (y `v26.13.1`), marcada `security: true`. Según §3.0.4, **la severidad alta en Node detiene las corridas de pruebas hasta que el dueño decida actualizar la versión fijada o aceptar el riesgo con justificación escrita**. Este reporte no actualiza la versión: la decisión es del dueño.

| Alcance | Crítica | Alta | Moderada | Baja | Informativa | Paquetes |
|---|---|---|---|---|---|---|
| Producción (`--prod`) | 0 | 0 | 0 | 0 | 0 | 141 (127 dependencias + 14 opcionales) |
| Todo (producción + desarrollo) | 1 | 2 | 3 | 0 | 0 | 315 (127 + 174 de desarrollo + 89 opcionales en el árbol completo) |

- Los conteos de «paquetes» son los del `metadata` de `pnpm audit`; un mismo paquete puede aparecer en varios avisos.
- Los 1 crítica y 2 altas de la fila «Todo» son `cross-spawn` 7.0.6, alcanzado solo por `eslint` (dependencia de desarrollo).

## Cómo se obtuvo

| Comando | Resultado |
|---|---|
| `npm audit --json --package-lock-only` | No aplica: `api/` no tiene `package-lock.json` (el lockfile es `pnpm-lock.yaml`, lockfile 9.0) |
| `pnpm audit --json` con el `pnpm` del `PATH` | No se usó: `pnpm` 9.4.0 instalado en el equipo no acepta `pnpm-workspace.yaml` con `minimumReleaseAge`, `strictDepBuilds` ni `allowBuilds` del pin |
| `fnm exec --using=26.13.0 -- npx.cmd --yes pnpm@12.16.1 audit --json` | Salida 1 (hay avisos); 6 avisos: 1 crítica, 2 altas, 3 moderadas, todos `dev: true` |
| `fnm exec --using=26.13.0 -- npx.cmd --yes pnpm@12.16.1 audit --prod --json` | Salida 0; 0 avisos en producción |
| `curl -s https://nodejs.org/dist/index.json` | Última 26.x: `v26.15.0`, `security: true`; también `v26.13.1` (2026-11-11) y `v26.12.1` son versiones de seguridad |
| `curl -s https://raw.githubusercontent.com/nodejs/node/main/doc/changelogs/CHANGELOG_V26.md` | Confirma 26.13.1 (2026-11-11) y 26.15.0 (2026-12-09) como versiones de seguridad con avisos de severidad alta |

- Fecha de la consulta en línea: 2026-12-16.
- Fuente de avisos npm: base del registro de npm (GitHub Advisory Database), consultada por `pnpm audit`; enlaces GHSA en las tablas.
- Árbol auditado: `pnpm-lock.yaml` del commit `b65bc52` de `api-inventario` (rama `feat/sincronizacion-nube-v1`), sin instalar ni modificar dependencias.
- Entorno: Node 26.13.0 y pnpm 12.16.1 (el mismo pin de `packageManager`), en Windows con `fnm exec`; `npx.cmd` con extensión porque en Windows `fnm exec` no resuelve `npx` sin ella.

## Dependencias directas fijadas

Todas con versión exacta en `api/package.json` (política `saveExact`) y la misma resolución en `pnpm-lock.yaml`.

| Paquete | Versión | Tipo | Avisos |
|---|---|---|---|
| `bcrypt` | 6.0.0 | producción | Ninguno |
| `better-sqlite3` | 13.0.3 | producción | Ninguno |
| `cookie-parser` | 1.4.7 | producción | Ninguno |
| `cors` | 2.8.6 | producción | Ninguno |
| `csv-parse` | 7.0.3 | producción | Ninguno |
| `decimal.js` | 10.6.0 | producción | Ninguno |
| `drizzle-orm` | 0.45.4 | producción | Ninguno |
| `drizzle-zod` | 0.8.3 | producción | Ninguno |
| `express` | 5.3.0 | producción | Ninguno |
| `express-rate-limit` | 8.7.1 | producción | Ninguno |
| `helmet` | 8.3.0 | producción | Ninguno |
| `multer` | 2.5.0 | producción | Ninguno |
| `pdfkit` | 0.20.2 | producción | Ninguno |
| `pino` | 10.4.0 | producción | Ninguno |
| `pino-http` | 11.0.0 | producción | Ninguno |
| `yauzl` | 3.4.0 | producción | Ninguno |
| `zod` | 4.6.7 | producción | Ninguno |
| `@types/express` | 5.0.6 | desarrollo | Ninguno |
| `@types/node` | 26.6.5 | desarrollo | Ninguno |
| `drizzle-kit` | 0.31.11 | desarrollo | 1 indirecto (`esbuild` 0.18.20) |
| `eslint` | 10.13.0 | desarrollo | 5 indirectos (`cross-spawn` 7.0.6 y `minimatch` 10.2.6) |
| `typescript` | 6.0.3 | desarrollo | Ninguno |

## Avisos de producción

Ninguno. `pnpm audit --prod --json` devolvió `advisories: {}` y el metadata con 141 paquetes auditados (127 dependencias de producción y 14 opcionales), 0 en todas las severidades.

## Avisos de desarrollo

Ninguno de estos avisos llega a producción: las etapas de imagen que ejecutan la API copian solo las dependencias de producción, y estas cadenas entran por `eslint` y `drizzle-kit`.

| Aviso | Paquete y versión | Ruta | Severidad | Corregido en | ¿Llega a producción? |
|---|---|---|---|---|---|
| [GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m): inyección de comandos en Windows al lanzar archivos por lotes (CWE-78) | `cross-spawn` 7.0.6 | `.>eslint>cross-spawn` | Crítica | ≥ 7.1.0 | No (`dev: true`) |
| [GHSA-m6qr-m48x-3xhh](https://github.com/advisories/GHSA-m6qr-m48x-3xhh): inyección de argumentos en Windows con barras invertidas antes de una comilla doble (CWE-88) | `cross-spawn` 7.0.6 | `.>eslint>cross-spawn` | Alta | ≥ 7.1.0 | No (`dev: true`) |
| [GHSA-w3gc-668g-rf8f](https://github.com/advisories/GHSA-w3gc-668g-rf8f): inyección de comandos en Windows cuando el comando no es un nombre de programa o ruta simple (CWE-78) | `cross-spawn` 7.0.6 | `.>eslint>cross-spawn` | Alta | ≥ 7.1.1 | No (`dev: true`) |
| [GHSA-67mh-4wv8-2f99](https://github.com/advisories/GHSA-67mh-4wv8-2f99): el servidor de desarrollo de esbuild acepta peticiones de cualquier sitio (CWE-346) | `esbuild` 0.18.20 | `.>drizzle-kit>@esbuild-kit/esm-loader>@esbuild-kit/core-utils>esbuild` | Moderada | ≥ 0.25.0 | No (`dev: true`) |
| [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249): denegación de servicio por amplificación de `globparts` (CWE-405) | `minimatch` 10.2.6 | `.>eslint>minimatch`, `.>eslint>@eslint/config-array>minimatch` | Moderada | ≥ 11.0.1 | No (`dev: true`) |
| [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4): `minimatch.escape()` coincide con más o menos que el literal (CWE-116) | `minimatch` 10.2.6 | `.>eslint>minimatch`, `.>eslint>@eslint/config-array>minimatch` | Moderada | ≥ 11.0.8 | No (`dev: true`) |

Decisión por §3.0.4 y acción propuesta:

- **`cross-spawn` 7.0.6 (crítica y altas, solo desarrollo):** se informa y no detiene las pruebas, porque no llega a producción. Aun así, **deja de estar en la lista de riesgos aceptados**: es un aviso nuevo respecto de la verificación del 2026-11-01. Acción propuesta: subir `eslint` a una versión que resuelva `cross-spawn` ≥ 7.1.1 en un PR propio con su reporte del día. No se añade `overrides` para forzar la resolución fuera de las versiones probadas, ni se cambia `eslint` en esta pasada.
- **`minimatch` 10.2.6 (moderadas, solo desarrollo):** se mantiene como riesgo aceptado V2. La condición registrada el 2026-11-01 (`< 11.0.1`) ya no cubre la gama completa: el aviso GHSA-c859-jr93-m5j4 pide ≥ 11.0.8. Acción propuesta: se resuelve al subir `eslint`, igual que `cross-spawn`.
- **`esbuild` 0.18.20 (moderada, solo desarrollo):** se mantiene como riesgo aceptado V1 sin cambios. Solo lo usa `drizzle-kit` al generar migraciones a mano; el servidor de desarrollo de esbuild no se usa y su script de instalación está bloqueado (`allowBuilds: esbuild: false` en `pnpm-workspace.yaml`). `drizzle-kit` 0.31.11 ya usa `esbuild` 0.25.12 directamente; la versión vieja entra por el cargador heredado `@esbuild-kit`.

## Hallazgo en Node.js 26.13.0 (bloqueante, requiere decisión del dueño)

| Elemento | Versión fijada | Última disponible | Estado |
|---|---|---|---|
| `api/package.json` `engines.node` | 26.13.0 | 26.15.0 | Existe una 26.x más nueva marcada `security: true` |
| `api/Dockerfile` `NODE_IMAGE` | `node:26.13.0-alpine@sha256:c6ad9e9c1d80f6eb607c26b4b0a132ff7a2344fad1c78ea3baa2a7d4c8de6d94` | imagen de 26.15.0 (digest nuevo) | Igual que arriba |

Avisos de severidad alta corregidos en 26.13.1 (2026-11-11), ausentes en 26.13.0:

| CVE | Componente | Severidad | Corregido en |
|---|---|---|---|
| CVE-2026-123863 | `http2`: liberar cabeceras al quitar un stream | Alta | 26.13.1 |
| CVE-2026-123864 | `tls`,`http`: evitar parser anidado con escrituras vacías | Alta | 26.13.1 |
| CVE-2026-123865 | `http2`: detectar streams abandonados por nghttp2 | Alta | 26.13.1 |
| CVE-2026-123866 | `http2`: retener búferes hasta terminar escrituras del socket | Alta | 26.13.1 |
| CVE-2026-123872 | `tls`: resumption mTLS sin session id context; renegociación/HRR y resumption sin cambiar SNI | Alta | 26.13.1 |
| CVE-2026-123874 | `http2`: retener streams durante escrituras pendientes | Alta | 26.13.1 |
| CVE-2026-126051 | `tls`: caída de servidor TLS alcanzable remotamente | Alta | 26.13.1 |

Avisos de severidad alta añadidos en 26.15.0 (2026-12-09), ausentes en 26.13.0:

| CVE | Componente | Severidad | Corregido en |
|---|---|---|---|
| CVE-2026-143941 | `http2`: mantener vivo el FileHandle durante lecturas en curso | Alta | 26.15.0 |
| CVE-2026-143942 | `tls`: restablecer `authorized` al renegociar | Alta | 26.15.0 |
| CVE-2026-143943 | `tls`: tratar identidades de servidor IPv6 entre corchetes | Alta | 26.15.0 |
| CVE-2026-143948 | `crypto`: evitar preguntas al analizar PEM públicas | Alta | 26.15.0 |

Fuentes: [`nodejs.org/dist/index.json`](https://nodejs.org/dist/index.json) y [`CHANGELOG_V26.md`](https://github.com/nodejs/node/blob/main/doc/changelogs/CHANGELOG_V26.md) de `nodejs/node`, consultados el 2026-12-16. El changelog no detalla alcanzabilidad en esta API; la evaluación de explotabilidad es parte de la decisión del dueño.

Decisión requerida (§3.0.4), a elegir por el dueño:

1. **Actualizar el pin de Node a 26.15.0** (o a 26.13.1 si solo se quiere el parche de la línea actual): cambia `engines.node` y la imagen `NODE_IMAGE` del `Dockerfile` con su digest; entra en un PR propio con su reporte del día, fuera de esta verificación.
2. **Aceptar el riesgo con justificación escrita** en este reporte o en `reglas.md`, indicando por qué la API no queda expuesta a los avisos de `tls`/`http2`/`crypto` (por ejemplo, terminación TLS en el proxy inverso).

Decisión del dueño (2026-12-16), textual: «es para futuro, ahorita no». Queda registrada como decisión aplazada en [`PLAN-MEJORAS-SKILLS.md`](../../PLAN-MEJORAS-SKILLS.md): no actualiza el pin de Node, no acepta el riesgo con justificación escrita y no levanta el gate de §3.0.4; la medición de cobertura de la API queda aplazada hasta que el dueño retome la decisión.

Mientras no haya decisión escrita, §3.0.4 mantiene detenidas las corridas de pruebas de la API. Esta pasada no ejecutó `node --test` sobre la API por ese motivo, y por eso la medición de cobertura de la API no se registró en `GUIA-PRUEBAS.md`.

## Lo que esta auditoría no cubre

- **`pnpm ci`:** no se ejecutó; instala dependencias y esta pasada es de solo lectura sobre el árbol.
- **`osv-scanner` y `trivy image`:** no están instalados en el equipo y `trivy image` exige Docker, que esta pasada no usa. La imagen `node:26.13.0-alpine` no se escaneó; solo se contrastó su versión de Node contra el índice oficial.
- **Binario de pnpm 12.16.1:** lo usa `npx` para auditar; no figura en los avisos de `pnpm audit` ni se consultó por separado.
- **Búsqueda web por paquete de la sección 2 de `reglas.md`:** los avisos salen de GitHub Advisory Database vía `pnpm audit`; no se hizo búsqueda adicional en expressjs.com ni en el blog de nodejs.org más allá del índice y del changelog de Node.
- **Avisos publicados después del 2026-12-16:** repita la auditoría antes de cada corrida de pruebas y de cada despliegue; este reporte vence a las 24 h para el mismo `pnpm-lock.yaml` y la misma imagen.
