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

### A.7 Seguridad y verificación — A CONFIRMAR

Catálogos y parámetros los edita ADMIN; LECTOR solo lee; USUARIO y SUPERVISOR gestionan contratos. Verificar con `pnpm test`, `pnpm typecheck` y `pnpm lint` que cambiar un parámetro no altera un snapshot previo, pero sí un recálculo.

## Fase A.5 — Listados estándar de la API — PRESENTE (cobertura a confirmar)

Contrato uniforme para recursos con tabla, incluidos historiales (movimientos, devoluciones, asignaciones, minutas, entregas, auditoría):

- `GET /api/{recurso}/paginado?pagina=0&tamano=50&q=...&{campo}={valor}&orden={campo}&dir=asc|desc`.
- `q` = búsqueda libre; filtros por campo (`empleadoId`, `fechaDesde`/`fechaHasta`, `estado`, `devuelta`, ...); `orden`/`dir` validados contra lista blanca.
- Respuesta `{contenido,pagina,tamano,total,totalPaginas}`, `tamano` máx 100. Parámetros opcionales y aditivos.
- Filtros y orden en SQL (Drizzle), nunca en memoria. Filtro desconocido u orden no permitido → 400.
- Caso explícito: buscar minutas de un empleado por rango de fechas (por ejemplo, 10 días de inasistencia) y localizar a quién corresponde por nombre o id.
- Pendiente a confirmar: cobertura total de `/paginado` en todos los recursos con tabla y habilitación de filtros en historiales anidados.

## Fase B — Archivo base de siembra — PENDIENTE

Crear un archivo de datos base (SQL, JSON o script idempotente) que inicialice en una sola operación los catálogos legales (tipos de contrato, prestaciones, matriz, parámetros 2026) y datos de ejemplo opcionales. Debe aplicarse sin duplicar ni romper instalaciones existentes. Formato definitivo: **a confirmar**; las migraciones de [`api/drizzle/`](../../api-inventario/api/drizzle/) ya contienen algunos seeds y son la referencia actual.

## Fase C — Detalle de proyecto con costo — PARCIAL

- `GET /api/proyectos/:id/detalle` — **PRESENTE** (`detalle-proyecto`): empleados con tiempos (minutas), consumibles, materiales y estado del proyecto.
- Gastos extra por proyecto — **PRESENTE** (`gastos-proyecto`): `GET /api/proyectos/:id/gastos`, CRUD `/api/gastos-proyecto` y categorías `/api/categorias-gasto`. Los gastos no son consumibles ni materiales (incentivos, carreras pagadas, etc.); se anulan en vez de borrarse (C4).
- Asignaciones de materiales a proyectos — **PRESENTE** (`asignaciones`): `CRUD /api/asignaciones-materiales` con EGRESO `"Asignación #<id>"` vinculado por `movimientoId`; el único escritor del stock es el método de movimientos de Material.
- Asignaciones de consumibles a proyectos — **PRESENTE** (`asignaciones`): `/api/asignaciones-consumibles`; el detalle las incluye junto a los materiales.
- Totales del detalle — **PRESENTE** (`detalle-proyecto/dominio.js`, `totalizar`): `materialesCentavos` (materiales y consumibles asignados), `manoDeObraCentavos`, `otrosGastosCentavos` y `totalCentavos`.
- Mano de obra — **PARCIAL**: hoy se estima como salario del contrato activo ÷ 30 × días con minuta; no incluye prestaciones y se recalcula en cada consulta. La alternativa de costo mensual ingresado a mano está como borrador de issue en el repositorio paraguas ([`docs/issues-pendientes.md`](../issues-pendientes.md), punto 3); **decisión del dueño pendiente**.

## Sincronización con `nube-inventario` — PROPUESTO (sin iniciar)

Cambio de seguimiento del lado de la API para alimentar la réplica de solo lectura `nube-inventario` (change `nube-v1` de ese repositorio). Especificación en borrador: [`sincronizacion-nube.md`](sincronizacion-nube.md); formato en el cable: [`nube-inventario/docs/protocolo-sincronizacion.md`](../../nube-inventario/docs/protocolo-sincronizacion.md), que manda ante cualquier diferencia. No hay código en `api/src/`.

Alcance previsto (detalle y fuentes en el borrador):

- Cola de salida en una base SQLite aparte, capturada por un envoltorio en la capa de repositorio (sin triggers); se envían los datos del inventario, nunca logs ni claves (decisiones del dueño del 2026-12-09).
- Cliente de sincronización con envío por lotes, reintentos y reparación ante `409`.
- Copia del núcleo de cadena de hashes y de los vectores compartidos; posible refactor de `bitacora.js` (a reevaluar).
- Activación de la instalación con el token de arranque de la nube y custodia de la credencial fuera de `inventario.db`.
- Vista local de lo que falta por subir y acceso de usuarios a la nube con contraseña temporal.
- Importación de la exportación de la nube para continuar una instalación en una máquina nueva ([`nube-inventario/docs/exportacion-instalacion.md`](../../nube-inventario/docs/exportacion-instalacion.md)).

Bloqueos antes de empezar: vectores de la cadena sin congelar en `nube-inventario` (tarea 2.8), forma definitiva de `cambios[]` (punto abierto P1 del protocolo) y los demás puntos abiertos de la sección 6 del borrador. Cualquier endpoint nuevo se agrega sin modificar los existentes.

## Decisiones pendientes del dueño

- **Exigir `X-Install-Token` a todo cliente** de `POST /api/instalacion/completar`: hoy se valida antes del cuerpo cuando viene, pero un cliente que solo envía el campo `tokenInstalacion` (contrato C3 original) aún puede subir hasta 20 MB anónimos mientras la instalación está pendiente. Exigirlo cambia el contrato C3 (ver [`DESPLIEGUE.md`](DESPLIEGUE.md) § Instalación).
- **Migración de equipo y recuperación de root:** `.env.auth` (hash del secreto de recuperación) no viaja en el respaldo de la base; migrar solo con backup + uploads pierde la recuperación de root (ver [`DESPLIEGUE.md`](DESPLIEGUE.md) § Secretos).
