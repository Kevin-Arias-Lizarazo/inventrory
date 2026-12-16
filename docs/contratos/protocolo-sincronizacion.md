# Protocolo de sincronización api-inventario → nube-inventario

> Estado: **lado de la nube implementado; contrato del emisor en borrador** (change `nube-v1`, tarea 10.5). La recepción (`src/modulos/sincronizacion/`), el aplicador (`src/modulos/sincronizacion/aplicador/`) y las 45 tablas replicadas están construidos y probados (oleadas L4, L14, L15, L37). Incorpora las decisiones del dueño del 2026-12-09 (qué viaja, P9, clientes nativos y captura del emisor) y las del 2026-12-15 (P1, P5, P11, P13, P14, P15 y P17 aprobados; P16 pendiente; N5 rediseñado en pausa y aviso; N16 abierto; ver sección 6 y [`notificaciones.md`](notificaciones.md)).
> Autoridad: `openspec/changes/nube-v1/specs/` (sincronizacion, cadena-hashes, activacion-dispositivos), `design.md`, `tasks.md` y el código de `src/`. Si este documento contradice una de esas fuentes, manda la fuente; las contradicciones conocidas están en la sección 6.
> Convención de citas: `SYNC Rn` = spec `sincronizacion`; `CAD Rn` = spec `cadena-hashes`; `ACT Rn` = spec `activacion-dispositivos`; rutas de archivo = código de `nube-inventario`.

## Propósito y roles

- **Propósito:** que una instalación local de `api-inventario` envíe su historial de cambios a la nube, que lo guarda en un libro encadenado por hashes y lo replica en una base de solo lectura.
- **Emisor (local, `api-inventario`):** produce eventos encadenados, los empaqueta en lotes, los envía y reintenta hasta que la nube los confirma. Todo lo que este documento pide al emisor se implementa en un change posterior de `api-inventario`.
- **Receptor (nube, `nube-inventario`):** autentica la instalación, verifica secuencia y hashes, registra el lote completo o nada, y nunca revalida reglas de negocio (SYNC R4.6).

---

## 1. Credenciales

### 1.1 Activación de la instalación

| Regla | Fuente |
|---|---|
| En su primer arranque, mientras no haya una instalación activa, la nube genera un **token de arranque** de un solo uso, lo escribe en `<DATA_DIR>/bootstrap-token` (0600; en Docker `/data/bootstrap-token`) con su vencimiento en `<DATA_DIR>/bootstrap-token.json` (0600) y lo imprime una vez por la consola (salida estándar), nunca en el registro JSON. El operador se lo entrega al emisor fuera de banda. | ACT R1.1, R14; `docs/operacion-seguridad.md` §1 |
| Si la nube se reinicia sin estar activada, emite un token nuevo y el anterior deja de servir. | ACT R1.4 |
| El emisor activa con `POST /api/activacion/instalacion` (ruta pública, sin credencial) y el cuerpo `{"token": "<token de arranque>", "etiqueta": "<1 a 100 caracteres>", "identificador": "<id de la máquina>"}` (P10 resuelto; `identificador` desde la unidad D5). | ACT R2.1, R2.2; `src/modulos/activacion-dispositivos/esquemas.js` (`EntradaActivarInstalacion`) |
| Si la activación tiene éxito, la respuesta `201 {"instalacionId": "<uuid>", "credencial": "<valor>"}`, con `Cache-Control: no-store`, trae la **credencial de instalación** (opaca, 256 bits) **una sola vez**. La nube guarda solo su SHA-256, así que no puede volver a entregarla. | ACT R2.2, R2.3; `docs/contrato-acceso-v1.md` §5.1 |
| Solo puede haber una instalación activa por nube en v1. Un segundo intento responde `409 {"mensaje":"La instalacion ya esta activada"}`. | ACT R2.4 |
| Token ausente, mal formado, incorrecto, vencido, revocado o ya consumido: `401 {"mensaje":"Token de arranque invalido"}`, con el mismo cuerpo para cualquier causa. Un token vencido no consume el archivo ni filtra si existe o venció. | ACT R2.6; S3 `odd/tasks/portal-conectar-nube.md` |
| **Vencimiento:** el token dura `TOKEN_ARRANQUE_TTL_DIAS` días (365 por defecto, rango 365 a 3650; mínimo un año por decisión del dueño S3). El vencimiento se persiste junto al token para sobrevivir a un reinicio. | S3 `odd/tasks/portal-conectar-nube.md`; `src/config/index.js`; `src/modulos/activacion-dispositivos/token-arranque.js` |
| **Rutas del ADMIN (S4/N7):** `GET /api/activacion/token` devuelve `200 {"token","expiraEn","emitidoEn"}` con `Cache-Control: no-store` mientras el token esté pendiente y vigente, o `404 {"mensaje":"No hay un token de arranque pendiente"}`; `POST /api/activacion/token` revoca el anterior y emite uno nuevo (`201`, misma forma; es la ruta de emisión, no la respuesta de activación); `DELETE /api/activacion/token` revoca sin reemplazo (`204`; `404` si no hay ninguno). Otro rol recibe `403 {"mensaje":"Acceso denegado"}`. `GET` no audita; `POST` y `DELETE` auditan `arranque.token-emitido` / `arranque.token-revocado` en la misma transacción, sin el secreto. Los secretos nunca viajan en la respuesta de activación (L16). | S4/N7 `odd/tasks/portal-conectar-nube.md`; `docs/operacion-seguridad.md` §1.4 |
| **Identificador de la máquina** (decisión del dueño, oleadas L42-L43; unidad D5, reemplaza el bloqueo con aprobación de D4). `identificador` es obligatorio: un id que el servidor local genera para su máquina y guarda **fuera de su base** (no viaja en sus respaldos), de 8 a 128 caracteres `[A-Za-z0-9._-]`. Uno ausente o mal formado responde 400 `identificador: debe tener de 8 a 128 caracteres: letras, dígitos, punto, guion o guion bajo` sin repetir el valor. La nube lo guarda en `seguridad.instalaciones.identificador`. | ACT R3.7 (AMENDED oleadas L42-L43); migración `0006_identificador_instalacion` |
| **Misma máquina.** Con una instalación ya registrada (activa o revocada), el token de arranque y el **mismo** `identificador` reactivan **la misma instalación**: 201 con el mismo `instalacionId` y una credencial nueva (la anterior deja de servir). La cadena, el cursor y el libro no cambian: el emisor continúa desde `ultimoSeqConfirmado`. Una instalación registrada antes de la migración 0006 no tiene identificador y adopta el de su siguiente activación. | ACT R3.7 (AMENDED oleadas L42-L43) |
| **Otra máquina.** Con el token de arranque y **otro** `identificador`: `409 {"mensaje":"Cambio de instalación no habilitado"}`; no se entrega credencial ni se escribe nada, cuenta para el límite de la ruta y queda un evento de fallo agregado (`instalacion.cambio-rechazado`). La primera instalación de la nube no tiene restricción. | ACT R3.7 (AMENDED oleadas L42-L43) |
| **Cambio de máquina.** El operador ejecuta `habilitar-cambio-instalacion <identificador-antiguo> <identificador-nuevo>`, que imprime una vez un token de cambio (un solo uso, 60 min; cada ejecución invalida el anterior). La máquina nueva activa con `{"token": "<token de cambio>", "etiqueta": "...", "identificador": "<identificador-nuevo>"}` y recibe 201 con el **mismo** `instalacionId`, aunque la instalación siga activa; la credencial de la máquina antigua deja de servir. Se conservan la cadena, el cursor, el libro, la réplica, las claves de la nube de los usuarios, los dispositivos y las sesiones. Un token de cambio usado, vencido, reemplazado o con otro `identificador` recibe la misma respuesta que un token desconocido (409 `La instalacion ya esta activada` con la instalación activa, 401 `Token de arranque invalido` sin ella). | ACT R3.7 (AMENDED oleadas L42-L43); `docs/operacion-seguridad.md` §2.7 |
| **Sin retroceso** (L43 (6)). La máquina nueva sigue la cadena desde la cabeza de la nube. Si su cadena no coincide (por ejemplo, se restauró un respaldo anterior al último lote confirmado), la recepción responde 409 con `esperado` (§2.5) y no guarda nada: la nube nunca vuelve atrás. Por eso el orden correcto es restaurar en la máquina nueva un respaldo con los últimos datos (de la nube o de la máquina antigua) antes de activarla. | SYNC R4.3, R4.4, R5.1 |

### 1.2 Uso de la credencial

| Regla | Fuente |
|---|---|
| Toda petición de sincronización lleva `Authorization: Bearer <credencial de instalación>`. | SYNC R2.1 |
| El valor debe cumplir `^Bearer ([!-~]+)$` (un solo espacio, ASCII imprimible) y medir como máximo 512 caracteres; si no, se trata como credencial ausente. | `src/plataforma/seguridad/dispositivos.js` (`BEARER`, `LARGO_MAXIMO_CREDENCIAL`) |
| La credencial nunca va en la URL ni en la query string. La nube ignora las cookies en estas rutas. | ACT R3.1, R12.2; design «Device auth» |
| La nube identifica la instalación solo por la credencial; el emisor no puede nombrar otra instalación. | SYNC R2.2 |
| Si la credencial falta, está mal formada, no se conoce o fue revocada, la respuesta es `401 {"mensaje":"Credencial de instalacion invalida"}` (sin tildes; el spec se enmendó al texto del código, P2 resuelto) y no se guarda nada. | SYNC R2.3; ACT R3.4, R6.4; `dispositivos.js` (`MENSAJE_INSTALACION_INVALIDA`) |
| Una credencial de dispositivo o una sesión de usuario no sirven en estas rutas: responden 401. | SYNC R2.4; ACT R6.3 |

### 1.3 Revocación y rotación

| Regla | Fuente |
|---|---|
| La revocación tiene efecto en la petición siguiente, sin caché (valor por defecto 0). | ACT R3.3; SYNC R8.2 |
| Una credencial revocada no se puede reactivar. Para volver a activar, el operador reinicia la nube, que emite un token de arranque nuevo. La reactivación desde la misma máquina (mismo `identificador`, también después de una purga) conserva el mismo `instalacionId` con una credencial nueva; desde otra máquina hace falta `habilitar-cambio-instalacion` (§1.1). | ACT R3.4, R3.7 |
| Revocar no borra los datos replicados ni el libro. | ACT R3.5 |
| No hay una ruta de rotación: v1 va sin rotación de credencial (P11 aprobado; Decisión del dueño (2026-12-15)); la vía es revocar y volver a activar. `design.md` menciona un «rotation endpoint» que ningún spec define. | design «Device auth»; P11 |

### 1.4 Límites (429)

| Regla | Fuente |
|---|---|
| Activación: por IP, 5 fallos cada 15 min; global, 50 fallos cada 15 min. Al superarlo, la respuesta es `429 {"mensaje":"Demasiados intentos. Espere unos minutos"}` con cabecera `Retry-After` en segundos enteros. Un token válido enviado durante el bloqueo también falla y no se consume. | ACT R8.1, R8.3; `src/plataforma/seguridad/limites.js` (`POLITICA_ACTIVACION_INSTALACION`) |
| Rutas de sincronización sin credencial válida: 30 fallos por IP cada 15 min, y después 429 con `Retry-After`. Solo cuentan los fallos; una credencial válida nunca queda bloqueada por esta cuenta. | ACT R8.6; `limites.js` (`POLITICA_COMPUERTA_INSTALACION`); `dispositivos.js` |
| Límite por instalación: toda petición de una instalación autenticada a `POST /api/sincronizacion/lotes` o `GET /api/sincronizacion/estado` cuenta; más de 600 en 60 segundos responde `429 {"mensaje":"Demasiadas solicitudes. Intente más tarde"}` con `Retry-After`. El umbral queda en 600 peticiones por minuto (P15 aprobado; Decisión del dueño (2026-12-15)) y pasa a variable de entorno en la nube. Este 429 se evalúa después del tamaño y de la forma del sobre. | SYNC R2.5 (AMENDED L5, L14); `src/modulos/sincronizacion/modulo.js` (`POLITICA_SINCRONIZACION_INSTALACION`); P15 |
| Los dos textos de 429 conviven (P3 resuelto): `Demasiados intentos. Espere unos minutos` para la compuerta de credenciales y `Demasiadas solicitudes. Intente más tarde` para el límite por instalación. | SYNC R2.5 AMENDED |
| El emisor debe respetar `Retry-After` antes de reintentar. La cabecera está expuesta en CORS. | `src/plataforma/http/app.js` (`exposedHeaders`); `errores.js` |

---

## 2. Sincronización

### 2.1 Rutas

| Método y ruta | Uso | Fuente |
|---|---|---|
| `POST /api/sincronizacion/lotes` | Enviar un lote. | SYNC R1.1 |
| `GET /api/sincronizacion/estado` | Consultar el estado de sincronización de la instalación que llama. | SYNC R1.2 |

Son las únicas rutas que aceptan datos de una instalación (SYNC R1.3). Las rutas `/api/sync/...` de `design.md` quedaron reemplazadas (tasks.md, «Spec/design conflicts»).

### 2.2 Sobre del lote

```json
{
  "schemaVersion": 1,
  "eventos": [
    {
      "seq": 1,
      "hashPrevio": "0000000000000000000000000000000000000000000000000000000000000000",
      "hash": "<64 hex en minúsculas>",
      "cambios": [
        { "tabla": "proveedores", "op": "upsert", "clave": { "id": 3 }, "fila": { "id": 3, "nombre": "..." } },
        { "tabla": "herramientas", "op": "borrar", "clave": { "id": 9 } }
      ]
    }
  ]
}
```

Forma de cada cambio, implementada (oleadas L4; P1): `{tabla, op, clave, fila}`.

- `tabla`: nombre de una de las 45 tablas replicadas (§2.7).
- `op`: `"upsert"` o `"borrar"`.
- `clave`: objeto con **solo** la columna de clave primaria de la tabla, por su nombre SQL.
- `fila`: solo en `upsert`, obligatoria; prohibida en `borrar`. Lleva columnas por su nombre SQL (por ejemplo `nivel_acceso`), con la clave primaria igual a la de `clave`. Faltar una columna obligatoria sin valor por defecto, nombrar una columna desconocida o mandar un tipo distinto da 400. Los enteros van como enteros seguros, los `real` como números finitos, los booleanos como `true`/`false` y las fechas como texto.
- Claves extra dentro de un evento o de un cambio se conservan y quedan cubiertas por el hash.

| Campo | Tipo y regla | Fuente |
|---|---|---|
| `schemaVersion` | Entero ≥ 1, obligatorio. Es la versión que usan todos los eventos del lote. | SYNC R3.1 |
| `eventos` | Arreglo obligatorio, de 1 a N elementos, en orden ascendente de `seq`. | SYNC R3.1 |
| `eventos[].seq` | Entero ≥ 1. | SYNC R3.2 |
| `eventos[].hashPrevio` / `hash` | Cadenas de 64 caracteres hex en minúsculas. | SYNC R3.2; CAD R5.4 |
| `eventos[].cambios` | Lista obligatoria de cambios por fila, con la forma descrita arriba. | SYNC R3.2; `src/modulos/sincronizacion/esquemas.js` (`validarCambios`) |
| `password_hash` | Prohibida en **cualquier** lugar de un evento, a cualquier profundidad: 400 y no se guarda nada. | ACT R11.B.1; SYNC R4.7 AMENDED |
| Claves desconocidas | En el sobre, la nube puede descartarlas. Dentro de un evento se conservan, porque el hash se verifica sobre exactamente lo recibido. | SYNC R3.3 |

**Límites** (configurables; SYNC R3.4, `src/config/index.js`):

| Variable | Valor por defecto | Rango |
|---|---|---|
| `SYNC_MAX_BYTES` | 5 242 880 bytes (5 MB) | 1024 a 52 428 800 |
| `SYNC_MAX_EVENTOS` | 500 eventos por lote | 1 a 5000 |

El emisor debe partir su trabajo en lotes que respeten esos límites. La nube no exige recibir todo el pendiente en un solo lote (SYNC R3.5).

Decisión del dueño (2026-12-15), P15 aprobado: 5 MB y 500 eventos son los valores de v1, y el límite de 600 peticiones por minuto por instalación (§1.4) pasa a variable de entorno en la nube.

### 2.3 Encadenado de hashes

| Regla | Fuente |
|---|---|
| `hash = sha256(canonico(registroSinHash, 'jcs-rfc8785') + hashPrevio)`. El texto canónico se concatena con el hash previo de 64 caracteres, sin separador. `registroSinHash` es el evento completo sin `hash` y con `hashPrevio`. El resultado son 64 caracteres hex en minúsculas. | CAD R5.1, R5.2, R5.5; `src/nucleo/cadena.js` |
| La cadena de sincronización usa siempre `MODO_JCS = 'jcs-rfc8785'`. El modo `'auditoria-legado'` sirve solo para la cadena `auditoria` existente y nunca para una cadena nueva. | CAD R2.4, R4.3 |
| JSON canónico RFC 8785: claves ordenadas por unidades UTF-16 (`"10"` va antes de `"9"`), sin espacios, números según ECMAScript, y `-0` se escribe `0`. | CAD R3.1, R3.2; `src/nucleo/jcs.js` |
| El modo JCS es estricto: rechaza `undefined`, `NaN`, `±Infinity`, `bigint`, surrogates sueltos, `Date`, objetos que no sean planos y enteros fuera del rango seguro. El emisor debe enviar el dinero en centavos enteros y las fechas como texto ISO. | CAD R3.3, R3.5; design «Canonical JSON» |
| `null` y una propiedad ausente producen textos canónicos distintos. | CAD R3.4 |
| Génesis: el primer evento de cada instalación tiene `seq = 1` y `hashPrevio = HASH_GENESIS` (64 ceros). | CAD §2; SYNC R4.4, R4.5 |
| Contigüidad: el `seq` de cada evento es el anterior + 1, y su `hashPrevio` es el `hash` del evento anterior. Entre lotes, el primer `seq` es el último aceptado + 1. | SYNC R4.4, R4.5; CAD R7.7 |

### 2.4 Aceptación, idempotencia y reintentos

- La nube acepta el lote completo o nada (SYNC R4). La única escritura es **un documento del libro por lote aceptado** (Mongo corre sin transacciones de varios documentos): `{instalacionId, seq: último seq, hashPrevio: hashPrevio del primer evento nuevo, hash: hash del último, schemaVersion, canonico: arreglo JCS de los eventos nuevos tal como llegaron, recibidoEn}` (oleadas L4).
- Orden de verificación implementado (SYNC R4.7 AMENDED, oleadas L14): compuerta de credencial (401) → tamaño (413) → JSON y forma del sobre (400) → límite por instalación (429) → cantidad de eventos (400) → `schemaVersion` (400) → exclusión por instalación → contigüidad (409) → bifurcación y hashes (409 o 400) → forma de las filas, incluido `password_hash` (400) → escritura en el libro → 200. El primer fallo decide la respuesta.
- **Una sola instancia.** La exclusión por instalación es un mutex dentro del proceso. v1 supone un solo proceso de la nube por libro; con dos, solo los protegerían el índice único `{instalacionId, seq}` del libro y la guarda del cursor del aplicador.
- El 200 llega cuando el lote ya está durable en el libro. No espera a que se aplique en Postgres (SYNC R5.3, R6.1; design D6).
- Si se pierde el 200, reenviar el mismo lote devuelve 200 con `duplicado: true` y no cambia nada (SYNC S3).
- Si el reenvío se solapa con lo ya aceptado, la parte repetida es idéntica y además trae eventos nuevos, solo se agregan los nuevos (SYNC S4; implementado, P6 resuelto).
- Ante un 409, el emisor retoma desde `esperado.seq` y encadena con `esperado.hashPrevio` (SYNC R5.1, S5). El 409 no incluye contenido de filas (SYNC R5.2).
- **409 que no converge (N5 resuelto, Decisión del dueño (2026-12-15)):** si el `hash` local de `esperado.seq - 1` no coincide con `esperado.hashPrevio`, o si `esperado.seq` es mayor que el último `seq` local + 1, el emisor **no reintenta a ciegas**: se pausa para esa divergencia («se deja de actualizar») y avisa a la nube; el inventario local **nunca se detiene** («no debe detenerse, el inventario local nunca se para»). Ver [`notificaciones.md`](notificaciones.md).
- La nube no revalida stock, precios, unicidad ni permisos. Registra lo que la instalación reporta (SYNC R4.6, S11).

### 2.5 Respuestas de `POST /api/sincronizacion/lotes`

| Situación | Estado | Cuerpo | Fuente |
|---|---|---|---|
| Aceptado, con eventos nuevos | 200 | `{"aceptadoHasta": <seq>, "hash": "<hash del último evento>", "duplicado": false}` | SYNC R5 |
| Reenvío idéntico de un lote ya aceptado | 200 | `{"aceptadoHasta": <seq>, "hash": "<hash>", "duplicado": true}` | SYNC R5, S3 |
| Solape idéntico con cola nueva | 200 | `aceptadoHasta` = último `seq` del lote, `duplicado: false` | SYNC R5, S4 |
| Hueco (el primer `seq` es mayor que el esperado), hueco interno (un `seq` que no es el anterior + 1) o lote concurrente que otro proceso escribió antes | 409 | `{"mensaje": "Lote fuera de secuencia", "esperado": {"seq": <último aceptado + 1>, "hashPrevio": "<hash del último aceptado>"}}` | SYNC R5, S5 (AMENDED L14); `src/modulos/sincronizacion/dominio.js` |
| Bifurcación: un evento ya guardado llega con otro `hashPrevio` o `hash`, o el primer evento nuevo no encadena con la cabeza | 409 | Misma forma, con `mensaje` `"Cadena divergente"` | SYNC R5, S6 |
| Hash roto o cadena interna rota | 400 | `{"mensaje": "Hash de evento inválido"}` | SYNC R5, S7, S8 |
| `schemaVersion` desconocida | 400 | `{"mensaje": "Versión de esquema no soportada"}` | SYNC R5, S9 |
| Demasiados eventos | 400 | `{"mensaje": "El lote excede el máximo de eventos"}` | SYNC R5, S12 |
| JSON mal formado | 400 | Código actual: `{"mensaje": "Cuerpo JSON inválido"}` | SYNC R5; `src/plataforma/http/errores.js` |
| Sobre con forma inválida | 400 | `{"mensaje": "<campo>: <motivo>"}`, con la primera violación (por ejemplo `eventos: debe tener al menos un evento`) | SYNC R5, S10; `ruta.js` (`mensajeZod`) |
| Cambio con forma inválida | 400 | `{"mensaje": "eventos.<i>.cambios.<j>...: <motivo>"}`, por ejemplo `eventos.0.cambios.0.tabla: tabla no replicada en schemaVersion 1`, `eventos.0.cambios.0.fila: no se permite al borrar` o `eventos.0.cambios.0.fila.id: debe coincidir con la clave` | SYNC R5, S10; `esquemas.js` (`validarCambios`) |
| Evento con `password_hash` en cualquier lugar | 400 | `{"mensaje": "eventos.<i>...password_hash: no se permite replicar contraseñas"}`. No se escribe nada en el libro. | ACT R11.B.1; SYNC R4.7 AMENDED |
| Cuerpo mayor que `SYNC_MAX_BYTES` | 413 | `{"mensaje": "El lote excede el tamaño máximo"}` (solo en esta ruta; P4 resuelto) | SYNC R5, S12 (AMENDED L5); `errores.js` (`MENSAJE_LOTE_DEMASIADO_GRANDE`) |
| Sin credencial o revocada | 401 | `{"mensaje":"Credencial de instalacion invalida"}` | §1.2 |
| Límite superado | 429 | `Demasiados intentos. Espere unos minutos` (compuerta) o `Demasiadas solicitudes. Intente más tarde` (por instalación), con `Retry-After` (§1.4) | ACT R8.3; SYNC R2.5 |
| Dependencia no disponible (Postgres o libro) | 503 | `{"mensaje": "Servicio no disponible. Intente más tarde", "requestId": "<id>"}` | `errores.js` (`ErrorInfraestructura`); P5 aprobado (Decisión del dueño (2026-12-15)): documentar el 503 en SYNC R5; el emisor reintenta |
| Error inesperado | 500 | `{"mensaje": "Error interno", "requestId": "<id>"}`, sin traza | SYNC R5; `errores.js` |

**Qué debe hacer el emisor según la respuesta:**

- **200:** marca como confirmados los eventos hasta `aceptadoHasta`.
- **409:** se reposiciona en `esperado`; si el reenvío no converge, pausa el emisor y avisa a la nube (N5 resuelto; Decisión del dueño (2026-12-15); [`notificaciones.md`](notificaciones.md)).
- **400:** es un defecto del emisor y no se arregla reintentando el mismo lote.
- **401:** la credencial no sirve; el operador debe intervenir.
- **413:** parte el lote.
- **429:** espera lo que indique `Retry-After`.
- **503 o 500:** reintenta más tarde con el mismo lote, porque la nube no guardó nada (SYNC R4).

### 2.6 `GET /api/sincronizacion/estado`

Implementado con la forma del spec (P7 resuelto; cuenta para el límite por instalación de §1.4). Ejemplo para una instalación nueva (SYNC R7.1, S9, S17):

```json
{
  "ultimoSeqConfirmado": 0,
  "ultimaConfirmacion": null,
  "ultimoSeqAplicado": 0,
  "pendientesAplicar": 0,
  "ultimoErrorAplicacion": null,
  "versionEsquemaSoportada": [1]
}
```

- `ultimoErrorAplicacion` vale `null` o `{"seq": n, "mensaje": "...", "fecha": "..."}`. El `mensaje` es un texto fijo del aplicador (por ejemplo `El cambio nombra una tabla que no existe en el esquema replicado`), nunca el contenido de una fila. El aplicador se detiene en ese `seq`, sigue aceptando lotes y reintenta cada 60 s y tras cada lote aceptado.
- `ultimaConfirmacion` es la fecha en que se recibió el último lote aceptado.
- El pendiente de subir solo lo conoce el emisor, que lo calcula como `localMaxSeq - ultimoSeqConfirmado` (SYNC R7.2).
- La forma de estado de `design.md` (`libro`, `aplicado`, `pendientesLocales`, etc.) y el bloque `meta.pendientesLocales` del sobre quedaron reemplazados por el spec (ver P7).

### 2.7 `schemaVersion` y tablas replicadas

| Regla | Fuente |
|---|---|
| `schemaVersion: 1` = esquema principal de `api-inventario` en la migración `0010_indices_nombre` (`api/drizzle/principal/0000..0010`). P14 aprobado (Decisión del dueño (2026-12-15)): `api-inventario` declara la constante `ESQUEMA_VERSION = 1`; el emisor envía esa constante y solo puede enviar 1 mientras su esquema sea exactamente 0000..0010. | `src/plataforma/db/esquema/v1.js` (encabezado); P14 |
| La nube solo admite las versiones de `versionEsquemaSoportada`, hoy `[1]`. | SYNC R4.2, S9 |
| Origen local de las filas: `api-inventario/api/src/plataforma/db/esquema/*.js` (base `inventario.db`). Nada sale de `sesiones.db`. | `v1.js` |
| Viajan los datos del inventario, salvo logs y claves: «se envian datos del inventario todo menos logs y claves». | Decisión del dueño (2026-12-09) |

**Tablas replicadas de `schemaVersion` 1** (45, mismo nombre que en SQLite). Un cambio que nombre otra tabla no pertenece a la v1. `auditoria` queda fuera porque es un log (Decisión del dueño (2026-12-09)).

- **Plataforma:** `usuarios`, `niveles_acceso`
- **Compras:** `proveedores`, `compras`, `lineas_compras`, `pagos_compra`, `migracion_compras_notas`, `facturas`, `lineas_facturas`, `pagos_factura`, `ordenes_compra`, `lineas_ordenes_compra`
- **Personal:** `empleados`, `tipos_contrato`, `prestaciones`, `tipo_contrato_prestacion`, `parametros_legales`, `contratos`, `contrato_prestacion_calculada`, `contrato_prestacion_extra`, `minutas`, `entregas_epp`, `entregas_ropa`
- **Proyectos:** `proyectos`
- **Inventario:** `herramientas`, `materiales`, `consumibles`, `epp`, `movimientos_herramientas`, `movimientos_materiales`, `movimientos_consumibles`, `movimientos_epp`, `ajustes`, `lineas_ajustes`, `costos_herramientas`, `costos_materiales`, `costos_consumibles`, `costos_epp`
- **Asignaciones:** `asignaciones_herramientas`, `asignaciones_materiales`, `asignaciones_consumibles`, `devoluciones`, `lineas_devoluciones`
- **Gastos:** `categorias_gasto`, `gastos_proyecto`

**Lo que nunca se replica:**

| Qué | Regla | Fuente |
|---|---|---|
| `auditoria` | Es un log; no se replica. | Decisión del dueño (2026-12-09) |
| `intentos_login` | Es un log de accesos; no se replica. | Decisión del dueño (2026-12-09); `v1.js` |
| `usuarios.password_hash` y contraseñas temporales | Son claves; no viajan nunca. Un lote que traiga `password_hash` recibe 400. | Decisión del dueño (2026-12-09); ACT R11.B.1; `v1.js` |
| Filas del usuario ROOT | No se guardan en la nube. La recepción acepta el evento tal cual; el aplicador no guarda la fila, y un `upsert` que convierte una fila de `usuarios` en ROOT la borra y revoca sus sesiones (P8 resuelto). | ACT R11.0.1; SYNC R6.10 AMENDED; `aplicador/usuarios.js` |
| `esquema_version` | Infraestructura local. | `v1.js` |
| Todo `sesiones.db` | Fuera de la réplica. | `v1.js` |

> **Hecho en nube-inventario (oleadas L36-L37, commit `5039a55`):** `TABLAS_V1` tiene exactamente estas 45 tablas; la migración `drizzle/0004_sin_auditoria_replicada.sql` borra `replica.auditoria`; un cambio sobre `auditoria` recibe 400 `eventos.<i>.cambios.<j>.tabla: tabla no replicada en schemaVersion 1` y, si alguno llegara al libro, el aplicador se detiene con `TABLA_DESCONOCIDA`. Las lecturas `/api/auditoria*` no se sirven.

**Tipos:**

- `integer` de SQLite se guarda como `bigint` (ids y centavos).
- `real` se guarda como `double precision` sin redondear. P13 aprobado (Decisión del dueño (2026-12-15)): v1 mantiene `double precision` y se auditan las 18 columnas en 10 tablas; no se reescala nada en v1.
- Los booleanos en modo entero se guardan como `boolean`.
- Las fechas siguen siendo texto (`v1.js`).

---

## 3. Dispositivos e invitaciones

> **P9 resuelto por Decisión del dueño (2026-12-09):** «la invitacion crea una contrase aleatoria para el primer login que en cuanto entre solo tienes acceso a cambiar clave, la ruta no esta definida pero si que va a existir». Gana el modelo de contraseña temporal: la invitación genera una contraseña aleatoria para el primer ingreso y, al entrar, el usuario solo puede cambiar su clave. No se usan tablas de invitaciones ni de códigos de dispositivo emitidos por el local.
>
> **Implementado en el tramo 5:** un ADMIN de la nube emite la clave temporal con `POST /api/usuarios/:id/clave-temporal` (vence a las 24 h) y el usuario la cambia con `POST /api/auth/cambiar-clave` ([`contrato-acceso-v1.md`](contrato-acceso-v1.md) §5). Los specs ya están actualizados: ACT R4.1(b) y R11.B.2 quedaron marcados `SUPERSEDED` y las reglas nuevas son ACT R13-R18. Lo que sigue en esta sección describe el spec previo y se conserva **solo como historial**.

Según el spec previo (reemplazado), el sistema local también emitía estos secretos:

| Qué emite el local | Regla | Fuente |
|---|---|---|
| **Códigos de activación de dispositivo** | Los pide un ADMIN local por el canal de la instalación (credencial Bearer, en la dirección de envío) y la nube devuelve el código una sola vez al ADMIN local. Tienen 10 caracteres de un alfabeto de 32 símbolos (≥ 40 bits), duran 15 min (máximo 60), son de un solo uso, con un tope de 20 pendientes, y el evento de auditoría lleva canal `instalacion`. Otro rol recibe `403 {"mensaje":"No tiene permiso para emitir codigos de activacion"}`. | ACT R4.1(b), R4.2–R4.7 |
| **Invitaciones de contraseña de nube** | Las emite un ADMIN local por el canal de la instalación. Son de un solo uso, duran 15 min, se guarda solo su SHA-256, tienen límites como R8 y quedan auditadas. | ACT R11.B.2 |

**Cómo los canjea la nube:**

- **Código de dispositivo:** `POST /api/activacion/dispositivo` (público). Si el código es válido, la nube lo marca `usado` de forma atómica y entrega la cookie `dispositivo_token` (HttpOnly, Secure, SameSite=Strict, Path=/). Cualquier fallo responde `401 {"mensaje":"Codigo de activacion invalido o vencido"}` (ACT R5).
- **Invitación:** la usa el usuario para fijar su contraseña de nube. Una invitación reutilizada responde `401 {"mensaje":"Invitacion invalida o vencida"}` (ACT R11.B, escenario «replayed invite»).

**Estado en el código, confirmado por el dueño** (P9 resuelto):

- `seguridad.invitaciones` fue eliminada (`drizzle/0002_sin_invitaciones.sql`). Las invitaciones se reemplazaron por contraseñas temporales (`credenciales_cloud.debe_cambiar`, `temporal_expira_en`).
- `codigos.canal` conserva `instalacion` «for the deferred R4.1b path» (`src/plataforma/db/esquema/seguridad.js`).
- El local **no emite** códigos ni invitaciones.

**Specs de la nube actualizados** para reflejar la decisión: ACT R4.1(b) y ACT R11.B.2 (`SUPERSEDED`, tramo 5) y `tasks.md` línea 3.

### 3.1 Clientes nativos

Decisión del dueño (2026-12-09): «como vamos a hacer nativo podemos manejar las cookies como nos plasca al fin y al cabo es un header que podemos agregar en la peticion».

- El cliente nativo envía `Cookie: dispositivo_token=...` en cada petición.
- Lee `Set-Cookie` en las respuestas de inicio de sesión y de renovación, y guarda los valores.
- Repite el valor de la cookie CSRF en la cabecera `X-CSRF-Token`.
- No envía la cabecera `Origin`; por diseño, eso pasa la verificación de origen.
- No requiere cambios en la nube.

---

## 4. Vectores de prueba

| Punto | Estado | Fuente |
|---|---|---|
| Archivo | `test/vectores/vectores.json` (datos) + `test/vectores/ejecutor.js` (ejecutor) + `test/vectores/generar-hashes.js` (generador de una sola vez). El nombre `cadena-v1.json` de `design.md` quedó reemplazado. | CAD R9.1; tasks.md «Spec/design conflicts» |
| Qué se copia a `api-inventario` | Copia byte a byte de `vectores.json`, `ejecutor.js` y del núcleo `src/nucleo/{cadena,jcs,canonico-legado,errores}.js`. `errores.js` incluye además `ErrorDominio`. | CAD R1.3, R9.1; `test/vectores/README.md`; apply-progress (Slice 2) |
| Cómo usarlos | El ejecutor lee `entrada` con `JSON.parse`, construye con fábricas por `id` los valores que JSON no puede expresar, recibe el SHA-256 del host y compara `canonicoEsperado`, `errorEsperado` y los `hash` congelados. Cada repo corre la suite completa contra su copia; una copia que falle un vector no cumple. | CAD R9.2–R9.6 |
| **Estado** | **CONGELADO (tarea 2.8).** `cadenas[].hashes` están congelados y `cadena-legado-1` son 5 filas producidas por el `bitacora.js` sin modificar de `api-inventario` (su `verificar()` da `valida: true`, 5 filas). sha256 de `vectores.json`: `96b88af497b563f371d0ed5cdf6b5920057fa36e425d832619711b7ae4237a73`. Verificado con una implementación RFC 8785 independiente (vectores JCS y `cadena-jcs-1`), con el `jsonCanonico` de `api-inventario` (vectores legados y `cadena-legado-1`) y con las muestras del apéndice B de RFC 8785. Las modificaciones de `vectores.json` quedaron confirmadas en el commit `dac8f87` y los digests se fijaron en 2.8. El mismo sha256 está en `nube-inventario/test/vectores/README.md`. | tasks.md 2.8; `test/vectores/README.md` |
| Cambios posteriores | Un vector congelado nunca se regenera. Un cambio intencional se aplica en los dos repos a la vez. | CAD R9.3, R9.6 |

---

## 5. Obligaciones del emisor (lista para el change de `api-inventario`)

- [ ] **Credencial:** flujo de activación con el token de arranque (§1.1). La credencial se guarda en un archivo 0600 fuera de `inventario.db` (N8 resuelto; Decisión del dueño (2026-12-15)), porque la nube no puede reemitirla (ACT R2.2–R2.3). Nunca va en la URL ni en los logs (ACT R12.2).
- [ ] **Núcleo de cadena:** copiar byte a byte el núcleo y los vectores (§4) y correr la suite en `api-inventario` (CAD R1.3, R9.6).
- [ ] **Refactor de `bitacora.js`:** mover `api/src/plataforma/auditoria/bitacora.js` y `calcularHash` al `cadena.js` copiado, en modo `'auditoria-legado'`, para que los hashes guardados se verifiquen byte a byte (CAD R4, R10.1; design «Follow-up boundary»; proposal «Affected Areas», `api/src/nucleo/diff.js`).
- [ ] **Cola de salida:** registro local de eventos con `seq` contiguo desde 1, `hashPrevio`/`hash` en modo `'jcs-rfc8785'` y `cambios` por fila de las 45 tablas replicadas, con la forma `{tabla, op, clave, fila}` de §2.2. Excluye `auditoria`, `intentos_login`, `password_hash` (en ningún lugar del evento), contraseñas temporales, ROOT, `esquema_version` y `sesiones.db`. Guarda los lotes no confirmados hasta recibir el 200 (design «Migration / Rollout»). Qué escrituras agrupa cada evento lo decide el emisor (P12).
- [ ] **Captura del emisor** (resumen; el detalle está en `api-inventario/docs/sincronizacion-nube.md`; Decisión del dueño (2026-12-09)): middleware en la capa de modelo; archivo SQLite separado con la tabla `cambios`; un job agrupa las escrituras de los últimos 5 segundos y las marca como guardadas cuando la nube responde con estado de creado. El dueño acepta que la captura no sea atómica con la escritura de negocio.
- [ ] **Cliente de sincronización:** lotes dentro de los límites (§2.2), manejo de cada código de respuesta (§2.5), reparación ante 409 con `esperado` (SYNC R5.1), pausa del emisor y aviso a la nube cuando un 409 no converge (N5 resuelto; [`notificaciones.md`](notificaciones.md)), respeto de `Retry-After`, y `schemaVersion` = `ESQUEMA_VERSION` (1) solo con el esquema 0000..0010 (§2.7; P14 aprobado).
- [ ] **Vista de pendientes:** `localMaxSeq - ultimoSeqConfirmado` a partir de `GET /api/sincronizacion/estado` (SYNC R7.2).
- [ ] **Identificador de la máquina:** generarlo una vez por máquina, guardarlo fuera de la base SQLite (no viaja en los respaldos locales) y enviarlo en cada activación. Ante `409 {"mensaje":"Cambio de instalación no habilitado"}`, el portal local explica que el operador de la nube debe ejecutar `habilitar-cambio-instalacion` y pide el token de cambio (§1.1).
- [x] **Endpoint local de códigos e invitaciones:** descartado. Gana el modelo de contraseña temporal (§3, P9 resuelto). `tasks.md` línea 3 ya lo refleja.
- [ ] **Portal de conexión y carga inicial:** «Conectar a la nube» en el portal local y carga inicial desde el `seq` 1 ([`contrato-acceso-v1.md`](contrato-acceso-v1.md) §3).
- [ ] **Reportes PDF en el cliente web:** el cliente arma los cuatro reportes desde rutas JSON ([`contrato-acceso-v1.md`](contrato-acceso-v1.md) §5.5).

---

## 6. Puntos abiertos

Estado al cierre de la unidad D6 (oleadas L48), actualizado con las decisiones del dueño del 2026-12-15. Los resueltos se conservan con su resolución; las decisiones del dueño citadas no cambian.

- **Resueltos antes del 2026-12-15:** P2, P3, P4, P6, P7, P8, P9, P10 y P12 (del lado de la nube).
- **Aprobados por Decisión del dueño (2026-12-15):** P1, P5, P11, P13, P14, P15 y P17.
- **Resuelto por autorización del dueño (tarea 2.8):** P16. El dueño dio «puedes ejecutar» acotado a la tarea 2.8; los vectores quedaron congelados y su sha256 está en §4.

| # | Conflicto o hueco | Fuentes en conflicto |
|---|---|---|
| P1 | **Aprobado (Decisión del dueño (2026-12-15)):** se cierra la forma `{tabla, op, clave, fila}` (§2.2), ya implementada en oleadas L4, y el hash sigue cubriendo el evento completo tal como llega. Texto original: **Forma de cada cambio por fila sin definir** (sigue abierto por Decisión del dueño (2026-12-09): «falta mejorar la forma especifica de subie los datos»). SYNC R3.2 exige tabla, operación e imágenes de fila, y delega su forma en `cadena-hashes` y en el diseño. CAD §1 excluye los esquemas de registro. El ejemplo de `design.md` (`operaciones: [{tabla, op: "upsert\|borrar", clave, fila}]`) quedó reemplazado. Hoy no existe una forma vigente de `cambios[]` ni la lista exacta de campos del evento cubiertos por el hash. | SYNC R3.2 y supuesto 2; CAD §1; design «Sync protocol»; tasks.md |
| P2 | **Resuelto (oleadas L5):** se conserva el texto del código, sin tildes, y SYNC R2.3 se enmendó. Texto original: **Mensaje 401 de instalación con y sin tildes.** SYNC R2.3/S13 dice `"Credencial de instalación inválida"`. ACT R3.4/R6.4 y `dispositivos.js` dicen `"Credencial de instalacion invalida"`. | SYNC R2.3; ACT R3.4; código |
| P3 | **Resuelto (oleadas L5, L14):** conviven los dos textos (§1.4). Texto original: **Mensaje 429 de sincronización.** SYNC R2.5 dice `"Demasiadas solicitudes. Intente más tarde"`. El límite de la compuerta (`limites.js`) responde `"Demasiados intentos. Espere unos minutos"`. | SYNC R2.5; ACT R8.3; código |
| P4 | **Resuelto (oleadas L5):** la ruta de lotes responde `El lote excede el tamaño máximo`; las demás, `La petición excede el tamaño permitido`. Texto original: **Mensaje 413.** SYNC R5 dice `"El lote excede el tamaño máximo"`. `errores.js` responde `"La petición excede el tamaño permitido"` a todo `entity.too.large`. La ruta de lotes aún no existe (fase 6). | SYNC R5; código |
| P5 | **Aprobado (Decisión del dueño (2026-12-15)):** se documenta el 503 en SYNC R5 y el emisor lo trata como reintentable; el código no cambia (el 503 sigue existiendo, con `requestId`). Texto original: **503 fuera del spec.** SYNC R5 no lista el 503, pero el código lo devuelve con `requestId` cuando una dependencia no está disponible. | SYNC R5; `errores.js` |
| P6 | **Resuelto (oleadas L4, L14):** el solape idéntico se acepta y solo se guarda la cola nueva. Texto original: **Solape (S4).** El spec lo acepta, pero lo marca como opcional si el diseño prefiere ser estricto. El diagrama de `design.md` solo distingue «duplicado» y «409». | SYNC S4 y supuesto 4; design |
| P7 | **Resuelto:** se implementó la forma de SYNC R7.1, sin `meta` ni `pendientesLocales`; `design.md` quedó enmendado. Texto original: **Estado y metadatos.** `design.md` define `GET /api/sync/estado` con otra forma (ADMIN/SUPERVISOR, `pendientesLocales`, `meta`). El spec R7.1 no lleva `meta`. tasks.md reemplaza las rutas, pero no menciona de forma explícita el bloque `meta`. | design; SYNC R7.1; tasks.md |
| P8 | **Resuelto (oleadas L15, SYNC R6.10 AMENDED):** el aplicador no guarda filas ROOT; el lote no se rechaza (§2.7). Texto original: **ROOT en un lote:** ¿se descarta la fila o se rechaza el lote? El spec lo deja al diseño. `v1.js` dice que lo descarta el aplicador y tasks 6.2 dice «drop/reject». | ACT escenario «ROOT absent»; `v1.js`; tasks 6.2 |
| P9 | **Resuelto** (Decisión del dueño (2026-12-09)): gana el modelo de contraseña temporal sobre las tablas de invitaciones y códigos de dispositivo (§3). Los specs ACT R4.1(b) y ACT R11.B.2 ya están marcados `SUPERSEDED` (tramo 5) y `tasks.md` línea 3 ya lo refleja. | ACT R4.1, R11.B.2; tasks.md; `seguridad.js`; `drizzle/0002_sin_invitaciones.sql` |
| P10 | **Resuelto (tramo 5; ampliado en la unidad D5 con `identificador`, oleadas L43):** cuerpo `{token, etiqueta, identificador}`, respuesta `201 {instalacionId, credencial}` (§1.1). Texto original: **Cuerpo de `POST /api/activacion/instalacion` sin definir.** El spec solo dice «token + etiqueta» y el módulo de activación aún no existe. | ACT R2.2 |
| P11 | **Aprobado (Decisión del dueño (2026-12-15)):** v1 va sin rotación de credencial; la vía es revocar (`DELETE /api/instalacion` o `purga`) y volver a activar con un token nuevo. **Rotación de la credencial.** `design.md` menciona un endpoint de rotación; ningún spec lo define. | design «Device auth»; ACT R3 |
| P12 | **Resuelto del lado de la nube (oleadas L4, L15):** un evento es `{seq, hashPrevio, hash, cambios}` (más claves extra, que se conservan) y el aplicador lo aplica en **una** transacción de Postgres. Qué escrituras locales agrupa un evento lo decide el emisor; conviene que agrupe las que deben verse juntas. Residuo del lado local (Decisión del dueño (2026-12-15)): un evento por transacción local. El glosario de SYNC se enmendó. Texto original: **¿Qué es un «evento»?** Por Decisión del dueño (2026-12-09), `auditoria` es un log y no se replica, así que el evento ya no es una entrada de la cadena `auditoria`; el glosario de SYNC queda por actualizar. Sigue abierto qué agrupa un evento (por ejemplo, una escritura capturada o un grupo de escrituras del job de 5 segundos) y cómo se relaciona con la forma de `cambios[]` (P1). | SYNC glosario; CAD §1, R2.4; design «Follow-up boundary»; `v1.js`; `api-inventario/docs/sincronizacion-nube.md` |
| P13 | **Aprobado (Decisión del dueño (2026-12-15)):** v1 mantiene `double precision` sin reescalar y se auditan las 18 columnas en 10 tablas; el cambio de convención queda fuera de v1. Texto original: **Cantidades y dinero.** La spec `consulta` R5 pide «quantities keep the local milli-unit convention» y dinero en centavos enteros. Sin embargo, el esquema local usa `real` en `stock`, `stock_minimo`, `cantidad` (asignaciones, inventario) y en montos como `total`, `costo_unitario`, `subtotal` y `monto`, y `v1.js` los replica como `double precision` sin reescalar. CAD R3.5 pide dinero en centavos enteros dentro del JSON hasheado. | consulta R5; CAD R3.5; `v1.js`; `api-inventario/api/src/plataforma/db/esquema/*.js` |
| P14 | **Aprobado (Decisión del dueño (2026-12-15)):** `api-inventario` declara la constante `ESQUEMA_VERSION = 1`. Texto original: **`schemaVersion` 1 = 0010 es una inferencia.** `api-inventario` no declara la constante, y el spec no define cómo se fija ni cuándo cambia. | `v1.js`; SYNC supuesto 2 |
| P15 | **Aprobado (Decisión del dueño (2026-12-15)):** v1 confirma 5 MB y 500 eventos por lote; el límite 429 por instalación queda en 600 peticiones por minuto (`POLITICA_SINCRONIZACION_INSTALACION`) y pasa a variable de entorno. Texto original: **Implementado con valores provisionales; falta la confirmación del dueño.** SYNC marca 5 MB y 500 eventos como valores provisionales. | SYNC supuesto 3; `config/index.js`; tasks 6.6 |
| P16 | **Resuelto (autorización del dueño, tarea 2.8):** los vectores están congelados (§4); `cadena-legado-1` sale del `bitacora.js` sin modificar y el sha256 del archivo está publicado en §4 y en `test/vectores/README.md`. Texto original: **Vectores sin congelar** (§4). El contrato de hashes entre repos no se podía verificar hasta cerrar 2.8; las modificaciones de `vectores.json` quedaron confirmadas en el commit `dac8f87`. La congelación necesitaba que el dueño dijera «puedes ejecutar» (Decisión del dueño (2026-12-15)). | tasks 2.8; `test/vectores/README.md` |
| P17 | **Aprobado (Decisión del dueño (2026-12-15)):** se adopta el resumen periódico por tabla como detección de divergencias, implementado después de que exista el primer emisor. Texto original: **Detección y reconciliación de divergencias (propuesta).** Como el dueño acepta que la captura no sea atómica con la escritura de negocio (§5), una escritura puede quedar sin capturar o capturada sin confirmarse. | Decisión del dueño (2026-12-09); Decisión del dueño (2026-12-15); `api-inventario/docs/sincronizacion-nube.md` |

### 6.1 Notificaciones

- **N5 rediseñado (Decisión del dueño (2026-12-15)):** reemplaza «detenerse y alertar». Ante un 409 que no converge, el inventario local **nunca se detiene**, el emisor deja de actualizar la nube para esa divergencia y avisa a la nube; la nube registra el aviso, intenta un correo al mantenedor y lo muestra a la próxima sesión ADMIN justo antes del login, sin bloquearlo. Contrato: [`notificaciones.md`](notificaciones.md).
- **N16 (abierto):** elección del proveedor SMTP (servidor de correo propio frente a servicio transaccional). Es una decisión de infraestructura del dueño; ver [`notificaciones.md`](notificaciones.md).
