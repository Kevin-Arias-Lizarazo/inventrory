# Preparación del cliente web para la nube

Documento de preparación de los tres pendientes por la nube de [`ROADMAP.md`](ROADMAP.md). **No es alcance decidido:** el dueño todavía no decidió que este cliente hable con la nube; aquí solo se registra qué expone la nube, qué necesitaría el cliente y qué decide el dueño. No cambia código del repositorio hijo.

Fuentes verificadas: [`../contratos/contrato-acceso-v1.md`](../contratos/contrato-acceso-v1.md) (§2, §4, §5.2, §5.5, §6), [`../contratos/protocolo-sincronizacion.md`](../contratos/protocolo-sincronizacion.md), `nube-inventario/src/modulos/consulta/catalogo.js`, `nube-inventario/src/modulos/consulta/frescura.js` y `api-inventario/api/src/modulos/reportes/dominio.js`.

Las rutas del cliente (`frontend/…`) son relativas a la raíz de `inventario-front-end-web/`.

## Decisión previa común a los tres ítems

Todo lo de abajo depende de una sola decisión del dueño: **si este cliente habla con la nube**. Hoy `frontend/src/api.js` usa rutas relativas (`/api/...`) y `frontend/vite.config.js` proxya `/api` y `/archivos` a `VITE_BACKEND_HOST`; el destino lo fija el despliegue, no el código. Si el cliente se apunta a la nube, el contrato §2 suma requisitos que hoy no se cumplen: `credentials: 'include'` ya está en `api.js`, pero la nube exige **mismo dominio registrable** (`SameSite=Strict`), **solo HTTPS** y el origen exacto en `CORS_ORIGENES`. También cambia el nombre del token CSRF: la nube lee `X-CSRF-Token` y `api.js` envía `X-XSRF-TOKEN`.

---

## 1. Reportes PDF generados en el cliente

### Qué expone la nube

La nube **no sirve** `/api/reportes/inventario.pdf`, `valor-inventario.pdf`, `alertas-reposicion.pdf` ni `facturas.pdf`: las cuatro filas están en `EXCLUIDAS` de `catalogo.js` con el motivo «reporte PDF generado en el cliente web a partir de las rutas JSON» (decisión del dueño: la API no suma dependencia de PDF ni salida binaria). El contrato §5.5 mapea cada reporte a rutas JSON que cualquier rol puede leer (LECTOR incluido):

| Reporte local | Rutas JSON en la nube | Campos necesarios |
| --- | --- | --- |
| `inventario.pdf` | `GET /api/herramientas`, `/api/materiales`, `/api/consumibles`, `/api/epp` (lista completa, sin paginar) | `nombre`, `marca`, `stock` (en herramientas, `cantidadTotal`), `ultimoCosto` en centavos |
| `valor-inventario.pdf` | Las mismas cuatro rutas | Además, existencias × costo calculado en el cliente sobre centavos enteros |
| `alertas-reposicion.pdf` | `GET /api/alertas/reposicion` | `tipo`, `nombre`, `marca`, `stock`, `stockMinimo` |
| `facturas.pdf` | `GET /api/compras` con `fechaDesde` y `fechaHasta` | `fecha`, `numeroFactura`, `proveedor.nombre`, `total` en centavos |

Diferencias que el cliente tendría que resolver al rearmar los reportes:

- El parámetro de rango local es `?desde=&hasta=`; el listado de la nube filtra por `fechaDesde`/`fechaHasta`.
- El nombre del campo de factura es `numeroFactura` en la nube; el reporte local imprime la columna «Número».
- La nube ya excluye las compras anuladas (`anuladoEn IS NULL`) y puede devolver `total` nulo; el reporte local tomaba `total ?? 0`.
- Las listas de la nube traen `costoPromedio` adicional; el reporte local no lo usa.
- Columnas y títulos actuales, fijados en `api-inventario/api/src/modulos/reportes/dominio.js`: Inventario (`Tipo, Nombre, Marca, Stock, Costo, Valor`), Facturas (`Fecha, Número, Proveedor, Total`), Valor del inventario (`Tipo, Nombre, Stock, Costo unit., Valor` + fila `TOTAL`), Alertas de reposición (`Tipo, Producto, Marca, Stock, Mínimo`). Los importes se redondean a entero con medio hacia arriba; el formato de dinero del cliente vive en `frontend/src/formato.js`.

### Qué necesita el cliente

- **Capa de datos:** `frontend/src/api.js`. `peticion()` devuelve solo el cuerpo JSON y hoy no expone cabeceras; para la fecha del reporte (§3) hace falta una variante que devuelva `{ datos, cabeceras }`, sin repetir `Authorization`, CSRF ni renovación.
- **Pantalla:** `frontend/src/pages/Reportes.jsx` (ruta `/admin/reportes`, solo ADMIN en `App.jsx`). Hoy declara `REPORTES[].url()` apuntando a `/api/reportes/*.pdf` y descarga con `descargar()`. Con la nube pasaría a pedir las rutas JSON y armar el documento; `descargar()` deja de servir para estos cuatro (el archivo se genera en memoria con un `Blob`; la regla de «nunca `<a href>` para archivos protegidos» sigue aplicando a lo que sirve la API).
- **Lógica comprobable:** un módulo sin DOM (por ejemplo `frontend/src/reportes-datos.js`) que arme las filas y los totales, para poder cubrirlo con `node --test` en `frontend/test/`, donde no hay navegador.
- **Generación del PDF, dos enfoques posibles:**
  - **Vista imprimible + `window.print()`:** sin dependencias nuevas; encaja con la CSP descrita en [`despliegue-estatico.md`](despliegue-estatico.md) (`default-src 'self'`, sin CDN). El «PDF» sale del diálogo del navegador, no de un archivo descargado.
  - **Librería de PDF en el cliente:** produce un archivo real y conserva el botón «Descargar PDF», pero suma una dependencia; [`reglas.md`](reglas.md) prohíbe añadir dependencias sin consultar antes al dueño.

### Qué sigue siendo solo local

`/api/reportes/*.pdf` sigue existiendo en `api-inventario`; mientras el cliente siga apuntado a la API local, `Reportes.jsx` no cambia. Tampoco tienen equivalente en la nube, y quedarían fuera si el cliente se conecta a ella: `/api/auditoria*` (no se replica), `/archivos/:nombre` (no replicado en v1), `/api/sistema/estado` (lo reemplaza `GET /api/replica/estado`), `/api/backup`, `/api/cambios/suscripcion` (SSE) y `/api/instalacion/estado`.

### Decisión abierta del dueño

1. Si este cliente habla con la nube (prerrequisito de todo el documento).
2. Si los cuatro reportes se imprimen con `window.print()` o con una librería de PDF nueva (con su dependencia).
3. Si, al conectar con la nube, los reportes se sustituyen o conviven con los de la API local según el destino configurado.

---

## 2. Primer ingreso con clave temporal

### Comportamiento de la nube

- `POST /api/auth/login` con la clave temporal responde **403 `Debe cambiar la clave temporal`** (contrato §5.2 y §6). No hay sesión todavía.
- La única acción permitida es `POST /api/auth/cambiar-clave` con `{username, claveActual, claveNueva}`, con `X-CSRF-Token` obtenido de `GET /api/auth/csrf` **justo antes**: sin sesión, el token CSRF va atado solo al dispositivo (requiere la cookie `dispositivo_token`).
- El éxito responde 200 `SesionIniciada` (mismo cuerpo que el login: `usuario`, `accessToken`, `accesoExpiraEn`, `sesionExpiraEn`, `csrfToken`), así que la sesión empieza ahí mismo.
- Errores esperables: 400 `La clave debe tener al menos N caracteres` (`PASSWORD_MIN`, 8 por defecto; máximo 72 bytes), 400 `La clave nueva debe ser distinta de la actual`, 401 `Credenciales invalidas`, 403 de CSRF y 429 con `Retry-After`. Al cambiar la clave se cierran las demás sesiones del usuario.
- El contrato §4 ya nombra el estado `cambio-clave` y su pantalla: «Crear clave».

### Diferencia con el cliente local actual

Hoy `frontend/src/auth/AuthContext.jsx` expone `cambiarContrasena()` → `POST /api/auth/cambiar-contrasena` con el usuario ya autenticado (`frontend/src/pages/MiCuenta.jsx`), y `frontend/src/api.js` lista `/api/auth/cambiar-contrasena-usuario` y `/api/instalacion/completar` en `RUTAS_SIN_CSRF`. La ruta de la nube (`/api/auth/cambiar-clave`) es otra: cuerpo con `claveActual`/`claveNueva`, sin sesión y con CSRF obligatorio. Además, `api.js` manda el token CSRF en `X-XSRF-TOKEN` y la nube lo exige en `X-CSRF-Token`.

### Flujo de interfaz: opciones

- **A. Pantalla forzada «Crear clave» (recomendada por el contrato):** el login detecta el 403 `Debe cambiar la clave temporal`, guarda `{username, claveActual}` en memoria y muestra una pantalla sin sesión que solo pide la clave nueva y su confirmación. Es el estado `cambio-clave` del §4 y no deja entrar a la aplicación.
- **B. Aviso o banner en el login:** no es viable como único mecanismo: el 403 ocurre antes de tener sesión, así que no hay aplicación que mostrar con un banner; el mismo efecto se logra con la pantalla del punto A. Un banner dentro de `Login.jsx` solo serviría como recordatorio, no como flujo.

Alcance de la opción A en el código del hijo:

- `frontend/src/pages/Login.jsx`: al recibir el 403, pasar el control en vez de mostrar el error como texto.
- `frontend/src/auth/AuthContext.jsx` y `frontend/src/auth/auth-contexto.js`: estado `cambio-clave` y acción que llame a `cambiar-clave`, guarde `accessToken` y `csrfToken` y fije el usuario.
- `frontend/src/pages/CrearClave.jsx` (nueva) y `frontend/src/App.jsx`: renderizar la pantalla antes de `!usuario`, en el mismo lugar que hoy ocupa `Login`.
- `frontend/src/api.js`: cabecera `X-CSRF-Token` para la nube y decisión sobre `RUTAS_SIN_CSRF` (la ruta nueva sí requiere CSRF) y sobre `GET /api/auth/csrf`, que en la nube responde `{csrfToken}` y no `{token}` como el `api.js` actual espera.

### Decisión abierta del dueño

1. Si el cliente habla con la nube (prerrequisito).
2. Si el flujo es la pantalla forzada del contrato (§4) o un modal sobre el login, y si esta pantalla también sirve para la clave temporal que emite `POST /api/usuarios/:id/clave-temporal`.

---

## 3. Frescura de la réplica (`X-Replica-Seq`, `X-Replica-Fecha`)

### Qué expone la nube

Verificado en `nube-inventario/src/modulos/consulta/frescura.js`:

- Toda lectura de consulta corre en una transacción `REPEATABLE READ READ ONLY` cuyo primer paso es leer el cursor de aplicación (`sync_cursor`): los datos y el `seq` informado salen de la misma foto.
- Cabeceras de respuesta: `X-Replica-Seq` (último `seq` del libro aplicado, decimal) y `X-Replica-Fecha` (instante ISO-8601 UTC en que se aplicó ese `seq`). **Ambas faltan** mientras la réplica no haya aplicado ningún lote. El contrato §5.5 fija que `X-Replica-Fecha` es la fecha que deben imprimir los reportes.
- `GET /api/replica/estado`, para cualquier sesión (LECTOR incluido), devuelve `{ultimoSeqAplicado, ultimaAplicacion, ultimoSeqConfirmado, pendientesAplicar, ultimoErrorAplicacion, umbralObsoleto}`. `umbralObsoleto` son horas (`staleUmbralHoras`): la nube no decide qué es obsoleto, lo decide la interfaz. `ultimoSeqConfirmado` y `pendientesAplicar` pueden venir nulos si la composición no cablea el libro; `ultimoErrorAplicacion` es `{seq, codigo, mensaje, fecha}` o nulo.
- La nube no sirve `/api/sistema/estado`: `EXCLUIDAS` dice que lo reemplaza `GET /api/replica/estado`.

### Dónde iría el aviso y qué datos necesita cada pantalla

- **Insignia global:** `frontend/src/components/Layout.jsx`, en `header.barra-superior`, junto a la búsqueda. Es el único lugar visible en todas las pantallas con sesión y no obliga a tocar cada página. Mostraría «Datos al <fecha>» y, si pasó `umbralObsoleto`, un estado de aviso; la fecha se formatea con `frontend/src/formato.js`.
- **Origen del dato, dos caminos:**
  - **Cabeceras por respuesta:** requiere que `frontend/src/api.js` devuelva las cabeceras de cada `GET` (hoy solo devuelve el cuerpo) y un contexto nuevo al estilo de `frontend/src/eventos-contexto.js` para que `Layout` lea la frescura de la última respuesta; cada pantalla de datos (`Dashboard.jsx`, `Alertas.jsx`, `Herramientas.jsx`, `Materiales.jsx`, `Consumibles.jsx`, `Epp.jsx`, `Compras.jsx`, `Detalle*.jsx`, `HistorialAsignaciones.jsx`) la alimentaría sin código propio si el helper la publica.
  - **Consulta única a `GET /api/replica/estado`:** al abrir sesión y al reconectar el canal de eventos (`frontend/src/sse-conexion.js`, que ya avisa `alReconectar` cuando vuelve el stream), sin tocar las pantallas.
- **Detalle y diagnóstico:** `frontend/src/pages/Mantenimiento.jsx` hoy lee `/api/sistema/estado`; en la nube ese dato lo da `/api/replica/estado`, incluido `ultimoErrorAplicacion` como aviso.
- **Reportes:** el generador del ítem 1 toma `X-Replica-Fecha` de la respuesta para imprimir la fecha de los datos.

### Decisión abierta del dueño

1. Si el cliente habla con la nube (prerrequisito).
2. Si la frescura se lee de las cabeceras de cada pantalla o de una sola llamada a `GET /api/replica/estado`.
3. Si el estado obsoleto usa `umbralObsoleto` tal cual y si `pendientesAplicar`/`ultimoSeqConfirmado` se muestran en la interfaz del cliente o solo en `Mantenimiento`.
