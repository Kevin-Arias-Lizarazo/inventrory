# Puntos abiertos: breve de contratos de la nube

> Estado: breve de consulta rápida, actualizado con las Decisiones del dueño (2026-12-15). El detalle de cada punto vive en [`protocolo-sincronizacion.md`](protocolo-sincronizacion.md) §6 (puntos P), en [`sincronizacion-nube.md`](../api-inventario/sincronizacion-nube.md) §6 (puntos N) y en [`notificaciones.md`](notificaciones.md) (sistema de notificaciones). Este archivo resume y cita; si algo difiere de esas fuentes, mandan ellas.
> Convención: `ruta:línea` = archivo y línea del repositorio paraguas; «Decisión del dueño (2026-12-15)» = la decisión de esa fecha, que manda sobre estos puntos.

## 1. Puntos P (contrato de la nube)

| Punto | Estado (Decisión del dueño (2026-12-15)) | Detalle | Fuente |
|---|---|---|---|
| P1 | **Aprobado** | Se cierra la forma `{tabla, op, clave, fila}` de `cambios[]` (§2.2), ya implementada en la nube. | `docs/contratos/protocolo-sincronizacion.md:317` |
| P5 | **Aprobado** | Se documenta el 503 en SYNC R5 y el emisor lo trata como reintentable; el código no cambia. | `docs/contratos/protocolo-sincronizacion.md:321` |
| P11 | **Aprobado** | v1 va sin rotación de credencial: solo revocar y reactivar. | `docs/contratos/protocolo-sincronizacion.md:327` |
| P13 | **Aprobado** | v1 mantiene `double precision` sin reescalar; se auditan las 18 columnas en 10 tablas. | `docs/contratos/protocolo-sincronizacion.md:329` |
| P14 | **Aprobado** | `api-inventario` declara la constante `ESQUEMA_VERSION = 1`. | `docs/contratos/protocolo-sincronizacion.md:330` |
| P15 | **Aprobado** | Se confirman 5 MB y 500 eventos por lote; el límite de 600 peticiones por minuto por instalación pasa a variable de entorno en la nube. | `docs/contratos/protocolo-sincronizacion.md:331` |
| P16 | **Resuelto (2026-12-15)** | Vectores congelados tras «puedes ejecutar» acotado; sha256 `96b88af497b563f371d0ed5cdf6b5920057fa36e425d832619711b7ae4237a73` (verificado con implementación independiente, RFC 8785 y bitacora.js sin modificar). | `protocolo-sincronizacion.md` §4; `nube-inventario/test/vectores/README.md` |
| P17 | **Aprobado** | Resumen periódico por tabla como detección de divergencias, implementado después de que exista el primer emisor. | `docs/contratos/protocolo-sincronizacion.md:333` |
| P12 | **Residuo** | Un evento por transacción local (`docs/api-inventario/sincronizacion-nube.md:81`). | `docs/contratos/protocolo-sincronizacion.md:328` |

Ya resueltos antes del 2026-12-15: P2, P3, P4, P6, P7, P8, P9, P10 y P12 (`docs/contratos/protocolo-sincronizacion.md:311`).

## 2. Puntos N (`api-inventario`)

| Punto | Estado | Resumen | Fuente |
|---|---|---|---|
| N5 | **Resuelto** | Rediseñado: reemplaza «detenerse y alertar». | `docs/api-inventario/sincronizacion-nube.md:260` |
| N8 | **Resuelto** | La credencial vive en un archivo 0600 fuera de `inventario.db`. Motivo: `inventario.db` viaja en cada `GET /api/backup`. | `docs/api-inventario/sincronizacion-nube.md:263` |
| N13 | **Resuelto** | No se captura `usuarios.ultimo_acceso`; un login correcto no genera evento. | `docs/api-inventario/sincronizacion-nube.md:268` |
| N15 | **Aprobado vía P17** | La conciliación será un resumen periódico por tabla, después del primer emisor. | `docs/api-inventario/sincronizacion-nube.md:270` |
| N16 | **Abierto** | Proveedor SMTP: servidor de correo propio frente a servicio transaccional. Decisión de infraestructura del dueño. | `docs/api-inventario/sincronizacion-nube.md:271`; `docs/contratos/notificaciones.md:76` |
| N17 | **Abierto** | Cartel no bloqueante de soporte en el panel local ante errores de sincronización; faltan texto exacto, disparadores y ubicación. | `docs/api-inventario/sincronizacion-nube.md:272`; `docs/api-inventario/sincronizacion-nube.md:116` |

Sin cambio en esta fecha: N1, N3, N4, N6, N7, N9, N10, N11, N12 y N14 (`docs/api-inventario/sincronizacion-nube.md:256`–`269`). N2 sigue resuelto desde el 2026-12-09 (`docs/api-inventario/sincronizacion-nube.md:257`).

## 3. N5 rediseñado (Decisión del dueño (2026-12-15))

Palabras del dueño: «no debe detenerse, el inventario local nunca se para»; «se deja de actualizar»; «notificacion justo antes del login, pero no bloqueante».

1. El inventario local **nunca se detiene**.
2. Ante una divergencia (409 que no converge), el emisor **se pausa** para esa divergencia: deja de actualizar la nube.
3. El emisor local avisa a la nube por el endpoint de notificación en lugar de reintentar a ciegas.
4. La nube registra el aviso, intenta el correo al mantenedor y busca una sesión ADMIN.
5. El aviso aparece **justo antes del login**, sin bloquearlo. Detalle completo en [`notificaciones.md`](notificaciones.md) §6. Sin decidir: cómo se reanuda el emisor tras la pausa (`docs/api-inventario/sincronizacion-nube.md:260`).

## 4. Sistema de notificaciones v1 (Decisión del dueño (2026-12-15))

- **Canal:** solo correo a un único destinatario, el mantenedor (el dueño): «preferiria que fuera por whatsapp, pero no me termina de convencer, mejor email, seria un unico email a mi que seria el mantenedor». WhatsApp queda considerado y descartado para v1, registrado para poder agregarse después. Fuera de v1: suscripción por ADMIN y SMS.
- **Emisor:** la nube (el dueño confirmó que es la nube porque siempre está encendida mientras la API local puede estar apagada).
- **En la aplicación:** tabla `notificaciones` en la nube y `GET /api/notificaciones` (autenticada) para que la app móvil muestre los avisos; confirmado para v1 («por supuesto es una feature que cuesta 0»).
- **Eventos v1 (lista cerrada, ampliable después):** divergencia N5, fallo de respaldo y lote rechazado. «esto de momento despues miramos otros casos».
- **Panel local:** además, el panel local muestra un cartel no bloqueante ante errores de sincronización recomendando comunicar con soporte («saliera que se recomienda comunicar con soporte para ciertos errores como el de sincronizacion»); el cartel sale del estado persistido del emisor. Ver N17.

Contrato completo: [`notificaciones.md`](notificaciones.md). Puntos abiertos: N16 (proveedor SMTP) y N17 (cartel de soporte) (`docs/contratos/protocolo-sincronizacion.md:337`–`338`).
