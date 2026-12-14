# Puntos abiertos: resumen para decisión del dueño

> Propósito: una decisión por punto, en seis líneas o menos, con la evidencia del código al día. El detalle completo de cada punto vive en [`protocolo-sincronizacion.md`](protocolo-sincronizacion.md) §6 y, del lado local, en [`../api-inventario/sincronizacion-nube.md`](../api-inventario/sincronizacion-nube.md) §6.
> Alcance: P1, P5, P11, P13, P14, P15, P16, P17, el residuo de P12 y los puntos locales N5, N8 y N13 (solo porque cambian el plan del emisor).
> Rutas de archivo relativas al repositorio paraguas. Fecha de la evidencia: cierre de la oleada L48.

## Cómo leer cada punto

- **Hoy:** lo implementado o escrito, con `ruta:línea`.
- **Opciones:** alternativas cerradas que el dueño puede aprobar, descartar o combinar.
- **Recomendación:** la que menos trabajo deja sin hacer; si no hay base para recomendar, se dice.
- **Desbloquea:** qué tarea o change queda listo al aceptarla.

---

### P1 — Forma de `cambios[]` en el cable

- **Hoy:** la nube valida y acepta `{tabla, op: "upsert"|"borrar", clave, fila}`; `clave` y `fila` son mapas de columna SQL y `fila` solo va en `upsert` (`nube-inventario/src/modulos/sincronizacion/esquemas.js:12-15`, `:129-145`); el hash cubre el evento completo tal como llega (`esquemas.js:8-11`). El texto vigente está en `protocolo-sincronizacion.md:95-102`. La cola local todavía no existe.
- **Opciones:** (A) cerrar la forma actual, por fila y con nombre de columna SQL; (B) forma compacta con arreglo de valores y orden de columnas por versión; (C) guardar en la cola local el SQL crudo y traducirlo al enviar.
- **Recomendación:** A. Es la única ya probada de punta a punta en la recepción y en el aplicador, sobrevive a un cambio de columna sin romper el hash y no obliga a la nube a ejecutar SQL de SQLite; B sube el riesgo de desalineación con el esquema y C contradice el criterio del dueño.
- **Desbloquea:** el contenido de la tabla `cambios` local y la cola de salida de `api-inventario` (contrato §5, punto 4; `docs/api-inventario/sincronizacion-nube.md` §2.3).

### P5 — 503 fuera de SYNC R5

- **Hoy:** el manejador de errores devuelve `503 {"mensaje":"Servicio no disponible. Intente más tarde","requestId":...}` cuando una dependencia no está disponible (`nube-inventario/src/plataforma/http/errores.js:8`, `:86-88`), pero SYNC R5 no lista ese estado. El cliente local ya lo trata como reintentable (`docs/api-inventario/sincronizacion-nube.md` §2.4).
- **Opciones:** (A) enmendar SYNC R5 para incluir 503 con la misma forma de 500; (B) dejar el 503 como está y no documentarlo; (C) convertirlo en 500.
- **Recomendación:** A. El código ya distingue una dependencia caída de un defecto propio, que es información útil para el reintento del emisor; B deja un contrato incompleto en el único camino de error que el emisor debe reintentar; C borra esa distinción sin ganar nada.
- **Desbloquea:** la tabla de respuestas del contrato (§2.5) y la política de reintentos del cliente local.

### P11 — Rotación de la credencial

- **Hoy:** no hay ruta de rotación. La única vía es revocar (`DELETE /api/instalacion` en `nube-inventario/src/modulos/activacion-dispositivos/rutas.js:44-48`, o la CLI `purga`) y reactivar con un token de arranque nuevo; desde la misma máquina conserva `instalacionId` (contrato §1.3).
- **Opciones:** (A) v1 sin rotación: revocar y reactivar; (B) ruta `POST /api/instalacion/rotar-credencial` con la credencial vigente, que devuelve una nueva y anula la anterior; (C) rotación por CLI de la nube.
- **Recomendación:** A. La reactivación desde la misma máquina ya rota la credencial sin cambiar cadena, cursor ni réplica, y la credencial vigente dura todo lo que dura la instalación; la opción B agrega una ruta y un caso de prueba que ningún spec pide hoy. Solo conviene B si el dueño quiere rotar sin pasar por el operador de la nube.
- **Desbloquea:** cerrar la única mención a «rotation endpoint» de `design.md` y dejar el contrato de credenciales completo.

### P13 — Cantidades y dinero en `real` frente a centavos enteros

- **Hoy:** `v1.js` copia el tipo local sin tocarlo: `real` → `double precision`, sin redondear (`nube-inventario/src/plataforma/db/esquema/v1.js:15-17`). La auditoría de columnas es exacta: **18 columnas `real` en 10 tablas**, las 18 replicadas como `double precision`:

  | Grupo | Columnas (`v1.js` / `api-inventario/api/src/plataforma/db/esquema/`) |
  |---|---|
  | Dinero (4 columnas, 3 tablas) | `facturas.total` (`v1.js:147` / `compras.js:108`), `lineas_facturas.costo_unitario` y `.subtotal` (`v1.js:167-168` / `compras.js:128-129`), `pagos_factura.monto` (`v1.js:182` / `compras.js:143`) |
  | Cantidades (4 columnas, 3 tablas) | `consumibles.stock` y `.stock_minimo` (`v1.js:497-499` / `inventario.js:71-73`), `movimientos_consumibles.cantidad` (`v1.js:571` / `inventario.js:145`), `asignaciones_consumibles.cantidad` (`v1.js:702` / `asignaciones.js:61`) |
  | Porcentajes (10 columnas, 4 tablas) | `prestaciones.porcentaje` (`v1.js:269` / `personal.js:72`), `tipo_contrato_prestacion.porcentaje_override` (`v1.js:286` / `personal.js:89`), `parametros_legales.{porcentaje_salud,porcentaje_pension,porcentaje_arl,porcentaje_caja,porcentaje_sena,porcentaje_icbf,umbral_auxilio_transporte_smmlv}` (`v1.js:299-305` / `personal.js:102-108`), `contrato_prestacion_calculada.porcentaje` (`v1.js:338` / `personal.js:144`) |

- **Costo de migrar a centavos enteros:** toca 4 columnas de dinero en 3 tablas (más las 4 de cantidad si se reescalan a milésimas y las 10 de porcentaje si se vuelven puntos básicos) = 18 columnas en 10 tablas; una migración Drizzle nueva, una conversión `round(valor * 100)` por columna sobre toda la réplica y el cambio de tipo en `esquemas.js` de `numero` a `entero`. El número de filas afectadas no se puede medir sin ejecutar nada: es del orden del historial de compras, movimientos y asignaciones, y las tablas de movimientos son las de mayor crecimiento. El riesgo real no es el volumen, es el redondeo: los importes locales vienen de aritmética `real`, así que un `subtotal` recalculado puede caer a un centavo de distancia y cambiar el hash; la conversión obliga a subir `schemaVersion` (enlaza con P14) y a que el emisor convierta antes de hashear.
- **Opciones:** (A) dejar `double precision` y enmendar `consulta` R5 y CAD R3.5 para aceptar el valor local tal cual; (B) convertir dinero a centavos enteros y cantidades a milésimas antes de hashear, con `schemaVersion` 2 y migración de la réplica; (C) solo documentar que el dinero viaja como número decimal y fijar ese texto como contrato.
- **Recomendación:** A para v1. El valor local nunca se redondeó y la réplica lo devuelve idéntico, así que hoy no hay divergencia observable; B agrega una migración sobre 10 tablas, un riesgo de redondeo de un centavo y un salto de `schemaVersion` antes de que exista un solo emisor, y C deja la regla «dinero en centavos» de CAD R3.5 sin cumplir. Si el dueño quiere el cumplimiento literal de CAD R3.5, la opción es B y conviene decidirla junto con P14.
- **Desbloquea:** la regla de tipos de §2.7 y el contrato de `schemaVersion` 1; sin decisión, el emisor no sabe si convierte importes antes de hashear. No se toca `v1.js` en esta tarea.

### P14 — `schemaVersion` 1 = migración 0010 es una inferencia

- **Hoy:** `v1.js` lo declara como inferencia en su encabezado (`nube-inventario/src/plataforma/db/esquema/v1.js:4-6`); `api-inventario` no declara ninguna constante y la nube solo acepta `[1]` (`esquemas.js:19`).
- **Opciones:** (A) `api-inventario` declara `ESQUEMA_VERSION = 1` en su esquema y el emisor lo compara con `0000..0010` antes de enviar; (B) la versión se deriva de la última migración aplicada; (C) no declarar constante y dejarlo escrito solo en el contrato.
- **Recomendación:** A. Una constante local explícita es verificable en una prueba, hace que un cambio de esquema falle en el emisor y no en la nube, y coincide con la forma en que la nube ya selecciona los esquemas de fila (`TABLAS_POR_VERSION`). B acopla la versión al orden de los archivos de migración; C mantiene el riesgo de que un esquema nuevo envíe con versión 1.
- **Desbloquea:** la obligación «`schemaVersion` = 1 solo con el esquema 0000..0010» del contrato §5 y la regla de cambio de esquema de `docs/api-inventario/sincronizacion-nube.md` §4.2.

### P15 — Límites provisionales (5 MB, 500 eventos, 600 peticiones/min)

- **Hoy:** los valores están implementados como valores por defecto configurables: `SYNC_MAX_BYTES=5242880` y `SYNC_MAX_EVENTOS=500` (`nube-inventario/src/config/index.js:91-92`), y el límite por instalación es de 600 peticiones por minuto, fijo en código (`nube-inventario/src/modulos/sincronizacion/modulo.js:12-15`).
- **Opciones:** (A) confirmar los tres valores como definitivos para v1; (B) confirmar tamaño y eventos y llevar el límite por instalación a una variable de entorno; (C) subir los topes.
- **Recomendación:** B. Tamaño y eventos no los elige el emisor solo y ya son configurables, así que confirmarlos es gratis; el 600/minuto no tiene variable y es el único que un emisor con cola atrasada puede tocar sin romper nada, así que conviene poder ajustarlo en operación. Los valores por defecto se quedan como están.
- **Desbloquea:** los valores por defecto propuestos para el emisor (`NUBE_MAX_BYTES`, `NUBE_MAX_EVENTOS` en `docs/api-inventario/sincronizacion-nube.md` §4.1) y el apartado de límites de §1.4.

### P16 — Vectores de prueba sin congelar (tarea 2.8)

- **Hoy:** `vectores.json` tiene `cadenas[].hashes` en `null` y sin sha256 publicado (`nube-inventario/test/vectores/README.md:10`, `:29`), así que la tarea 2.8 está congelada a propósito; el procedimiento de generación y verificación cruzada está escrito en ese mismo README.
- **Opciones:** (A) mantener el congelado y desbloquearlo con el comando «puedes ejecutar»; (B) congelar con los hashes derivados por el núcleo, sin verificación cruzada; (C) copiar el núcleo y los vectores al emisor sin congelar.
- **Recomendación:** A. Publicar el sha256 sin verificación cruzada (B) contradice el procedimiento acordado, y C hace que `api-inventario` copie un archivo que va a cambiar. El congelado necesita ejecutar el comando de una sola vez, que el dueño todavía no autorizó.
- **Desbloquea:** la tarea 2.8, la copia del núcleo y de los vectores a `api-inventario` (contrato §5) y la prueba de sha256 igual al publicado.

### P17 — Detección y reconciliación de divergencias (propuesta)

- **Hoy:** no hay nada implementado. Es consecuencia aceptada de la captura no atómica (`docs/api-inventario/sincronizacion-nube.md` §2.3): una caída puede perder un cambio o registrar uno que nunca se confirmó; la propuesta local es N15 (`docs/api-inventario/sincronizacion-nube.md:252`).
- **Opciones:** (A) v1 sin conciliación: el operador la detecta comparando totales de la réplica; (B) resumen periódico por tabla (conteo y suma de importes) que el local compara con la réplica e informa; (C) recuento completo a pedido del operador desde el portal local.
- **Recomendación:** B como propuesta mínima para después del primer emisor, y A mientras el emisor no exista. B detecta la pérdida de un cambio con una consulta por tabla y no necesita que la nube escriba ni conozca al local; C cuesta mucho más y solo sirve para diagnosticar. No hay todavía evidencia de producción que pida más que B.
- **Desbloquea:** la obligación pendiente del emisor sobre divergencia; sin decisión, la no atomicidad queda aceptada pero sin red de seguridad.

### P12 (residuo) — Qué escrituras agrupa un evento

- **Hoy:** resuelto del lado de la nube: el aplicador aplica cada evento en una transacción (`protocolo-sincronizacion.md:324`). Queda al emisor decidir el agrupamiento, y la captura decidida (ventana de 5 s, `docs/api-inventario/sincronizacion-nube.md` §2.3) sugiere un evento por grupo de escrituras de la ventana.
- **Opciones:** (A) un evento por escritura capturada; (B) un evento por ciclo de envío de 5 s, con todas las escrituras de la ventana; (C) un evento por escritura de negocio, es decir, por transacción local.
- **Recomendación:** C seguido de B solo cuando la ventana vacía no generaría evento. C es lo que el aplicador ya espera: «agrupar lo que debe verse junto»; A parte una operación de negocio en varios eventos y rompe esa garantía, y B mezcla cambios sin relación en un mismo commit de Postgres.
- **Desbloquea:** la forma de la tabla `cambios` local junto con P1 y el tamaño típico de un lote.

### N5 — 409 que no converge

- **Hoy:** el contrato dice «retomar desde `esperado`» (`protocolo-sincronizacion.md:139`) y el cliente local todavía no existe; el hueco es que si el hash local de `esperado.seq - 1` no coincide con `esperado.hashPrevio`, reenviar no repara nada (`docs/api-inventario/sincronizacion-nube.md:242`).
- **Opciones:** (A) detenerse, registrar el evento y pedir intervención del operador; (B) reintentar con un lote recalculado desde el génesis; (C) reiniciar la cadena con una instalación nueva.
- **Recomendación:** A. B reescribe historia que la nube ya tiene y la recepción la rechazaría como bifurcación; C destruye la réplica y la cadena por un problema de secuencia. Detenerse es reversible y coincide con lo que el emisor debe hacer ante un 400.
- **Desbloquea:** la rama 409 del cliente de sincronización y su prueba de convergencia.

### N8 — Dónde vive la credencial de instalación

- **Hoy:** sin definir. La propuesta local es un archivo 0600 fuera de `inventario.db` (`docs/api-inventario/sincronizacion-nube.md:110`, `:170`), porque `inventario.db` viaja entero en cada `GET /api/backup`.
- **Opciones:** (A) archivo 0600 fuera de la base (`NUBE_CREDENCIAL_FILE`); (B) columna en la base local; (C) variable de entorno del proceso.
- **Recomendación:** A. B filtra la credencial en cada respaldo y restauración, y la nube no puede reemitirla; C obliga a reiniciar el proceso para canjear el token de arranque y deja la credencial en la configuración del servicio. A sigue el patrón que la API ya usa para secretos.
- **Desbloquea:** la custodia de la credencial (contrato §5) y la prueba «la credencial no aparece en respaldos».

### N13 — Eventos por inicio de sesión

- **Hoy:** cada login correcto actualiza `usuarios.ultimo_acceso` y, si toca rehashear, también `password_hash` (`api-inventario/api/src/modulos/auth/casos-de-uso.js:173-174`); con la captura por fila, cada login generaría un evento cuyo único cambio enviable es `ultimo_acceso`, o un evento vacío (`docs/api-inventario/sincronizacion-nube.md:250`).
- **Opciones:** (A) no capturar los inicios de sesión: los eventos no llevan `ultimo_acceso`; (B) capturarlos como cualquier escritura; (C) capturar `ultimo_acceso` en un evento junto con la siguiente escritura de negocio de ese usuario.
- **Recomendación:** A. `ultimo_acceso` es un dato de operación del local, no del inventario, y B agrega un evento encadenado por cada login, con un piso de sesiones vacío cuando solo cambió el hash; C exige un estado de diferimiento en la cola para un dato que la nube no muestra. El filtro de contraseñas ya existe y sigue aplicando igual.
- **Desbloquea:** los filtros obligatorios de la cola local y la lista de escrituras que se capturan (`docs/api-inventario/sincronizacion-nube.md` §2.3).

---

## Qué se desbloquea si el dueño acepta todas las recomendaciones

| Punto | Recomendación | Queda listo |
|---|---|---|
| P1 | Cerrar la forma `{tabla, op, clave, fila}` | Cola de salida y contenido de `cambios` local |
| P5 | 503 documentado en SYNC R5 | Tabla de respuestas y política de reintentos |
| P11 | v1 sin rotación | Contrato de credenciales cerrado |
| P13 | Mantener `double precision` en v1 | Regla de tipos de §2.7; sin migración de réplica |
| P14 | Constante local `ESQUEMA_VERSION` | Envío seguro ante cambios de esquema |
| P15 | Confirmar 5 MB / 500; 600/min a variable | Valores por defecto del emisor |
| P16 | Congelar con el comando autorizado | Tarea 2.8 y copia del núcleo al emisor |
| P17 | Resumen periódico por tabla (después del emisor) | Red de seguridad de la captura no atómica |
| P12 (residuo) | Un evento por transacción local | Forma de la cola y tamaño de lote |
| N5 | Detenerse y alertar | Rama 409 del cliente |
| N8 | Archivo 0600 fuera de la base | Custodia de la credencial |
| N13 | No capturar `ultimo_acceso` | Filtros de la cola local |

Con eso, el change de `api-inventario` (contrato §5) queda sin decisiones previas pendientes; P16 sigue necesitando el comando «puedes ejecutar» para cerrar 2.8.
