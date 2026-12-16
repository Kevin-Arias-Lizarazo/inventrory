# Roadmap de producto

Fases aprobadas y pendientes del producto. La implementación se hace en los repositorios hijos; el estado detallado de cada proyecto está en `docs/<proyecto>/` (ver [`README.md`](README.md)).

| Fase de producto | API (`api-inventario/`) | Cliente (`inventario-front-end-web/`) |
| --- | --- | --- |
| A — Prestaciones y tipos de contrato | Módulos `catalogos-prestaciones` y `contratos` presentes; ver detalle en su roadmap. | `Contratos.jsx`: a confirmar. |
| A.5 — Listados estándar | Contrato de paginación y filtros presente; cobertura total verificada (27 rutas, `api/test/paginado-cobertura`, commit e2cc374). | `useListaPaginada`: completada el 2026-09-06 según su roadmap; reverificada el 2026-12-16. |
| B — Archivo base de siembra | Pendiente; formato y seeds definitivos: a confirmar. | No aplica todavía. |
| C — Detalle de proyecto con costo | `detalle-proyecto` devuelve totales (materiales y consumibles, mano de obra y otros gastos); la mano de obra es una estimación por salario y días con minuta, sin prestaciones. | Pantalla de detalle con costo: a confirmar. |
| D — Modales a páginas | No aplica. | A confirmar (opcional). |
| E — Réplica en la nube y app móvil | Emisor de sincronización integrado en `main` (2026-12-16, merge `a455481`); evidencia en [`docs/api-inventario/sincronizacion-nube.md`](docs/api-inventario/sincronizacion-nube.md). | No aplica (la app móvil es un repositorio aparte). |

> Los estados de esta tabla son de alto nivel y no sustituyen la verificación en el código de cada repositorio.

---

## Fase A — Prestaciones y tipos de contrato (APROBADO, luz verde)

> **Decisión (2026-08-25):** los endpoints NUEVOS de la Fase A (contratos, prestaciones, tipos de contrato, parámetros) nacen con el **contrato estándar de listados** (paginación + búsqueda `q` + filtros por campo + ordenamiento `orden`/`dir` desde la API, nunca filtros/orden en el frontend). Ver Fase A.5 para el estándar completo.

Objetivo: normalizar tipos de contrato y calcular prestaciones/seguridad social según la ley colombiana, con desglose persistido como snapshot (cambiar un parámetro no afecta valores ya calculados).

### A.1 Catálogos configurables en BD (editables por admin, no rompen cálculos previos) — COMPLETADA 2026-09-06
> **Evidencia (anotación 2026-12-15):** [`docs/api-inventario/ROADMAP.md`](docs/api-inventario/ROADMAP.md) §A.1 la registra como **PRESENTE** y el módulo existe en [`api-inventario/api/src/modulos/catalogos-prestaciones/`](api-inventario/api/src/modulos/catalogos-prestaciones/). La fecha 2026-09-06 es el registro histórico; esta pasada no reejecutó pruebas.
>
> Los catálogos ahora son la fuente única del cálculo: columnas `codigo/categoria/quienPaga/porcentaje/valorBase` en prestaciones, `aplica/obligatoria/porcentajeOverride` en la matriz, `umbralAuxilioTransporteSmmlv/exencionParafiscalesTrabajadores` en parámetros, calculadora catalog-driven (byte-idéntica para valores sembrados), CRUD de matriz `/api/matriz-prestaciones` y página admin `CatalogosAdmin.jsx` (rutas `/admin/catalogos`). Verificado: editar prima 8.33→9 → recálculo usa 9% (prueba viva).
- **`tipos_contrato`**: `id, codigo, nombre, categoria` (LABORAL / PRESTACION_SERVICIOS / APRENDIZAJE).
  - Seed: `LABORAL_FIJO`, `LABORAL_INDEFINIDO`, `LABORAL_OBRA`, `LABORAL_OCASIONAL`, `PRESTACION_SERVICIOS`, `APRENDIZAJE`.
- **`prestaciones`**: `id, codigo, nombre, tipo` (PRESTACION / SEGURIDAD_SOCIAL / PARAFISCAL / OPCIONAL), `quienPaga` (EMPLEADOR / TRABAJADOR / CONTRATISTA), `porcentaje`, `valorBase`, `obligatoria`.
  - Seed: Prima 8.33%, Cesantías 8.33%, Intereses cesantías 1%, Vacaciones 4.17%, Dotación, Auxilio transporte, Salud 8.5%, Pensión 12%, ARL, Caja 4%, ICBF 3%, SENA 2%.
- **`tipo_contrato_prestacion`**: `tipo_contrato_id, prestacion_id, aplica, obligatoria, porcentaje(override)` — matriz de normalización por tipo.
- **`parametros_legales`**: `id, anio, smlmv, auxilioTransporte, arl, umbralAuxilioTransporteSmmlv, exencionParafiscalesTrabajadores`. Seed 2026.

### A.2 Contrato (base de remuneración)
- `contratos` + columnas: `tipo_contrato_id`, `remuneracionMensual`, `faseAprendizaje` (LECTIVA / PRACTICA).

### A.3 Resultado calculado (SNAPSHOT — requisito clave)
- **`contrato_prestacion_calculada`**: `id, contrato_id, concepto, tipo, quienPaga, base, porcentaje, valorMensual, valorAnual, obligatoria, fechaCalculo`.
  - Persiste los valores **al momento del cálculo**; cambiar un parámetro/catálogo después **no altera** estas filas.

### A.4 Extras por contrato
- **`contrato_prestacion_extra`**: `id, contrato_id, concepto, tipo` (RECURRENTE / EVENTUAL), `valor`, `fecha` (si EVENTUAL), `vigenciaDesde/vigenciaHasta` (si RECURRENTE), `observacion`.
  - Ej.: viáticos de un viaje (EVENTUAL, con fecha y valor), prima extralegal (RECURRENTE).

### A.5 Cálculo
- **Recalcular** (`POST /api/contratos/{id}/calcular-prestaciones`): regenera el snapshot con parámetros/catálogo/matriz actuales + remuneración + extras y lo persiste.
- Al crear/editar contrato (tipo o remuneración) se recalcula y persiste automáticamente.
- Cambiar un parámetro **no** toca snapshots existentes; solo afecta recálculos futuros.
- Lógica por categoría:
  - **LABORAL** → prestaciones sociales + seguridad social + parafiscales.
  - **PRESTACION_SERVICIOS** → genera 0 líneas calculadas (las obligaciones de seguridad social del contratista son responsabilidad propia y no entran en el cálculo del empleador). `aplicaCalculo` sigue en `true` para que el recálculo se complete sin error, pero el desglose siempre queda vacío.
  - **APRENDIZAJE** → Salud (100% empresa) y ARL (solo fase práctica). Sin prima/cesantías/pensión. Base = auxilio de sostenimiento.

### A.6 API (hexagonal, endpoints nuevos)
- `GET /api/tipos-contrato`
- `GET /api/prestaciones`
- `GET /api/prestaciones/tipo/{id}` (matriz por tipo)
- `GET /api/parametros-legales` + `PUT` (admin)
- Contrato CRUD ampliado (tipo + remuneración + fase)
- `POST /api/contratos/{id}/prestaciones` (crear extra) / `DELETE /api/contratos/{id}/prestaciones/{extraId}` (quitar extra)
- `GET /api/contratos/{id}/prestaciones` → desglose (snapshot + extras) y total empleador
- `POST /api/contratos/{id}/calcular-prestaciones`

### A.7 Frontend (`Contratos.jsx`)
- Formulario: tipo de contrato (select catálogo), remuneración mensual, fase (si aprendizaje), añadir/editar prestaciones extra (viáticos con fecha y valor; primas recurrentes).
- Panel "Prestaciones": desglose calculado (snapshot) + extras + total.

### A.8 Migración / seguridad
- Las migraciones crean las tablas nuevas y la siembra agrega catálogos y parámetros si faltan (sin romper instalaciones).
- Admin edita catálogos/parámetros; LECTOR solo ve; USUARIO/SUPERVISOR gestionan contratos.

### A.9 Verificación
- Probar: cambiar un parámetro no altera snapshot previo; recálculo sí.

---

## Fase A.5 — Listados estándar de API: filtros + búsqueda + paginación + orden (COMPLETADA 2026-09-06)

> **Evidencia (anotación 2026-12-16):** [`docs/api-inventario/ROADMAP.md`](docs/api-inventario/ROADMAP.md) §A.5 la registra como **PRESENTE con cobertura verificada**: la suite de contrato [`api-inventario/api/test/paginado-cobertura/`](api-inventario/api/test/paginado-cobertura) (commit e2cc374) afirma la forma documentada en las 27 rutas `GET …/paginado` de 14 módulos (0 violaciones); [`api-inventario/api/src/plataforma/db/listados.js`](api-inventario/api/src/plataforma/db/listados.js) sigue siendo el kit de paginación. La fecha 2026-09-06 es el registro histórico.
>
> **Estado:** implementada y verificada vía SDD (change `fase-a5-listados-paginados`, archive en Engram). 5 commits en main: kit de paginación + 22 recursos con `/paginado` SQL (filtros, q, orden/dir con whitelists), historiales de movimientos/devoluciones paginados, auditoría con ventana en el lector JSONL, `GET /api/minutas/resumen-inasistencias`, frontend convertido a `useListaPaginada` con orden/dir. Fix real: LEFT JOIN en rutas anidadas (commit `9402c35`).

Objetivo: un contrato uniforme para TODAS las vistas de tabla (incluidos historiales: movimientos, asignaciones, minutas, entregas, auditoría), donde la API entrega la página ya filtrada/ordenada y el frontend no trae todo para filtrar en memoria.

### Contrato estándar
- `GET /api/{recurso}/paginado?pagina=0&tamano=50&q=...&{campo}={valor}&orden={campo}&dir=asc|desc`
- `q` = búsqueda libre por texto (nombre, documento, código, id…); filtros por campo (ej. `empleadoId`, `fechaDesde`/`fechaHasta`, `estado`, `devuelta`); `orden`/`dir` validados contra una lista blanca de campos ordenables.
- Respuesta: `{contenido,pagina,tamano,total,totalPaginas}` (ya existente). Los params son **opcionales y aditivos**: no rompen clientes que no los usan.
- Filtros y orden se aplican en SQL, nunca en memoria.

### Recursos a cubrir (todos los que tienen tabla, incluido historial)
- Catálogos: consumibles, materiales, epp, herramientas, proveedores, códigos.
- RRHH/operación: empleados, contratos, minutas (asistencia — poder filtrar por empleado y rango de fechas), entregas EPP, entregas ropa, asignaciones herramientas, asignaciones consumibles.
- Historiales: movimientos de stock, asignaciones con devolución, auditoría (`/api/auditoria`).
- Nuevos recursos de Fase A: contratos, prestaciones, tipos de contrato (ya nacen con el estándar).

### Frontend
- Ampliar `useListaPaginada` para aceptar filtros + orden y re-consultar la API con debounce.
- Reemplazar anti-patrones: `DetalleHerramienta.jsx` (hoy trae TODAS las asignaciones y filtra en el navegador) → endpoint dedicado `GET /api/herramientas/{id}/asignaciones` paginado; listas completas usadas solo para `<select>` quedan como están si no son tabla.
- Caso de uso explícito del dueño: poder buscar "10 días de inasistencia" filtrando minutas por empleado y rango de fechas, o buscar por nombre/id a quién corresponde.

---

## Fase B — Archivo base de siembra de la BD (después de Fase A y A.5)

Objetivo: crear un **archivo de datos base** (SQL/JSON/seed script) que inicialice toda la información base en una sola operación, eliminando el paso lento de configuración inicial.

- Decidir formato (SQL, JSON, script Node, o migración) y qué incluye:
  - Catálogos legales (tipos de contrato, prestaciones, matriz, parámetros 2026).
  - Datos de ejemplo opcionales.
  - Mecanismo para que se aplique sin duplicar (idempotente) y sin romper instalaciones existentes.

---

## Fase C — Detalle de proyecto con costo (reservado, pendiente de definir)

- Ruta `GET /proyectos/{id}` (ya reservada en el router) → detalle con:
  - Empleados asignados con tiempos (minutas).
  - Consumibles utilizados (`AsignacionConsumible`).
  - **Materiales utilizados** → **implementado** (PR `asignacion-materiales-proyecto`): `CRUD /api/asignaciones-materiales` con EGRESO `"Asignación #<id>"` vinculado por `movimientoId` (stock gestionado como único escritor por los movimientos de `Material`); página "Asignaciones de materiales" en `/proyectos/asignaciones-materiales`, accesible desde el tab Proyectos. Pendiente: sumar ese consumo al costo del proyecto.
  - Tiempo transcurrido / estado (concluido o en curso).
  - **Costo del proyecto** (suma de mano de obra por prestaciones + consumibles + materiales + gastos extra).
  - **Gastos extra por proyecto** (feature pedida por el dueño 2026-08-30, NO mezclar con Fase A): registrar contra un proyecto gastos que no son consumibles ni materiales — ej. incentivos al equipo al terminar el trabajo, una carrera pagada por algún motivo, etc. Requiere tabla nueva (`proyecto_gasto_extra`: proyecto_id, concepto, valor, fecha, observacion) + CRUD + sumar al costo del proyecto. Hoy no existe vínculo.
- Nota: la mano de obra dependerá del módulo de prestaciones (Fase A).

---

## Fase D — Conversión de modales a páginas (opcional)

- Los formularios de **crear/editar** siguen en modal; si se quiere, convertirlos a páginas con ruta (sin tocar backend).

---

## Fase E — Réplica en la nube de solo lectura y app móvil (en curso)

Objetivo: consultar todo el inventario de forma remota sin poder modificarlo, con respaldos verificables y estado de sincronización visible. La instalación local (detrás de NAT) empuja sus cambios; la nube nunca llama al local ni escribe en él.

| Pieza | Repositorio | Estado | Documento |
| --- | --- | --- | --- |
| Réplica en la nube (`nube-v1`) | `nube-inventario/` | Implementada y probada; los tramos se entregaron como PRs (el último, PR #4) y todos están integrados en `main`. El PR #5 quedó integrado en `main` (2026-12-16, merge `3da9e3d`): token de arranque con validez ≥ 365 días y rutas ADMIN para verlo, rotarlo y revocarlo. | [`docs/nube-inventario/`](docs/nube-inventario/) |
| Contrato de sincronización | `nube-inventario/` | Vigente del lado de la nube; `P1` (`cambios[]`) aprobado el 2026-12-15; quedan abiertos los demás puntos de la sección 6. | [`docs/contratos/`](docs/contratos/) |
| Emisor de sincronización | `api-inventario/` | Integrado en `main` (2026-12-16, merge `a455481`): módulo de 20 archivos y cableado en `main.js`; vectores congelados en `nube-inventario` (commit `9c63df9`, tarea 2.8); suites 460/460, contrato 25/0 y 316/0, SSE OK ([evidencia](docs/api-inventario/sincronizacion-nube.md)). | [`docs/api-inventario/`](docs/api-inventario/) |
| App Android de solo lectura (`movil-v1`) | `app-nube-inventario/` | Especificación y diseño aprobados (2026-12-10); plan por tramos sin iniciar. | [`docs/app-nube-inventario/`](docs/app-nube-inventario/) |

Integraciones cerradas el 2026-12-16: nube `feat/token-arranque-duracion` (PR #5, merge `3da9e3d`), emisor `feat/sincronizacion-nube-v1` (PR #2, merge `a455481`) y cliente `feat/portal-nube` (PR #1, merge `89cea94`, portal «Conectar con la nube» y reportes PDF en el cliente). Decisiones del dueño pendientes: los límites definitivos de sincronización, dónde se guardan y cifran los respaldos fuera del equipo, hosting e interfaz web de consulta.

---

## Pendientes del dueño fuera de las fases

Borradores en [`docs/issues-pendientes.md`](docs/issues-pendientes.md): devolución al proveedor que no reduce el saldo de la compra, trazabilidad del costo de insumos, costo mensual del empleado ingresado a mano y permisos propios del rol SUPERVISOR. Todos esperan una decisión del dueño.