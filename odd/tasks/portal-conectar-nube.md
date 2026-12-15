# Portal «Conectar con la nube» y carga inicial desde seq 1

La pantalla de administración local donde el operador escribe dominio+puerto de la nube y el token de activación, lanza la activación y la carga inicial desde seq 1, y ve el estado de pendientes (N7/N10, tramo 5 L16, decisiones del dueño 2026-12-15). Contratos: `api-inventario` rama `feat/sincronizacion-nube-v1` (emisor T1-T6 hecho); `nube-inventario` `main`; `inventario-front-end-web` `main`.

## Specs

- S1 (user, 2026-12-15): «la pantalla de administración donde escribes dominio+puerto y el token, y que lanza la carga inicial desde seq 1».
- S2 (user, 2026-12-15): «si se puede cambiar desde la ui pero necesita reiniciar el sevidor local para nube_url» — la URL de la nube se cambia desde la UI; el cambio exige reinicio del servidor local para aplicarse.
- S3 (user, 2026-12-15): «tambien el token este debe tener una duracion de 1 año como minimo» — el token de activación generado por el ADMIN de la nube debe conservar validez ≥ 365 días.
- S4 (tramo 5 L16): la activación y la carga inicial se hacen desde el portal local; los secretos (token de activación, credencial) nunca viajan en una respuesta de activación; el ADMIN de la nube puede ver o generar el token y deshabilitar uno anterior (N7).
- S5 (N10): el resumen de pendientes lo ven ADMIN y SUPERVISOR; SUPERVISOR solo ve, ninguna acción es suya.

## Contrato nuevo (decisión del parent, vinculante para T1 y T3)

- `GET /api/sincronizacion/configuracion` — acceso ADMIN. Respuesta 200: `{ nubeUrl: string, nubeUrlOrigen: 'entorno'|'archivo'|'nada', reinicioRequerido: boolean }`. `nubeUrlOrigen` dice de dónde salió el valor efectivo: `entorno` (variable `NUBE_URL`, tiene prioridad), `archivo` (archivo `DATA_DIR/nube-url`), `nada` (sin URL). `reinicioRequerido` es true cuando hay un cambio guardado en archivo que aún no está en el valor efectivo.
- `PUT /api/sincronizacion/configuracion` — acceso ADMIN, cuerpo `{ nubeUrl: string | null }`. Escribe o borra `DATA_DIR/nube-url` (texto normalizado sin `/` final, archivo 0600, escritura atómica tmp+rename, fuera de `inventario.db`). Respuesta 200: `{ mensaje: 'Se guardó la URL de la nube. Reinicie el servidor local para aplicarla' }` (o el mensaje de borrado equivalente). `null` borra el archivo. Nunca devuelve la credencial de instalación. Precedencia documentada: env `NUBE_URL` > archivo > defecto vacío; si `entorno`, el PUT responde igual pero la UI advierte que la variable de entorno tiene prioridad.
- El token de activación no cambia de contrato: `POST /api/activacion/instalacion {token, etiqueta?}` (ya existe). La pantalla pega el token a mano.

## Carga inicial desde seq 1 (decisión del parent, vinculante para T2)

Al completarse la activación con éxito (`POST /api/activacion/instalacion` 201), el servidor local encola el estado actual completo como eventos de captura `upsert` para las 45 tablas replicadas de `TABLAS_V1`, en orden topológico padres-antes-que-hijos (el orden de `docs/contratos/protocolo-sincronizacion.md` §2.7), con las reglas ya existentes: sin `password_hash`, sin filas ROOT, sin `ultimo_acceso`, cada evento es una transacción lógica (P12) y el emisor los manda en lotes ≤500/5 MB. Si la cola ya tiene eventos previos a la activación, la carga inicial va después de ellos. Es idempotente solo al primer uso: si la activación se rechaza (409/401) no se encola nada; una instalación ya activada no re-carga.

## Tasks

- [ ] T1 S1,S2,S4 parent-worker `api-inventario` (rama `feat/sincronizacion-nube-v1`): rutas `GET|PUT /api/sincronizacion/configuracion` + persistencia en archivo + precedencia env > archivo — propio commit
- [ ] T2 S1 parent-worker `api-inventario` (depende T1, mismo worker): carga inicial desde seq 1 tras activación — propio commit
- [x] T3 S1,S2,S5 worker `inventario-front-end-web` (rama `feat/portal-nube`, commit c429566): página `/nube` visible para ADMIN y SUPERVISOR (acciones solo ADMIN), formulario URL+reinicio y token, resumen de pendientes — propio commit
- [ ] T4 S3,S4 worker `nube-inventario` (rama `feat/token-arranque-duracion`): validez ≥ 1 año del token de arranque + ruta ADMIN ver/generar/revocar + docs — propio commit
- [ ] T5 parent: verificación diferencial y suite completa (con «puedes ejecutar», contenedores abajo al final)

## Log

- L1 (2026-12-15) El dueño pide la pantalla de administración local (dominio+puerto y token, carga inicial desde seq 1) y confirma: cambio de `NUBE_URL` desde la UI con reinicio requerido; token de activación con validez mínima de 1 año.
- L2 (2026-12-15, T1/T2 commit 33eb0e8 en api-inventario feat/sincronizacion-nube-v1): rutas `GET|PUT /api/sincronizacion/configuracion` (archivo `DATA_DIR/nube-url` atómico 0600, precedencia env > archivo > vacío, `reinicioRequerido`, borrado con null, URL inválida rechazada sin eco) y carga inicial desde seq 1 (45 tablas de `TABLAS_V1` en orden topológico, keyset paginación, chunks de 500 filas/evento, después de lo pendiente, sin `password_hash`/ROOT/`ultimo_acceso`, nada encolado si la activación se rechaza). RED módulo faltante → GREEN; 127/127 enfocados (configuración+carga+sincronización+emisor), tsc 0, eslint 0. Cableado de `main.js` para T5: `crearCasosConfiguracion({archivoUrl: config.archivoUrlNube, urlEntorno: config.nubeUrlEntorno, urlEfectiva: config.nubeUrl})` + `registrarRutasConfiguracionNube` SIEMPRE fuera del `if (config.nubeUrl)`; `crearCargaInicial({bd: bases.bd, cola: colaNube})` como `cargaInicial` de `crearCasosSincronizacion` dentro del bloque.
- L3 (2026-12-15, T3 commit c429566 en inventario-front-end-web feat/portal-nube): pantalla `/nube` (grupo NUBE en GRUPOS compartido, ruta lazy en App.jsx), 6 helpers en api.js, `npm ci` 29 paquetes, tests 34/34, oxlint 0. El segundo worker corrigió el caso límite: si el PUT guarda bien y el GET de recarga falla, el formulario se conserva (alerta + Reintentar sobre la última config conocida). Pendientes fuera de superficie: icono `nube` en Iconos.jsx (hoy fallback `asignaciones`), fila `/nube` y grupo en la tabla de reglas.md, `.env.example` sin trackear (preexistente, decisión del dueño), el ítem de menú lo ven OPERADOR/LECTOR (la pantalla los rechaza con mensaje). Nota del worker: 2 vulnerabilidades transitivas del lockfile preexistente (1 moderada, 1 alta), sin acción en este cambio.
- L4 (2026-12-15, decisión del dueño para T4, binding): «El arranque solo genera token si no existe el archivo; si existe, imprime el existente (con su fecha de vencimiento). El archivo pasa a ser la autoridad, no obstante puede ser regenerado por admin». Y sobre la carga inicial lenta: «es normal que tarde». El worker de T4 sigue en curso; su primer lanzamiento falló por un incidente del runtime (exit no confirmado), se replanificó con la decisión del dueño incluida.
