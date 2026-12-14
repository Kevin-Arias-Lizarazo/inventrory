# Roadmap del cliente web

Estado de las tareas de interfaz recuperadas del roadmap histórico. Solo se marca como completada la que el registro anterior declaró explícitamente; el resto queda **a confirmar** antes de planificarse. La columna "Evidencia en código" resume lo que ya existe en `frontend/src/` del repositorio [`inventario-front-end-web`](../../inventario-front-end-web/) y no sustituye la confirmación.

| Ítem | Estado | Alcance en el cliente | Evidencia en código |
| --- | --- | --- | --- |
| A.7 — `Contratos.jsx` | a confirmar | Formulario guiado por catálogos (tipo, remuneración, fase y extras) con panel de desglose por snapshot: los valores ya calculados no cambian al editar parámetros. | La pantalla existe en `/empleados/contratos` con un panel "Desglose calculado"; falta comprobar el comportamiento por snapshot. |
| A.5 — Listados estándar | **COMPLETADA 2026-09-06** | Filtros, búsqueda, orden y paginación en cada tabla con `useListaPaginada` y debounce, sin filtrado en memoria. Conviene verificar que no queden tablas con el anti-patrón antiguo. | `useListaPaginada` y `useDebounce` en `src/hooks.js`. |
| C — Detalle de proyecto con costo | a confirmar | Página `/proyectos/{id}` con empleados, consumibles, materiales, tiempo/estado, costo total y gastos extra visibles. | `DetalleProyecto.jsx` en `/proyectos/:id` muestra materiales y consumibles, empleados, otros gastos (alta, edición y anulación) y totales; falta contrastar tiempo/estado. |
| D — Modales a páginas | a confirmar (opcional) | Convertir los formularios de crear/editar en páginas con ruta. | Los formularios siguen en modales (`components/Modal.jsx`). |
| Despliegue del build estático | a confirmar | Validar el router, Home y el menú sectorizado al publicar `frontend/dist/`. | El menú actual tiene seis grupos (`src/secciones.js`); ver [`despliegue-estatico.md`](despliegue-estatico.md). |

## Pendientes por la nube (propuesta, sin alcance decidido)

> **Estado: preparación documentada; alcance sin decidir.** La verificación de las rutas de la nube, los puntos de contacto en el cliente y las decisiones abiertas del dueño están en [`nube-preparacion.md`](nube-preparacion.md).

Fuente: `docs/contratos/protocolo-sincronizacion.md` (§3 y §5) y `docs/contratos/contrato-acceso-v1.md` (§3, §4 y §5.5). Son obligaciones que la nube atribuye al cliente web; el dueño todavía no decidió que este cliente hable con la nube, por lo que **no forman parte del alcance actual**.

- [ ] **Reportes PDF en el cliente:** la API de la nube no sirve `/api/reportes/*.pdf` (decisión del dueño). El cliente tendría que generar los cuatro reportes (inventario, valor del inventario, alertas de reposición y facturas) a partir de rutas JSON. Hoy `Reportes.jsx` descarga esos PDF ya generados por la API local. Preparación en [`nube-preparacion.md`](nube-preparacion.md) §1.
- [ ] **Primer ingreso con clave temporal:** el login con clave temporal responde 403 `Debe cambiar la clave temporal`; la única acción permitida es crear la clave nueva con `POST /api/auth/cambiar-clave` en la nube (con CSRF obtenido antes de `GET /api/auth/csrf`). Hoy el cliente no tiene esa pantalla. Preparación en [`nube-preparacion.md`](nube-preparacion.md) §2.
- [ ] **Frescura de la réplica:** leer las cabeceras `X-Replica-*` (`X-Replica-Fecha`, `X-Replica-Seq`) para mostrar la fecha de los datos; `X-Replica-Fecha` es la fecha que deben imprimir los reportes. Preparación en [`nube-preparacion.md`](nube-preparacion.md) §3.

## Criterio para cerrar

- [ ] Cada ítem "a confirmar" se contrasta con el código actual antes de cambiar su estado.
- [ ] Todo cambio de interfaz lleva su prueba correspondiente en `frontend/test/`.
