# Actualizaciones en vivo: reglas del cliente SSE

`frontend/src/sse-conexion.js` (en [`inventario-front-end-web`](../../inventario-front-end-web/)) mantiene un único stream y sus reintentos. El objetivo es que la pantalla vuelva a datos frescos sin cerrar la sesión por un corte de red.

## Ciclo de vida

- Abrir el stream solo con usuario autenticado; tras el login se abre una sola vez.
- Cerrarlo al logout: se cancelan los reintentos y se ignoran errores o renovaciones tardías.
- Los errores del stream nunca cierran la sesión; esa decisión pertenece solo al cliente HTTP.

## Reintentos

| Situación | Conducta esperada |
| --- | --- |
| Rechazo 401, 429 o 5xx | Reintentar con esperas crecientes de 2, 5, 15, 30 y 60 s; después, cada 60 s. |
| Varios rechazos seguidos | Un único reintento pendiente a la vez; nunca un bucle rápido. |
| Reconexión correcta | La espera vuelve a 2 s y cada vista suscrita recarga una vez. |

`auth:renovada` provoca una reconexión inmediata si el stream estaba caído. Si estaba sano, no hace nada.

## Pendiente

Contexto de desarrollo y pruebas: [`desarrollo-y-pruebas.md`](desarrollo-y-pruebas.md).

- [ ] Prueba manual en navegador: iniciar sesión, crear un registro en otra pestaña y comprobar la actualización; repetir tras logout/login. **Pendiente de navegador**: la verificación del 2026-12-16 cubrió el contrato HTTP/SSE contra la API en vivo, no el comportamiento real de `EventSource` ni la actualización visible de la UI.
- [x] 2026-12-16 — Sin cookie o con `sse_token` inválido/revocado, `GET /api/cambios/suscripcion` responde `401 {"mensaje":"No autorizado"}` (script Node temporal contra `http://127.0.0.1:8080`, API levantada con `docker compose -f api/docker-compose.dev.yml up`).
- [x] 2026-12-16 — Dos sesiones ADMIN reciben `sse_token` distintos; el stream autenticado responde `200`, `Content-Type: text/event-stream`, `Cache-Control: no-cache, no-transform`, `X-Accel-Buffering: no` y emite `{"recurso":"conexion"}` (script Node).
- [x] 2026-12-16 — Un `POST /api/proveedores` desde otra sesión emite `{"recurso":"proveedores"}` en el stream abierto (script Node).
- [x] 2026-12-16 — `POST /api/auth/logout` limpia `sse_token` (`Max-Age=0`), el cookie revocado responde `401` al reintentar y el stream abierto se cierra en la siguiente publicación sin recibir el evento (script Node).
- [x] 2026-12-16 — Tras `docker compose -f api/docker-compose.dev.yml restart api`, el stream abierto termina y la misma sesión reconecta con su `sse_token`: `200`, evento `conexion` y evento `proveedores` posterior a un `POST` (script Node).
