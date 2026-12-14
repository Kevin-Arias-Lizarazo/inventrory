# Propuesta de pantallas: app-nube-inventario (Android)

> **Estado:** diseño **aprobado por el dueño** (2026-12-10, «luz verde para este diseño»; D5 en `design.md`), sin código de la app. Se dibujó en OpenPencil (lienzo de la aplicación de escritorio, página «Page 1») a partir de [`openspec/changes/movil-v1/vistas.md`](../openspec/changes/movil-v1/vistas.md) y de la decisión D4 de [`design.md`](../openspec/changes/movil-v1/design.md): Android nativo, compatible con MIUI, nombre `app-nube-inventario`, muy ligera pero bien trabajada.
> Las capturas de cada marco están en [`capturas/`](capturas/) (PNG, 360 × 800; el tablero de estados mide 4040 × 934).

## Criterios

- **Ligera:** solo componentes de Material 3 (barra superior, pestañas, chips, filas de lista, tarjetas tonales, campos con contorno, botones y snackbar). Sin ilustraciones, fotos ni imágenes decorativas. Los iconos son de trazo (familia Lucide en el lienzo; en la app, equivalentes de Material Symbols o vectores propios).
- **MIUI:** nada depende de trabajo en segundo plano ni de notificaciones. La frescura se consulta al abrir o al deslizar hacia abajo para actualizar en cada lista, siempre con la app en primer plano.
- **Solo lectura:** ninguna pantalla tiene botones de crear, editar ni borrar. La única escritura es de sesión (S1, S2, S3 y cerrar sesión).
- **Datos de ejemplo:** realistas y coherentes entre pantallas (el mismo taladro, empleado y proyecto aparecen en V3, V10, V16, V18 y V19). Las sumas cuadran: la suma de las categorías da el valor del inventario y los tres subtotales dan el total del proyecto.

## Sistema de diseño

### Color (tema claro, un solo acento)

| Rol | Hex | Uso |
|---|---|---|
| Primario | `#1D4ED8` | Acento único: botón principal, pestaña activa, foco. Es el azul del cliente web (`--azul`) |
| Sobre primario | `#FFFFFF` | Texto sobre el primario |
| Contenedor primario | `#DCE4FF` | Tarjeta principal (valor del inventario, costo del proyecto), chip seleccionado, indicador de la navegación |
| Sobre contenedor primario | `#0B2A7A` | Texto sobre el contenedor primario |
| Fondo | `#FBFBFE` | Fondo de pantalla |
| Superficie 1 | `#F3F4F9` | Listas y tarjetas, navegación inferior |
| Superficie 2 | `#ECEEF4` | Campo de búsqueda, chip de frescura, iconos de fila |
| Superficie 3 | `#E4E7EF` | Esqueleto de carga |
| Texto | `#1A1C22` | Texto principal |
| Texto secundario | `#5A5F6B` | Subtítulos, etiquetas |
| Contorno | `#757A86` / `#D7DAE2` | Campos y chips sin seleccionar, divisores |
| Error | `#B3261E` sobre `#F9DEDC` | Errores, «Pendiente», «Anulada» |
| Correcto | `#146C2E` sobre `#D7F2DF` | «Al día», «Entregada», «Contratado» |
| Advertencia | `#7A5200` sobre `#FFEBC2` | «Bajo mínimo», «Vence en N días», datos desactualizados, 429 y cuarentena |

Los colores de estado se usan solo en etiquetas pequeñas y avisos, nunca como fondo de una sección.

### Tipografía (Roboto, fuente del sistema)

| Estilo | Tamaño / línea | Peso | Uso |
|---|---|---|---|
| Display | 32 / 40 | 500 | Cifra principal (valor del inventario, costo total) |
| Titular | 28 / 36 | 400 | Título de las pantallas de sesión |
| Título grande | 22 / 28 | 400 | Barra superior, títulos de estado |
| Cuerpo grande | 16 / 24 | 400 | Título de fila, valor de campo |
| Cuerpo | 14 / 20 | 400 | Subtítulos, descripciones |
| Etiqueta | 14 / 20 | 500 | Botones, chips, pestañas, encabezados de sección |
| Pequeño | 12 / 16 | 400–500 | Línea superior de fila, textos de apoyo, navegación |
| Insignia | 11 / 16 | 500 | Etiquetas de estado |

### Espaciado y forma (retícula de 8 dp)

- Márgenes laterales: 16 dp en listas, 24 dp en las pantallas de sesión. Separación entre bloques: 12 dp (listas) o 16–24 dp (formularios).
- Alturas: barra de estado 24, barra superior 64, pestañas 48, navegación inferior 80, fila de lista ≥ 64, campo 56, botón 48, chip 32, botón de icono 48 × 48 (objetivo táctil mínimo).
- Radios: listas y tarjetas 16, avisos e iconos de fila 12, chips 8, campos 4, botones y búsqueda en píldora.
- Sin sombras: la jerarquía sale de los tonos de superficie.

### Formato de valores

- **Dinero:** la nube envía centavos enteros; se divide por 100 solo al mostrar, con punto de miles y coma decimal, y los decimales aparecen solo si los centavos no son cero (`125000` → `$ 1.250`; `65245050` → `$ 652.450,50`).
- **Cantidades:** se muestran tal como llegan, con decimales si los traen (`18,5`, `12,5`), sin inferir unidades. La unidad solo aparece cuando la envía el campo `unidad`.
- **Fechas:** se muestran tal como las envía la réplica (`AAAA-MM-DD`); los instantes se muestran en UTC.
- **Imágenes:** `fotoUrl` y `firmaUrl` llegan `null`; se muestra el marcador «Sin imagen» y nunca se llama a `/archivos/*`.

## Navegación

```
S1 Activar este equipo ──éxito──▶ S2 Iniciar sesión ──éxito──▶ V1 Inicio
                                    │ 403 «Debe cambiar la clave temporal»
                                    ▼
                                  S3 Crear clave ──éxito──▶ V1 Inicio
Cualquier pantalla ──401 «Dispositivo no activado»──▶ S5 ──▶ S1
Cualquier pantalla ──401 «No autorizado» (falla el refresco)──▶ S2

Navegación inferior (5 destinos):
  Inicio ─── V1 ──▶ V9 Alertas ──▶ V3–V6 / V14
  Buscar ─── V2 ──▶ V19 · V23 · V4 · V5 · V6 · V3 según el recurso
  Inventario ─ pestañas: Herramientas (V3) · Materiales (V4) · Consumibles (V5) · EPP (V6) ──▶ detalle
  Personal ── pestañas: Empleados (V10) · Entregas (V14) · Asignaciones (V16) · Histórico (V18) ──▶ detalle
  Más ────── Proyectos (V19) · Compras (V20) · Proveedores (V23) · Estado de la réplica (V25) · Cerrar sesión (S4)
Chip de frescura (todas las listas) ──▶ V25
```

## Pantallas en el lienzo

Los marcos están ordenados de izquierda a derecha en el orden del flujo: fila 1 (y = 0) sesión, fila 2 (y = 1000) navegación principal, fila 3 (y = 2000) «Más» y sus destinos, y fila 4 (y = 3000) tablero de estados.

| Marco | Captura | Cubre de `vistas.md` |
|---|---|---|
| `S1 · Activar este equipo` | `S1-activar-equipo.png` | S1: `codigo` y `etiqueta?` de 1 a 100 caracteres; 90 días; éxito → S2. El error 401 `Codigo de activacion invalido o vencido` usa el texto de error del campo, igual que en S3 (no se dibujó aparte) |
| `S2 · Iniciar sesión` | `S2-iniciar-sesion.png` | S2: `username` y `password`; sesión absoluta de 24 h; credenciales sin guardar (D1). `Credenciales invalidas` usa el aviso de error del tablero de estados (401); el 429 usa el marco «429» del tablero |
| `S3 · Crear clave` | `S3-crear-clave.png` | S3 (D2, D7: en la app): `username`, `claveActual`, `claveNueva`; error exacto `La clave debe tener al menos 8 caracteres`; aviso de que se cierran las demás sesiones |
| `S5 · Dispositivo revocado` | `S5-dispositivo-revocado.png` | S5: 401 `Dispositivo no activado` → estado local borrado → «Activar este equipo» |
| `V1 · Inicio` | `V1-inicio.png` | V1: `valorInventario`, `totalProductos`, `productosSinCosto`, rango `desde`/`hasta`, `comprasRango`, `gastoFacturasRango`, contadores `alertasReposicion` y `alertasVencimientoEpp`, `valorPorCategoria`; frescura de V25 |
| `V9 · Alertas` | `V9-alertas.png` | V9 dentro de V1: reposición (`tipo`, `nombre`, `marca`, `stock`, `stockMinimo`; en herramientas «Disponibles») y vencimiento de EPP (`EPP`/`ENTREGA`, `diasRestantes`, `empleadoNombre`) |
| `V2 · Búsqueda` | `V2-busqueda.png` | V2: `GET /api/buscar?q`, resultados agrupados en el orden de `recurso`, sin paginación; aviso M17: no busca empleados ni entregas |
| `V3 · Herramientas` | `V3-herramientas.png` | V3 lista: filtro `estado` (disponibles, asignadas, dañadas, perdidas), `marca`, `orden`; cantidades y `ultimoCosto` |
| `V3 · Detalle de herramienta` | `V3-detalle-herramienta.png` | V3 detalle: «Sin imagen», cantidades total, disponible, asignada, dañada y perdida, `stockMinimo`, `ultimoCosto`, `costoPromedio`, asignaciones (`devuelta`, `fechaDevolucion`) y movimientos |
| `V4 · V5 · V6 · Materiales, Consumibles y EPP` | `V4-V5-V6-materiales-consumibles-epp.png` | Patrón compartido de V4, V5 y V6 (se muestra Materiales): filtros `marca` y `unidad`, `stock` con decimales, `stockMinimo`, `ultimoCosto`. Consumibles agrega `codigo` en la línea superior; EPP quita `unidad` y agrega «Vence `fechaVencimiento`» como en V14 |
| `V10 · Empleados` | `V10-empleados.png` | V10 lista: `q` sobre código, nombre, documento, cargo y correo; filtros `contratados` y `cargo` |
| `V10 · Detalle de empleado` | `V10-detalle-empleado.png` | V10 detalle y `/equipamiento`: EPP, herramientas y ropa entregados |
| `V14 · Entregas de EPP` | `V14-entregas-epp.png` | V14: filtros `empleadoId`, `eppId`, fechas; `fechaVencimiento` y aviso de vencimiento |
| `V16 · Asignaciones de herramientas` | `V16-asignaciones-herramientas.png` | V16: filtro `devuelta`, empleado, fecha; `lugar` y `cantidad` |
| `V18 · Histórico de asignaciones` | `V18-historico-asignaciones.png` | V18: `incluirAnuladas`, `tipo`, destinatario `EMPLEADO`/`PROYECTO`, estados `ACTIVA`, `DEVUELTA`, `ENTREGADA` y `ANULADA` |
| `Más · Menú y sesión` | `Mas-menu.png` | S4 (cerrar sesión: se borran sesión y caché y se conserva el equipo activado), usuario y rol (`usuario.nivel`), vencimiento de la sesión, accesos a V19, V20, V23 y V25 |
| `V19 · Proyectos` | `V19-proyectos.png` | V19 lista: filtros `estado` y `cliente`, orden por `codigo` |
| `V19 · Detalle de proyecto` | `V19-detalle-proyecto.png` | V19 `/detalle` con `fechaDesde`/`fechaHasta`: `totales`, materiales con `precioEstimado`, mano de obra estimada y otros gastos (`/gastos`) |
| `V20 · Compras y cuentas por pagar` | `V20-compras-cuentas-por-pagar.png` | V20: pestaña «Cuentas por pagar» = `conSaldo=true`; `estadoPago`, `total`, `pagado` y `saldo` |
| `V23 · Proveedores` | `V23-proveedores.png` | V23: `q` sobre nombre, correo, teléfono y dirección; orden por `nombre` |
| `V25 · Estado de la réplica` | `V25-estado-replica.png` | V25: `ultimaAplicacion`, `ultimoSeqAplicado`, `ultimoSeqConfirmado`, `pendientesAplicar`, `umbralObsoleto`, `ultimoErrorAplicacion` (código y mensaje de ejemplo) |
| `Estados · Lista de herramientas` | `Estados-lista-herramientas.png` | «Estados de pantalla» y «Errores» de `vistas.md` sobre la lista de V3: ver la tabla siguiente |

### Tablero de estados

| Marco interno | Situación | Mensaje mostrado |
|---|---|---|
| `Estado · Cargando` | Petición en curso | Barra lineal y filas esqueleto, sin datos viejos |
| `Estado · Vacío` | 200 con `contenido` vacío | «No hay registros» y la antigüedad de la réplica |
| `Estado · Sin datos en la nube` | 200 sin `X-Replica-Seq` ni `X-Replica-Fecha` | «La nube aún no recibió datos» |
| `Estado · Desactualizado` | `X-Replica-Fecha` mayor que el umbral (24 h, M9) | Chip de frescura en advertencia y aviso «Datos desactualizados» con enlace a V25 |
| `Estado · 401 · No autorizado` | Falla el único refresco compartido | Vuelta a S2 con el aviso «No autorizado» |
| `Estado · 403 · Acceso denegado` | Rol sin permiso | «Sin permiso» y «Acceso denegado» |
| `Estado · 403 · Clave temporal` | Solo en el login | «Debe cambiar la clave temporal» → S3 |
| `Estado · 429 · Demasiados intentos` | 429 con `Retry-After` | «Demasiados intentos. Espere unos minutos» con cuenta regresiva; el botón no reenvía antes de tiempo |
| `Estado · 503 · Servicio en cuarentena` | 503 con `Retry-After` | «Servicio en cuarentena», sin reintentos en bucle |
| `Estado · 503 / 500 · Con requestId` | 503 o 500 con `requestId` | «Servicio no disponible. Intente más tarde» (o «Error interno») y el `requestId` copiable |

El 401 `Dispositivo no activado` se resuelve con S5, en la fila de sesión.

## Fuera de esta propuesta

Las pantallas marcadas «No» en `vistas.md` (V7, V8, V11–V13, V15, V17, V21, V22, V24 y V26), la auditoría (D3), los PDF (M18), el lector QR (M12) y el bloqueo con PIN o biometría (M8). S3 sí entra en la v1: el cambio de clave temporal se hace en la app (D7), sin derivar al cliente web.
