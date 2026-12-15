# Sincronización nube: emisor en api-inventario

El emisor que envía los cambios locales a la nube (cola de salida, captura, cliente, proceso de 5 s), según el contrato aprobado en `docs/api-inventario/sincronizacion-nube.md` y las decisiones del dueño del 2026-12-15.

## Specs

- S1 Configuración: `NUBE_*` en `api/src/config/index.js` con `ruta(e.X, defecto)`; `NUBE_SYNC_HABILITADA` default `false` (regla de no arranque automático); `NUBE_COLA_FILE`, `NUBE_CREDENCIAL_FILE`.
- S2 Cola en SQLite aparte (reusar `abrirSqlite`, WAL): migraciones propias, `ESQUEMA_VERSION = 1`, un evento por transacción local (P12), filas `pendiente/confirmado`.
- S3 Captura: puerto explícito `captura` (NO Proxy sobre `bd`); buffer por nivel en `transaccion.js`, volcado al commit externo (con volcado inmediato fuera de transacción); 14 repositorios; excluir `ultimo_acceso` (N13) y restauraciones (N4); eliminar `password_hash` de `fila` antes de guardar (no existe en la nube).
- S4 Contrato `ClienteNube` en `dependencias/contratos.js` + implementación con `fetch` en `dependencias/` (única capa que puede).
- S5 Módulo `modulos/sincronizacion-nube/`: armar lote ≤500 eventos / 5 MB, encadenar con el núcleo copiado (bloqueado por P16), leer/escribir cola.
- S6 Proceso periódico de 5 s en proceso (nunca cron/servicio) + tabla de respuestas: 200 y duplicado → confirmar; 409 convergente → retomar; 409 no convergente → pausar emisor + notificar nube (N5); 400/401/413/429 (`Retry-After`)/500/503 → reintentar el mismo lote. Estado del emisor persistido.
- S7 Activación y custodia (N7 resuelto 2026-12-15): el token de activación lo **genera y ve un administrador en la nube** (hoy existe por CLI; hace falta una ruta/pantalla ADMIN en la nube) y se **escribe a mano en la instalación local**: pantalla de administración local «Conectar con la nube» con **dominio + puerto de la nube** (arma `NUBE_URL`) y el token; `POST /api/activacion/instalacion`; credencial guardada en archivo 0600 fuera de `inventario.db` (N8). La nube también debe permitir configurar su **dominio público y puerto** de despliegue, y el ADMIN de la nube debe poder **deshabilitar un token de activación anterior** (revocarlo antes de que se use, o invalidar los emitidos previamente al generar uno nuevo).
- S8 Ruta `GET` de pendientes con `ruta()` (N10 resuelto 2026-12-15): la ven **ADMIN y SUPERVISOR**; muestra resumen (conteo de pendientes, antigüedad del más viejo, estado del emisor y motivo si está pausado, recomendación de contactar a soporte); **el SUPERVISOR solo ve, no decide nada**: cualquier acción (reanudar el emisor, reintentar) es solo ADMIN.

## Tasks

- [ ] T1 S1,S2 worker: configuración + cola SQLite + esquema de `cambios` — propio commit
- [ ] T2 S4 worker: contrato `ClienteNube` + adaptador `fetch` — propio commit
- [ ] T3 S3 worker (depende T1): captura en `transaccion.js` + puerto + 14 repositorios + exclusiones — propio commit
- [ ] T4 S5 worker (depende T1,T2,T3): módulo emisor y lotes — propio commit
- [ ] T5 S6,S7,S8 worker (depende T4): proceso de 5 s, respuestas, activación 0600, ruta de pendientes — propio commit
- [ ] T6 S3-S8 parent: cableado en `main.js` tras T5; pruebas completas requieren «puedes ejecutar»

## Log

- L1 (2026-12-15) El dueño aprueba el brief de P-puntos y rediseña N5: «no debe detenerse, el inventario local nunca se para pero si se notifica a la nube y se deja de actualizar, la nube debe buscar una sesion admin si la hay le notifica, notificacion justo antes del login, pero no bloqueante».
- L2 (2026-12-15) Sondeo: sin helper base en 22 repositorios (14 escriben); Proxy sobre `bd` no factible (`where` SQL opaco); seam elegido: buffer por nivel en `transaccion.js` + puerto `captura`. Riesgo clave: `password_hash` notNull local no existe en la nube (`v1.js:13`), hay que quitar la clave. Punto N7 (entrega del token de arranque) y N10 (forma de pendientes) siguen abiertos.
- L3 (2026-12-15) Dueño, N10: «admin y supervisor, pero el supervisot no decide nada». N7: «el token deberia poderlo ver o generar como administrador pata escribirlo en la instalacion locar, tambien debo poder especificar el dominio en el que se va a desplegar la nube y el puerto a ocupar». Interpretación registrada: token generado/visible por un ADMIN en la nube; la instalación local recibe a mano dominio + puerto de la nube y el token; la nube admite configurar su dominio público y puerto.
- L4 (2026-12-15) Dueño, N7 ampliado: «y tambien debe poder desabilitar un token anterior». Registrado en S7: el ADMIN de la nube puede revocar tokens de activación previos.
