# Guía de desarrollo y pruebas del cliente web

Con Node 22, `npm ci` y `npm run dev` desde `frontend/` basta para trabajar en la interfaz. La verificación local se completa con `npm run lint`, `npm test`, `npm run build` y `npm run preview`. La API externa solo hace falta para navegar contra datos reales y para comprobar SSE en navegador; las pruebas de Node pasan sin API en vivo.

Referencias de estado y convenciones: [README del cliente](../../inventario-front-end-web/README.md), [reglas.md](reglas.md) y [ROADMAP.md](ROADMAP.md). Las rutas de código son relativas a la raíz del repositorio del cliente (`../../inventario-front-end-web/`). Documentación específica, sin duplicarla aquí: [cliente-sesion.md](cliente-sesion.md), [sse-cliente.md](sse-cliente.md), [lector-codigos.md](lector-codigos.md), [instalacion-cliente.md](instalacion-cliente.md), [despliegue-estatico.md](despliegue-estatico.md) y [pantallas-admin.md](pantallas-admin.md).

## 1. Requisitos y ruta local

| Elemento | Situación verificada |
| --- | --- |
| Node | 22, exigido por [reglas.md](reglas.md); `frontend/Dockerfile` usa `node:22-alpine`. |
| Instalación | `npm ci` desde `frontend/`, con `frontend/package-lock.json`. |
| `engines` | `frontend/package.json` no declara `engines`: npm no impone la versión de Node automáticamente. |
| API | Externa y ajena a este repositorio. No hace falta para `npm test`; sí para navegación real, SSE y las rutas `/api` y `/archivos`. |

Desde `frontend/`:

```bash
npm ci
npm run dev
```

Abrir `http://localhost:5173`. Para trabajar con el contenedor, desde la raíz del repositorio:

```bash
docker compose up --build -d
docker compose down
```

El compose publica `5173:5173` y mantiene `restart: "no"`: el contenedor se levanta y se detiene de forma manual.

Ruta recomendada:

1. Instalar dependencias una sola vez con `npm ci` desde `frontend/`.
2. Arrancar `npm run dev` y abrir `http://localhost:5173` con la API accesible.
3. Ejecutar `npm run lint` y `npm test` antes de dar por terminado cualquier cambio.
4. Validar el resultado estático con `npm run build` y `npm run preview`.

## 2. Variables de entorno

| Variable | Valor local por defecto | Valor por defecto en Docker | Uso |
| --- | --- | --- | --- |
| `VITE_BACKEND_HOST` | `http://localhost:8080` | `http://host.docker.internal:8080` | Origen de la API para el proxy de desarrollo; sin credenciales. |

- Es la única variable de entorno verificada en el repositorio. No hay otras variables `VITE_*` ni usos de `import.meta.env` en el cliente; los tests tampoco leen `process.env`.
- Se resuelve al cargar `frontend/vite.config.js` y, en Docker, al interpolar `${VITE_BACKEND_HOST:-...}` en `docker-compose.yml`. Es una variable de configuración, no de ejecución del navegador: `npm run build` no la incorpora a `dist/`.
- La plantilla [`frontend/.env.example`](../../inventario-front-end-web/frontend/.env.example) documenta el valor local. El proxy lee `process.env` en `vite.config.js`: para cambiarlo, exportar la variable en el shell o definirla en el entorno de Compose; no depender de que Vite inyecte un `.env` en esa configuración.
- Ejemplo de sobrescritura local:

```bash
VITE_BACKEND_HOST=http://127.0.0.1:8081 npm run dev
```

- El destino se lee al iniciar el proceso: cambiar la variable exige reiniciar `npm run dev` o recrear el contenedor con Compose.

## 3. Proxy de desarrollo

`frontend/vite.config.js` reenvía `/api` y `/archivos` al origen indicado por `VITE_BACKEND_HOST`, con `changeOrigin: true`. El proxy está definido solo en `server`; `npm run preview` no hereda esa configuración.

| Síntoma | Comprobación |
| --- | --- |
| El navegador devuelve 502 en `/api` | Confirmar que la API escucha en el puerto del destino y que `VITE_BACKEND_HOST` apunta a ese puerto. |
| La API funciona en el host pero no en Docker | `localhost` dentro del contenedor es el propio contenedor. Mantener `host.docker.internal`, definido con `host-gateway` en `docker-compose.yml`, o indicar un host accesible. |
| La API escucha solo en `127.0.0.1` del host | Revisar el destino del proxy y la interfaz de escucha de la API: el contenedor necesita un destino alcanzable, no el loopback del contenedor. |
| Las imágenes o firmas no cargan | Comprobar las URLs firmadas bajo `/archivos`, descritas en [despliegue-estatico.md](despliegue-estatico.md). |

## 4. Pruebas automáticas

Desde `frontend/`:

```bash
npm run lint
npm test
```

| Archivo | Qué cubre |
| --- | --- |
| `frontend/test/api.test.js` | Cliente HTTP central: mensajes de error, renovación tras 401, CSRF y respuestas 4xx/5xx, con `fetch` simulado. |
| `frontend/test/instalacion.test.js` | Envío del token en `X-Install-Token`, rechazo local de tokens inválidos, error 403 y fallos de red. |
| `frontend/test/sse-conexion.test.js` | Stream con `EventSource` y temporizadores simulados: reintentos, reconexión con `sse_token` nuevo y cierre al finalizar la sesión. |
| `frontend/test/nube.test.js` | Entrada `/nube` en el menú compartido (`frontend/src/secciones.js`): visible para ADMIN y SUPERVISOR y fuera del grupo solo-ADMIN. |
| `frontend/test/reportes-pdf.test.js` | Motor puro de los cuatro reportes PDF del modo nube (`frontend/src/reportes/pdf.js`): documentos, importes en centavos, fechas de réplica y nombre de archivo. |

`npm run lint` ejecuta Oxlint y tampoco contacta a la API. `npm test` usa el runner integrado de Node con `node --test "test/*.test.js"`, sin dependencias de prueba adicionales.

Son pruebas de Node: **no necesitan una API en vivo**. La API en vivo se requiere únicamente para la navegación manual y para la verificación de SSE en navegador. Registro histórico: la comprobación original de esta guía terminó **19/19** con tres archivos de prueba; la corrida registrada en [`odd/tasks/reportes-pdf-cliente.md`](../../odd/tasks/reportes-pdf-cliente.md) L2 quedó en **48/48** con cinco archivos (24 de `api`, 4 de `instalacion`, 7 de `sse-conexion`, 4 de `nube` y 9 de `reportes-pdf`). Estado medido el 2026-12-16: **seis** archivos de prueba y **55/55**, ver «Medición de cobertura 2026-12-16». Repita `npm test` para obtener el resultado del momento. Toda lógica nueva comprobable sin navegador debe añadir una prueba en `frontend/test/`, según [reglas.md](reglas.md).

### Medición de cobertura 2026-12-16

Comando exacto, desde `frontend/` con Node 22.23.5:

```bash
node --test --experimental-test-coverage "test/*.test.js"
```

Resultado observado: **55/55** pruebas en seis archivos (`api`, `instalacion`, `nube`, `reportes-pdf`, `snapshot-contratos` y `sse-conexion`), 0 fallidas. Totales: **líneas 92.24 %**, **ramas 83.89 %**, **funciones 92.11 %**.

Archivos de `frontend/src` con cobertura, de menor a mayor por líneas (son los siete módulos que cargan las pruebas; el informe del runner no trae más):

| Archivo | Líneas % | Ramas % | Funciones % |
|---|---|---|---|
| `formato.js` | 63.64 | 50.00 | 66.67 |
| `api.js` | 75.60 | 82.65 | 75.00 |
| `auth/token.js` | 92.31 | 100.00 | 83.33 |
| `reportes/pdf.js` | 97.79 | 66.67 | 100.00 |
| `instalacion-api.js` | 100.00 | 81.82 | 50.00 |
| `secciones.js` | 100.00 | 81.82 | 100.00 |
| `sse-conexion.js` | 100.00 | 86.96 | 90.91 |

- `frontend/src` tiene 81 archivos; los 74 restantes (páginas y componentes `.jsx`, `main.jsx`, `App.jsx`, `hooks.js`, `eventos*.js`, `pages/**`) no los carga ninguna prueba de Node y por eso no aparecen en el informe de cobertura.
- Las pruebas también se miden a sí mismas: `api.test.js` 97.61 % de líneas, `instalacion.test.js` 96.30 % y el resto al 100 %.
- **No hay umbral de cobertura configurado ni exigido**; el dueño no ha decidido un mínimo. Repita el comando para obtener cifras actuales.

## 5. Build y preview

Desde `frontend/`:

```bash
npm run build
npm run preview
```

- `npm run build` genera `frontend/dist/` y limpia el directorio antes de escribirlo.
- `npm run preview` sirve ese build en local; no reenvía `/api` ni `/archivos` como el servidor de desarrollo.
- En publicación, las rutas desconocidas deben devolver `index.html` (fallback de SPA) y `/api` y `/archivos` deben resolver a la API mediante proxy o CORS de orígenes exactos.
- Los detalles de cabeceras, cookies, URLs firmadas y CSP están en [despliegue-estatico.md](despliegue-estatico.md); no se repiten aquí.

La política de dependencias y el registro de versiones están en [reglas.md](reglas.md#política-de-build-y-dependencias); el estado de las pantallas, en [ROADMAP.md](ROADMAP.md).

## 6. Comprobación manual pendiente

La verificación de SSE en navegador sigue **pendiente** en [sse-cliente.md](sse-cliente.md): iniciar sesión, crear un registro en otra pestaña, comprobar la actualización y repetir tras logout/login. Las pruebas de `frontend/test/sse-conexion.test.js` usan un `EventSource` falso, por lo que no pueden certificar el comportamiento real del navegador. No marcar esa comprobación como finalizada desde Node.

## 7. Checklist

- [ ] Node 22 activo y `npm ci` ejecutado desde `frontend/`.
- [ ] `npm run dev` abre `http://localhost:5173` y el proxy responde bajo `/api` y `/archivos`.
- [ ] `VITE_BACKEND_HOST` apunta a una API alcanzable desde el host o desde Docker, según el caso.
- [ ] `npm run lint` y `npm test` terminan sin errores, sin API en vivo.
- [ ] `npm run build` genera `frontend/dist/` y `npm run preview` sirve el resultado con fallback a `index.html`.
- [ ] La publicación resuelve `/api` y `/archivos` según [despliegue-estatico.md](despliegue-estatico.md).
- [ ] La comprobación manual de SSE continúa pendiente en [sse-cliente.md](sse-cliente.md).
