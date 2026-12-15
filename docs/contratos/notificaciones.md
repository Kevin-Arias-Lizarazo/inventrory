# Contrato de notificaciones de nube-inventario (v1)

> Estado: **contrato v1 con las rutas definidas e implementadas en la nube** (oleadas L49; `src/modulos/notificaciones/`, `operacion.notificaciones`). El envío de correo (§4) no está implementado: espera la decisión N16; la nube de v1 solo persiste y expone los avisos. Recoge las decisiones del dueño del 2026-12-15 sobre canal, emisor, eventos y el flujo de divergencia N5.
> Autoridad: [`protocolo-sincronizacion.md`](protocolo-sincronizacion.md) manda sobre el formato en el cable de la sincronización y [`contrato-acceso-v1.md`](contrato-acceso-v1.md) sobre sesiones y login. Si este documento contradice esas fuentes o los specs de `nube-v1`, mandan ellas.
> Convención de citas: `ruta:línea` = archivo y línea del repositorio paraguas; `SYNC Rn`, `ACT Rn` = specs `sincronizacion` y `activacion-dispositivos` de `docs/nube-inventario/openspec/changes/nube-v1/specs/`; `Nn` = punto abierto del breve [`puntos-abiertos-breve.md`](puntos-abiertos-breve.md); «Decisión del dueño (2026-12-15)» = decisión del dueño de esa fecha.

## 1. Propósito

Avisar al mantenedor y a los ADMIN cuando ocurre un evento de la nube que exige atención, sin detener nunca el inventario local. El aviso llega por correo y queda disponible dentro de la aplicación; el canal de WhatsApp y el SMS quedan fuera de v1 (§7).

## 2. Roles y canales

Ojo con el vocabulario: en el protocolo el «emisor» es la API local (`docs/contratos/protocolo-sincronizacion.md:10`); en este documento el **emisor de las notificaciones es la nube**.

| Rol | Qué hace | Fuente |
|---|---|---|
| Emisor (nube, `nube-inventario`) | Detecta o recibe el evento, escribe la notificación y envía el correo. El dueño confirmó que el emisor es la nube porque **siempre está encendida**, mientras la API local puede estar apagada. | Decisión del dueño (2026-12-15) |
| Receptor de correo (mantenedor) | Una sola dirección, la del dueño: «mejor email, seria un unico email a mi que seria el mantenedor». | Decisión del dueño (2026-12-15) |
| Consumidor en la aplicación | La app móvil lee las notificaciones en primer plano desde `GET /api/notificaciones`; es una funcionalidad confirmada para v1 («por supuesto es una feature que cuesta 0»). | Decisión del dueño (2026-12-15); `docs/app-nube-inventario/reglas.md:37`; `docs/app-nube-inventario/openspec/changes/movil-v1/design.md:146` |

Canales de v1: **correo** (§4) y **en la aplicación** (§5). El canal en la aplicación es el cuarto canal gratuito del diseño de canales: no tiene costo de infraestructura y ya viaja en la app de solo lectura (`docs/app-nube-inventario/reglas.md:29`).

## 3. Eventos que disparan notificación (v1)

Lista **cerrada para v1** (Decisión del dueño (2026-12-15): «esto de momento despues miramos otros casos»); se puede ampliar en versiones posteriores.

| Evento | Cuándo | Fuente |
|---|---|---|
| Divergencia N5 | Un 409 que no converge deja al emisor local en pausa para esa divergencia (§6). | `docs/contratos/protocolo-sincronizacion.md:145`; `docs/api-inventario/sincronizacion-nube.md:105` |
| Fallo de respaldo | El respaldo de la nube falla. | Decisión del dueño (2026-12-15) |
| Lote rechazado | La nube rechaza un lote de sincronización; los códigos de respuesta que cuentan como rechazo se precisan al implementar sobre `docs/contratos/protocolo-sincronizacion.md:150`. | Decisión del dueño (2026-12-15) |

Los eventos rechazados no cambian el contrato de respuestas de `POST /api/sincronizacion/lotes`; solo disparan una notificación.

## 4. Canal de correo

| Aspecto | Regla | Fuente |
|---|---|---|
| Transporte | La nube envía el correo por SMTP configurable por variables de entorno: `NUBE_SMTP_HOST`, `NUBE_SMTP_PORT`, `NUBE_SMTP_USER`, `NUBE_SMTP_PASS`, `NUBE_SMTP_FROM`, `NUBE_SMTP_TO`. | Decisión del dueño (2026-12-15) |
| Destinatario | `NUBE_SMTP_TO` es la única dirección (el mantenedor, §2). No hay suscripción por ADMIN en v1. | Decisión del dueño (2026-12-15) |
| Contenido | Un correo por evento. | Decisión del dueño (2026-12-15) |
| Límite de envío | Como máximo **un correo por hora por tipo de evento**, para evitar tormentas ante una ráfaga; los avisos suprimidos por el límite no se pierden: quedan en la tabla `notificaciones` y se consultan por `/api/notificaciones`. | Decisión del dueño (2026-12-15); §5 |
| Pie del correo | Incluye «más avisos en `/api/notificaciones`». | Decisión del dueño (2026-12-15) |

## 5. Canal en la aplicación (nube)

| Aspecto | Regla | Fuente |
|---|---|---|
| Almacenamiento | Tabla `notificaciones` en la base de la nube, esquema `operacion` (`operacion.notificaciones`): es estado operativo propio de la nube, nunca se replica y no pertenece a `schemaVersion` 1. Columnas: `id` uuid, `tipo`, `motivo`, `mensaje`, `detalle` jsonb, `ocurrido_en`, `leido_en` nullable. | Decisión del dueño (2026-12-15); `src/plataforma/db/esquema/operacion.js`; `drizzle/0007_notificaciones.sql` |
| Orden de escritura | Primero se escribe la fila en `notificaciones`; después se intenta el correo. | Decisión del dueño (2026-12-15) |
| Fallo de correo | Un fallo de correo **nunca bloquea el evento**: se registra y se reintenta en el siguiente evento del mismo tipo. | Decisión del dueño (2026-12-15) |
| Rutas | `GET /api/notificaciones` (sesión autenticada, cualquier rol) entrega las notificaciones a la app móvil; `POST /api/notificaciones` (credencial de instalación) recibe el aviso de la API local (§6). Cuerpos en §5.2 y §5.3. | Decisión del dueño (2026-12-15); §6; `src/modulos/notificaciones/rutas.js` |
| Consumo móvil | La app consulta en primer plano, sin trabajo en segundo plano ni notificaciones del sistema (`docs/app-nube-inventario/reglas.md:37`); la pantalla y su contrato de campos se agregan a `docs/app-nube-inventario/openspec/changes/movil-v1/design.md:146` («M5» hoy sin fuente en la nube). | Decisión del dueño (2026-12-15); `docs/app-nube-inventario/reglas.md:37` |

### 5.1 Eventos y forma almacenada

Eventos de v1 (la lista cerrada de §3):

| `tipo` | Emisor | Cuándo |
|---|---|---|
| `divergencia` | API local, `POST /api/notificaciones` | Un 409 que no converge (§6) |
| `respaldo-fallo` | Nube (job de respaldo) | El respaldo de la nube falla |
| `lote-rechazado` | Nube (recepción de sincronización) | La nube rechaza un lote de sincronización |

Cada aviso almacenado tiene la forma `{tipo, motivo, mensaje, detalle, ocurridoEn}`:

```json
{
  "tipo": "divergencia",
  "motivo": "divergencia-n5",
  "mensaje": "La cadena local no coincide con la nube",
  "detalle": { "esperado": { "seq": 42, "hashPrevio": "..." }, "local": { "...": "..." } },
  "ocurridoEn": "2026-12-15T14:03:11.000Z"
}
```

- `motivo`: texto de 1 a 200 caracteres; código corto del motivo concreto.
- `mensaje`: texto de 1 a 500 caracteres; resumen legible para el mantenedor.
- `detalle`: objeto JSON (nunca arreglo ni escalar) de hasta 500 bytes UTF-8 serializado. Para `divergencia` guarda `{esperado, local}` tal como llegaron en el `POST`; para los eventos propios de la nube lo arma el emisor.
- `ocurridoEn`: fecha ISO-8601 UTC del hecho.
- `leidoEn`: `null` hasta que un `GET /api/notificaciones` entrega el aviso; después, la fecha de esa primera lectura.

### 5.2 `POST /api/notificaciones`

Lo llama la API local para avisar una divergencia N5 (§6). Credencial de instalación (`Authorization: Bearer <credencial de instalación>`, protocolo §1.2), sin cookies y sin CSRF (cualquier `X-CSRF-Token` o cookie se ignora). Cuenta para el límite por instalación de la familia de las rutas de sincronización (protocolo §1.4): por defecto 600 peticiones por minuto por instalación, configurable por entorno, con `429 {"mensaje":"Demasiadas solicitudes. Intente más tarde"}` y `Retry-After` en segundos enteros.

Cuerpo de la petición (JSON, 1 MB máximo):

```json
{
  "evento": {
    "tipo": "divergencia",
    "motivo": "divergencia-n5",
    "mensaje": "La cadena local no coincide con la nube",
    "esperado": { "seq": 42, "hashPrevio": "<64 hex en minúsculas>" },
    "local": {
      "ultimoSeqConfirmado": 41,
      "ultimoHash": "<64 hex en minúsculas>",
      "ultimoSeq": 57,
      "loteDesdeSeq": 43,
      "loteHastaSeq": 57
    },
    "ocurridoEn": "2026-12-15T14:03:11.000Z"
  }
}
```

| Campo | Tipo y regla |
|---|---|
| `evento` | Objeto obligatorio; claves desconocidas se descartan. |
| `evento.tipo` | Solo `"divergencia"`: el emisor local no puede emitir los eventos propios de la nube. |
| `evento.motivo` | Texto de 1 a 200 caracteres. |
| `evento.mensaje` | Texto de 1 a 500 caracteres. |
| `evento.esperado` | `{ "seq": entero >= 1, "hashPrevio": 64 hex en minúsculas }`, o `null` si no aplica. |
| `evento.local` | Objeto obligatorio: `ultimoSeqConfirmado` y `ultimoSeq` enteros >= 0; `ultimoHash` 64 hex en minúsculas (el hash génesis si aún no hay ninguno); `loteDesdeSeq` y `loteHastaSeq` enteros >= 1, con `loteHastaSeq >= loteDesdeSeq`. |
| `evento.ocurridoEn` | Fecha ISO-8601. |

Respuestas:

| Situación | Estado | Cuerpo |
|---|---|---|
| Aviso registrado | 204 | sin cuerpo |
| Cuerpo JSON mal formado | 400 | `{"mensaje":"Cuerpo JSON inválido"}` |
| Sobre con forma inválida | 400 | `{"mensaje":"<campo>: <motivo>"}` con la primera violación (por ejemplo `evento.motivo: es obligatorio`) |
| Sin credencial, credencial revocada, de dispositivo o sesión de usuario | 401 | `{"mensaje":"Credencial de instalacion invalida"}` |
| Límite por instalación superado | 429 | `Demasiadas solicitudes. Intente más tarde` y `Retry-After` |
| Dependencia no disponible (Postgres) | 503 | `{"mensaje":"Servicio no disponible. Intente más tarde","requestId":"<id>"}` |
| Error inesperado | 500 | `{"mensaje":"Error interno","requestId":"<id>"}` |

- El 204 confirma la fila escrita; no espera al correo (§4). El correo pertenece a una tarea posterior (N16 abierto): la nube de v1 solo persiste y expone.
- Un rechazo de lote no cambia la respuesta de `POST /api/sincronizacion/lotes` (§3): el aviso `lote-rechazado` lo escribe la propia nube.

### 5.3 `GET /api/notificaciones`

Sesión autenticada de cualquier rol (`ADMIN`, `SUPERVISOR`, `USUARIO`, `LECTOR`), sin CSRF (es lectura). Parámetros de consulta con el paginado estándar: `pagina` (entero >= 0, por defecto 0) y `tamano` (1 a 100, por defecto 50); un valor no válido cae al valor por defecto, como en los listados paginados. Orden: `ocurridoEn` descendente y, en empate, `id` descendente.

Respuesta `200`:

```json
{
  "avisos": [
    {
      "id": "<uuid>",
      "tipo": "divergencia",
      "motivo": "divergencia-n5",
      "mensaje": "La cadena local no coincide con la nube",
      "detalle": { "esperado": { "seq": 42, "hashPrevio": "..." }, "local": { "...": "..." } },
      "ocurridoEn": "2026-12-15T14:03:11.000Z",
      "leidoEn": null
    }
  ],
  "paginado": { "pagina": 0, "tamano": 50, "total": 1, "totalPaginas": 1 }
}
```

- **Ciclo de `leidoEn`:** en la misma operación que arma la página, la nube marca como leídos (`leidoEn = ahora`) los avisos entregados que aún no lo estaban; la respuesta refleja el valor previo a esa lectura. La primera lectura de un aviso lo devuelve con `leidoEn: null`; las siguientes, con la fecha de esa primera lectura.
- Errores: `401` uniforme sin sesión válida (`Dispositivo no activado` en la compuerta, `No autorizado` con sesión vencida), `503` y `500` como en §5.2.

## 6. Flujo N5 integrado

Decisión del dueño (2026-12-15): el flujo N5 reemplaza «detenerse y alertar». Palabras del dueño: «no debe detenerse, el inventario local nunca se para»; «se deja de actualizar»; «notificacion justo antes del login, pero no bloqueante».

1. La API local detecta una divergencia: un 409 que no converge (`docs/contratos/protocolo-sincronizacion.md:145`).
2. El emisor local se marca en pausa para esa divergencia (`docs/api-inventario/sincronizacion-nube.md:105`); el inventario local **sigue operando**.
3. En lugar de reintentar a ciegas, la API local llama a `POST /api/notificaciones` de la nube (§5).
4. La nube escribe el aviso en `notificaciones`, intenta el correo al mantenedor (§4) y lo muestra a la próxima sesión ADMIN.
5. El aviso aparece **justo antes del login**, sin bloquearlo (`docs/contratos/contrato-acceso-v1.md:63`, `docs/contratos/contrato-acceso-v1.md:126`); los ADMIN anteriores lo ven en `GET /api/notificaciones`.

## 7. Fuera de alcance de v1

- **WhatsApp:** considerado y descartado para v1 («preferiria que fuera por whatsapp, pero no me termina de convencer, mejor email»); queda registrado para poder agregarse después.
- **Suscripción por ADMIN:** un solo destinatario de correo en v1.
- **SMS.**
- **Eventos fuera de la lista cerrada de §3.**

## 8. Puntos abiertos

| Punto | Estado | Fuente |
|---|---|---|
| **N16** | **Abierto, decisión de infraestructura del dueño:** proveedor SMTP, servidor de correo propio frente a servicio transaccional. Mientras no se decida, las variables de §4 admiten cualquiera de los dos. | Decisión del dueño (2026-12-15); [`puntos-abiertos-breve.md`](puntos-abiertos-breve.md) |

El cartel de soporte en el panel local (N17) no pertenece a este contrato; vive en `docs/api-inventario/sincronizacion-nube.md:116` y en el breve [`puntos-abiertos-breve.md`](puntos-abiertos-breve.md).
