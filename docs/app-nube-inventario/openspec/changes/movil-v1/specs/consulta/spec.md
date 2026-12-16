# Spec: consulta

Cambio: `movil-v1` | Repositorio: `app-nube-inventario` | Tipo: capacidad nueva

Abreviaturas de fuentes: ver `design.md`. El catálogo de rutas es el de `CON` §2, que la nube a su vez deriva de `rutas.js` local por `schemaVersion`; si cambia allí, cambia aquí. El módulo `consulta` de la nube ya está implementado: el catálogo servido es `CATALOGO` en `nube-inventario/src/modulos/consulta/catalogo.js:139` (rutas excluidas en `EXCLUIDAS`, `:294`) y lo monta `registrarConsulta` en `nube-inventario/src/modulos/consulta/index.js:70`.

## Pantallas candidatas (paridad con el cliente web)

Referencia: `inventario-front-end-web/frontend/src/App.jsx` y `secciones.js`. Solo se listan pantallas de consulta; la selección para v1 es `M11`.

| Pantalla web | Ruta web | Recursos de la nube (`CON` §2) | Roles |
|---|---|---|---|
| Inicio | `/` | `/api/dashboard`, `/api/alertas/reposicion`, `/api/alertas/epp-vencimiento` | Todos |
| Búsqueda | `/buscar` | `/api/buscar` | Todos |
| Histórico de asignaciones | `/historial` | `/api/historial-asignaciones` | Todos |
| Herramientas (+ detalle) | `/inventario/herramientas[/:id]` | `/api/herramientas` (`paginado`, `:id`, `:id/asignaciones`), movimientos | Todos |
| EPP, Materiales, Consumibles | `/inventario/{epp,materiales,consumibles}` | recursos base de `inventario/rutas.js` y sus movimientos (ruta exacta pendiente en `CON` §5, supuesto 4) | Todos |
| Ajustes de stock | `/inventario/ajustes` | `/api/ajustes` | Todos |
| Empleados (+ detalle) | `/empleados[/:id]` | `/api/empleados` (`paginado`, `:id`, `:id/equipamiento`) | Todos |
| Contratos | `/empleados/contratos` | `/api/contratos` (`:id/prestaciones`), `/api/tipos-contrato`, `/api/prestaciones`, `/api/matriz-prestaciones`, `/api/parametros-legales` | Todos |
| Minutas | `/empleados/minutas` | `/api/minutas` (`recientes`, `filtradas`, `paginado`, `resumen-inasistencias`) | Todos |
| Entregas EPP / ropa | `/empleados/entregas/{epp,ropa}` | `/api/entregas-epp`, `/api/entregas-ropa` | Todos |
| Asignaciones | `/empleados/asignaciones`, `/proyectos/asignaciones-*` | `/api/asignaciones`, `/api/devoluciones` | Todos |
| Proyectos (+ detalle) | `/proyectos[/:id]` | `/api/proyectos` (`:id/detalle`, `:id/gastos`), `/api/categorias-gasto` | Todos |
| Compras, Órdenes, Cuentas por pagar | `/compras`, `/compras/ordenes`, `/compras/cuentas-pagar` | `/api/compras` (`:id/devoluciones`), `/api/ordenes-compra` | Todos |
| Proveedores | `/compras/proveedores` | `/api/proveedores` | Todos |
| Reportes | `/admin/reportes` | `/api/reportes/:nombre` (nombres pendientes en `CON` §5, supuesto 4) | Todos según `CON` §2; en la web está bajo Administración |
| Usuarios | `/admin/usuarios` | `/api/usuarios` | Solo ADMIN |
| ~~Auditoría~~ | `/admin/auditoria` | ~~`/api/auditoria`~~ | Fuera de alcance: la nube no tiene `auditoria` (Decisión del dueño (2026-12-09)) |

Fuera de alcance por la Decisión del dueño (2026-12-09), «se envian datos del inventario todo menos logs y claves»: la nube no recibe `auditoria` ni `intentos_login`, así que el móvil no tiene pantalla de Auditoría (historial de auditoría) ni de intentos de login. El Histórico de asignaciones es dato de inventario y se mantiene.

Sin equivalente en el móvil: Calculadora de costo (la nube rechaza `POST /api/simulador-costo/calcular`, `CON` R1), Catálogos y Mantenimiento (administración y escritura), Códigos QR y Lector (`M12`), Mi cuenta (operaciones de escritura locales).

## Requisitos

### R1. Solo lectura

1. **R1.1** Las pantallas de consulta MUST usar solo `GET` sobre rutas del catálogo de `CON` §2 (`CON` R1).
2. **R1.2** La app MUST NOT ofrecer botones, formularios ni gestos que creen, editen, anulen o borren datos (`CON` R1; proposal «Fuera de alcance»). **AMENDED (dueño, 2026-12-16; S2; D8):** esta regla rige los **datos del negocio**; las escrituras de administración de `CAV1` §5.3 (códigos de activación, dispositivos y token de arranque, solo `ADMIN`) están permitidas y se rigen por `specs/administracion` R1–R3.
3. **R1.3** La app MUST NOT llamar rutas excluidas del catálogo: `/api/backup`, `/api/instalacion/*`, `/api/sistema/estado`, `/archivos/*` (`CON` §2), ni `/api/auditoria` (Decisión del dueño (2026-12-09)).

#### Escenario: sin acciones de escritura
- GIVEN un ADMIN autenticado en la ficha de un proveedor
- WHEN revisa la pantalla
- THEN no hay acción de editar, anular ni borrar

### R2. Acceso por rol

1. **R2.1** Las pantallas de rutas «cualquier usuario autenticado» MUST estar disponibles para ADMIN, SUPERVISOR, USUARIO y LECTOR (`CON` R3).
2. **R2.2** Usuarios MUST mostrarse solo cuando `usuario.nivel` es `ADMIN`, incluido el administrador de la nube (`usuario.id < 0`) (`CON` R3; `CAV1` §5.2).
3. **R2.3** Si la nube responde 403 a una pantalla, MUST mostrar «Sin permiso» con el mensaje recibido y MUST NOT reintentar (`CON` R3; `CAV1` §6).
4. **R2.4** El rol se toma de la respuesta de login, refresco o `GET /api/auth/yo`; la app MUST NOT inferirlo de otra fuente (`CAV1` §5.2).

#### Escenario: SUPERVISOR y usuarios
- GIVEN un SUPERVISOR autenticado
- WHEN abre el menú
- THEN no aparece Usuarios AND, si la app llamara a `/api/usuarios`, recibiría 403

#### Escenario: ADMIN sin auditoría
- GIVEN un ADMIN autenticado
- WHEN abre el menú
- THEN no aparece Auditoría AND la app no llama a `/api/auditoria` (Decisión del dueño (2026-12-09))

#### Escenario: LECTOR consulta empleados
- GIVEN un LECTOR autenticado
- WHEN abre Empleados
- THEN la app pide `GET /api/empleados/paginado` AND muestra la lista

#### Escenario: cambio de rol replicado
- GIVEN una sesión de un usuario al que luego se le cambia el nivel en la instalación local
- WHEN la réplica aplica el cambio y la app hace su siguiente petición
- THEN la nube responde 401 AND la app pide login de nuevo (`CON` R3; `ACT` R10.6)

### R3. Listados paginados

1. **R3.1** Los listados MUST usar `/paginado` con `pagina` (desde 0), `tamano` (≤ 100; por defecto 50), `q`, `orden`, `dir` y los filtros permitidos de cada recurso, y leer `{contenido, pagina, tamano, total, totalPaginas}` (`CON` R4).
2. **R3.2** Búsqueda, filtro y orden MUST hacerse en el servidor, no en memoria (`CON` R4; `inventario-front-end-web/AGENTS.md`, «Contratos API»).
3. **R3.3** Un 400 (`Campo de filtro desconocido: <campo>`, `Campo de orden no permitido: <campo>`) MUST mostrarse con el mensaje de la nube (`CON` R4).

#### Escenario: primera página
- GIVEN 120 proveedores replicados
- WHEN se abre Proveedores sin filtros
- THEN se muestran 50 AND la app indica 3 páginas o carga las siguientes al desplazarse

### R4. Detalles y referencias

1. **R4.1** Los detalles MUST usar `/:id` y las subrutas del catálogo (`CON` §2).
2. **R4.2** Ante 404, MUST mostrar «No encontrado» con el mensaje de la nube (`CON` R8).
3. **R4.3** Los registros anulados MUST mostrarse u ocultarse tal como los devuelve la nube, con sus campos de anulación visibles cuando vengan (`CON` R8).

#### Escenario: registro inexistente
- GIVEN un id que nunca se replicó
- WHEN se abre su detalle
- THEN la nube responde 404 AND la app muestra el mensaje recibido

### R5. Dinero y cantidades

1. **R5.1** El dinero llega en centavos enteros y la app MUST formatearlo sin redondear ni reescalar en el cálculo (`CON` R5).
2. **R5.2** La app MUST mostrar los campos monetarios que la nube envíe para el rol; si la nube los quita para LECTOR, la app MUST NOT reconstruirlos (`CON` §4; `M10`).
3. **R5.3** El formato de cantidades sigue lo que la nube entregue; la convención exacta está abierta en la nube (`PROT` §6, P13).

#### Escenario: total de compra
- GIVEN una compra con `total` 1250075
- WHEN se abre su detalle
- THEN la app muestra el importe equivalente a 12500,75 sin perder centavos (formato visual: `$ 12.500,75`, según `design/README.md`, «Formato de valores»)

### R6. Imágenes y archivos

1. **R6.1** Si `fotoUrl` o `firmaUrl` llegan nulos u omitidos, la app MUST mostrar un marcador sin imagen y MUST NOT intentar `/archivos/*` (`CON` §5, supuesto 1; `M13`).

#### Escenario: herramienta con foto local
- GIVEN una herramienta con foto en la instalación local
- WHEN se abre su detalle en el móvil
- THEN se muestra el marcador «sin imagen»

### R6b. Consulta en primer plano (MIUI)

1. **R6b.1** La app MUST pedir datos solo con la pantalla en primer plano: al abrirla o al deslizar hacia abajo para actualizar. MUST NOT usar trabajo en segundo plano, servicios persistentes ni arranque automático, que MIUI restringe (`design.md`, D4; `design/README.md`, «Criterios»).

#### Escenario: teléfono con MIUI
- GIVEN la app instalada en un teléfono Xiaomi con MIUI
- WHEN el usuario abre Herramientas o desliza para actualizar
- THEN la app pide los datos en ese momento AND no registró ninguna tarea en segundo plano ni de arranque

### R7. Errores de consulta

1. **R7.1** Los errores MUST mostrarse con el `mensaje` en español que envía la nube; los 500 MUST mostrar el `requestId` (`CON` R4; `CAV1` §6).
2. **R7.2** Los 401, 429 y 503 siguen `activacion-y-sesion` R4, R6 y R7.

#### Escenario: error interno
- GIVEN una falla del servidor
- WHEN la consulta responde 500 con `requestId`
- THEN la app muestra un mensaje genérico con ese `requestId`
