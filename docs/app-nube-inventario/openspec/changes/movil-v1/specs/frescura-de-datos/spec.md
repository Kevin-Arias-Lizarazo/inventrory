# Spec: frescura-de-datos

Cambio: `movil-v1` | Repositorio: `app-nube-inventario` | Tipo: capacidad nueva

Abreviaturas de fuentes: ver `design.md`.

**Dependencia:** la nube define la frescura en `CON` R7 y ya la implementa en `nube-inventario/src/modulos/consulta/frescura.js`: cada lectura envía las cabeceras `X-Replica-Seq` y `X-Replica-Fecha` (`frescura.js:28-29`, puestas por `ponerCabeceras`, `:46-50`, y ausentes mientras la réplica no aplicó ningún lote) y `GET /api/replica/estado` da el detalle (`frescura.js:97`). La nube expone ambas cabeceras al cliente (`nube-inventario/src/plataforma/http/app.js:76`). `GET /api/sincronizacion/estado` no sirve al móvil porque exige la credencial de la instalación (`PROT` §2.6; `design.md` D-4). Si una respuesta llega sin estos valores, rige R4 (`M6`).

## Requisitos

### R1. Mostrar la antigüedad de la réplica

1. **R1.1** Cada pantalla de datos MUST mostrar la fecha y hora de la última aplicación de la réplica (`ultimaAplicacion`) que acompaña la respuesta (`CON` R7).
2. **R1.2** La fecha llega en UTC ISO-8601 y la app MUST mostrarla en la hora local del teléfono (`CAV1` §5, «Fechas en ISO-8601 UTC»).
3. **R1.3** La app MUST tomar el valor de la misma respuesta que trae los datos, no de una consulta anterior, porque la nube garantiza que no informa un `seq` más nuevo que los datos (`CON` R7, escenario «consistent snapshot»).
4. **R1.4** Una pantalla MAY consultar `GET /api/replica/estado` para el detalle (último `seq` aplicado y confirmado, pendientes, huecos) (`CON` R7).

#### Escenario: datos con antigüedad
- GIVEN la última aplicación fue el seq 4812 a las 2026-05-01T03:00:00Z
- WHEN se abre Proveedores
- THEN la pantalla muestra «Datos al 01/05/2026» con la hora local correspondiente

### R2. Réplica sin sincronizar

1. **R2.1** Si la nube informa valores nulos o ausentes (ningún lote aplicado), la app MUST mostrar «La nube aún no recibió datos» en lugar de listas vacías sin explicación (`CON` R7, escenario «no data yet»).

#### Escenario: instalación sin lotes
- GIVEN una nube sin ningún lote aplicado
- WHEN se abre cualquier listado
- THEN la nube devuelve páginas vacías AND la app muestra «La nube aún no recibió datos»

### R3. Réplica desactualizada

1. **R3.1** La app MUST marcar la pantalla como «desactualizada» cuando `ultimaAplicacion` supera el umbral configurado (`CON` R7: la nube no fija el umbral; valor: `M9`).
2. **R3.2** El umbral MUST ser configuración del cliente, no un valor recibido de la nube (`CON` R7).
3. **R3.3** Si la nube informa un error de aplicación (`ultimoErrorAplicacion` en el estado de sincronización), la app MAY mostrarlo en `GET /api/replica/estado` solo si esa ruta lo expone (`PROT` §2.6; `CON` R7 «pending/gap information»).

#### Escenario: réplica vieja
- GIVEN un umbral de 24 h y una última aplicación hace 30 h
- WHEN se abre Herramientas
- THEN la pantalla muestra los datos con el aviso «desactualizada»

### R4. Frescura no disponible

1. **R4.1** Si la respuesta no trae los valores de frescura, la app MUST mostrar «Antigüedad desconocida» y MUST NOT inventar una fecha (por ejemplo, la hora de la petición) (`M6`).
2. **R4.2** Si se usa caché (`M4`), cada dato guardado MUST conservar la antigüedad de réplica con la que llegó y mostrarse además con la hora en que se guardó.

#### Escenario: nube sin frescura implementada
- GIVEN una nube que responde listados sin valores de frescura
- WHEN se abre cualquier listado
- THEN la pantalla muestra «Antigüedad desconocida»
