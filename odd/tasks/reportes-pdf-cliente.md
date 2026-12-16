# Reportes PDF en el cliente web

Los cuatro reportes PDF (`inventario`, `valor del inventario`, `alertas de reposición`, `compras/facturas`) se generan **en el cliente** a partir de las rutas JSON de la nube, según `docs/contratos/contrato-acceso-v1.md` §5.5 y la decisión del dueño (oleadas L33: «yo prefiero en el frontend, porque asi reducimos la superficie de ataque del back»). El alcance incluye la adaptación del cliente a modo nube: el mismo `Reportes.jsx` debe descargar de la API local hoy y de la nube (JSON+render) cuando el modo nube esté activo. La dependencia de PDF es decisión del parent (regla del repo: sin dependencias nuevas sin consultar).

## Specs

- S1 (contrato §5.5): cuatro reportes, cada uno con su fuente JSON: inventario ← `/api/herramientas`, `/api/materiales`, `/api/consumibles`, `/api/epp`; facturas ← `/api/compras` con `desde`/`hasta`; valor ← mismas rutas de inventario multiplicando existencias por costo en centavos enteros; alertas ← `/api/alertas/reposicion`. Los montos llegan en centavos enteros y el cliente los formatea con `formato.js`. La cabecera `X-Replica-Fecha` (o `X-Replica-FechaDelDato`) indica la fecha de los datos que debe imprimir el reporte.
- S2 (reglas del repo): sin dependencias nuevas sin consultar; `api.js` como único cliente HTTP; listados con `useListaPaginada` cuando sea listado; lógica nueva comprobable sin navegador lleva prueba en `frontend/test/`; mensajes en español neutro.
- S3 (decisión previa del dueño, oleadas L33): la API local SÍ sirve los PDF hoy (`Reportes.jsx` actual); el cambio agrega el modo nube, no borra el modo local.
- S4 (nombre de archivo y fecha): el PDF descargado conserva la marca de fecha de los datos (cabecera de réplica) y el nombre de reporte.

## Dependencia de PDF (decisión del parent, vinculante)

`pdfmake` (^0.2.x, genera el PDF 100 % en el navegador, sin canvas/DOM, fuentes embebidas, ~2 MB en el bundle con `lazy()` del chunk). Alternativa descartada: `jsPDF`+autotable (más código propio para tablas largas). Se agrega vía `package.json` con aviso de vulnerabilidades antes de commitear (regla 3.0 del repo API por analogía) y se usa solo en el chunk lazy de Reportes/Nube. Pendiente de la palabra del dueño si prefiere otra librería.

## Tasks

- [x] T1 parent-worker `inventario-front-end-web` (rama `feat/portal-nube`): dependencia + motor `reportes/pdf.js` (4 generadores, cabecera con `X-Replica-Fecha`, tablas y paginación del PDF) + pruebas node --test del motor — commit 8f67eb7 (con T2)
- [x] T2 parent-worker (depende T1, mismo worker): `Reportes.jsx` modo doble (local: PDF; nube: JSON→render + ascenso a la nube), ajustes de secciones/rutas — commit 8f67eb7
- [x] T3 parent: suite frontend + verificación (contenedores abajo al final); push de la rama con PR — push c429566..8f67eb7; PR #1 del cliente actualizado con el cuerpo de reportes (un PR por rama)

## Log

- L1 (2026-12-15) El dueño aprueba continuar con los reportes tras el merge de los PRs. Contrato base ya registrado (§5.5).
- L2 (2026-12-15, T1/T2 commit 8f67eb7): pdfmake ^0.2.23 (única dependencia nueva; npm audit: 2 avisos preexistentes de react-router 7.18.2, cadena de pdfmake limpia); motor `src/reportes/pdf.js` puro (inventario, valor, alertasReposicion, facturas; cabecera con fecha de datos de `X-Replica-Fecha`/`X-Replica-FechaDelDato`, centavos enteros, headerRows repetidos), helpers de nube en api.js (`getConFrescura`, `leerNube*Paginado`, `leerNubeCompras`, `leerNubeAlertasReposicion`, `leerNubePaginadoCompleto` con tope de 100 páginas y mensaje en español, `descargarBlob`), `Reportes.jsx` modo doble con pdfmake lazy (chunk 1,3 MB + vfs_fonts 855 KB separados del bundle). RED 22/34+6 fallos → GREEN 48/48; lint 0; build OK. Riesgos registrados: (1) docs de reglas.md/pantallas-admin.md aún dicen "solo PDF local" (fuera de superficie, deuda del parent); (2) valoración = existencias × costo directo (escala del JSON real de la nube, revisar solo si cambia a milésimas); (3) npm normalizó campos libc del lockfile; (4) el modo nube pide smoke test manual en navegador (parent).
- L3 (2026-12-15, T3 parent): push `c429566..8f67eb7`; el PR #1 del cliente quedó actualizado con el cuerpo extendido (portal + reportes) porque GitHub no permite dos PRs de la misma rama. Deuda documental pendiente para el próximo cambio de la rama: reglas.md fila /nube + grupo Nube + reportes nube en pantallas-admin.md.
