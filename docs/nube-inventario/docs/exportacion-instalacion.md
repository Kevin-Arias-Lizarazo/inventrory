# Exportación para una instalación nueva (cambio de máquina)

> **Estado: implementado en la rama `feat/nube-v1-05-activacion` (oleadas D6).** Comando `exportar-para-instalacion`. La exportación se crea **sin publicar**: todavía no hay ninguna ruta HTTP que la sirva. El *endpoint* de descarga llega después (decisión del dueño, oleadas L44).

Este documento es el **contrato del formato** que importará `api-inventario` (otro repositorio) para que una máquina local nueva continúe la instalación registrada. La nube solo exporta lo que tiene. Cómo se importa es responsabilidad del servidor local.

Decisiones del dueño:

- L44: «el nuevo archivo se crea a partir de un comando en la cli del administrador, esto crea pero no publica, posteriormente toca hacer un enpoint para la descarga».
- L45, contraseñas: «eso es cosa de la instalación local no de este repo, dicho esto sigo diciendo no viajan dicha data».
- L45, auditoría: «Sí, arranca vacío con una entrada inicial».
- L45, formato: «tu solo exportarías lo que exista, evidentemente exportarías usuario pero no los hashes de usuarios».

## 1. Comando

```
$ node src/cli/exportar-para-instalacion.js --ayuda
Uso: exportar-para-instalacion
```

También funciona como `pnpm exportar-para-instalacion`. En Docker se ejecuta en el servicio `respaldo`, que es el que monta el volumen `/respaldos` (`RESPALDOS_DIR`): `docker compose --profile respaldo run --rm respaldo node src/cli/exportar-para-instalacion.js`. El servicio `api` no monta ese volumen. Las reglas comunes de los comandos (configuración, salida y códigos) están en [`operacion-seguridad.md`](operacion-seguridad.md) §2.1.

- **Qué lee:** abre una sola transacción `REPEATABLE READ, READ ONLY`, así que todo sale de la misma instantánea, mientras la nube sigue recibiendo y aplicando lotes. Lee el `id` de la instalación registrada (es el único valor que lee del esquema `seguridad`), su cursor de aplicación (`operacion.sync_cursor`: último `seq` aplicado y su `hash`) y las 45 tablas de `schemaVersion` 1 (`TABLAS_V1`, [protocolo §2.7](../../contratos/protocolo-sincronizacion.md#27-schemaversion-y-tablas-replicadas)). No abre Mongo.
- **Qué nunca lee ni exporta:** credenciales de la instalación, identificadores de máquina, tokens de cambio, claves de la nube de los usuarios (`seguridad.credenciales_cloud`), el administrador de la nube, sesiones, dispositivos ni la auditoría de seguridad de la nube. La réplica no tiene columnas de contraseña. Además, el comando se niega a exportar si alguna columna replicada tiene un nombre que coincida con `/hash|clave|password|token|secret/i`.
- **Qué escribe:** `<RESPALDOS_DIR>/exportaciones/<marca>/` (sección 2).
- **Qué imprime,** una sola vez:

  ```
  Exportación para la instalación <instalacionId> creada (sin publicar) en <ruta>
  Cabeza de la cadena: seq <n>
  ```

| Salida | Causa | Mensaje en stderr |
|---|---|---|
| 0 | Exportación creada | — |
| 1 | No hay instalación registrada | `No hay una instalación registrada: no hay datos que exportar.` |
| 1 | La instalación registrada no tiene lotes aplicados (sin cursor o `seq` 0) | `La instalación registrada todavía no tiene lotes aplicados: no hay datos que exportar.` |
| 1 | La base no responde o no se pudo escribir | `Exportación no creada: <motivo fijo>` (nunca una cadena de conexión ni un valor) |
| 2 | Cualquier argumento (salvo `--ayuda` solo) o configuración inválida | `Uso: exportar-para-instalacion` |

Ante cualquier fallo no queda ninguna exportación, ni completa ni parcial.

## 2. Estructura

```
<RESPALDOS_DIR>/exportaciones/
  20261210T153045.123Z/          marca = instante UTC de la exportación (ISO 8601 básico, con milisegundos)
    ajustes.ndjson
    asignaciones_consumibles.ndjson
    ...                          un archivo por cada una de las 45 tablas: <tabla>.ndjson
    usuarios.ndjson
    manifiesto.json              se escribe al final
```

- Todo se escribe primero en `<marca>.parcial/`. Cada archivo se crea nuevo con permisos `0600` y se sincroniza a disco. El manifiesto se escribe al final, y solo entonces el directorio se renombra a `<marca>`. El directorio queda con `0700`.
- Un directorio que termina en `.parcial` **nunca** es una exportación: es el resto de una interrupción y no se importa. Si el comando falla, él mismo lo borra.
- Dos exportaciones en el mismo milisegundo no se pisan: la segunda falla y no escribe nada.
- La exportación tiene la misma sensibilidad que la base de datos (nombres, montos, usuarios). Se guarda junto a los respaldos, con los mismos permisos.

## 3. `manifiesto.json`

```json
{
  "formato": "nube-inventario/exportacion-instalacion",
  "versionFormato": 1,
  "generadoEn": "2026-12-10T15:30:45.123Z",
  "schemaVersion": 1,
  "instalacionId": "018f2c3a-...-uuid",
  "cabeza": { "seq": 42, "hash": "<64 hex>" },
  "auditoriaInicial": { "fecha": "2026-12-10T15:30:45.123Z", "seq": 42, "hash": "<64 hex>" },
  "tablas": {
    "ajustes": { "archivo": "ajustes.ndjson", "filas": 3, "sha256": "<64 hex>" },
    "...": { },
    "usuarios": { "archivo": "usuarios.ndjson", "filas": 2, "sha256": "<64 hex>" }
  }
}
```

| Campo | Significado |
|---|---|
| `formato`, `versionFormato` | Identifican este contrato. El importador rechaza otro valor. Un cambio incompatible sube `versionFormato`. |
| `generadoEn` | Instante UTC (ISO 8601) de la exportación. |
| `schemaVersion` | Versión del esquema replicado de las filas (hoy 1: las 45 tablas de `TABLAS_V1`). |
| `instalacionId` | UUID de la instalación registrada en la nube. La máquina nueva conserva esta misma instalación (§5). |
| `cabeza.seq`, `cabeza.hash` | Último evento **aplicado** a la réplica y su hash: los datos exportados son exactamente el estado después de ese `seq`. |
| `auditoriaInicial` | Datos de la entrada inicial de la auditoría local (§6): `fecha` (= `generadoEn`), `seq` y `hash` (= `cabeza`). |
| `tablas` | Una entrada por tabla, con las claves ordenadas por nombre: `archivo`, `filas` (cantidad de líneas) y `sha256` (hex en minúsculas de los bytes del archivo tal como están guardados). Siempre están las 45 tablas, aunque alguna esté vacía. |

Los únicos campos cuyo nombre contiene `hash` son `cabeza.hash` y `auditoriaInicial.hash`: son hashes de la cadena, no credenciales.

## 4. Reglas de los archivos NDJSON

- Una fila por línea, en UTF-8. Cada línea termina en `\n`, incluida la última. Una tabla vacía es un archivo vacío (0 bytes).
- Las filas van en el orden de la clave primaria (`id`, numérico ascendente).
- Cada línea es el JSON canónico RFC 8785 (JCS) de la fila: sin espacios y con las claves ordenadas. Es la misma forma canónica que usa la cadena de hashes ([protocolo §2.3](../../contratos/protocolo-sincronizacion.md#23-encadenado-de-hashes)) y la huella de los respaldos.
- Las claves son los **nombres SQL** de las columnas (`total_centavos`, `nivel_acceso`), los mismos que viajan en `fila` en los lotes de sincronización. Cada fila trae todas las columnas de su tabla; un `NULL` se escribe `null`.
- Tipos: los enteros (ids, centavos, cantidades, contadores) van como enteros JSON, sin conversión; los `real` van como números, exactamente como están guardados; los booleanos, como `true`/`false` (en SQLite son 1/0); los textos, incluidas las fechas, sin reinterpretar.
- `usuarios` trae los usuarios replicados **sin ningún campo de contraseña**. Los usuarios ROOT nunca llegan a la nube, así que tampoco vienen.

## 5. Verificación e importación

1. Rechazar cualquier directorio que termine en `.parcial` o que no tenga `manifiesto.json`.
2. Comprobar `formato`, `versionFormato` y `schemaVersion`.
3. Comprobar que `tablas` lista las 45 tablas de `schemaVersion` 1 y que, para cada archivo, el sha256 de sus bytes coincide con el del manifiesto y la cantidad de líneas con `filas`. Por ejemplo:

   ```
   $ sha256sum usuarios.ndjson            # Linux
   PS> Get-FileHash usuarios.ndjson       # Windows (SHA256 por defecto; comparar en minúsculas)
   ```

   `verificarExportacion(ruta)` de [`src/modulos/exportacion/exportacion.js`](../../../nube-inventario/src/modulos/exportacion/exportacion.js) hace la misma comprobación.
4. Recomendación para el importador: cargar todas las tablas en una sola transacción local, sobre una base vacía.

## 6. Cómo continúa la máquina nueva

1. **Usuarios sin contraseña.** Las contraseñas locales no viajan: son de la instalación local. La instalación local resuelve cómo obtiene cada usuario su contraseña. La nube no interviene.
2. **Auditoría local.** La auditoría local no se replica («es un log; no se replica», [protocolo §2.7](../../contratos/protocolo-sincronizacion.md#27-schemaversion-y-tablas-replicadas)). La máquina nueva la empieza vacía, con **una entrada inicial** que registra la importación con `auditoriaInicial.fecha`, `auditoriaInicial.seq` y `auditoriaInicial.hash`.
3. **Cadena de sincronización.** La máquina nueva sigue la cadena de la misma instalación desde la cabeza: su primer evento nuevo lleva `seq = cabeza.seq + 1` y `hashPrevio = cabeza.hash`.
4. **Activación.** El operador de la nube ejecuta `habilitar-cambio-instalacion <identificador-antiguo> <identificador-nuevo>` ([`operacion-seguridad.md`](operacion-seguridad.md) §2.7). La máquina nueva se activa con el token de cambio y su identificador, y recibe **el mismo** `instalacionId` del manifiesto con una credencial nueva. La credencial de la máquina antigua deja de servir.

**Antes de exportar,** la máquina antigua tiene que haber dejado de enviar lotes, y la nube tiene que haber aplicado todo lo que confirmó: `pendientesAplicar` = 0 en `GET /api/replica/estado` o en `GET /api/sincronizacion/estado`. La cabeza exportada es el último `seq` **aplicado**. Si el libro tiene lotes confirmados pero todavía no aplicados, la máquina nueva continuaría desde un `seq` ya ocupado y la nube rechazaría sus lotes con `409` (`Cadena divergente` o `Lote fuera de secuencia`, con `esperado`). En ese caso no se guarda nada. La solución es esperar a que se apliquen los pendientes y volver a exportar. No hay retroceso (oleadas L43 (6)).

El procedimiento completo de cambio de máquina está en [`operacion-seguridad.md`](operacion-seguridad.md) §3.
