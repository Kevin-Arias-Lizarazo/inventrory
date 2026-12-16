# Roadmap de la API

Contratos de datos aprobados y estado de implementación en [`api-inventario/api/src/modulos/`](../../api-inventario/api/src/modulos/). Este documento cubre solo la API; el cliente se planifica en su propia carpeta de documentación. Para decisiones de arquitectura y seguridad, manda [`reglas.md`](reglas.md).

## Fase A — Prestaciones y tipos de contrato

> Los endpoints nuevos nacen con el contrato estándar de listados (paginación, `q`, filtros y orden desde la API). Ver Fase A.5.

Objetivo: normalizar tipos de contrato y calcular prestaciones y seguridad social según la ley colombiana, con desglose persistido como snapshot: cambiar un parámetro no altera valores ya calculados.

### A.1 Catálogos configurables — PRESENTE (`catalogos-prestaciones`)

La fuente única del cálculo son las tablas y sus columnas de configuración; la API expone CRUD con acceso ADMIN y lectura para cualquier usuario autenticado.

- `tipos_contrato`: `id, codigo, nombre, categoria` (LABORAL / PRESTACION_SERVICIOS / APRENDIZAJE).
  - Seed: `LABORAL_FIJO`, `LABORAL_INDEFINIDO`, `LABORAL_OBRA`, `LABORAL_OCASIONAL`, `PRESTACION_SERVICIOS`, `APRENDIZAJE`.
- `prestaciones`: `id, codigo, nombre, tipo` (PRESTACION / SEGURIDAD_SOCIAL / PARAFISCAL / OPCIONAL), `quienPaga` (EMPLEADOR / TRABAJADOR / CONTRATISTA), `porcentaje`, `valorBase`, `obligatoria`.
  - Seed: Prima 8.33%, Cesantías 8.33%, Intereses cesantías 1%, Vacaciones 4.17%, Dotación, Auxilio transporte, Salud 8.5%, Pensión 12%, ARL, Caja 4%, ICBF 3%, SENA 2%.
- `tipo_contrato_prestacion`: `tipo_contrato_id, prestacion_id, aplica, obligatoria, porcentaje` (override). Matriz por tipo.
- `parametros_legales`: `id, anio, smlmv, auxilioTransporte, arl, umbralAuxilioTransporteSmmlv, exencionParafiscalesTrabajadores`. Seed 2026.
- Dinero en centavos enteros (`*Centavos`), por C5.

### A.2 Contrato (base de remuneración) — PRESENTE (`contratos`)

`contratos` con `tipo_contrato_id`, `remuneracionMensualCentavos` y `faseAprendizaje` (LECTIVA / PRACTICA).

### A.3 Resultado calculado (SNAPSHOT) — PRESENTE (`contratos`)

`contrato_prestacion_calculada`: `id, contrato_id, concepto, tipo, quienPaga, base, porcentaje, valorMensual, valorAnual, obligatoria, fechaCalculo`, con importes en centavos. Persiste los valores al momento del cálculo: cambiar parámetros o catálogos no altera estas filas.

### A.4 Extras por contrato — PRESENTE (`contratos`)

`contrato_prestacion_extra`: `id, contrato_id, concepto, tipo` (RECURRENTE / EVENTUAL), `valor`, `fecha` (si EVENTUAL), `vigenciaDesde`/`vigenciaHasta` (si RECURRENTE), `observacion`. Ejemplos: viáticos con fecha y valor, prima extralegal recurrente.

### A.5 Cálculo — PRESENTE (`contratos`)

- `POST /api/contratos/{id}/calcular-prestaciones` regenera el snapshot con catálogo, matriz, parámetros, remuneración y extras.
- Crear o editar contrato (tipo o remuneración) recalcula y persiste automáticamente; cambiar un parámetro solo afecta recálculos futuros.
- **LABORAL** → prestaciones sociales + seguridad social + parafiscales.
- **PRESTACION_SERVICIOS** → 0 líneas calculadas: las obligaciones del contratista no entran en el cálculo del empleador; `aplicaCalculo` sigue en `true` para que el recálculo termine sin error.
- **APRENDIZAJE** → Salud (100% empresa) y ARL (solo fase práctica); sin prima, cesantías ni pensión. Base = auxilio de sostenimiento.

### A.6 API — PRESENTE (`catalogos-prestaciones`, `contratos`)

- `GET /api/tipos-contrato`, `GET /api/prestaciones`, `GET /api/prestaciones/tipo/{id}`, `GET /api/matriz-prestaciones`, `GET /api/parametros-legales` (escrituras: ADMIN).
- `GET/POST /api/contratos`, `GET /api/contratos/paginado`, `GET/PUT/DELETE /api/contratos/{id}` (el `DELETE` anula, C4) y `POST /api/contratos/{id}/concluir`.
- `POST /api/simulador-costo/calcular` (calculadora de costo; LECTOR también puede usarla).
- `POST /api/contratos/{id}/calcular-prestaciones`, `GET /api/contratos/{id}/prestaciones`, `POST /api/contratos/{id}/prestaciones`, `DELETE /api/contratos/{id}/prestaciones/{extraId}`.

### A.7 Seguridad y verificación — VERIFICADO (código) 2026-12-16

Catálogos y parámetros los edita ADMIN; LECTOR solo lee; USUARIO y SUPERVISOR gestionan contratos. Verificado con la suite HTTP [`api-inventario/api/test/a7-verificacion/`](../../api-inventario/api/test/a7-verificacion) (15/15, SQLite en memoria, sin Docker): formas documentadas de `/api/parametros-legales` e `/api/contratos` + prestaciones, e **invariante de snapshot** — tras crear un contrato (Salud 8,5 %) un `PUT` de `%salud` 8,5→10 deja el snapshot almacenado byte a byte y el recálculo produce Salud 10 % (13 000 000, anual 156 000 000, total empleador +1 950 000), persistiendo el recálculo; reglas de acceso verificadas por rol (401 sin token, LECTOR lee/no escribe, USUARIO/SUPERVISOR gestionan contratos pero no parámetros). Queda solo de navegador lo que no se automatiza aquí. Comandos: `pnpm test`, `tsc --noEmit`, `eslint` verdes.

## Fase A.5 — Listados estándar de la API — PRESENTE (cobertura verificada)

Contrato uniforme para recursos con tabla, incluidos historiales (movimientos, devoluciones, asignaciones, minutas, entregas, auditoría):

- `GET /api/{recurso}/paginado?pagina=0&tamano=50&q=...&{campo}={valor}&orden={campo}&dir=asc|desc`.
- `q` = búsqueda libre; filtros por campo (`empleadoId`, `fechaDesde`/`fechaHasta`, `estado`, `devuelta`, ...); `orden`/`dir` validados contra lista blanca.
- Respuesta `{contenido,pagina,tamano,total,totalPaginas}`, `tamano` máx 100. Parámetros opcionales y aditivos.
- Filtros y orden en SQL (Drizzle), nunca en memoria. Filtro desconocido u orden no permitido → 400.
- Caso explícito: buscar minutas de un empleado por rango de fechas (por ejemplo, 10 días de inasistencia) y localizar a quién corresponde por nombre o id.
- Cobertura verificada (`api/test/paginado-cobertura/paginado-cobertura.test.js`, commit e2cc374; 27 rutas `GET …/paginado` de 14 módulos; `inventario/rutas.js:45,99,117,150` y `asignaciones/rutas.js:44` se expanden por recurso): todas devuelven `{contenido,pagina,tamano,total,totalPaginas}` con `tamano` ≤ 100 y `totalPaginas = ceil(total/tamano)`. Historiales anidados cubiertos por los `/paginado` de movimientos, asignaciones, entregas y minutas. `/api/auditoria` pagina en su propia ruta (mismo envelope, `tamano` por defecto 30, tope 100, más `GET /api/auditoria/exportar` en JSONL) y `/api/usuarios` devuelve un arreglo por ser catálogo administrativo acotado (verificado 2026-12-16).

## Fase B — Archivo base de siembra — PENDIENTE

Crear un archivo de datos base (SQL, JSON o script idempotente) que inicialice en una sola operación los catálogos legales (tipos de contrato, prestaciones, matriz, parámetros 2026) y datos de ejemplo opcionales. Debe aplicarse sin duplicar ni romper instalaciones existentes. Formato definitivo: **a confirmar**; las migraciones de [`api/drizzle/`](../../api-inventario/api/drizzle/) ya contienen algunos seeds y son la referencia actual.

## Fase C — Detalle de proyecto con costo — PARCIAL

- `GET /api/proyectos/:id/detalle` — **PRESENTE** (`detalle-proyecto`): empleados con tiempos (minutas), consumibles, materiales y estado del proyecto.
- Gastos extra por proyecto — **PRESENTE** (`gastos-proyecto`): `GET /api/proyectos/:id/gastos`, CRUD `/api/gastos-proyecto` y categorías `/api/categorias-gasto`. Los gastos no son consumibles ni materiales (incentivos, carreras pagadas, etc.); se anulan en vez de borrarse (C4).
- Asignaciones de materiales a proyectos — **PRESENTE** (`asignaciones`): `CRUD /api/asignaciones-materiales` con EGRESO `"Asignación #<id>"` vinculado por `movimientoId`; el único escritor del stock es el método de movimientos de Material.
- Asignaciones de consumibles a proyectos — **PRESENTE** (`asignaciones`): `/api/asignaciones-consumibles`; el detalle las incluye junto a los materiales.
- Totales del detalle — **PRESENTE** (`detalle-proyecto/dominio.js`, `totalizar`): `materialesCentavos` (materiales y consumibles asignados), `manoDeObraCentavos`, `otrosGastosCentavos` y `totalCentavos`.
- Mano de obra — **PARCIAL**: hoy se estima como salario del contrato activo ÷ 30 × días con minuta; no incluye prestaciones y se recalcula en cada consulta. La alternativa de costo mensual ingresado a mano está como borrador de issue en el repositorio paraguas ([`docs/issues-pendientes.md`](../issues-pendientes.md), punto 3); **decisión del dueño pendiente**.

## Sincronización con `nube-inventario` — EMISOR IMPLEMENTADO EN RAMA `feat/sincronizacion-nube-v1` (PR #2 abierto)

El emisor que alimenta la réplica de solo lectura `nube-inventario` (change `nube-v1` de ese repositorio) está implementado en la rama `feat/sincronizacion-nube-v1` de `api-inventario` (PR #2 abierto); **no está en `main`**, así que no se marca como completado hasta que la rama se integre. Especificación: [`sincronizacion-nube.md`](sincronizacion-nube.md); formato en el cable: [`protocolo-sincronizacion.md`](../contratos/protocolo-sincronizacion.md), que manda ante cualquier diferencia; bitácora y spec: [`odd/tasks/api-sincronizacion-nube.md`](../../odd/tasks/api-sincronizacion-nube.md) L1-L11.

Evidencia verificada en la rama:

- Módulo [`api/src/modulos/sincronizacion-nube/`](../../api-inventario/api/src/modulos/sincronizacion-nube/): 20 archivos (16 en la raíz del módulo y 4 en `nucleo/`).
- Cableado en [`api/src/main.js`](../../api-inventario/api/src/main.js) líneas 104-114 (importaciones del módulo) y composición con `NUBE_URL` y `NUBE_SYNC_HABILITADA` (default `false`).
- Commits de la rama: `1f85698` (T1), `39b8d11` (T2), `7539de3` (T3), `bf6f9f5` (T4), `6a5c676` (T5), `b04ed5c` (T6), `8c2eb15` y `c1bc4d3` (correcciones), `824eea6` (migraciones de cola y estado bajo `drizzle/`), `7459c16` (`scripts/test-auth.mjs`), `33eb0e8` y `59ce537` (configuración de la URL de la nube y carga inicial desde `seq` 1).
- Suites registradas en [`odd/tasks/portal-conectar-nube.md`](../../odd/tasks/portal-conectar-nube.md) L6 y [`odd/tasks/api-sincronizacion-nube.md`](../../odd/tasks/api-sincronizacion-nube.md) L9-L11: `node --test` 460/460; contrato HTTP `test-auth.mjs` 25/0 y `test-api.mjs` 316/0; SSE OK.

Alcance implementado (detalle y fuentes en la especificación):

- Cola de salida en una base SQLite aparte (migraciones en `drizzle/nube-cola/`), capturada por el puerto `captura` que los 14 repositorios de escritura reportan al buffer de `plataforma/db/transaccion.js` (sin triggers); se envían los datos del inventario, nunca logs ni claves (decisiones del dueño del 2026-12-09).
- Cliente de sincronización con envío por lotes, reintentos y reparación ante `409`.
- Copia del núcleo de cadena de hashes y de los vectores congelados (`test/emisor-sync/vectores/`); `bitacora.js` ya usa ese núcleo en modo `'auditoria-legado'` (commit `9a19a61`).
- Activación de la instalación con el token de arranque de la nube y custodia de la credencial fuera de `inventario.db`.
- Configuración de la URL de la nube desde la API (`GET|PUT /api/sincronizacion/configuracion`) y carga inicial desde `seq` 1 tras la activación (commits `33eb0e8` y `59ce537`).
- Vista local de lo que falta por subir (`GET /api/sincronizacion/pendientes`, ADMIN y SUPERVISOR). El acceso de usuarios a la nube con contraseña temporal y la importación de la exportación de la nube siguen sin contrato definido.

Pendientes de la rama: la integración a `main` la decide el dueño (PR #2 abierto); los vectores de la cadena ya están congelados en `nube-inventario` (commit `9c63df9`, tarea 2.8) y `P1` quedó aprobado el 2026-12-15; siguen abiertos los puntos de la sección 6 de la especificación (entre ellos N16, proveedor SMTP, y N17, cartel de soporte). Cualquier endpoint nuevo se agrega sin modificar los existentes.

## Decisiones pendientes del dueño

- **Exigir `X-Install-Token` a todo cliente** de `POST /api/instalacion/completar`: hoy se valida antes del cuerpo cuando viene, pero un cliente que solo envía el campo `tokenInstalacion` (contrato C3 original) aún puede subir hasta 20 MB anónimos mientras la instalación está pendiente. Exigirlo cambia el contrato C3 (ver [`DESPLIEGUE.md`](DESPLIEGUE.md) § Instalación).
- **Migración de equipo y recuperación de root:** `.env.auth` (hash del secreto de recuperación) no viaja en el respaldo de la base; migrar solo con backup + uploads pierde la recuperación de root (ver [`DESPLIEGUE.md`](DESPLIEGUE.md) § Secretos).
