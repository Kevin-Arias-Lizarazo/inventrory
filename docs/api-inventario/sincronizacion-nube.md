# Sincronización con la nube: especificación del lado de `api-inventario`

> Estado: **especificación con el emisor implementado en la rama `feat/sincronizacion-nube-v1` de `api-inventario` (PR #2 abierto; no integrado a `main`)**. Evidencia: bitácora y specs en [`odd/tasks/api-sincronizacion-nube.md`](../../odd/tasks/api-sincronizacion-nube.md) L1-L11 y [`odd/tasks/portal-conectar-nube.md`](../../odd/tasks/portal-conectar-nube.md) L6 (`node --test` 460/460; contrato HTTP `test-auth.mjs` 25/0 y `test-api.mjs` 316/0; SSE OK). Incluye las decisiones del dueño del 2026-12-09 (captura de cambios, datos que viajan e invitaciones) y las del 2026-12-15 (N5, N8 y N13 resueltos; P1, P5, P11, P13, P14, P15 y P17 aprobados; P16 pendiente; N16 abierto). Lo que sigue abierto está en la sección 6. Las ubicaciones y variables de las secciones 2 y 4.1 se escribieron como propuestas: las que rigen están en el código de la rama.
> Propósito: que esta API envíe su historial de cambios a `nube-inventario`, la réplica de solo lectura, sin alterar el contrato HTTP actual.
> Autoridad del formato en el cable: [`nube-inventario/docs/protocolo-sincronizacion.md`](../contratos/protocolo-sincronizacion.md) (el «contrato»). Este documento no repite rutas, sobres ni códigos de respuesta: los cita. Si algo de aquí contradice el contrato o los specs de `nube-v1`, mandan ellos. Para la API manda [`reglas.md`](reglas.md).

Convención de citas: `§n` = sección del contrato; `Pn` = punto abierto del contrato (§6); `SYNC Rn`, `CAD Rn`, `ACT Rn` = specs `sincronizacion`, `cadena-hashes` y `activacion-dispositivos` de `docs/nube-inventario/openspec/changes/nube-v1/specs/`; `tasks` = `nube-v1/tasks.md`; `design` = `nube-v1/design.md`; `Nn` = punto abierto nuevo de este documento (sección 6); «Decisión del dueño (2026-12-09)» y «Decisión del dueño (2026-12-15)» = decisiones tomadas por el dueño en esas fechas, que mandan sobre las propuestas de este documento; `notificaciones` = [`notificaciones.md`](../contratos/notificaciones.md), el contrato de notificaciones de la nube. Las rutas de archivo sin prefijo son relativas a `api/` del repositorio [`api-inventario`](../../api-inventario/api/).

---

## 1. Alcance y no alcance

**Alcance** (lista cerrada de `tasks` línea 3 y de `design` «Follow-up boundary»; detalle en §5 del contrato):

1. Cola de salida (outbox) de eventos encadenados.
2. Cliente de sincronización (envío, reintentos y reparación ante 409).
3. Refactor de `bitacora.js` sobre el núcleo de cadena compartido (motivo y alcance a reevaluar; ver 2.2).
4. Copia de los vectores de prueba y del núcleo.
5. Vista local de pendientes de subir.
6. Acceso de usuarios a la nube con contraseña temporal aleatoria; no se emiten códigos de dispositivo ni invitaciones (Decisión del dueño (2026-12-09); P9 resuelto; ver 2.7).
7. Activación de la instalación con el token de arranque y custodia de la credencial (§1.1, §5 primer punto).

**No alcance:**

- Cualquier cambio en `nube-inventario` (receptor, aplicador, consulta, respaldos).
- Lectura de datos desde la nube hacia el local: la nube nunca escribe ni consulta al local (proposal «Out of Scope»).
- Reemplazar los respaldos manuales actuales (`GET /api/backup`, proposal «Out of Scope»).
- Modificar endpoints existentes: lo nuevo va en endpoints nuevos (`reglas.md` §0.6, `reglas.md` §4.3).
- Migrar la cadena `auditoria` a JCS: sigue en modo legado de por vida (CAD R10.1).
- Versión móvil de solo lectura: consume la nube, no esta API; queda fuera de este documento.

---

## 2. Componentes a agregar

Ubicaciones **propuestas** según las capas de `reglas.md` §4 y §4.2: `nucleo/` sin dependencias, `dependencias/` envuelve lo externo, `plataforma/` para infraestructura transversal, `modulos/<modulo>/` con sus cinco archivos, composición solo en `main.js`. Ningún módulo importa a otro.

### 2.1 Núcleo de cadena y vectores (copia)

| Aspecto | Especificación | Fuente |
|---|---|---|
| Responsabilidad | Calcular y verificar cadenas en los dos modos: `'jcs-rfc8785'` (sincronización) y `'auditoria-legado'` (cadena `auditoria` existente). | CAD R2, R3, R4 |
| Qué se copia | Byte a byte: `nube-inventario/src/nucleo/{cadena,jcs,canonico-legado,errores}.js` y `test/vectores/{vectores.json,ejecutor.js}`. | §4; CAD R1.3, R9.1 |
| Dónde | `src/nucleo/` (sin importaciones externas, regla 4.2.1). **Choque de nombre:** ya existe `src/nucleo/errores.js` con otro `ErrorDominio` (ver N1). | CAD R1.1; `src/nucleo/errores.js` |
| Datos | Ninguno: puro, recibe `sha256` por parámetro. El puerto local es `Resumen.sha256` de `src/dependencias/contratos.js`. | CAD R1.1, §2 |
| Restricción | No se edita la copia. Un cambio intencional se aplica en los dos repos a la vez. | CAD R9.6 |
| Bloqueo | Los vectores no están congelados (tarea 2.8, P16). Sin sha256 publicado no hay copia válida. P16 sigue pendiente: la congelación necesita «puedes ejecutar» (Decisión del dueño (2026-12-15)). | §4; P16 |

### 2.2 Refactor de `bitacora.js` sobre el núcleo

> **A reevaluar.** El motivo de este refactor en este documento es que el contrato (§5) y CAD R4 y R10.1 piden un único núcleo de cadena para los dos modos, no que `auditoria` se replique. Como `auditoria` ya no se envía a la nube (Decisión del dueño (2026-12-09); ver 2.3), el refactor deja de ser necesario para enviar datos y solo se mantiene si el núcleo compartido lo exige. Falta confirmar si sigue en el alcance.

| Aspecto | Especificación | Fuente |
|---|---|---|
| Responsabilidad | Que `src/plataforma/auditoria/bitacora.js` use `calcularHash` y `verificarCadena` del núcleo copiado en modo `'auditoria-legado'`, en lugar de su `calcularHash` privado y de `jsonCanonico` de `src/nucleo/diff.js`. | §5; CAD R4, R10.1; proposal «Affected Areas» |
| Invariante | Todos los hashes ya guardados en `auditoria` deben verificarse byte a byte. La fórmula no cambia: `sha256(canonico(eventoSinHash) + hashPrevio)`. | CAD R4.1, R4.4; `reglas.md` §5 |
| Lo que no cambia | Escritura dentro de la transacción del cambio, redacción (`redactar` de `diff.js`), triggers `RAISE(ABORT)`, forma del resultado `{valida,total,primerRoto,ultimoHash}`. | `reglas.md` §5; CAD R7.4 |
| Llamadores afectados | `crearBitacora` en `main.js` (línea ~167), `GET /api/auditoria/verificar` (`verificarCadena: bitacora.verificar`, `main.js` ~575) y la validación C03 de restauración (`src/plataforma/db/respaldo.js` línea 136). | código local |
| Diferencia a resolver | El `verificarCadena` local es síncrono y lee con Drizzle; el del núcleo es asíncrono y usa un puerto lector (`leerLote`). Hace falta un adaptador (ver N9). | CAD R7.1, supuesto 5 |
| Datos | Lee y escribe `auditoria` como hoy. | `src/plataforma/db/esquema/plataforma.js` |

### 2.3 Cola de salida (outbox)

| Aspecto | Especificación | Fuente |
|---|---|---|
Palabras del dueño: «un midleware, podria ser en el modelo y asi identificamos que parte del modelo especifica, que meta en una base de datos de sqlite o en una tabla nueva llamada cambios, que query entro, un script que cada cierto tiempo se active ejemplo si hay cambios agrupe las operaciones de escritura de los ultimos 5 segundos y ahi lance y cuando se termine con el estatus creado entonces se marca como guardado». Elección final, tras explicarle las ventajas y desventajas: «Middleware en el modelo + SQLite aparte» (Decisión del dueño (2026-12-09)).

| Aspecto | Especificación | Fuente |
|---|---|---|
| Responsabilidad | Registrar eventos de sincronización con `seq` contiguo desde 1, `hashPrevio`/`hash` en modo `'jcs-rfc8785'`, génesis `HASH_GENESIS` (64 ceros) y `cambios[]` por fila de las 45 tablas replicadas (sección 3). Guardar cada evento hasta que la nube confirme su `seq`. | §2.3, §5; SYNC R4.4, R4.5; CAD §2; design «Migration / Rollout» |
| Mecanismo de captura | Envoltorio (middleware) en la capa de modelo/repositorio: cada escritura sobre una tabla replicada pasa por él, que identifica la parte del modelo afectada y registra el cambio. **Sin triggers SQLite.** | Decisión del dueño (2026-12-09) |
| Dónde | Base SQLite **aparte**, en un archivo propio distinto de `inventario.db` (y de `sesiones.db`), con una tabla `cambios`. Adaptador en `src/plataforma/sincronizacion/` (nombre propuesto), análogo a `plataforma/auditoria/`. Nombre del archivo y carpeta de migraciones propia: propuesta pendiente. | Decisión del dueño (2026-12-09); `reglas.md` §4 |
| Atomicidad | **No es atómica con la escritura de negocio**, y el dueño lo acepta: con modo WAL no hay commit atómico entre dos archivos, así que una caída entre las dos escrituras puede perder un cambio o registrar uno que nunca se confirmó. La divergencia resultante se detecta con un mecanismo de conciliación (ver N15 y P17). Cuando esa divergencia aparece como un 409 que no converge, el emisor se pausa y avisa a la nube (N5 resuelto; [`notificaciones.md`](../contratos/notificaciones.md)). | Decisión del dueño (2026-12-09); Decisión del dueño (2026-12-15) |
| Contenido de cada fila de `cambios` | Forma `{tabla, op, clave, fila}` (P1 aprobado; Decisión del dueño (2026-12-15)): la cola guarda los mismos campos que viajan en el lote (§2.2). Se descarta guardar el SQL crudo, que obligaría a la nube a ejecutar SQL de SQLite. Un evento por transacción local (P12, Decisión del dueño (2026-12-15)). | §2.2; P1; P12; Decisión del dueño (2026-12-15) |
| Envío | Un proceso periódico que, si hay cambios pendientes, agrupa las operaciones de escritura de los últimos 5 segundos, las envía, y las marca como guardadas cuando la nube responde con el estado de creado. Los demás códigos siguen la tabla de 2.4. | Decisión del dueño (2026-12-09); §2.5 |
| Escrituras que deben capturarse | Los `repositorio.js` que escriben con Drizzle: `asignaciones`, `catalogos-prestaciones`, `compras`, `contratos`, `devoluciones`, `empleados`, `entregas`, `gastos-proyecto`, `inventario`, `minutas`, `ordenes-compra`, `proveedores`, `proyectos`, `usuarios`; las que hacen `auth`, `instalacion` e `importacion` a través de esos repositorios; y la sustitución completa de la base por restauración (ver N4). | `grep` de `.insert/.update/.delete` en `src/modulos/*/repositorio.js`; §2.7 |
| Escrituras excluidas | Todo menos los datos del inventario: `auditoria` (es un log), `intentos_login`, `esquema_version` y todo `sesiones.db` (`src/plataforma/auditoria/bitacora.js`, `src/plataforma/seguridad/{intentos-login,limites,sesiones}.js`, `src/plataforma/db/migrador.js`). Palabras del dueño: «se envian datos del inventario todo menos logs y claves». | Decisión del dueño (2026-12-09); §2.7 |
| Filtros obligatorios | Nunca contraseñas ni credenciales: ni `usuarios.password_hash` (un lote que lo traiga recibe 400) ni contraseñas temporales; nunca la fila del usuario ROOT. | Decisión del dueño (2026-12-09); ACT R11.B.1, R11.0.1; §2.7 |
| `ultimo_acceso` | No se captura (N13 resuelto; Decisión del dueño (2026-12-15)): el cambio de `usuarios.ultimo_acceso` en cada inicio de sesión no genera evento. | Decisión del dueño (2026-12-15); `src/modulos/auth/casos-de-uso.js` |
| Representación | Valores aceptados por JCS estricto: sin `undefined`, `NaN`, `Infinity`, `Date` ni `bigint`; fechas como texto ISO; enteros dentro del rango seguro. | CAD R3.3, R3.5 |
| Forma de `cambios[]` en el cable | **`{tabla, op, clave, fila}`** (P1 aprobado; Decisión del dueño (2026-12-15); §2.2). El evento es un registro propio de la cola y no la fila de `auditoria`, porque `auditoria` no se envía. | §2.2; P1; P12; Decisión del dueño (2026-12-15) |
| `schemaVersion` | Constante `ESQUEMA_VERSION = 1` en `api-inventario` (P14 aprobado; Decisión del dueño (2026-12-15)), válida mientras el esquema de `inventario.db` sea exactamente `0000..0010`. La tabla `cambios` vive en otro archivo y no agrega migraciones a `drizzle/principal/` (ver N6). | §2.7; P14 |
| Credencial | El archivo aparte no viaja en `GET /api/backup`, y la credencial vive en un archivo propio 0600 fuera de `inventario.db` (N8 resuelto; ver 2.5). | §5; N8 |

### 2.4 Cliente de sincronización

Ubicación propuesta: el transporte HTTP como contrato `ClienteNube` en `src/dependencias/contratos.js` con su implementación en un archivo propio de `src/dependencias/` (usa `fetch` global de Node, sin dependencia nueva; `reglas.md` §2 y §4.1); la orquestación en `src/modulos/sincronizacion-nube/casos-de-uso.js` (nombre propuesto), con puertos inyectados desde `main.js`.

| Situación | Comportamiento requerido | Fuente |
|---|---|---|
| Armado del lote | `{schemaVersion, eventos[]}` con eventos contiguos en orden de `seq`, dentro de `SYNC_MAX_BYTES` (5 MB) y `SYNC_MAX_EVENTOS` (500) de la nube (valores confirmados para v1, P15 aprobado). No hace falta enviar todo el pendiente de una vez. | §2.2; SYNC R3.1, R3.4, R3.5; P15 |
| Credencial | Cabecera `Authorization: Bearer <credencial>`; nunca en la URL, en la query ni en los logs. | §1.2; ACT R3.1, R12.2 |
| 200 | Marcar como confirmados los eventos hasta `aceptadoHasta`. `duplicado: true` también confirma. | §2.5; SYNC S3 |
| 409 | Retomar desde `esperado.seq` encadenando con `esperado.hashPrevio`. Si el `hash` local de `esperado.seq - 1` no coincide con `esperado.hashPrevio`, o si `esperado.seq` es mayor que el último `seq` local + 1, el reenvío no converge: el emisor **se pausa y avisa a la nube** en lugar de reintentar a ciegas, y el inventario local sigue operando (N5 resuelto; ver 2.4.1). | §2.4; SYNC R5.1, S5, S6; Decisión del dueño (2026-12-15) |
| 400 | Defecto del emisor: no reintentar el mismo lote; registrar y detenerse. | §2.5 |
| 401 | Credencial inválida o revocada: detenerse; interviene el operador. | §2.5; ACT R3.4 |
| 413 | Partir el lote. | §2.5 |
| 429 | Esperar los segundos de `Retry-After` antes de reintentar. | §1.4; ACT R8.3 |
| 503 y 500 | Reintentar más tarde con el **mismo** lote: la nube no guardó nada. El 503 se documenta en SYNC R5 (P5 aprobado; Decisión del dueño (2026-12-15)). | §2.5; SYNC R4; P5 |
| Reintento tras pérdida del 200 | Reenviar el mismo lote es seguro (200 `duplicado: true`); un solape idéntico con eventos nuevos se acepta si la nube implementa S4. | SYNC S3, S4; P6 |
| Mensajes | Decidir por código de estado, no por texto de `mensaje`: los textos de 401, 429 y 413 difieren entre spec y código. | P2, P3, P4 |
| Logs | Registrar `requestId`, estado y `seq` afectado; nunca la credencial ni contenidos de fila. | SYNC R8.1 (por simetría); ACT R12.2; `reglas.md` §5 |
| Estado remoto | `GET /api/sincronizacion/estado` para conocer `ultimoSeqConfirmado`. | §2.6; SYNC R7.1 |

#### 2.4.1 Pausa y aviso ante divergencia (N5 resuelto)

Decisión del dueño (2026-12-15): «no debe detenerse, el inventario local nunca se para»; «se deja de actualizar» y «notificacion justo antes del login, pero no bloqueante». Contrato del aviso: [`notificaciones.md`](../contratos/notificaciones.md).

| Aspecto | Especificación | Fuente |
|---|---|---|
| Detección | Un 409 que no converge: el `hash` local de `esperado.seq - 1` difiere de `esperado.hashPrevio`, o `esperado.seq` es mayor que el último `seq` local + 1. | N5; SYNC R5.1, S6 |
| Pausa del emisor | El emisor deja de actualizar la nube para esa divergencia; el inventario local sigue operando sin interrupción. | Decisión del dueño (2026-12-15) |
| Aviso a la nube | En lugar de reintentar el mismo lote, el emisor llama al endpoint de notificación de la nube con credencial de instalación. | Decisión del dueño (2026-12-15); [`notificaciones.md`](../contratos/notificaciones.md) §6 |
| Nube | Registra la notificación en la tabla `notificaciones`, intenta el correo al mantenedor y la muestra a la próxima sesión ADMIN justo antes del login, sin bloquearlo. | Decisión del dueño (2026-12-15); [`notificaciones.md`](../contratos/notificaciones.md) §5-§6 |
| Reanudación | Sin definir; ver N5 en 6.2. | — |
| Aviso en el panel local | El panel local (cliente web de `api-inventario`) muestra un cartel no bloqueante ante ciertos errores, en especial los de sincronización, recomendando comunicar con soporte. El cartel sale del estado persistido del emisor, no de una llamada a la nube. Palabras del dueño: «saliera que se recomienda comunicar con soporte para ciertos errores como el de sincronizacion» (Decisión del dueño (2026-12-15)). Texto exacto, disparadores y ubicación: pendientes (N17 del breve [`puntos-abiertos-breve.md`](../contratos/puntos-abiertos-breve.md)). | Decisión del dueño (2026-12-15); N17 |

### 2.5 Activación de la instalación y custodia de la credencial

| Aspecto | Especificación | Fuente |
|---|---|---|
| Responsabilidad | Canjear el token de arranque en `POST /api/activacion/instalacion` y guardar la credencial recibida (una sola vez; la nube no puede reemitirla). | §1.1, §5; ACT R2.2, R2.3 |
| Cuerpo de la petición | Sin definir (P10). | P10 |
| Custodia | **Confirmado** (N8 resuelto; Decisión del dueño (2026-12-15)): archivo fuera de `inventario.db`, con permisos 0600, en el patrón de `AUTH_SECRET_FILE`/`SECRETO_FIRMA_FILE` de `src/config/index.js`. Motivo: `inventario.db` se descarga completo con `GET /api/backup`. | §5; N8; `reglas.md` §6.2 «Respaldos» |
| Cómo llega el token | Sin definir: endpoint local ADMIN, variable de entorno o archivo (ver N7). | — |
| Rotación | v1 va sin rotación de credencial (P11 aprobado; Decisión del dueño (2026-12-15)): la vía es revocar y volver a activar con un token nuevo. | ACT R3.4; P11 |

### 2.6 Vista local de pendientes

| Aspecto | Especificación | Fuente |
|---|---|---|
| Responsabilidad | Mostrar cuántos eventos faltan por subir: `localMaxSeq - ultimoSeqConfirmado`, con `ultimoSeqConfirmado` leído de `GET /api/sincronizacion/estado` (o del último 200 guardado localmente). | SYNC R7.2; §2.6 |
| Dónde (propuesta) | Endpoint **nuevo** `GET` registrado con `ruta()` en `src/modulos/sincronizacion-nube/rutas.js`, con `acceso`, `entrada` y `salida` declarados. Roles y forma de salida sin definir en las fuentes (ver N10). | `reglas.md` §0.6, §4.3 |
| Datos | Lee la cola de salida y el estado remoto. No escribe tablas de negocio. | — |

### 2.7 Acceso a la nube con contraseña temporal (P9 resuelto)

Palabras del dueño: «la invitacion crea una contrase aleatoria para el primer login que en cuanto entre solo tienes acceso a cambiar clave, la ruta no esta definida pero si que va a existir» (Decisión del dueño (2026-12-09)).

| Estado | Especificación | Fuente |
|---|---|---|
| Decisión | Gana el modelo de contraseña temporal sobre los códigos de dispositivo y las tablas de invitaciones. La invitación genera una contraseña aleatoria para el primer inicio de sesión; con ella el usuario solo puede cambiar su clave. | Decisión del dueño (2026-12-09); P9 |
| Ruta | **No definida todavía**, pero va a existir (ver N11). Cuando se defina: endpoint nuevo con `ruta()`, `acceso`, `entrada` y `salida` declarados, auditado en la misma transacción. | Decisión del dueño (2026-12-09); `reglas.md` §0.6, §5 |
| Lo que se descarta | El camino de los specs (ACT R4.1(b), R4.2–R4.7, R11.B.2): códigos de activación de dispositivo de 10 caracteres e invitaciones de un solo uso pedidas por el canal de la instalación. Coincide con el código de la nube (tramo 5), que eliminó las invitaciones (`drizzle/0002_sin_invitaciones.sql`). Los specs de `nube-v1` quedan por actualizar. | §3; ACT R4.1(b) |
| Restricción | La contraseña temporal nunca viaja en los lotes de sincronización (ver 2.3). | Decisión del dueño (2026-12-09) |

---

## 3. Mapa de tablas

Fuente de las 46 tablas del contrato: §2.7 (`TABLAS_V1`). Fuente local: `src/plataforma/db/esquema/*.js` (base `inventario.db`); se verificó que las migraciones `drizzle/principal/0000..0010` crean esas mismas 46 más `intentos_login` (las tablas `semilla_*`, `_pares_lineas` y `_enlace_compra_factura` son temporales y se borran dentro de las migraciones 0006 y 0007). Los nombres coinciden 1:1.

**Decisión del dueño (2026-12-09):** «se envian datos del inventario todo menos logs y claves». `auditoria` es un log y estaba entre las 46 del contrato: deja de replicarse, y el conjunto que envía este repositorio queda en **45** tablas. `TABLAS_V1` de la nube sigue listando 46 hasta que se actualice.

| Archivo local | Tablas replicadas (nombre SQLite) | Nunca se envía |
|---|---|---|
| `esquema/plataforma.js` | `usuarios`, `niveles_acceso` | `auditoria` completa (es un log); `usuarios.password_hash` y cualquier contraseña temporal; la fila de `usuarios` cuyo `id` = `niveles_acceso.usuario_raiz_id` de la fila `codigo='ROOT'` (misma consulta que `src/plataforma/db/respaldo.js` línea 139); las tablas `intentos_login` y `esquema_version` completas (Decisión del dueño (2026-12-09); ACT R11.B.1, R11.0.1; §2.7) |
| `esquema/compras.js` | `proveedores`, `compras`, `lineas_compras`, `pagos_compra`, `migracion_compras_notas`, `facturas`, `lineas_facturas`, `pagos_factura`, `ordenes_compra`, `lineas_ordenes_compra` | — |
| `esquema/personal.js` | `empleados`, `tipos_contrato`, `prestaciones`, `tipo_contrato_prestacion`, `parametros_legales`, `contratos`, `contrato_prestacion_calculada`, `contrato_prestacion_extra`, `minutas`, `entregas_epp`, `entregas_ropa` | — |
| `esquema/proyectos.js` | `proyectos` | — |
| `esquema/inventario.js` | `herramientas`, `materiales`, `consumibles`, `epp`, `movimientos_herramientas`, `movimientos_materiales`, `movimientos_consumibles`, `movimientos_epp`, `ajustes`, `lineas_ajustes`, `costos_herramientas`, `costos_materiales`, `costos_consumibles`, `costos_epp` | — |
| `esquema/asignaciones.js` | `asignaciones_herramientas`, `asignaciones_materiales`, `asignaciones_consumibles`, `devoluciones`, `lineas_devoluciones` | — |
| `esquema/gastos.js` | `categorias_gasto`, `gastos_proyecto` | — |
| `esquema-sesiones.js` | (ninguna) | Todo `sesiones.db` (§2.7) |

Total: 2 + 10 + 11 + 1 + 14 + 5 + 2 = **45**: las 46 del contrato menos `auditoria`.

**Diferencias detectadas** (van a la sección 6):

- Columnas `real` que el contrato replica como `double precision` y que chocan con la regla de dinero en centavos y cantidades en milésimas: `facturas.total`, `lineas_facturas.costo_unitario`, `lineas_facturas.subtotal`, `pagos_factura.monto`, `consumibles.stock`, `consumibles.stock_minimo`, `movimientos_consumibles.cantidad`, `asignaciones_consumibles.cantidad`; además, porcentajes `real` en `prestaciones`, `tipo_contrato_prestacion`, `parametros_legales` y `contrato_prestacion_calculada` (P13). P13 aprobado (Decisión del dueño (2026-12-15)): v1 mantiene `double precision` sin reescalar y se auditan las 18 columnas en 10 tablas.
- `niveles_acceso.usuario_raiz_id` se replica y apunta a un usuario que no se replica (N3).
- `auditoria` está en `TABLAS_V1` del contrato pero ya no se envía (Decisión del dueño (2026-12-09)); el contrato y los specs de la nube quedan por actualizar a 45 tablas.

---

## 4. Configuración y operación

### 4.1 Variables de entorno (todas **propuestas**; se validan con Zod en `src/config/index.js` como las actuales)

| Variable | Uso | Valor por defecto propuesto | Fuente de la necesidad |
|---|---|---|---|
| `NUBE_SYNC_HABILITADA` | Activa el envío. Apagada, la API funciona igual que hoy. | `false` | Regla de no arranque automático (`reglas.md`), por analogía |
| `NUBE_URL` | URL base de `nube-inventario` (solo `https`, salvo desarrollo). | sin valor | §2.1 |
| `NUBE_CREDENCIAL_FILE` | Ruta del archivo 0600 con la credencial de instalación. | `/data/nube-credencial` | §5; N8 |
| `NUBE_MAX_EVENTOS` | Eventos por lote; no debe superar el `SYNC_MAX_EVENTOS` de la nube. | `500` | §2.2; P15 (confirmado) |
| `NUBE_MAX_BYTES` | Tamaño máximo del cuerpo; no debe superar el `SYNC_MAX_BYTES` de la nube. | `5242880` | §2.2; P15 (confirmado) |
| `NUBE_COLA_FILE` | Ruta del archivo SQLite aparte con la tabla `cambios`. | sin definir | Decisión del dueño (2026-12-09); 2.3 |
| `NUBE_INTERVALO_SEG` | Ventana con la que el proceso periódico agrupa las escrituras pendientes antes de enviarlas. | `5` | Decisión del dueño (2026-12-09); N12 |
| `NUBE_TIMEOUT_MS` | Tiempo máximo por petición. | sin definir | N12 |

Decisión del dueño (2026-12-15), P15 aprobado: `500` eventos y `5242880` bytes quedan confirmados para v1. El límite de 600 peticiones por minuto por instalación que aplica la nube (§1.4) pasa a variable de entorno en `nube-inventario`.

### 4.2 Operación

| Tema | Estado | Fuente |
|---|---|---|
| Habilitar | Activar la instalación (2.5), guardar la credencial y encender `NUBE_SYNC_HABILITADA`. | §1.1, §5 |
| Deshabilitar | Apagar la variable: la cola sigue acumulando y nada se pierde, porque el local conserva lo no confirmado. | design «Migration / Rollout»; proposal «Rollback Plan» |
| Revocación | La nube revoca la credencial (efecto inmediato); el local recibe 401 y se detiene. Reactivar exige un token de arranque nuevo. | ACT R3.3, R3.4 |
| Carga inicial de datos existentes | **No cubierta por ninguna fuente.** El primer evento es `seq = 1` desde génesis, pero nada define cómo llegan a la nube las filas creadas antes de activar (ver N4). | — |
| Restauración local | **No cubierta.** Restaurar `inventario.db` cambia el historial local frente a lo que la nube ya confirmó (ver N4). | `reglas.md` §6.2 «Respaldos y restauración» |
| Cambio de esquema | La versión que envía el emisor es la constante `ESQUEMA_VERSION = 1` (P14 aprobado; Decisión del dueño (2026-12-15)); la nube solo acepta `versionEsquemaSoportada` (hoy `[1]`). No enviar con un esquema distinto de `0000..0010` (N6 sigue abierto). | §2.7; SYNC R4.2; P14; N6 |

---

## 5. Pruebas requeridas

Solo las que exigen las fuentes. Ejecución según `reglas.md` §0 y §3 (en Docker, con `node --test`, tras el reporte de vulnerabilidades).

| Prueba | Qué demuestra | Fuente |
|---|---|---|
| Suite completa de vectores contra la copia local, con el `sha256` de `src/dependencias/` | La copia es conforme; los dos repos producen los mismos textos canónicos y hashes. | CAD R1.3, R9.1–R9.6, escenario «cross-repo equality» |
| sha256 de `vectores.json` igual al publicado en `nube-inventario/test/vectores/README.md` | Copia byte a byte. Bloqueada hasta que 2.8 congele el archivo (P16 sigue pendiente: necesita «puedes ejecutar»; Decisión del dueño (2026-12-15)). | CAD R9.1; P16 |
| Filas reales de `auditoria` verifican en modo `'auditoria-legado'` tras el refactor, incluidas filas con claves de tipo entero en `cambios` | Los hashes guardados siguen siendo válidos. | CAD R4, escenario «existing audit rows still verify» |
| Verificar en el modo equivocado falla en el primer `seq` divergente | El modo no se infiere. | CAD R4, escenario «wrong mode is detected» |
| Una escritura confirmada por un repositorio replicado deja exactamente sus cambios en la tabla `cambios` del archivo aparte, sin triggers | Captura por el envoltorio del modelo. La falta de atomicidad entre archivos está aceptada y no se prueba como garantía. | Decisión del dueño (2026-12-09) |
| El proceso periódico agrupa las escrituras de la ventana de 5 s, las envía y solo las marca como guardadas al recibir el estado de creado | Envío y marcado. | Decisión del dueño (2026-12-09) |
| Ningún lote generado contiene `password_hash`, contraseñas temporales, filas de `auditoria` o de `intentos_login`, ni la fila ROOT | Filtros obligatorios. | Decisión del dueño (2026-12-09); ACT R11.B.1, R11.0.1 |
| Los eventos encadenan desde génesis con `seq` contiguo (`verificarCadena` con `contiguo: true`) | Contigüidad. | CAD R7.7; SYNC R4.4, R4.5 |
| Reenvío tras perder el 200 → `duplicado: true` y no se duplica nada localmente | Idempotencia del reintento. | SYNC S3 |
| Ante 409 por hueco, el cliente reenvía desde `esperado.seq` y converge | Reparación. | SYNC R5.1, S5 |
| Ante un 409 que no converge, el emisor se pausa y avisa a la nube; el inventario local sigue operando y no se reintenta el mismo lote | N5 resuelto. | §2.4.1; Decisión del dueño (2026-12-15); [`notificaciones.md`](../contratos/notificaciones.md) |
| 429 respeta `Retry-After`; 503/500 reintentan el mismo lote; 400 y 401 no reintentan | Manejo de respuestas. | §2.5; ACT R8.3 |
| Ningún lote supera los límites configurados | Partición de lotes. | SYNC R3.4, R3.5 |
| Los valores de fila canonicalizan en JCS estricto (sin `undefined`, `NaN` ni `Date`) | Representación. | CAD R3.3, R3.5 |
| La credencial no aparece en logs, respuestas ni respaldos | Custodia. | ACT R12.1, R12.2 |

---

## 6. Puntos abiertos

### 6.1 Puntos del contrato que afectan a este repositorio

| Punto | Impacto en `api-inventario` |
|---|---|
| P1 | **Aprobado (Decisión del dueño (2026-12-15)):** forma `{tabla, op, clave, fila}` (§2.2), ya implementada en la nube; desbloquea la cola de salida. Texto original: **Abierto.** Bloquea la cola de salida: no hay forma vigente de `cambios[]` ni del contenido de cada fila de la tabla `cambios` local (subpunto: guardar SQL crudo obligaría a la nube a ejecutar SQL de SQLite). Palabras del dueño: «falta mejorar la forma especifica de subie los datos( la estructura con que se envian)» (Decisión del dueño (2026-12-09)). |
| P2, P3, P4 | El cliente decide por código de estado, no por texto. |
| P5 | **Aprobado (Decisión del dueño (2026-12-15)):** se documenta el 503 en SYNC R5 y el emisor lo trata como reintentable. |
| P6 | El reintento con solape depende de que la nube acepte S4. |
| P7 | No enviar bloque `meta` en el sobre. |
| P8 | El emisor filtra ROOT de todos modos (ACT R11.0.1). |
| P9 | **Resuelto** (Decisión del dueño (2026-12-09)): contraseña temporal aleatoria, sin códigos de dispositivo ni invitaciones; ver 2.7. |
| P10 | Bloquea 2.5. |
| P11 | **Aprobado (Decisión del dueño (2026-12-15)):** v1 sin rotación de credencial; solo revocar y reactivar. |
| P12 | Resuelto del lado local como consecuencia de la Decisión del dueño (2026-12-09): `auditoria` no se envía, así que el evento es un registro propio de la cola. Falta reflejarlo en el contrato. |
| P13 | **Aprobado (Decisión del dueño (2026-12-15)):** v1 mantiene `double precision`; se auditan las 18 columnas en 10 tablas y no se reescala nada en v1. |
| P14 | **Aprobado (Decisión del dueño (2026-12-15)):** constante `ESQUEMA_VERSION = 1` en `api-inventario`. |
| P15 | **Aprobado (Decisión del dueño (2026-12-15)):** 5 MB y 500 eventos confirmados; el límite de 600 peticiones por minuto por instalación pasa a variable de entorno en la nube. |
| P16 | **Sigue pendiente:** la congelación necesita «puedes ejecutar» (Decisión del dueño (2026-12-15)). Bloquea 2.1 y las pruebas de vectores. |
| P17 | **Aprobado (Decisión del dueño (2026-12-15)):** resumen periódico por tabla, implementado después de que exista el primer emisor. |

### 6.2 Puntos nuevos encontrados en `api-inventario`

| # | Hueco o conflicto | Evidencia |
|---|---|---|
| N1 | **Choque de `errores.js`.** CAD R1.3 pide copiar `errores.js` byte a byte, pero `src/nucleo/errores.js` ya existe con otro `ErrorDominio` (el de la nube agrega el tipo `'limite'` y otras clases). Copiarlo en la misma ruta reemplaza el archivo local. Falta decidir la ruta de la copia (por ejemplo, una subcarpeta de `src/nucleo/`) y si eso cumple «byte a byte». | `api/src/nucleo/errores.js`; `nube-inventario/src/nucleo/errores.js`; CAD R1.3 |
| N2 | **Resuelto** (Decisión del dueño (2026-12-09)): captura con un envoltorio en la capa de modelo/repositorio, sin triggers, en una base SQLite aparte con la tabla `cambios`, no atómica con la escritura de negocio (aceptado); envío periódico con ventana de 5 s (ver 2.3). Antes: catorce `repositorio.js` escriben directamente con Drizzle y ninguna fuente decía cómo capturar cada fila. El hash se calcula al escribir o al armar el lote. | `src/modulos/*/repositorio.js`; 2.3 |
| N3 | **Referencia colgante a ROOT.** `niveles_acceso.usuario_raiz_id` se replica y apunta a un usuario que nunca se envía. Falta decidir si se envía tal cual, en `null` o sin la columna. | `esquema/plataforma.js`; ACT R11.0.1 |
| N4 | **Carga inicial y restauración.** No hay regla para enviar las filas existentes antes de activar, ni para el caso en que una restauración (`restaurar-pendiente.db` o `POST /api/instalacion/completar` con `db`) deja la cola local detrás de lo que la nube ya confirmó: el resultado sería un 409 «Cadena divergente» permanente. | `reglas.md` §6.2 «Respaldos y restauración»; `src/modulos/instalacion/casos-de-uso.js` línea 94; SYNC S6 |
| N5 | **Resuelto (Decisión del dueño (2026-12-15)):** reemplaza «detenerse y alertar». El inventario local nunca se detiene («no debe detenerse, el inventario local nunca se para»): ante un 409 que no converge, el emisor deja de actualizar la nube para esa divergencia («se deja de actualizar»), avisa a la nube, la nube busca una sesión ADMIN y muestra el aviso justo antes del login, sin bloquearlo. Ver 2.4.1 y [`notificaciones.md`](../contratos/notificaciones.md). Sin decidir: cómo se reanuda el emisor. | §2.4.1; Decisión del dueño (2026-12-15) |
| N6 | **Migración contra `schemaVersion`.** Con la tabla `cambios` en un archivo SQLite aparte (Decisión del dueño (2026-12-09)), la cola ya no necesita una migración 0011 en `drizzle/principal/`, pero sí migraciones propias para su archivo. Sigue abierto para cualquier migración futura de `inventario.db`: el contrato fija «v1 = exactamente `0000..0010`» y la validación C03 compara `esquema_version` y los objetos del esquema. | §2.7; P14; `reglas.md` §6.2 «Respaldos y restauración» |
| N7 | **Entrega del token de arranque al local.** No se define si llega por un endpoint local ADMIN, una variable de entorno o un archivo. | §1.1 («fuera de banda»); P10 |
| N8 | **Resuelto (Decisión del dueño (2026-12-15)):** la credencial vive en un archivo 0600 fuera de `inventario.db`. Texto original: **Dónde vive la credencial.** «Se guarda de forma segura» no dice dónde. Si va en `inventario.db`, viaja en cada `GET /api/backup` y en cada restauración. | §5; §2.5; `reglas.md` §6.2 «Respaldos y restauración» |
| N9 | **Verificación síncrona contra asíncrona.** `GET /api/auditoria/verificar` y la validación C03 llaman a un `verificarCadena` síncrono, y better-sqlite3 exige transacciones síncronas; el del núcleo es asíncrono. Falta decidir el adaptador. | `src/plataforma/db/respaldo.js` línea 136; `main.js` ~575; CAD supuesto 5 |
| N10 | **Vista de pendientes sin contrato.** No hay ruta, roles ni forma de salida para el endpoint local nuevo. | SYNC R7.2 |
| N11 | **Ruta de la invitación con contraseña temporal.** P9 se resolvió a favor de la contraseña temporal (Decisión del dueño (2026-12-09)); la ruta «no esta definida pero si que va a existir». Falta definir ruta, roles, cuerpo y si la emite el local o la nube. | 2.7; §3 |
| N12 | **Tiempos del envío.** El disparo quedó decidido: proceso periódico con ventana de 5 s (Decisión del dueño (2026-12-09)). Siguen sin definir los tiempos de espera por petición y el límite de reintentos para 503 y 500. | 2.3 |
| N13 | **Resuelto (Decisión del dueño (2026-12-15)):** no se captura `ultimo_acceso`; un login correcto no genera evento. Texto original: **Eventos por inicio de sesión.** Cada login correcto actualiza `usuarios.ultimo_acceso` (y a veces `password_hash` al rehashear). Con la captura por fila, cada login genera un evento cuyo único cambio enviable es `ultimo_acceso`, o un evento vacío si solo cambió el hash. | §2.3; Decisión del dueño (2026-12-15); `src/modulos/auth/casos-de-uso.js` líneas 173–174 |
| N14 | **Commit de referencia del modo legado.** CAD R4.1 fija `jsonCanonico` al commit `75fb653`, que existe en el repositorio paraguas pero no en la historia de `api-inventario`. Aquí `diff.js` cambió por última vez en `aa5020b`. Falta confirmar la equivalencia. | `git log -- api/src/nucleo/diff.js`; CAD R4.1, supuesto 4 |
| N15 | **Conciliación local contra nube (propuesta).** La captura no atómica aceptada por el dueño puede perder un cambio o registrar uno que nunca se confirmó. Se propone un mecanismo de conciliación que detecte la divergencia entre los datos locales y los de la nube (por ejemplo, comparar periódicamente conteos o resúmenes por tabla) y la informe al operador. Forma, frecuencia y acción correctiva sin decidir. P17 aprobado (Decisión del dueño (2026-12-15)): el mecanismo será un resumen periódico por tabla, implementado después de que exista el primer emisor. | Decisión del dueño (2026-12-09); Decisión del dueño (2026-12-15); 2.3 |
| N16 | **Proveedor SMTP (abierto).** El sistema de notificaciones v1 envía correo al mantenedor; falta elegir entre servidor de correo propio y servicio transaccional. Es una decisión de infraestructura del dueño. | [`notificaciones.md`](../contratos/notificaciones.md); Decisión del dueño (2026-12-15) |
| N17 | **Cartel de soporte en el panel local (abierto).** El panel local muestra un cartel no bloqueante ante errores de sincronización recomendando comunicar con soporte; faltan texto exacto, disparadores y ubicación, y el alcance del cliente web para el trabajo de nube sigue sin decidir. Ver 2.4.1 y el breve [`puntos-abiertos-breve.md`](../contratos/puntos-abiertos-breve.md). | Decisión del dueño (2026-12-15); 2.4.1 |

### 6.3 Reglas de este documento sin fuente directa (marcadas como propuesta)

- Ubicación de los componentes (`src/plataforma/sincronizacion/`, `src/modulos/sincronizacion-nube/`, contrato `ClienteNube`): derivada de las reglas de capas, no exigida por ninguna fuente.
- Todas las variables de entorno de 4.1 y su valor por defecto `false` para el envío (el valor `5` de `NUBE_INTERVALO_SEG` sale de la Decisión del dueño (2026-12-09)).
- El mecanismo de conciliación de N15.
- La custodia de la credencial en un archivo 0600 fuera de `inventario.db`.
