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

- [x] 2026-12-16 — Suite Playwright en navegador real (`frontend/e2e/sse.spec.js`, `frontend/playwright.config.js`; única dependencia nueva `@playwright/test`, proyecto `chromium`). Un solo recorrido con dos contextos: A inicia sesión como ADMIN y abre `/compras/proveedores`; B, en otro contexto, inicia sesión y crea un proveedor desde la interfaz; A muestra el nombre nuevo en menos de 10 s sin recargar ni navegar (la marca en `window` sigue viva); B cierra sesión con el botón «Cerrar sesión» y A sigue operando: crea otro proveedor y lo ve en la lista. No cubre el reinicio del servidor.

  Comando, desde `frontend/`, con la API de desarrollo levantada en `127.0.0.1:8080` (`docker compose -f api/docker-compose.dev.yml up --build -d` en `api-inventario`):

  ```bash
  npx playwright install chromium   # una sola vez, caché del sistema operativo
  npx playwright test
  ```

  Requisitos: instalación de la API completada con la clave de `admin` en `AdminSseE2e2026!` (o en `E2E_ADMIN_PASSWORD`) y una base con menos de 30 proveedores, porque la lista pagina de 30 en 30; el volumen de desarrollo se borra con `docker compose -f api/docker-compose.dev.yml down --volumes`. El servidor de Vite lo arranca la propia configuración (`npm run dev`), que usa tal cual el proxy de `vite.config.js`.

  La suite comprueba la actualización visible; sorpresas solo visuales (estilos, parpadeos, maquetación) siguen mereciendo una mirada humana.
- [x] 2026-12-16 — Sin cookie o con `sse_token` inválido/revocado, `GET /api/cambios/suscripcion` responde `401 {"mensaje":"No autorizado"}` (script Node temporal contra `http://127.0.0.1:8080`, API levantada con `docker compose -f api/docker-compose.dev.yml up`).
- [x] 2026-12-16 — Dos sesiones ADMIN reciben `sse_token` distintos; el stream autenticado responde `200`, `Content-Type: text/event-stream`, `Cache-Control: no-cache, no-transform`, `X-Accel-Buffering: no` y emite `{"recurso":"conexion"}` (script Node).
- [x] 2026-12-16 — Un `POST /api/proveedores` desde otra sesión emite `{"recurso":"proveedores"}` en el stream abierto (script Node).
- [x] 2026-12-16 — `POST /api/auth/logout` limpia `sse_token` (`Max-Age=0`), el cookie revocado responde `401` al reintentar y el stream abierto se cierra en la siguiente publicación sin recibir el evento (script Node).
- [x] 2026-12-16 — Tras `docker compose -f api/docker-compose.dev.yml restart api`, el stream abierto termina y la misma sesión reconecta con su `sse_token`: `200`, evento `conexion` y evento `proveedores` posterior a un `POST` (script Node).
