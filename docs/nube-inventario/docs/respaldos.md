# Respaldos de nube-inventario

> **Estado: change `nube-v1`, tarea 10.4.** Este documento describe la tarea única `respaldo` tal como la implementan [`src/respaldo.js`](../../../nube-inventario/src/respaldo.js) y [`src/modulos/respaldos/`](../../../nube-inventario/src/modulos/respaldos/), y cómo programarla y restaurar con ella.
> Fuentes: [`src/respaldo.js`](../../../nube-inventario/src/respaldo.js), [`src/modulos/respaldos/`](../../../nube-inventario/src/modulos/respaldos/), [`Dockerfile`](../../../nube-inventario/Dockerfile) (etapa `respaldo`) y [`docker-compose.yml`](../../../nube-inventario/docker-compose.yml) (servicio `respaldo`). Si este documento las contradice, mandan ellas.
> Requisitos: spec [`respaldos`](../openspec/changes/nube-v1/specs/respaldos/spec.md) y diseño D7 de [`design.md`](../openspec/changes/nube-v1/design.md).

## 1. Qué es la tarea `respaldo`

`respaldo` es un servicio de compose con el perfil `respaldo`. Se construye desde la etapa `respaldo` del `Dockerfile`, que parte de la misma imagen de Postgres que el servidor (`postgres:18-alpine`), así que `pg_dump` y `pg_restore` tienen su misma versión. Corre como usuario `postgres`, con sistema de archivos de solo lectura, `/tmp` en memoria y el volumen `respaldos` montado en `/respaldos`.

Cada invocación hace un solo trabajo y termina. Nada la reinicia (`restart: "no"`) y la API nunca la espera, porque es otro proceso. La API no tiene rutas para iniciar, restaurar ni borrar respaldos; restaurar es un procedimiento del operador ([sección 5](#5-restauración)).

| Comando dentro del contenedor | Uso |
|---|---|
| `node src/respaldo.js` | Respaldo diario. Es el `CMD` de la imagen: se ejecuta si no se indica otro comando |
| `node src/respaldo.js restaurar [--instalacion <uuid>]...` | Restauración en una base **vacía** ([sección 5](#5-restauración)) |
| `node src/respaldo.js reanudar [--instalacion <uuid>]...` | Continúa una restauración interrumpida |
| `node src/respaldo.js --ayuda` | Muestra el uso |

`--instalacion` solo vale con `restaurar` y `reanudar`, siempre seguido de un UUID en minúsculas, y puede repetirse. Cualquier otro argumento termina con código 2 y la línea de uso.

### Variables

| Variable | Origen | Uso |
|---|---|---|
| `DATABASE_URL` | `.env` (compose la exige) | Base de Postgres respaldada; en `restaurar` y `reanudar`, base de destino |
| `MONGO_URL`, `MONGO_DB` | `.env` | Libro de lotes. Basta el usuario de la aplicación: la tarea solo lee el libro |
| `RESPALDOS_DIR` | compose: `/respaldos` | Carpeta de los respaldos |
| `RESPALDO_BD_VERIFICACION` | `-e` al invocar (no está en compose) | Base temporal de verificación. Por defecto `verificacion`. Solo minúsculas, números y guion bajo |
| `RESPALDO_REINTENTO_SEG` | `-e` al invocar (no está en compose) | Espera antes del único reintento, de 0 a 3600 segundos. Por defecto 300 |

La tarea valida las demás variables igual que la API (`cargarConfig`), con sus valores por defecto. El usuario de Postgres de `DATABASE_URL` necesita el permiso `CREATEDB`: la tarea se conecta a la base `postgres` del mismo servidor para crear y borrar la base de verificación. El usuario creado por `POSTGRES_USER` es superusuario y lo tiene.

## 2. Qué hace un respaldo diario

Un respaldo por día **UTC**. Los archivos de cada día quedan en `/respaldos`:

| Archivo | Contenido |
|---|---|
| `pg-AAAA-MM-DD.dump` | `pg_dump --format=custom` de toda la base (esquemas `replica`, `seguridad`, `operacion` y el registro de migraciones) |
| `libro-AAAA-MM-DD.ndjson` | Exportación del libro de lotes, un documento por línea, hasta la cabeza de cada instalación |
| `manifiesto-AAAA-MM-DD.json` | Metadatos: tipo (`diario` o `semanal`), `creadoEn`, `snapshotSeq`, sha256 y tamaño del volcado y del NDJSON, cursor y cabeza del libro por instalación, y huellas por tabla |

Pasos, en orden. El nombre de cada etapa es el que se informa si falla:

1. **Ya existe:** si el respaldo del día UTC actual ya es válido, no hace nada, escribe `El respaldo del AAAA-MM-DD ya existe y es válido` y termina con 0. Por eso se puede programar más de una vez al día sin duplicar respaldos.
2. **`volcado`:** abre una transacción `REPEATABLE READ` de solo lectura en la base viva y lee en ella los cursores aplicados y las huellas por tabla. Una huella es el sha256 del JSON canónico de las filas de la tabla ordenadas por clave primaria. Después ejecuta `pg_dump` sobre esa misma instantánea exportada, de modo que el `snapshotSeq` del respaldo es exactamente el cursor aplicado y ningún lote queda a medias. Los lotes que llegan mientras tanto entran al libro con normalidad y quedan con un seq mayor.
3. **`libro`:** lee la cabeza del libro de cada instalación y exporta el NDJSON. Falla si un cursor aplicado está por delante del libro.
4. **`verificacion`:** recrea la base temporal (`RESPALDO_BD_VERIFICACION`), restaura en ella el volcado con `pg_restore` y comprueba que reproduce los cursores y las huellas de la instantánea. Verifica la cadena completa del libro de cada instalación (`verificarCadena`, contigua, hasta la cabeza), reproduce el libro desde el cursor hasta la cabeza y, si la réplica viva está en esos mismos cursores, compara las huellas con las de la base viva. La base temporal se borra siempre, también si algo falla.
5. **`manifiesto`:** escribe el manifiesto, **siempre al final**, y vuelve a calcular los sha256 de los archivos guardados. El respaldo es `semanal` si es el primero válido de su semana ISO (de lunes a domingo) y `diario` en otro caso. Registra el éxito en `operacion.respaldos_estado`.
6. **`retencion`:** conserva los 7 respaldos válidos más recientes y el primer respaldo válido de cada una de las 4 semanas ISO más recientes. Borra los demás días, incluidos los incompletos y corruptos y los `.parcial` de una caída. Cada borrado elimina primero el manifiesto y queda anotado en `operacion.respaldos_estado`.

Garantías de almacenamiento:

- Cada archivo se escribe como `<nombre>.parcial`, se sincroniza al disco y se renombra. Una interrupción nunca deja un archivo con su nombre final.
- Un día sin manifiesto completo es `incompleto`; si falta un archivo o su sha256 no coincide con el manifiesto, es `corrupto`. Ninguno de los dos se usa para restaurar.
- Los archivos quedan con permisos `0600` y la carpeta con `0700`: tienen la misma sensibilidad que la base de datos, incluidos los datos de `seguridad`.
- El libro de Mongo solo se lee. Ni el respaldo, ni la retención, ni la restauración borran o reescriben el libro.
- La salida no contiene credenciales, cadenas de conexión ni mensajes del controlador. `pg_dump` y `pg_restore` reciben la clave por un `PGPASSFILE` temporal, nunca por argumentos ni por el entorno.

### Fallos y reintento

Si una etapa falla, la tarea:

- escribe `El respaldo falló en la etapa <etapa>: <motivo>` en la salida de errores;
- registra el fallo con su etapa y motivo en `operacion.respaldos_estado`;
- no escribe manifiesto y no ejecuta la retención, así que los respaldos válidos anteriores quedan intactos;
- espera `RESPALDO_REINTENTO_SEG` segundos y, **solo si sigue siendo el mismo día UTC**, escribe `Reintentando el respaldo una vez` y lo intenta otra vez. Nunca hay más de un reintento por invocación.

## 3. Códigos de salida

| Código | Significado |
|---|---|
| `0` | Respaldo creado y verificado (`Respaldo del AAAA-MM-DD creado y verificado`), o el del día ya existía; o todavía ninguna instalación se conectó y no se respaldó nada ([sección 4](#4-programarlo-desde-el-anfitrión)); restauración o reanudación completa |
| `1` | El respaldo falló también tras el reintento (o no hubo reintento porque cambió el día UTC); la restauración no quedó completa; o un error de la operación (`La operación falló: <motivo>`) |
| `2` | Uso incorrecto (argumentos) o configuración inválida; no se toca nada |

`docker compose run` devuelve el código de salida del contenedor, así que el programador del anfitrión lo ve directamente.

## 4. Programarlo desde el anfitrión

> **Decisión del dueño (oleadas L34):** «los respaldos del host seria la excepcion a dicha regla, mientras haya tenido una conexion con el servidor local». El programador del anfitrión que ejecuta `docker compose run --rm respaldo` una vez al día es la **única excepción documentada** a la regla de no arrancar nada automáticamente. Ningún otro contenedor, servicio ni script se programa ni se reinicia solo, y el repositorio no registra la tarea: la registra el operador, a mano, con los ejemplos siguientes.

**Condición de la excepción.** La propia tarea comprueba que haya habido una conexión con el servidor local. Se considera que hubo conexión cuando el libro de lotes guarda al menos un lote de alguna instalación activada o existe un cursor de sincronización (`operacion.sync_cursor`). Una instalación revocada que sí sincronizó antes sigue contando, para que sus datos se sigan respaldando. Mientras no haya ninguna conexión (sin instalación activada, o con una instalación activada que nunca envió un lote), la ejecución diaria no crea respaldo, no escribe fila en `operacion.respaldos_estado`, no crea la base de verificación, escribe en la salida estándar la línea

```text
Todavía no hubo conexión con el servidor local: no hay datos que respaldar, no se creó ningún respaldo
```

y termina con código `0`. Restaurar y reanudar no dependen de esta condición.

Notas comunes:

- Ejecute el comando desde la carpeta del repositorio: compose lee ahí `docker-compose.yml` y `.env`, y sin las variables obligatorias se detiene con `set <VARIABLE>`.
- Sin `--no-deps`, `docker compose run` arranca `postgres` y `mongo` si están detenidos (por el `depends_on` del servicio) y los deja corriendo. Con `--no-deps` no arranca nada: si la base no está levantada, el respaldo falla con código 1 y queda anotado. Los ejemplos usan `--no-deps` para no arrancar servicios por su cuenta.
- El día es UTC. Elija una hora lejana a la medianoche UTC para que el reintento (5 minutos por defecto) caiga el mismo día. En Colombia (UTC-5), las 03:00 locales son las 08:00 UTC.
- Puede programar una segunda ejecución el mismo día (por ejemplo a las 15:00): si el primer respaldo salió bien, termina con 0 sin hacer nada.

### Windows: Programador de tareas

Registro desde una consola de PowerShell o `cmd`, con las rutas de su equipo:

```bat
schtasks /Create /TN "nube-inventario respaldo" /SC DAILY /ST 03:00 /TR "cmd /c cd /d C:\nube-inventario && docker compose --profile respaldo run --rm --no-deps respaldo >> C:\nube-inventario-logs\respaldo.log 2>&1"
```

- Docker Desktop debe estar en ejecución con la sesión del usuario que ejecuta la tarea.
- El "Resultado de la última ejecución" de la tarea es el código de salida de la [sección 3](#3-códigos-de-salida).
- Para quitar la tarea: `schtasks /Delete /TN "nube-inventario respaldo"`.

### Linux: cron

Línea de `crontab -e` del usuario que puede usar Docker:

```cron
0 3 * * * cd /opt/nube-inventario && docker compose --profile respaldo run --rm --no-deps respaldo >> /var/log/nube-inventario/respaldo.log 2>&1
```

cron usa la zona horaria del sistema; revise que la hora elegida caiga lejos de la medianoche UTC.

### Ejecución manual y ayuda

```sh
docker compose --profile respaldo run --rm respaldo
docker compose --profile respaldo run --rm respaldo node src/respaldo.js --ayuda
docker compose --profile respaldo run --rm -e RESPALDO_REINTENTO_SEG=60 respaldo
```

El comando corto `docker compose run --rm respaldo` también sirve: nombrar un servicio en `run` activa su perfil. Los ejemplos indican `--profile respaldo` para que se vea que es un servicio de perfil.

## 5. Restauración

Se restaura siempre en una base **vacía**, nunca encima de la base viva. La tarea considera vacía una base sin los esquemas `replica`, `operacion`, `seguridad` ni `migraciones`; si encuentra alguno, termina con `La base de destino no está vacía: la restauración solo carga en una base vacía`.

### Procedimiento

1. Detenga la API para que no escriba mientras cambia de base: `docker compose stop api`.
2. Cree una base vacía en el mismo servidor, por ejemplo `nube_restaurada`:

   ```sh
   docker compose exec postgres createdb -U "<POSTGRES_USER>" nube_restaurada
   ```

3. Ejecute la restauración apuntando `DATABASE_URL` a esa base (mismo usuario y servidor que en `.env`, otra base):

   ```sh
   docker compose --profile respaldo run --rm -e DATABASE_URL=postgres://<usuario>:<clave>@postgres:5432/nube_restaurada respaldo node src/respaldo.js restaurar
   ```

4. Revise el resultado. La tarea escribe una línea JSON con `estado` (`completo` o `fallido`), `snapshot` (fecha del respaldo usado, o `null`), `descartados` (días saltados y motivo) e `instalaciones` (por instalación: `ultimoSeq`, `aplicados` y `fallo`). Si `estado` no es `completo`, escribe además `La restauración NO está completa: revise el fallo informado por instalación` y termina con 1: **no use esa base como restaurada.**
5. Con `estado: "completo"`, cambie `DATABASE_URL` en `.env` para que apunte a `nube_restaurada` y arranque la API: `docker compose up -d api`.

### Reglas de selección y respaldo de reserva

La tarea revisa los días guardados del más reciente al más antiguo:

1. Salta los días `incompleto` y `corrupto` y los anota en `descartados`. La marca `corrupto` se anota en `operacion.respaldos_estado` de la base de destino solo después de que esa base tiene su esquema (restaurado del respaldo elegido o creado con las migraciones), así que un día corrupto nunca impide usar un respaldo anterior.
2. Salta, con motivo `inconsistente`, el respaldo cuyo cursor no enlaza con el libro: el libro no tiene el seq del cursor o su hash no coincide.
3. Con el primer respaldo utilizable, ejecuta `pg_restore` en la base vacía y reproduce el libro desde el cursor del respaldo, en orden de seq. Antes de aplicar verifica la cadena del tramo (`verificarCadena`, contigua, empezando en el hash del cursor). Reproduce las instalaciones del manifiesto y las indicadas con `--instalacion`.
4. Si ningún respaldo sirve, reconstruye desde el origen: crea el esquema con las migraciones y reproduce todo el libro desde el seq 1, y `snapshot` queda `null`. Necesita conocer las instalaciones: las toma de los manifiestos que existan y de `--instalacion`. Sin ninguna, termina con `No hay respaldo ni instalación conocida: indique la instalación a reproducir`.

Si la reproducción encuentra un hueco o una ruptura de la cadena, aplica solo el tramo verificado, se detiene en el último seq correcto e informa en `fallo`:

| `fallo.motivo` | Significado | `fallo.seq` |
|---|---|---|
| `inconsistente` | El cursor de la base de destino no enlaza con el libro | El cursor |
| `seq-no-contiguo` | Falta un seq en el libro | El seq esperado |
| `hash-previo` | El `hashPrevio` no coincide con el hash del evento anterior | El evento roto |
| `hash` | El hash recalculado no coincide | El evento roto |
| `orden` | El libro devolvió eventos fuera de orden | El evento roto |

### Reanudar

Si la restauración se interrumpe (caída, corte), no vuelva a empezar: continúe sobre la misma base con

```sh
docker compose --profile respaldo run --rm -e DATABASE_URL=postgres://<usuario>:<clave>@postgres:5432/nube_restaurada respaldo node src/respaldo.js reanudar
```

`reanudar` reproduce desde el cursor que la base de destino ya tiene, por instalación; lo ya aplicado no se repite. Si la base está vacía, termina con `La base de destino está vacía: no hay restauración que reanudar`.

## 6. Copia fuera del equipo

> **Aviso.** El volumen `respaldos` vive en el mismo equipo que Postgres y Mongo. Un fallo del disco o la pérdida del equipo se lleva a la vez la base, el libro y los respaldos. **Copie los respaldos fuera del equipo.** Si se cifran y dónde se guardan es una decisión de hospedaje todavía abierta (spec `respaldos`, R8).

- Copie los tres archivos de cada día juntos (`pg-`, `libro-` y `manifiesto-AAAA-MM-DD`). Sin el manifiesto, el día no es válido; sin el volcado o con otro sha256, es corrupto.
- La copia tiene la misma sensibilidad que la base: datos del negocio, usuarios replicados y credenciales con hash del esquema `seguridad`. Protéjala igual.
- La restauración reproduce el libro **desde Mongo**, no desde el NDJSON. El NDJSON es una copia de consulta: ningún comando del repositorio lo vuelve a cargar. Proteja también el volumen `libro-data` de Mongo, porque es la fuente de verdad.
- Para restaurar desde una copia externa, devuelva los archivos a `/respaldos` antes de ejecutar `restaurar`.
