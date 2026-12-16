# Reporte de vulnerabilidades: 2026-12-16

Auditoría de dependencias del cliente web, con el mismo formato que el [reporte de la API](../api-inventario/vulnerabilidades-2026-12-16.md) y la [norma §3.0 de la API](../api-inventario/reglas.md#30-verificación-de-vulnerabilidades-antes-de-las-pruebas). El cliente no tiene norma propia de verificación de vulnerabilidades; esta pasada aplica la política de [Política de build y dependencias](reglas.md#política-de-build-y-dependencias). No se aplica `npm audit fix` ni se cambia ninguna versión.

## Resumen

**Producción: 6 avisos sobre `react-router` 7.18.2 (3 altos y 3 moderados), que `npm audit` agrupa en 2 entradas (`react-router` y `react-router-dom`); no hay avisos críticos. Desarrollo: 0 avisos.**

| Alcance | Crítica | Alta | Moderada | Baja | Informativa | Paquetes |
|---|---|---|---|---|---|---|
| Producción | 0 | 3 | 3 | 0 | 0 | 59 (más 45 opcionales) |
| Desarrollo | 0 | 0 | 0 | 0 | 0 | 63 |
| Total del árbol | 0 | 3 | 3 | 0 | 0 | 121 |

- `npm audit` resume las severidades por paquete, no por aviso: informa `high` 1 y `moderate` 1 (`react-router` alta y `react-router-dom` moderada). Los 6 avisos subyacentes se listan abajo.
- Todos los avisos entran por una dependencia directa de producción: `react-router-dom` 7.18.2, que depende de `react-router` 7.18.2. Cadena de `pdfmake` 0.2.23 sin avisos.
- **Severidad alta en producción.** Se informa y se escala al dueño; no se corrige en esta pasada porque subir versiones exige revisión previa y PR propio.

## Cómo se obtuvo

| Comando | Resultado |
|---|---|
| `npm audit --json` en `frontend/` (Node 22.23.5, npm 10.9.9) | Salida 1 (hay avisos); 2 entradas de vulnerabilidad, 6 avisos subyacentes: 3 altos y 3 moderados |
| `npm view react-router-dom@latest version` | `7.18.7` (misma línea 7.x; depende de `react-router` 7.18.7) |
| `npm view react-router@latest version` | `8.5.4` (salto de versión mayor; no se propone) |

- Fecha de la consulta en línea: 2026-12-16.
- Fuente de avisos: base del registro de npm (GitHub Advisory Database), consultada por `npm audit`; enlaces GHSA en la tabla.
- Árbol auditado: `frontend/package-lock.json` del commit `21ccec7` de `inventario-front-end-web` (rama `feat/portal-nube`), sin instalar ni modificar dependencias.

## Dependencias directas declaradas

Versiones resueltas en `frontend/package-lock.json`; el `package.json` declara rangos `^`.

| Paquete | Versión | Tipo | Avisos |
|---|---|---|---|
| `pdfmake` | 0.2.23 | producción | Ninguno |
| `qrcode.react` | 4.2.0 | producción | Ninguno |
| `react` | 19.2.8 | producción | Ninguno |
| `react-dom` | 19.2.8 | producción | Ninguno |
| `react-router-dom` | 7.18.2 | producción | 6 indirectos (`react-router`) |
| `@types/react` | 19.2.18 | desarrollo | Ninguno |
| `@types/react-dom` | 19.2.4 | desarrollo | Ninguno |
| `@vitejs/plugin-react` | 6.0.5 | desarrollo | Ninguno |
| `oxlint` | 1.78.0 | desarrollo | Ninguno |
| `vite` | 8.2.4 | desarrollo | Ninguno |

`source-map-js` 1.2.2 sigue fijado en el lockfile sin avisos, como registra [reglas.md](reglas.md#política-de-build-y-dependencias).

## Avisos de producción

Todos en `react-router` 7.18.2, alcanzado por la dependencia directa `react-router-dom` 7.18.2. Ninguno tiene aviso de desarrollo asociado: `npm audit` no marca `dev` para ellos.

| Aviso | Paquete y versión | Rutas | Severidad | Corregido en |
|---|---|---|---|---|
| [GHSA-2rq8-3rm6-2w8f](https://github.com/advisories/GHSA-2rq8-3rm6-2w8f): denegación de servicio no autenticada por expansión sin límite de rutas del route-manifest durante el renderizado de documentos SSR (CWE-400, CWE-407; CVSS 7.5) | `react-router` 7.18.2 | `react-router-dom>react-router` | Alta | ≥ 7.18.5 |
| [GHSA-qhgm-jj2j-75wj](https://github.com/advisories/GHSA-qhgm-jj2j-75wj): contaminación de prototipo en el deserializador `turbo-stream` incluido en el paquete (CWE-1321; CVSS 7.4) | `react-router` 7.18.2 | `react-router-dom>react-router` | Alta | ≥ 7.18.5 |
| [GHSA-x8j4-g9rr-8j87](https://github.com/advisories/GHSA-x8j4-g9rr-8j87): ReDoS de tiempo polinómico en `matchPath` y `matchRoutes` al normalizar barras finales (CWE-400, CWE-1333) | `react-router` 7.18.2 | `react-router-dom>react-router` | Alta | ≥ 7.18.3 |
| [GHSA-mjj8-rxh9-q8f5](https://github.com/advisories/GHSA-mjj8-rxh9-q8f5): XSS por uso de `escapeHtml` en atributos HTML de meta refresh (CWE-79; CVSS 4.7) | `react-router` 7.18.2 | `react-router-dom>react-router` | Moderada | ≥ 7.18.4 |
| [GHSA-7m2v-44vx-v55w](https://github.com/advisories/GHSA-7m2v-44vx-v55w): redirección abierta por tabulador en rutas de `redirect()`, que evita la normalización de CVE-2026-53669 y CVE-2026-40181 (CWE-601) | `react-router` 7.18.2 | `react-router-dom>react-router` | Moderada | ≥ 7.18.3 |
| [GHSA-8wpx-2pj4-ggvx](https://github.com/advisories/GHSA-8wpx-2pj4-ggvx): evasión de CSRF entre esquemas en la validación de `Origin` (CWE-352) | `react-router` 7.18.2 | `react-router-dom>react-router` | Moderada | ≥ 7.18.3 |

Contexto verificado en el repositorio: el cliente importa `BrowserRouter` en `frontend/src/main.jsx` y `Routes`/`Route`, `Link`, `NavLink`, `useNavigate`, `useSearchParams`, `useLocation` y `Outlet` de `react-router-dom` en `src/App.jsx`, `src/components/`, `src/hooks.js` y varias páginas. No se encontró uso de `createBrowserRouter`, `RouterProvider`, `redirect()` ni renderizado SSR en `frontend/src`, pero **la evaluación de alcanzabilidad de cada aviso en este cliente no se hizo en esta pasada**; títulos como el de SSR o el de `redirect()` apuntan a rutas de servidor, mientras que los de `matchPath`/`matchRoutes` y validación de `Origin` sí podrían alcanzar una SPA de navegador. Esa evaluación corresponde al dueño o a la revisión de seguridad que decida la actualización.

Acción propuesta (no aplicada):

- Subir `react-router-dom` a 7.18.7 en un PR propio con su reporte del día; en la misma línea 7.x, arrastra `react-router` 7.18.7 y cubre los 6 avisos (todos corregidos en ≤ 7.18.5). No se fuerza con `overrides` ni se salta a `react-router` 8.5.4 (versión mayor distinta, revisión aparte).
- Hasta que el dueño decida, el riesgo queda registrado aquí como aviso conocido de producción; esta pasada no ejecuta `npm audit fix`.

## Avisos de desarrollo

Ninguno. `vite` 8.2.4, `@vitejs/plugin-react` 6.0.5, `oxlint` 1.78.0 y los `@types/*` no tienen avisos en la auditoría del 2026-12-16.

## Lo que esta auditoría no cubre

- **Node.js del entorno:** el documento pide Node 22 y las pruebas corrieron con v22.23.5; `https://nodejs.org/dist/index.json` consultado el 2026-12-16 lista `v22.24.0` como versión de seguridad más nueva que `v22.23.5`, y `frontend/Dockerfile` usa `node:22-alpine` sin fijar parche. `npm audit` no revisa el runtime; esto alimenta la decisión pendiente de `engines`/`.nvmrc` del [PLAN](../../PLAN-MEJORAS-SKILLS.md).
- **Imágenes Docker:** `trivy image` no se ejecutó (requiere Docker, que esta pasada no usa).
- **Avisos publicados después del 2026-12-16:** repita `npm audit --json` antes de cada publicación y con cada cambio de versión.
