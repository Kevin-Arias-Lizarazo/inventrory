# Vistas: movil-v1 — Requisitos de pantalla derivados de `nube-inventario`

> **Fuente:** código de `nube-inventario`, rama `feat/nube-v1-05-activacion`. Cuando el código y un documento de la nube no coinciden, manda el código y la diferencia queda anotada en `design.md` («Diferencias detectadas en la nube»). Este documento no redefine el contrato: lo describe para las pantallas del móvil.
> **Alcance de v1:** ~~la columna «¿En v1?» es una **propuesta**. El dueño decide el subconjunto (`M11`).~~ **AMENDED (dueño, 2026-12-16; S4 «Sí, todos»):** la columna «¿En v1?» queda decidida: entran todas las pantallas del diseño aprobado (las marcadas «Sí») más las nuevas A1–A3 y N1 (D8, `design.md`). Las marcadas «No» quedan fuera de v1 (`M11` resuelto).

## Abreviaturas de fuentes

Todas las rutas de archivo son relativas a `nube-inventario/`.

| Abreviatura | Archivo |
|---|---|
| `cat` | `src/modulos/consulta/catalogo.js` (catálogo de rutas GET, filtros, orden y roles) |
| `con/` | `src/modulos/consulta/` (un `rutas.js` y un `esquemas.js` por módulo) |
| `fre` | `src/modulos/consulta/frescura.js` |
| `pag` | `src/nucleo/paginacion.js` |
| `lis` | `src/plataforma/db/listados.js` |
| `app` | `src/plataforma/http/app.js` |
| `err` | `src/plataforma/http/errores.js` |
| `ruta` | `src/plataforma/http/ruta.js` |
| `ses/` | `src/modulos/sesion/` |
| `act/` | `src/modulos/activacion-dispositivos/` |
| `seg/` | `src/plataforma/seguridad/` |
| `CAV1` | `docs/contrato-acceso-v1.md` |
| `NOT` | `docs/contratos/notificaciones.md` (contrato de notificaciones de la nube) |
| `PROT` | `docs/protocolo-sincronizacion.md` |
| `e2e` | `test/e2e/flujo.test.js` (flujo real de punta a punta) |
| `web` | `inventario-front-end-web/frontend/src/App.jsx` (solo para nombrar la pantalla web equivalente) |

Tipos de campo usados abajo: `entero`; `número` (coma flotante de doble precisión, puede traer decimales); `centavos` (entero; el móvil divide por 100 solo al mostrar); `texto`; `booleano`; `fecha` (texto tal como viene de la réplica, normalmente `AAAA-MM-DD`); `instante` (texto ISO-8601 UTC). El sufijo `?` indica que puede venir `null`.

## Resumen de pantallas

| # | Pantalla | Ruta(s) principales de la nube | Roles | Equivalente web (`web`) | ¿En v1? (propuesto) |
|---|---|---|---|---|---|
| S1 | Activar este equipo | `POST /api/activacion/dispositivo` | Sin sesión | Pantalla «Activar este equipo» del cliente web | Sí |
| S2 | Iniciar sesión | `GET /api/auth/csrf`, `POST /api/auth/login` | Los 4 roles | Login | Sí |
| S3 | Crear clave (clave temporal) | `GET /api/auth/csrf`, `POST /api/auth/cambiar-clave` | Usuario con clave temporal | «Crear clave» | Sí (D7) |
| S4 | Cerrar sesión | `POST /api/auth/logout` | Los 4 roles | Menú de usuario | Sí |
| S5 | Dispositivo revocado o vencido | cualquier 401 `Dispositivo no activado` | — | Vuelta a «Activar este equipo» | Sí |
| V1 | Inicio | `GET /api/dashboard`, `/api/alertas/reposicion`, `/api/alertas/epp-vencimiento` | Los 4 | `/` (líneas 85) | Sí |
| V2 | Búsqueda | `GET /api/buscar` | Los 4 | `/buscar` (119) | Sí |
| V3 | Herramientas (+ detalle) | `GET /api/herramientas/paginado`, `/:id`, `/:id/asignaciones`, `/:id/movimientos/paginado` | Los 4 | `/inventario/herramientas[/:id]` (94-95) | Sí |
| V4 | Materiales (+ detalle) | `GET /api/materiales/paginado`, `/:id`, `/:id/movimientos/paginado` | Los 4 | `/inventario/materiales` (97) | Sí |
| V5 | Consumibles (+ detalle) | `GET /api/consumibles/paginado`, `/:id`, `/:id/movimientos/paginado` | Los 4 | `/inventario/consumibles` (98) | Sí |
| V6 | EPP (+ detalle) | `GET /api/epp/paginado`, `/:id`, `/:id/movimientos/paginado` | Los 4 | `/inventario/epp` (96) | Sí |
| V7 | Movimientos por tipo | `GET /api/movimientos-{herramientas,materiales,consumibles,epp}/paginado` | Los 4 | Pestañas de movimientos de cada inventario | No (cubierto por V3-V6) |
| V8 | Ajustes de stock | `GET /api/ajustes` | Los 4 | `/inventario/ajustes` (99) | No |
| V9 | Alertas | `GET /api/alertas/reposicion`, `/api/alertas/epp-vencimiento` | Los 4 | Tarjetas de `/` | Sí (dentro de V1) |
| V10 | Empleados (+ detalle y equipamiento) | `GET /api/empleados/paginado`, `/:id`, `/:id/equipamiento` | Los 4 | `/empleados[/:id]` (86-87) | Sí |
| V11 | Contratos (+ prestaciones) | `GET /api/contratos/paginado`, `/:id`, `/:id/prestaciones` | Los 4 | `/empleados/contratos` (88) | No |
| V12 | Catálogos de prestaciones | `GET /api/tipos-contrato/paginado`, `/api/prestaciones/paginado`, `/api/matriz-prestaciones`, `/api/parametros-legales` | Los 4 | `/admin/catalogos` (113) | No |
| V13 | Minutas | `GET /api/minutas/paginado`, `/:id`, `/api/minutas/resumen-inasistencias` | Los 4 | `/empleados/minutas` (90) | No |
| V14 | Entregas de EPP | `GET /api/entregas-epp/paginado`, `/:id` | Los 4 | `/empleados/entregas/epp` (92) | Sí |
| V15 | Entregas de ropa | `GET /api/entregas-ropa/paginado`, `/:id` | Los 4 | `/empleados/entregas/ropa` (91) | No |
| V16 | Asignaciones de herramientas | `GET /api/asignaciones-herramientas/paginado`, `/:id` | Los 4 | `/empleados/asignaciones` (93) | Sí |
| V17 | Asignaciones de materiales y consumibles | `GET /api/asignaciones-materiales/paginado`, `/api/asignaciones-consumibles/paginado`, `/:id` | Los 4 | `/proyectos/asignaciones-{materiales,consumibles}` (103-104) | No |
| V18 | Histórico de asignaciones | `GET /api/historial-asignaciones` | Los 4 | `/historial` (120) | Sí |
| V19 | Proyectos (+ detalle de costos y gastos) | `GET /api/proyectos/paginado`, `/:id`, `/:id/detalle`, `/:id/gastos` | Los 4 | `/proyectos[/:id]` (102, 105) | Sí |
| V20 | Compras y cuentas por pagar (+ detalle) | `GET /api/compras/paginado`, `/:id`, `/:id/devoluciones` | Los 4 | `/compras`, `/compras/cuentas-pagar` (106, 108) | Sí |
| V21 | Órdenes de compra | `GET /api/ordenes-compra/paginado`, `/:id` | Los 4 | `/compras/ordenes` (107) | No |
| V22 | Devoluciones a proveedor | `GET /api/devoluciones/paginado` | Los 4 | Detalle de compra | No (se ve en V20) |
| V23 | Proveedores (+ detalle) | `GET /api/proveedores/paginado`, `/:id` | Los 4 | `/compras/proveedores` (109) | Sí |
| V24 | Usuarios | `GET /api/usuarios` | Solo ADMIN | `/admin/usuarios` (112) | No |
| V25 | Estado de la réplica | `GET /api/replica/estado` | Los 4 | Sin equivalente (nuevo de la nube) | Sí |
| V26 | Estado de respaldos | `GET /api/respaldos/estado` | Solo ADMIN | Sin equivalente (nuevo de la nube) | No |
| A1 | Códigos de activación (AMENDED 2026-12-16, D8) | `GET /api/codigos`, `POST /api/codigos`, `DELETE /api/codigos/:id` | Solo ADMIN | Administración de códigos | Sí |
| A2 | Dispositivos (AMENDED 2026-12-16, D8) | `GET /api/dispositivos`, `DELETE /api/dispositivos/:id` | Solo ADMIN | — | Sí |
| A3 | Token de arranque (AMENDED 2026-12-16, D8) | `GET /api/activacion/token`, `POST /api/activacion/token`, `DELETE /api/activacion/token` | Solo ADMIN | — | Sí |
| N1 | Notificaciones (AMENDED 2026-12-16, D8) | `GET /api/notificaciones` | Los 4 | — | Sí |

«Los 4» = ADMIN, SUPERVISOR, USUARIO y LECTOR: filas con `roles: TODOS_LOS_ROLES` (`cat:58`, `cat:97`); la regla de acceso es `'autenticado'` (`cat:329`). ROOT nunca inicia sesión (`ses/dominio.js:30`, `NIVELES_LOGIN`). Solo ADMIN: `/api/usuarios` (`cat:289`) y `/api/respaldos/estado` (`con/respaldos/rutas.js:68`).

**AMENDED (dueño, 2026-12-16; S2; D8):** A1–A3 y N1 son pantallas nuevas respecto de la propuesta original, que dejaba la administración de la nube en el cliente web. **Están pendientes de diseño visual:** reutilizan los patrones de lista y detalle ya aprobados (`design/README.md`).

## Reglas comunes a todas las pantallas de datos

### Petición

- Solo `GET`. El grupo `consulta` no admite otro método (`ruta:126`); toda ruta de consulta exige credencial `sesion` (por ejemplo `con/proveedores/rutas.js:29`). **AMENDED (dueño, 2026-12-16; S2; D8):** esto rige las pantallas de consulta (V#). Las pantallas de administración A1–A3 agregan las escrituras de `CAV1` §5.3 (solo `ADMIN`, con `X-CSRF-Token`) y N1 lee `GET /api/notificaciones` (`NOT` §5.3); ninguna de esas rutas escribe datos del negocio.
- Cabeceras: `Authorization: Bearer <accessToken>` y `Cookie: dispositivo_token=…` (`seg/dispositivos.js:46`, `:148`; D1 en `design.md`). Nada de credenciales en la URL (`CAV1` §2).
- **Nunca llamar una ruta fuera del catálogo.** Una ruta o un método sin mapear recibe el 401 uniforme `{"mensaje":"Dispositivo no activado"}`, borra la cookie y suma al contador de la compuerta (`app:105-111`; `seg/dispositivos.js:17-19`). El móvil lo interpretaría como dispositivo revocado (S5). Por eso la lista de rutas del móvil debe salir de `cat` y de este documento, no de la web ni de la API local. **AMENDED (2026-12-16, D8):** además de `cat` y este documento, las pantallas A1–A3 y N1 usan las rutas de `CAV1` §5.3 y `NOT` §5.3, que la nube sí sirve.

### Listados paginados (`/paginado`)

| Parámetro | Tipo y límites | Fuente |
|---|---|---|
| `pagina` | entero ≥ 0; por defecto 0; un valor no entero o negativo se toma como 0 | `pag:10`, `pag:20-21` |
| `tamano` | entero 1..100; por defecto 50 (30 en `minutas/recientes`, `minutas/filtradas` y `entregas-epp/filtradas`); mayor que 100 se recorta a 100 | `pag:12-13`, `pag:16-17`; `cat:87`, `cat:201-204`, `cat:220` |
| `q` | texto; búsqueda libre sin distinguir mayúsculas sobre los campos `buscables` de cada recurso | `pag:10`; `con/*/repositorio.js` (`buscables`) |
| `orden` | nombre de campo de la lista blanca `orden` de cada fila del catálogo | `cat:33`; `lis:170` |
| `dir` | `asc` o `desc` (sin distinguir mayúsculas) | `lis:173-175` |
| filtros | solo las claves de la lista blanca `filtros` de cada fila; clave ≤ 64 caracteres y valor ≤ 500 | `cat:32`; `con/comun/esquemas.js:13` |

Respuesta: `{contenido: [...], pagina: entero, tamano: entero, total: entero, totalPaginas: entero}` (`con/comun/esquemas.js:20-26`), con `totalPaginas = ceil(total / tamano)` (`pag:61`).

Tipos de filtro (`cat:26`): `ID` y `NUMERO` (entero), `FECHA` (`AAAA-MM-DD` válido), `BOOLEANO` (`true`/`false`), `TEXTO_EXACTO`, `TEXTO_CONTIENE`, `LIBRE` (valor propio de la ruta, sin validación previa de tipo).

Errores 400 de listado (mensaje literal, `{"mensaje": ...}`):

| Mensaje | Causa | Fuente |
|---|---|---|
| `Campo de filtro desconocido: <campo>` | Filtro fuera de la lista blanca (salvo `devoluciones/paginado`, que los ignora: `estricto: false`, `cat:156`) | `lis:80` |
| `Campo de orden no permitido: <campo>` | `orden` fuera de la lista blanca | `lis:170` |
| `Dirección de orden no válida: <dir>` | `dir` distinto de `asc`/`desc` | `lis:175` |
| `Valor no numérico en <clave>: <valor>` | Filtro `ID`/`NUMERO` con texto | `lis:65` |
| `Valor booleano inválido en <clave>: <valor>` | Filtro `BOOLEANO` inválido | `lis:68` |
| `Formato de fecha inválido en <clave>: <valor>` | Filtro `FECHA` inválido | `lis:93` |
| `La fecha desde no puede ser posterior a la fecha hasta` | `fechaDesde` > `fechaHasta` | `lis:104` |
| `La búsqueda libre no está configurada para este recurso` | `q` en un recurso sin `buscables` | `lis:84` |
| `<campo>: <motivo>` | Fallo de validación Zod (por ejemplo `id` no numérico en `/:id`) | `ruta:149-153`; `con/comun/esquemas.js:10` |

Orden por defecto: `id` ascendente salvo que la fila diga otra cosa (`cat:86`); los listados de movimientos e historial ordenan por `fecha desc, id desc` (`cat:17-18`, `lis:166`).

### Estados de pantalla

| Estado | Qué muestra | Cuándo | Fuente |
|---|---|---|---|
| Cargando | Indicador de carga; sin datos viejos mezclados | Petición en curso | — (comportamiento del cliente) |
| Vacío | «No hay registros» con la antigüedad de la réplica | 200 con `contenido` vacío (o arreglo vacío) y cabeceras de frescura presentes | `con/comun/esquemas.js:21` |
| Sin datos en la nube | «La nube aún no recibió datos» | 200 sin `X-Replica-Seq` ni `X-Replica-Fecha` | `fre:10`, `fre:47-51` |
| Desactualizado | Datos con aviso «desactualizados» | `X-Replica-Fecha` más antigua que el umbral (`M9`; la nube expone `umbralObsoleto`, por defecto 24 h) | `fre:28-29`; `fre:80`, `fre:115`; `src/config/index.js:93` |
| Error | Según la tabla siguiente | Respuesta no 2xx | `err:19-26` |

Las cabeceras de frescura viajan en **toda** lectura de consulta correcta y se leen en la misma instantánea `REPEATABLE READ READ ONLY` que los datos (`fre:59-64`); no vienen en respuestas de error porque se fijan después de que la lectura termina bien (`fre:62-63`). Comprobado de punta a punta: `e2e:254`.

### Errores

Cuerpo: siempre `{"mensaje": "..."}`; 500 y 503 agregan `requestId` (`err:53-56`, `err:87`, `err:90`). El `codigo` interno del error (por ejemplo `CAMBIO_CLAVE_REQUERIDO`, `ROL_NO_PERMITIDO`) **no viaja en el cuerpo** (`err:53-56`; `src/nucleo/errores.js:233-239`): el móvil distingue por estado y `mensaje`.

| Estado | `mensaje` exacto | Acción del móvil | Fuente |
|---|---|---|---|
| 400 | Ver la tabla de listados, o `<campo>: <motivo>` | Mostrar el mensaje; no reintentar | `err:20`; `ruta:149-153` |
| 401 | `Dispositivo no activado` | S5 | `err:14`; `seg/dispositivos.js:187`; `app:105-111` |
| 401 | `No autorizado` | Un solo refresco compartido; si falla, S2 | `seg/sesiones.js:26`, `:47`; `seg/politica.js:24` |
| 403 | `Acceso denegado` | «Sin permiso»; ocultar la pantalla a ese rol | `err:15`; `seg/politica.js:29`; `e2e:262` |
| 403 | `Debe cambiar la clave temporal` (solo en el login) | S3 | `ses/dominio.js:17`, `:132` |
| 404 | `<Recurso> no encontrado/a` (ver cada pantalla) | «No encontrado» con el mensaje | `err:23` |
| 429 | `Demasiados intentos. Espere unos minutos` + cabecera `Retry-After` (segundos enteros) | Cuenta regresiva; nada se reenvía antes | `err:52`; `seg/limites.js:29`, `:130` |
| 503 | `Servicio en cuarentena` + `Retry-After` | Aviso de mantenimiento; sin reintentos en bucle | `app:82-86`; `seg/cuarentena.js:23` |
| 503 | `Servicio no disponible. Intente más tarde` + `requestId` | Aviso genérico con el `requestId` | `err:8`, `err:87` |
| 500 | `Error interno` + `requestId` | Mensaje genérico con el `requestId` | `err:7`, `err:90` |

Límite de la compuerta: 30 peticiones sin credencial de dispositivo válida por IP cada 15 min dan 429 (`seg/limites.js:48-51`).

### Dinero y cantidades

- **Dinero:** centavos enteros en toda salida de consulta (`con/compras/esquemas.js:9`, `con/inventario/esquemas.js:23`, `con/contratos/esquemas.js:10`); los agregados del inicio se suman en `BigInt` (`con/dashboard/rutas.js:5-6`, `:60-63`). Ejemplo real: `ultimoCosto: 125000` (`e2e:239-242`).
- **Cantidades** (`stock`, `stockMinimo`, `cantidad`, `cantidadTotal`, etc.): `número` de doble precisión, sin reescalar (`PROT` §2.7, línea 232; `src/plataforma/db/esquema/v1.js:15`). **Conflicto P13:** el spec `consulta` R5 de la nube pide «milli-unit convention» (`openspec/changes/nube-v1/specs/consulta/spec.md:117`), pero el código entrega `double precision` (`PROT` §6, P13, línea 322). El móvil muestra el número tal como llega, con decimales si los trae, y no infiere unidades.
- Porcentajes: `número` (`con/catalogos-prestaciones/esquemas.js:36`, `:47-48`).
- LECTOR recibe los mismos montos que los demás roles (paridad local; `M10`).

### Imágenes

`fotoUrl` y `firmaUrl` siempre llegan `null`: la nube no replica archivos en v1 (`con/comun/vistas.js:18`; `con/empleados/esquemas.js:4-5`; `con/inventario/esquemas.js:4-5`). El móvil muestra el marcador «sin imagen» y nunca llama a `/archivos/*` (`cat:316`).

---

## Pantallas de sesión

### S1. Activar este equipo

- **Propósito:** canjear el código de activación por la credencial de dispositivo.
- **Ruta:** `POST /api/activacion/dispositivo`, pública, sin CSRF (`act/rutas.js:51-62`; `ruta:62-66`).
- **Cuerpo:** `{codigo, etiqueta?}`; `etiqueta` es texto recortado de 1 a 100 caracteres (`act/esquemas.js:8`, `:21`). Contenido de `etiqueta`: `M16`.
- **Éxito:** 204 sin cuerpo, `Set-Cookie: dispositivo_token=…; HttpOnly; SameSite=Strict; Path=/` (+ `Secure` salvo `COOKIE_SEGURA=false`) con vida `DISPOSITIVO_TTL_DIAS` (por defecto 90) y `Cache-Control: no-store` (`act/rutas.js:56`, `:61`; `seg/dispositivos.js:63`; `src/config/index.js:96`; `e2e:194`). El móvil guarda el valor en el almacén seguro, cifrado con Android Keystore (D1).
- **Errores:** 401 `Codigo de activacion invalido o vencido` para todo motivo (`act/dominio.js:8`; `e2e:196`); 429 tras 5 fallos por IP o 50 globales en 15 min (`seg/limites.js:41-45`).
- **Navegación:** éxito → S2.

### S2. Iniciar sesión

- **Arranque:** `GET /api/auth/csrf` (credencial de dispositivo) → 200 `{csrfToken}` y cookie `csrf`; 401 `Dispositivo no activado` → S1 (`ses/rutas.js:127-134`; `e2e:190`).
- **Ruta:** `POST /api/auth/login`, credencial de dispositivo, **sin control CSRF** (`csrf: false`, `ses/rutas.js:81-85`).
- **Cuerpo:** `{username, password}`; `username` 1..100 caracteres; `password` ≥ 1 carácter y ≤ 72 bytes UTF-8 (`ses/esquemas.js:10-16`).
- **Éxito:** 200 `{accessToken: texto, accesoExpiraEn: instante, sesionExpiraEn: instante, csrfToken: texto, usuario: {id: entero, username: texto, nivel: "ADMIN"|"SUPERVISOR"|"USUARIO"|"LECTOR"}}` (`ses/esquemas.js:25-37`), `Set-Cookie` de `refresh_token` (`Path=/api/auth`, HttpOnly) y de `csrf` (legible, `Path=/`), `Cache-Control: no-store` (`ses/rutas.js:68-79`; `seg/sesiones.js:291`; `seg/csrf.js:100`). `usuario.id < 0` = administrador de la nube (`CAV1` §5.2).
- **Errores:** 400 `username: es obligatorio` y similares (`ses/esquemas.js:8-14`); 401 `Credenciales invalidas` (`ses/dominio.js:16`); 403 `Debe cambiar la clave temporal` → S3 (`ses/casos-de-uso.js:165`; `e2e:204`); 429 `Demasiados intentos. Espere unos minutos` tras 10 fallos seguidos desde el mismo dispositivo, 10 min (`ses/dominio.js:26-27`; `CAV1` §5.2: `Retry-After: 600`).
- **Duración:** acceso 10 min, sesión absoluta 24 h (`seg/sesiones.js:22-23`).
- **Navegación:** éxito → V1.

### S3. Crear clave (clave temporal)

- **Propósito:** el primer login con la clave de invitación solo permite cambiarla (D2).
- **Rutas:** `GET /api/auth/csrf` justo antes (token atado solo al dispositivo) y `POST /api/auth/cambiar-clave` con `Cookie: csrf=…` y `X-CSRF-Token` iguales (`ses/rutas.js:87-91`; `seg/csrf.js:110-119`; `e2e:205-206`).
- **Cuerpo:** `{username, claveActual, claveNueva}`; `claveNueva` ≤ 1000 caracteres en el esquema (`ses/esquemas.js:19-23`) y, en el dominio, al menos `PASSWORD_MIN` caracteres (por defecto 8), ≤ 72 bytes y distinta de la actual (`ses/dominio.js:100-101`; `src/config/index.js:89`).
- **Éxito:** 200 con la misma forma que S2; cierra las demás sesiones del usuario (`ses/casos-de-uso.js:180-185`).
- **Errores:** 400 `La clave debe tener al menos N caracteres`, 400 `La clave nueva debe ser distinta de la actual` (`ses/dominio.js:19`, `:101`); 401 `Credenciales invalidas`; 403 `Acceso denegado` si falta o no coincide el CSRF (`seg/csrf.js:35`); 429.
- **En la app (D7):** la pantalla se ofrece siempre en el móvil; no deriva al cliente web.

### S4. Cerrar sesión

- **Ruta:** `POST /api/auth/logout`, credencial de sesión, admite LECTOR, exige CSRF **atado a la sesión**: el `csrfToken` del login o del último refresco, que es el mismo valor de la cookie `csrf` (`ses/rutas.js:71`, `:108-115`; `seg/csrf.js:118`).
- **Éxito:** 204 y borra la cookie de refresco (`ses/rutas.js:113`).
- **Siempre:** el móvil borra token de acceso, CSRF, `refresh_token` y caché aunque falle; conserva `dispositivo_token` (`CAV1` §4).

### S5. Dispositivo revocado o vencido

- **Disparador:** cualquier 401 `Dispositivo no activado`, en cualquier pantalla; la respuesta trae la cookie borrada (`seg/dispositivos.js:70-71`, `:187`; `e2e:353-355`).
- **Acción:** borrar todo el estado local y la caché, y mostrar S1 sin datos.

### Renovación (sin pantalla)

- `POST /api/auth/refresh`, credencial de dispositivo + cookie `refresh_token`, **sin control CSRF** (`ses/rutas.js:93-106`). 200 con la forma de S2 y el par rotado; ante fallo borra la cookie de refresco y responde 401 `No autorizado` (`ses/rutas.js:101-104`). Un solo refresco compartido: reutilizar uno ya rotado revoca la sesión (`ses/casos-de-uso.js:193-200`).
- `GET /api/auth/yo` → `{usuario, sesionExpiraEn}` (`ses/esquemas.js:39`; `ses/rutas.js:117-125`) para releer el rol al reabrir la app.

---

## Pantallas de datos

### V1. Inicio

- **Propósito:** resumen de valor de inventario, compras del rango y contadores de alertas.
- **Rutas:** `GET /api/dashboard?desde&hasta` (`cat:283`; `con/dashboard/rutas.js:169-177`); además `GET /api/alertas/reposicion` y `GET /api/alertas/epp-vencimiento?dias` para el detalle de V9.
- **Parámetros:** `desde`, `hasta`: texto ≤ 30, comparado como texto ISO; vacío = sin límite (`con/dashboard/rutas.js:29-32`, `:49-54`).
- **Campos:** `valorInventario: centavos`, `productosSinCosto: entero`, `alertasReposicion: entero`, `alertasVencimientoEpp: entero` (ventana fija de 30 días), `totalProductos: entero`, `gastoFacturasRango: centavos`, `comprasRango: entero`, `valorPorCategoria: [{tipo: texto, cantidad: entero, valor: centavos}]` (`con/dashboard/rutas.js:26`, `:34-43`).
- **Estados:** comunes. Error propio: 500 si la suma supera el entero seguro (`con/dashboard/rutas.js:60-63`).
- **Banner de notificaciones (AMENDED, dueño 2026-12-16; D8):** si `GET /api/notificaciones` trae avisos con `leidoEn: null`, Inicio muestra el aviso no bloqueante y descartable de N1 (`specs/administracion` R4.5).
- **Navegación:** contador de reposición → V9; categoría → V3-V6; banner → N1.

### V2. Búsqueda

- **Ruta:** `GET /api/buscar?q` (`cat:284`; `con/busqueda/rutas.js:97-105`). `q` texto ≤ 200; vacío → `[]` (`con/busqueda/rutas.js:23`, `:46`).
- **Campos:** arreglo de `{recurso: texto, id: entero, etiqueta: texto?}` (`con/busqueda/rutas.js:25`). Coincidencia «contiene» sin tildes ni mayúsculas (`:27-31`). Valores de `recurso` y orden: `proyecto`, `proveedor`, `material`, `consumible`, `epp`, `herramienta`, `contrato`, `minuta`; contratos y minutas anulados no aparecen (`:51-89`). **No busca empleados ni entregas** (`M17`).
- **Sin paginación:** devuelve todas las coincidencias.
- **Navegación:** `proyecto` → V19; `proveedor` → V23; `material` → V4; `consumible` → V5; `epp` → V6; `herramienta` → V3; `contrato` → V11 (si entra en v1); `minuta` → V13 (si entra en v1).

### V3. Herramientas

- **Lista:** `GET /api/herramientas/paginado` (`cat:235-240`). Filtros: `marca` (TEXTO_EXACTO), `estado` (LIBRE: `asignadas`, `disponibles`, `danadas`, `perdidas`; otro valor → 400 `Estado de herramienta no válido: <estado>`) (`con/inventario/repositorio.js:65`, `:242`). Orden: `id`, `nombre`, `codigo`, `marca`, `cantidadTotal`, `ultimoCosto`, `stockMinimo`. `q` sobre nombre, código, marca y descripción (`con/inventario/repositorio.js:96`).
- **Detalle:** `GET /api/herramientas/:id` (`cat:241`); 404 `Herramienta no encontrada` (`con/inventario/repositorio.js:190`).
- **Campos:** `id: entero`, `nombre`, `marca`, `codigo`, `descripcion: texto?`, `fotoUrl: null`, `cantidadTotal`, `cantidadDanada`, `cantidadPerdida`, `cantidadAsignada`, `cantidadDisponible: número?`, `ultimoCosto: centavos?`, `stockMinimo: número?`, `costoPromedio: centavos?` (`con/inventario/esquemas.js:25-39`, `:96-100`; `e2e:239-242`).
- **Asignaciones de la herramienta:** `GET /api/herramientas/:id/asignaciones` (paginado; filtros `herramientaId`, `empleadoId` (ID), `fecha` (FECHA), `devuelta` (BOOLEANO); orden `id`, `fecha`, `devuelta`, `empleado.nombre`) (`cat:118-121`, `cat:242`). Elemento: `{id, lugar?, fecha?, devuelta: booleano?, fechaDevolucion?, empleado: Empleado?, herramienta?, cantidad: número?}` (`con/inventario/esquemas.js:105-116`).
- **Movimientos:** `GET /api/herramientas/:id/movimientos/paginado` (filtros `recursoId` (ID), `tipo` (TEXTO_EXACTO), `fechaDesde`, `fechaHasta` (FECHA); orden `id`, `fecha`, `tipo`, `cantidad`; por defecto `fecha desc, id desc`) (`cat:114-117`, `cat:131-132`, `cat:255`). Elemento: `{id, tipo?, cantidad: número?, fecha?, observacion?, herramienta?}` (`con/inventario/esquemas.js:78-86`).
- **Navegación:** fila → detalle; asignación → V10 (empleado).

### V4. Materiales · V5. Consumibles · V6. EPP

Misma estructura que V3 (lista `/paginado`, detalle `/:id`, movimientos `/:id/movimientos/paginado`), sin asignaciones por producto.

| | Materiales | Consumibles | EPP |
|---|---|---|---|
| Catálogo | `cat:243-246` | `cat:247-250` | `cat:251-254` |
| Filtros | `marca`, `unidad` (TEXTO_EXACTO) | `marca`, `unidad` | `marca` |
| Orden | `id`, `nombre`, `marca`, `stock`, `ultimoCosto`, `stockMinimo` | + `codigo` | + `fechaVencimiento` (sin `unidad`) |
| `q` | nombre, marca, descripción (`con/inventario/repositorio.js:111`) | código, nombre, marca, descripción (`:126`) | nombre, marca, descripción (`:138`) |
| 404 | `Material no encontrado` (`:196`) | `Consumible no encontrado` (`:202`) | `EPP no encontrado` (`:208`) |
| Campos | `id`, `nombre?`, `marca?`, `unidad?`, `stock: número?`, `ultimoCosto: centavos?`, `stockMinimo: número?`, `descripcion?`, `fotoUrl: null`, `costoPromedio: centavos?` (`con/inventario/esquemas.js:41-51`) | + `codigo?` (`:53-64`) | `id`, `nombre?`, `marca?`, `descripcion?`, `stock`, `ultimoCosto`, `stockMinimo`, `fechaVencimiento: fecha?`, `fotoUrl: null`, `costoPromedio` (`:66-76`) |
| Movimientos | `cat:256` | `cat:257` | `cat:258` |

### V7. Movimientos por tipo (propuesto: no)

`GET /api/movimientos-{herramientas,materiales,consumibles,epp}/paginado` con la lista blanca de movimientos (`cat:133-134`, `cat:255-258`). Sin `:id`: todos los movimientos del tipo.

### V8. Ajustes de stock (propuesto: no)

`GET /api/ajustes` (`cat:259`; `con/inventario/rutas.js:164`), **sin paginación**. Elemento: `{id, fecha?, observacion?, motivo?, lineas: [{id, tipoMovimiento?, tipoProducto?, productoId: número?, descripcion?, cantidad: número?, cantidadDisponible: número?}]}` (`con/inventario/esquemas.js:118-134`).

### V9. Alertas

- **Reposición:** `GET /api/alertas/reposicion` (`cat:260`), sin parámetros. Elemento: `{tipo: "MATERIAL"|"CONSUMIBLE"|"EPP"|"HERRAMIENTA", productoId: entero, nombre?, marca?, stock: número, stockMinimo: número?}`; en herramientas `stock` es la cantidad disponible (`con/inventario/esquemas.js:136-143`; `con/inventario/rutas.js:167-185`).
- **Vencimiento de EPP:** `GET /api/alertas/epp-vencimiento?dias` (`cat:261`); `dias` entero, vacío = 30 (`con/inventario/esquemas.js:10-19`). Elemento: `{tipo: "EPP"|"ENTREGA", id, nombre?, descripcion: null, fechaVencimiento?, diasRestantes: entero, empleadoNombre?}` (`con/inventario/esquemas.js:145-153`; `con/inventario/rutas.js:188-211`).
- **Navegación:** `EPP` → V6; `ENTREGA` → V14; otros tipos → V3-V5 por `productoId`.

### V10. Empleados

- **Lista:** `GET /api/empleados/paginado` (`cat:173-176`). Filtros: `cargo` (TEXTO_EXACTO), `contratados` (BOOLEANO). Orden: `id`, `codigo`, `nombre`, `documento`, `cargo`, `fechaIngreso`. `q` sobre código, nombre, documento, cargo y correo (`con/empleados/repositorio.js:26`).
- **Detalle:** `GET /api/empleados/:id`; 404 `Empleado no encontrado` (`con/empleados/rutas.js:16`).
- **Campos (Empleado):** `id: entero`, `codigo`, `nombre`, `documento`, `cargo`, `telefono`, `correo`, `direccion`, `fechaIngreso`, `hojaVida: texto?`, `fotoUrl: null`, `contratado: booleano?` (`con/comun/esquemas.js:52-55`).
- **Equipamiento:** `GET /api/empleados/:id/equipamiento` (`cat:177`) → `{empleado, entregasEpp: [...], entregasRopa: [...], asignacionesHerramientas: [...]}` (`con/empleados/esquemas.js:51-56`).
- **Navegación:** entrega → V14/V15; asignación → V3.

### V11. Contratos (propuesto: no)

- `GET /api/contratos/paginado` (`cat:178-181`): filtros `estado` (TEXTO_EXACTO), `empleadoId`, `tipoContratoId` (ID); orden `id`, `fechaInicio`, `fechaFin`, `estado`, `remuneracionMensual`, `empleado.nombre`; `q` sobre el nombre del empleado (`con/contratos/repositorio.js:25`). 404 `Contrato no encontrado` (`con/contratos/rutas.js:15`).
- Campos: `{id, fechaInicio?, fechaFin?, estado?, empleado?, tipoContrato?: {id, nombre?, descripcion?, activo?, codigo?, categoria?}, remuneracionMensual: centavos?, faseAprendizaje?}` (`con/contratos/esquemas.js:12-20`).
- `GET /api/contratos/:id/prestaciones` (`cat:182`) → `{calculadas: [{id, contratoId?, concepto?, tipo?, quienPaga?, base: centavos?, porcentaje: número?, valorMensual: centavos?, valorAnual: centavos?, obligatoria?, fechaCalculo?}], extras: [{id, contratoId?, concepto?, tipo?, valor: centavos?, fecha?, vigenciaDesde?, vigenciaHasta?, observacion?}], totalEmpleador: centavos?}` (`con/contratos/esquemas.js:24-36`).

### V12. Catálogos de prestaciones (propuesto: no)

`/api/tipos-contrato/paginado` (filtro `activo`; orden `id`, `nombre`), `/api/prestaciones/paginado` (filtros `tipo`, `obligatoria`, `activo`; orden `id`, `nombre`, `tipo`), `/api/prestaciones/tipo/:tipoContratoId`, `/api/matriz-prestaciones?tipoContratoId`, `/api/parametros-legales[/:id]` (`cat:183-196`). Campos en `con/catalogos-prestaciones/esquemas.js:22-50`; `smlmv`, `auxilioTransporte` y `valorBase` en centavos; `PrestacionSalida` omite las claves nulas (`:26-38`).

### V13. Minutas (propuesto: no)

- `GET /api/minutas/paginado` (`cat:206-211`): filtros `empleadoId`, `proyectoId` (ID), `fecha`, `fechaDesde`, `fechaHasta` (FECHA); orden `id`, `fecha`, `hora`, `empleado.nombre`; `q` sobre el nombre del empleado (`con/minutas/repositorio.js:30`).
- `GET /api/minutas/:id`: 404 `Minuta no encontrada` (`con/minutas/rutas.js:109`). Campos: `{id, hora?, fecha?, empleado?, proyecto?}` (`con/minutas/esquemas.js:30-32`).
- `GET /api/minutas/resumen-inasistencias?desde&hasta&empleadoId` (`cat:212-214`): `desde` y `hasta` obligatorios en `AAAA-MM-DD` (400 `El parámetro '<nombre>' es obligatorio`, `El parámetro '<nombre>' debe tener formato yyyy-MM-dd`, `El rango de fechas es inválido: 'hasta' no puede ser anterior a 'desde'`; `con/minutas/dominio.js:55-71`); 404 `Empleado no encontrado` (`con/minutas/rutas.js:38`). Elemento: `{empleadoId, empleadoNombre?, diasConMinuta: [texto], diasSinMinuta: [texto], totalConMinuta: entero, totalSinMinuta: entero}` (`con/minutas/esquemas.js:36-39`).

### V14. Entregas de EPP

- `GET /api/entregas-epp/paginado` (`cat:222-227`): filtros `empleadoId`, `eppId` (ID), `fecha`, `fechaDesde`, `fechaHasta` (FECHA); orden `id`, `fecha`, `fechaVencimiento`, `empleado.nombre`; `q` sobre empleado y observación (`con/entregas/repositorio.js:29`).
- `GET /api/entregas-epp/:id`: 404 `Entrega no encontrada` (`con/entregas/rutas.js:19`).
- Campos: `{id, fecha?, observacion?, fotoUrl: null, firmaUrl: null, fechaVencimiento?, empleado?, epp?: {id, nombre?, marca?, descripcion?, stock?, ultimoCosto?, stockMinimo?, fechaVencimiento?, fotoUrl}}` (`con/entregas/esquemas.js:20-28`).
- **Navegación:** empleado → V10; EPP → V6.

### V15. Entregas de ropa (propuesto: no)

`GET /api/entregas-ropa/paginado` (filtros `empleadoId`, `fecha`; orden `id`, `fecha`, `empleado.nombre`; `cat:229-231`) y `/:id`. Campos: `{id, fecha?, fotoUrl: null, firmaUrl: null, observacion?, empleado?}` (`con/entregas/esquemas.js:30-33`).

### V16. Asignaciones de herramientas

- `GET /api/asignaciones-herramientas/paginado` (`cat:264-265`) con la lista blanca de `cat:118-121` (ver V3); `q` sobre empleado y lugar (`con/asignaciones/repositorio.js:31`).
- `GET /api/asignaciones-herramientas/:id`: 404 `Asignación no encontrada` (`con/asignaciones/rutas.js:60`).
- Campos: `con/asignaciones/esquemas.js:28-31`.
- **Navegación:** empleado → V10; herramienta → V3.

### V17. Asignaciones de materiales y consumibles (propuesto: no)

`/api/asignaciones-materiales/paginado` (filtros `materialId`, `proyectoId` (ID), `fecha`; orden `id`, `fecha`, `proyecto.nombre`) y `/api/asignaciones-consumibles/paginado` (filtros `consumibleId`, `proyectoId`, `fecha`) (`cat:266-271`), más `/:id`. Campos: `con/asignaciones/esquemas.js:33-41`.

### V18. Histórico de asignaciones

- `GET /api/historial-asignaciones` (paginado, sin `/paginado` en la ruta; `cat:272-280`). Filtros: `tipo` (LIBRE: `HERRAMIENTA`, `MATERIAL`, `CONSUMIBLE`, `EPP`), `productoId` (ID, exige `tipo`), `empleadoId`, `proyectoId` (ID), `fechaDesde`, `fechaHasta` (LIBRE), `incluirAnuladas` (BOOLEANO). Orden: `fecha`, `tipo`, `producto.nombre`, `destinatario.nombre`; por defecto `fecha desc, id desc`. Errores propios: 400 `Tipo de historial no válido: <tipo>`, 400 `El filtro productoId requiere tipo` (`con/historial/dominio.js:41-48`).
- Campos: `{tipo, id, fecha?, cantidad: número?, producto?: {id, nombre?, codigo?}, destinatario?: {tipo: "EMPLEADO"|"PROYECTO", id, nombre?}, detalle?, estado: "ACTIVA"|"DEVUELTA"|"ENTREGADA"|"ANULADA", fechaDevolucion?, fechaVencimiento?, motivoAnulacion?}` (`con/historial/esquemas.js:7-19`).
- **Navegación:** destinatario `EMPLEADO` → V10, `PROYECTO` → V19; producto → V3-V6 según `tipo`.

### V19. Proyectos

- **Lista:** `GET /api/proyectos/paginado` (`cat:162-165`): filtros `estado`, `cliente` (TEXTO_EXACTO); orden `id`, `codigo`, `nombre`, `cliente`, `estado`, `fechaInicio`, `fechaFin`; `q` sobre código, nombre, cliente, ubicación y descripción (`con/proyectos/repositorio.js:15`).
- **Detalle:** `GET /api/proyectos/:id`; 404 `Proyecto no encontrado` (`con/proyectos/rutas.js:46`). Campos: `{id, codigo?, nombre?, cliente?, ubicacion?, descripcion?, fechaInicio?, fechaFin?, estado?}` (`con/comun/esquemas.js:58-61`).
- **Costos:** `GET /api/proyectos/:id/detalle?fechaDesde&fechaHasta` (`cat:166-168`); fechas `AAAA-MM-DD`; 400 `Formato de fecha inválido para <campo>: <valor>` y `La fecha desde no puede ser mayor que la fecha hasta`; 404 `Proyecto no encontrado` (`con/detalle-proyecto/rutas.js:57-85`). Campos: `proyecto`, `materiales: [{asignacionId, tipo: "MATERIAL"|"CONSUMIBLE", productoId?, nombre?, unidad?, cantidad: número?, precioUnitario: centavos?, subtotal: centavos?, precioEstimado: booleano, fecha?}]`, `empleados: [{empleadoId, nombre?, diasAsignados: entero, salarioMensual: centavos?, costoEstimado: centavos?}]`, `otrosGastos: [{id, fecha, categoria?, descripcion?, proveedor?, monto: centavos}]`, `totales: {materiales, manoDeObra, otrosGastos, total}` en centavos (`con/detalle-proyecto/rutas.js:23-55`).
- **Gastos:** `GET /api/proyectos/:id/gastos` (`cat:170`), sin anulados, `fecha desc, id desc`: `[{id, proyectoId, fecha, categoria?: {id, nombre}, descripcion?, proveedor?: {id, nombre?}, monto: centavos, creadoEn}]` (`con/gastos-proyecto/rutas.js:17-26`, `:36-55`). Catálogo de categorías: `GET /api/categorias-gasto` (`cat:169`).
- **Navegación:** material → V4/V5; empleado → V10; proveedor → V23.

### V20. Compras y cuentas por pagar

- **Lista:** `GET /api/compras/paginado` (`cat:142-148`). Filtros: `proveedorId` (ID), `fecha`, `fechaDesde`, `fechaHasta` (FECHA), `numeroFactura` (TEXTO_CONTIENE), `estadoPago` (LIBRE: `PAGADA`, `PENDIENTE`, `PARCIAL`; `con/compras/repositorio.js:26-28`), `conSaldo`, `facturada` (BOOLEANO). Orden: `id`, `fecha`, `numeroFactura`, `total`, `saldo`, `proveedor.nombre`. `q` sobre factura, observación y proveedor (`con/compras/repositorio.js:51`). «Cuentas por pagar» = la misma lista con `conSaldo=true`.
- **Detalle:** `GET /api/compras/:id`; 404 `Compra no encontrada` (`con/compras/rutas.js:45`).
- **Campos:** `{id, proveedor?: {id, nombre?, telefono?, correo?, direccion?}, numeroFactura?, fecha?, observacion?, lineas: [{id, tipo?, productoId: número?, producto?: {id, nombre?}, descripcion?, cantidad: número?, costoUnitario: centavos?, subtotal: centavos?}], total: centavos?, pagado: centavos, saldo: centavos, estadoPago: texto ("SIN_PRECIO"|"PAGADA"|"PENDIENTE"|"PARCIAL"), pagos: [{id, compraId, fecha?, monto: centavos, observacion?}], notasMigracion: [texto]}` (`con/compras/esquemas.js:12-42`; `con/compras/repositorio.js:113`).
- **Devoluciones de la compra:** `GET /api/compras/:id/devoluciones` (`cat:159`): `[{id, fecha?, observacion?, compraId?, lineas: [{id, tipo?, productoId?, descripcion?, cantidad: número?}]}]`; 404 `Compra no encontrada` (`con/devoluciones/rutas.js:18-24`, `:50-56`).
- **Navegación:** proveedor → V23; línea → V3-V6 por `tipo`/`productoId`.

### V21. Órdenes de compra (propuesto: no)

`GET /api/ordenes-compra/paginado` (filtros `proveedorId`, `fecha`; orden `id`, `fecha`, `total`, `proveedor.nombre`; `cat:149-151`) y `/:id` (404 `Orden de compra no encontrada`, `con/ordenes-compra/rutas.js:60`). Campos: `{id, fecha?, observacion?, proveedor?, total: centavos?, lineas: [{id, tipo?, productoId?, descripcion?, cantidad: número?, costoUnitario: centavos?, subtotal: centavos?}]}` (`con/ordenes-compra/rutas.js:19-29`).

### V22. Devoluciones a proveedor (propuesto: no)

`GET /api/devoluciones/paginado` (`cat:153-158`): filtros `compraId` (ID), `fechaDesde`, `fechaHasta` (FECHA); `tipo` y `recursoId` se aceptan y no filtran (`con/devoluciones/repositorio.js:27-28`); **sin orden configurable** (`orden: []`) y filtros desconocidos ignorados (`estricto: false`).

### V23. Proveedores

- `GET /api/proveedores/paginado` (`cat:141`): sin filtros; orden `id`, `nombre`; `q` sobre nombre, correo, teléfono y dirección (`con/proveedores/repositorio.js:13`).
- `GET /api/proveedores/:id`: 404 `Proveedor no encontrado` (`con/proveedores/rutas.js:44`).
- Campos: `{id: entero, nombre?, telefono?, correo?, direccion?}` (`con/proveedores/esquemas.js:10`; `e2e:235-238`).
- **Navegación:** «Compras de este proveedor» → V20 con `proveedorId`.

### V24. Usuarios (solo ADMIN; propuesto: no)

`GET /api/usuarios` (`cat:289`), sin paginación ni parámetros (se ignoran). Excluye ROOT. Campos: `{id, username, nombre?, nivel?, activo?, fechaCreacion?, ultimoAcceso?, fechaBloqueo?, motivoBloqueo?}`, sin hash de clave (`con/usuarios/rutas.js:18-47`). Otros roles: 403 `Acceso denegado` (`e2e:262`). La administración de usuarios de la nube (claves temporales) sigue en la web (`ses/rutas.js:136-144`) y fuera de la app (AMENDED, dueño 2026-12-16; S2; las demás pantallas de administración entran en A1–A3).

### V25. Estado de la réplica

- `GET /api/replica/estado` (`fre:95-117`), cualquier rol, LECTOR incluido (`fre:99`).
- Campos: `ultimoSeqAplicado: entero?`, `ultimaAplicacion: instante?`, `ultimoSeqConfirmado: entero?`, `pendientesAplicar: entero?`, `ultimoErrorAplicacion: {seq: entero, codigo: texto, mensaje: texto, fecha: instante}?`, `umbralObsoleto: entero` (horas, `STALE_UMBRAL_HORAS`, por defecto 24) (`fre:67-81`, `fre:108-116`; `src/config/index.js:93`). `ultimoSeqConfirmado` viene del libro porque la composición inyecta `confirmado` (`src/arranque/componer.js:173-183`).
- **Uso:** pantalla de detalle accesible desde el indicador de frescura de cualquier pantalla.

### V26. Estado de respaldos (solo ADMIN; propuesto: no)

`GET /api/respaldos/estado` (`con/respaldos/rutas.js:60-87`): `{ultimoRespaldo?, retenidos: [...], ultimoFallo?, vencido: booleano, umbralVencidoHoras: entero, seqAplicado?, desfaseSeq?}` (`:21-39`). Es dato de operación, no de inventario.

---

## Pantallas de administración y notificaciones (AMENDED, dueño 2026-12-16; S2; D8)

> **Pendiente de diseño visual:** A1, A2, A3 y N1 no están en el lienzo aprobado (`design/README.md`, D5) y reutilizan los patrones de lista, detalle, campos con contorno, botones y diálogo de confirmación ya aprobados. Todas se alcanzan desde **Más**.
> **Rol:** A1–A3 son **solo ADMIN**, igual que V24 y V26: se toman de `usuario.nivel` (`consulta` R2.2, R2.4) y los otros roles no ven la entrada en Más. N1 está disponible para los 4 roles.
> **Escrituras:** las de A1–A3 son las únicas escrituras de administración de la app (`CAV1` §5.3; regla 5 de `reglas.md`): siempre con `Cookie` de `dispositivo_token` y `csrf`, `X-CSRF-Token` igual al valor de `csrf` (`CAV1` §1) y confirmación explícita antes de anular, revocar o rotar. Contrato y requisitos: `specs/administracion` R1–R3.
> **Sin frescura de réplica:** A1–A3 y N1 no son lecturas de la réplica; no muestran antigüedad ni cabeceras `X-Replica-*` (`specs/administracion` R2.2).

### A1. Códigos de activación

- **Propósito:** emitir, listar y anular los códigos de activación pendientes (`CAV1` §5.3).
- **Listar:** `GET /api/codigos` → 200 `{codigos: [{id, etiquetaDispositivo, canal, creadoEn, expiraEn}]}`, **solo pendientes**; `codigo` no viene en la lista (`CAV1` §5.3).
- **Emitir:** `POST /api/codigos` con `{etiquetaDispositivo?}` y `X-CSRF-Token` → 201 `{id, codigo, expiraEn}`. `etiquetaDispositivo` es texto opcional que escribe el ADMIN; si lo deja vacío no se envía la clave (`CAV1` §5.3). **El `codigo` se muestra una sola vez en el resultado de la emisión** y no se guarda ni se registra (`CAV1` §2; `specs/administracion` R1.3, R1.6).
- **Anular:** `DELETE /api/codigos/:id` con `X-CSRF-Token` y confirmación explícita → 204; la lista se refresca.
- **Campos por fila:** `etiquetaDispositivo`, `canal`, `creadoEn`, `expiraEn`, tal como llegan.
- **Estados:** cargando; vacío «No hay códigos pendientes»; error según `specs/administracion` R1.7.
- **Errores propios:** 403 `No tiene permiso para emitir codigos de activacion` (único para códigos, para cualquier rol no ADMIN, `CAV1` §5.3); 409 con 20 códigos pendientes (`CAV1` §5.3); 404 y 400 con el mensaje de la nube.
- **Navegación:** Más → A1; emitir o anular refresca la lista.

### A2. Dispositivos

- **Propósito:** listar los dispositivos activados y revocarlos (`CAV1` §5.3).
- **Listar:** `GET /api/dispositivos` → 200 `{dispositivos: [{id, etiqueta, estado, creadoEn, ultimoUsoEn, expiraEn}]}` (`CAV1` §5.3). La `etiqueta` es el modelo del teléfono que envió la activación (`M16` resuelto: `Build.MODEL`).
- **Revocar:** `DELETE /api/dispositivos/:id` con `X-CSRF-Token` y confirmación explícita que nombra el `etiqueta` del dispositivo y avisa que es irreversible: cierra sus sesiones y no se puede reactivar (`CAV1` §5.3) → 204; la lista se refresca y no se ofrece reactivar.
- **Campos por fila:** `etiqueta`, `estado`, `creadoEn`, `ultimoUsoEn`, `expiraEn`, tal como llegan (`ultimoUsoEn` se actualiza en la nube como máximo una vez por hora, `CAV1` §5.3).
- **Estados:** cargando; vacío «No hay dispositivos»; error según `specs/administracion` R2.5.
- **Errores propios:** 403 `Acceso denegado` para roles no ADMIN (`CAV1` §5.3); 404 con el mensaje de la nube. Si el ADMIN revoca su propio dispositivo, la petición siguiente da 401 `Dispositivo no activado` → S5 (`specs/administracion` R2.6).
- **Navegación:** Más → A2; revocar → lista refrescada o S5 si fue el propio equipo.

### A3. Token de arranque

- **Propósito:** ver, rotar y revocar el token de arranque con el que el servidor local activa la instalación (`CAV1` §3, §5.3).
- **Ver:** `GET /api/activacion/token` → 200 `{token, expiraEn, emitidoEn}` con `Cache-Control: no-store`; no lo consume ni lo rota (`CAV1` §5.3). 404 `No hay un token de arranque pendiente` → estado «Sin token de arranque» con ese mensaje y la acción de emitir uno.
- **Rotar:** `POST /api/activacion/token` con `X-CSRF-Token` y confirmación explícita que advierte que el token anterior deja de servir de inmediato → 201 `{token, expiraEn, emitidoEn}` con `Cache-Control: no-store`. **El `token` se muestra una sola vez en esa respuesta** (lectura única hasta cerrar el resultado), no se guarda ni se registra; cerrada la vista, para volver a verlo se consulta `GET /api/activacion/token` (`specs/administracion` R3.3).
- **Revocar:** `DELETE /api/activacion/token` con `X-CSRF-Token` y confirmación explícita → 204; el token queda revocado sin reemplazo y la nube borra `bootstrap-token` y su sidecar (`CAV1` §5.3); 404 `No hay un token de arranque pendiente`.
- **Campos:** `token`, `expiraEn`, `emitidoEn`.
- **Estados:** cargando; «Sin token de arranque» (404); con token; error según `specs/administracion` R3.6.
- **Errores propios:** 403 `Acceso denegado` para cualquier rol no ADMIN, incluido SUPERVISOR, USUARIO y LECTOR (`CAV1` §5.3); 404 `No hay un token de arranque pendiente`.
- **Fuera de la app:** la activación de la instalación (`POST /api/activacion/instalacion`, `DELETE /api/instalacion`) sigue en el portal local (`api-inventario`; `CAV1` §3; `specs/administracion` R3.7).
- **Navegación:** Más → A3.

### N1. Notificaciones

- **Propósito:** leer en primer plano los avisos que la nube registra (divergencia N5, fallo de respaldo, lote rechazado) (`NOT` §3, §5.3).
- **Ruta:** `GET /api/notificaciones?pagina&tamano`, sesión de **cualquier rol**, **sin CSRF** (es lectura) (`NOT` §5.3).
- **Paginado (`NOT` §5.3):** `pagina` entero ≥ 0 (por defecto 0), `tamano` 1..100 (por defecto 50); un valor no válido cae al valor por defecto. Orden `ocurridoEn` descendente y, en empate, `id` descendente.
- **Respuesta 200:** `{avisos: [...], paginado: {pagina, tamano, total, totalPaginas}}`. Ojo: el sobre es `avisos` + `paginado`, no `{contenido, pagina, tamano, ...}` como en los listados de consulta (`NOT` §5.3).
- **Campos del aviso:** `id` (uuid), `tipo` (`divergencia`, `respaldo-fallo`, `lote-rechazado`), `motivo`, `mensaje`, `detalle` (objeto JSON; se muestra como texto en el detalle, sin interpretarlo), `ocurridoEn` (instante), `leidoEn` (`null` o instante) (`NOT` §5.1, §5.3).
- **Comportamiento de `leidoEn`:** la nube marca como leídos los avisos entregados en la misma operación que arma la página y la respuesta refleja el valor previo; la **primera** lectura de un aviso lo devuelve con `leidoEn: null` y las **siguientes** con la fecha de esa primera lectura (`NOT` §5.3). La app muestra «nuevo» cuando `leidoEn` es `null` y leído cuando trae fecha; no hay ruta para marcar leído.
- **Aviso no bloqueante en Inicio:** tras el login, si la primera página trae avisos con `leidoEn: null`, Inicio muestra un banner descartable con el `mensaje` del aviso más reciente y un acceso a N1; no bloquea el login ni la consulta, y un fallo de notificaciones no deja Inicio sin funcionar (`NOT` §6; `specs/administracion` R4.5).
- **Lista en Más:** N1 muestra `mensaje`, `motivo`, `ocurridoEn` y el indicador nuevo/leído; «cargar más» mientras `pagina` < `totalPaginas - 1`; vacío «No hay notificaciones» cuando `total` es 0.
- **Primer plano:** solo con la app abierta (al completarse el login, al abrir N1 o al deslizar para actualizar); sin trabajo en segundo plano ni notificaciones del sistema (MIUI; `consulta` R6b; `NOT` §5).
- **Errores:** 401 `Dispositivo no activado` → S5; 401 `No autorizado` → un refresco compartido y, si falla, S2; 500 y 503 con `requestId` (`NOT` §5.3; `activacion-y-sesion` R4, R6, R7).
- **Navegación:** Más → N1; banner de Inicio → N1.

---

## Rutas excluidas del móvil

| Ruta | ¿La sirve la nube? | Motivo | Fuente |
|---|---|---|---|
| `/api/auditoria`, `/fechas`, `/cambios`, `/verificar` | **No.** Están en `EXCLUIDAS`; una llamada recibe el 401 uniforme | Decisión del dueño (2026-12-09): la auditoría es un log y no se replica (D3) | `cat:303-308`; `PROT` §2.7, línea 227 |
| `/api/auditoria/exportar` | No | Descarga fuera del catálogo | `cat:314` |
| `/api/reportes/inventario.pdf`, `facturas.pdf`, `valor-inventario.pdf`, `alertas-reposicion.pdf` | No | Los PDF se generan en el cliente web a partir de JSON | `cat:295-302`; `CAV1` §5.5 |
| `/api/backup`, `/api/instalacion/estado`, `/api/sistema/estado` | No | Rutas locales de operación | `cat:311-313` |
| `/api/cambios/suscripcion` (SSE) | No | Notificaciones de la API local | `cat:315` |
| `/archivos/:nombre` | No | Archivos no replicados en v1 | `cat:316` |
| `/api/auth/me` | No; la nube usa `GET /api/auth/yo` | Lo cubre el módulo `sesion` | `cat:309`; `ses/rutas.js:117` |
| ~~`/api/codigos`, `/api/dispositivos`, `/api/instalacion` (DELETE), `/api/usuarios/:id/clave-temporal`, `/api/alertas`, `/api/alertas/:id/vista`~~ | Sí | ~~Administración de la nube: sigue en la web (proposal, «Fuera de alcance»)~~ **AMENDED (dueño, 2026-12-16; S2; D8):** `/api/codigos` y `/api/dispositivos` **sí entran** en la app, solo ADMIN (A1 y A2; `specs/administracion` R1–R2). Siguen fuera de la app: `/api/instalacion` (DELETE; portal local, `CAV1` §3), `/api/usuarios/:id/clave-temporal` (claves temporales), `/api/alertas` y `/api/alertas/:id/vista` (alertas) | `act/rutas.js:66-97`; `ses/rutas.js:136-160` |
| `/api/sincronizacion/*` | Sí, con credencial de instalación | No es de un dispositivo de consulta | `src/modulos/sincronizacion/rutas.js:30` |

`GET /api/notificaciones` tampoco está en `cat`: no es dato replicado (`operacion.notificaciones`, `NOT` §5) y la app la usa en N1 (`NOT` §5.3).

**Hallazgo sobre auditoría:** el encargo partía de que la nube todavía sirve `/api/auditoria*`. El código actual no las sirve (`cat:288`, `cat:303-308`; `src/modulos/consulta/index.js:13`), y el protocolo lo confirma (`PROT` línea 227). Lo que queda en la nube es texto del spec sin enmendar: `consulta` R3 y su escenario aún nombran `/api/auditoria*` (`openspec/changes/nube-v1/specs/consulta/spec.md:80`, `:91`), aunque la nota de `:30` los da por superados. Se informa como D-8 en `design.md`.

### Reportes PDF

La nube no sirve PDF. El cliente web arma los cuatro reportes con rutas JSON que el usuario ya puede leer (`CAV1` §5.5):

| Reporte | Rutas JSON | ¿El móvil lo ofrece en v1? (propuesto) |
|---|---|---|
| Inventario | `/api/herramientas`, `/api/materiales`, `/api/consumibles`, `/api/epp` (listas completas, `cat:234`, `:243`, `:247`, `:251`) | No como reporte; los datos se ven en V3-V6 |
| Facturas | `/api/compras` | No; los datos se ven en V20. La lista completa `/api/compras` **no acepta** `desde`/`hasta` (`entrada: {}`, `con/compras/rutas.js:30`), al contrario de lo que dice `CAV1` §5.5: el rango solo existe en `/api/compras/paginado` con `fechaDesde`/`fechaHasta` (D-5) |
| Valor de inventario | Las mismas cuatro rutas; existencias × costo en centavos | No; el total ya llega en V1 (`valorInventario`, `valorPorCategoria`) |
| Alertas de reposición | `/api/alertas/reposicion` | No como reporte; se ve en V9 |

Generar o compartir PDF desde el móvil queda fuera de v1 (`M18`).
