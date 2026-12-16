# Reglas de app-nube-inventario

Aplicación **Android nativa de solo lectura**, llamada `app-nube-inventario`, que consulta la réplica en la nube (`nube-inventario`). La **especificación** (`openspec/changes/movil-v1/`) y el **diseño de pantallas aprobado** (`design/`) viven en esta carpeta del repositorio paraguas; el repositorio `app-nube-inventario/` todavía no tiene código de la app.

Este archivo es el documento normativo para agentes que trabajan en `app-nube-inventario`. El `AGENTS.md` del repositorio hijo solo remite aquí.

## Fuentes de autoridad

| Tema | Documento que manda |
|---|---|
| Requisitos | [`openspec/changes/movil-v1/specs/*/spec.md`](openspec/changes/movil-v1/specs/) y [`proposal.md`](openspec/changes/movil-v1/proposal.md) |
| Decisiones del dueño (D1–D8), decisiones S1–S5 de [`odd/tasks/app-nube-v1.md`](odd/tasks/app-nube-v1.md) y puntos abiertos (`M#`) | [`openspec/changes/movil-v1/design.md`](openspec/changes/movil-v1/design.md), secciones «Decisiones del dueño» y «Puntos abiertos» |
| Contrato de pantallas (campos, rutas, filtros, estados y errores por pantalla) | [`openspec/changes/movil-v1/vistas.md`](openspec/changes/movil-v1/vistas.md) |
| Diseño visual (tokens, navegación, marcos y estados) | [`design/README.md`](design/README.md) y [`design/capturas/`](design/capturas/) (D5) |
| Contrato de la nube (rutas, credenciales, mensajes, códigos de estado, frescura, notificaciones) | [`contrato-acceso-v1.md`](../contratos/contrato-acceso-v1.md), [`notificaciones.md`](../contratos/notificaciones.md), [`protocolo-sincronizacion.md`](../contratos/protocolo-sincronizacion.md) y [`openspec/changes/nube-v1/`](../nube-inventario/openspec/changes/nube-v1/) del paraguas |
| Reglas generales del proyecto | [`AGENTS.md`](../../AGENTS.md) del repositorio paraguas |

## Reglas para agentes

### Especificación y contrato

1. **La especificación manda.** Si el código y la especificación no coinciden, se corrige primero la especificación, con aprobación del dueño.
2. **El contrato de la nube no se redefine aquí.** Rutas, nombres de cookies, mensajes de error y códigos de estado se copian tal cual de `nube-inventario` ([`contrato-acceso-v1.md`](../contratos/contrato-acceso-v1.md), [`protocolo-sincronizacion.md`](../contratos/protocolo-sincronizacion.md)). Si el móvil necesita algo que la nube no ofrece, se registra como punto abierto (`M#` en `design.md`) y se resuelve en `nube-inventario`, nunca con un rodeo en el cliente.
3. **Nada sin fuente.** Cada requisito cita su origen (`R#` de un spec de la nube, archivo o decisión `D#`). Lo que no tiene fuente o no está decidido va a «Puntos abiertos» de `design.md`, no al spec. Los puntos abiertos se respetan: no se cierran por iniciativa propia.
4. **`vistas.md` es el contrato de pantallas.** Cada pantalla implementada muestra los campos, filtros y estados que allí figuran, sin agregar datos que la nube no envía. El subconjunto de pantallas de la v1 lo decide el dueño (`M11`): ~~pendiente~~ resuelto por el dueño (2026-12-16, S4 «Sí, todos»): todas las pantallas del diseño aprobado más A1–A3 (administración) y N1 (notificaciones), pendientes de diseño visual.

### Alcance

5. **Solo lectura de datos del negocio.** La app no crea, edita, anula ni borra datos del negocio, ni guarda ediciones para enviarlas después. ~~Las únicas peticiones que no son `GET` son las de sesión que exige la nube: activación, login, refresco, cambio de clave temporal y cierre (`specs/consulta` R1; `specs/activacion-y-sesion`).~~ **AMENDED (dueño, 2026-12-16; S2; D8):** además de las escrituras de sesión (activación, login, refresco, cambio de clave temporal y cierre), la app hace las **escrituras de administración de la nube** de `contrato-acceso-v1.md` §5.3 —`POST /api/codigos`, `DELETE /api/codigos/:id`, `DELETE /api/dispositivos/:id`, `POST /api/activacion/token`, `DELETE /api/activacion/token`—, solo con rol `ADMIN`, con doble envío CSRF (`X-CSRF-Token` igual a la cookie `csrf`) y confirmación explícita antes de anular, revocar o rotar (`specs/administracion` R1–R3; D8). Quedan fuera de la app las claves temporales, las alertas y la activación de la instalación (portal local). Ninguna otra escritura está permitida.
6. **Sin auditoría.** La nube no recibe `auditoria` ni `intentos_login`; la app no tiene esas pantallas ni llama a `/api/auditoria` (D3).
7. **Cambio de clave temporal dentro de la app.** Ante 403 `Debe cambiar la clave temporal`, la app muestra S3 «Crear clave» y usa `POST /api/auth/cambiar-clave`; no deriva al cliente web. En ese estado no se ofrece ninguna consulta (D2, D7).

### Plataforma y construcción

8. **Android nativo, Kotlin y vistas clásicas.** Interfaz con las vistas de la plataforma y layouts XML; **sin Jetpack Compose**. Versión mínima: Android 12 (`minSdk 31`). No hay versión iOS ni multiplataforma (D4, D6).
9. **Bibliotecas mínimas.** Se prefiere lo que ofrece la plataforma. Antes de agregar cualquier biblioteca, complemento de Gradle o SDK, se pide aprobación al dueño con la versión exacta y el motivo (D4, D6). **Aprobación del dueño (2026-12-16, S3) «Solo tests»:** se aprueban **JUnit** y **androidx.test/Espresso** únicamente para pruebas; el cliente HTTP sigue con `HttpURLConnection` de la plataforma, **sin OkHttp** (`design.md`, «Pruebas»). Cualquier otra biblioteca, o estas mismas fuera de los tests, sigue el trámite de esta regla.
10. **Compatible con MIUI.** Nada depende de trabajo en segundo plano, servicios persistentes, notificaciones del sistema ni arranque automático, que MIUI restringe. Toda consulta ocurre con la app en primer plano: al abrir la pantalla o al deslizar para actualizar (D4; `design/README.md`, «Criterios»). Las notificaciones de la nube se leen en primer plano con `GET /api/notificaciones` (N1; `specs/administracion` R4).
11. **Muy ligera pero bien trabajada.** Tamaño mínimo y pocas dependencias, sin sacrificar el acabado visual ni el manejo de estados y errores (D4).
12. **Código legible antes que comentarios.** Se busca un código que se entienda sin comentarios: nombres claros, funciones cortas y estructura evidente. Los comentarios quedan para lo que el código no puede expresar (dueño: «intentar hacer codigo legible para no necesitar comentarios»).

### Diseño visual

13. **El diseño aprobado está en `design/`.** Colores, tipografía, espaciado, radios, formato de valores, navegación y tablero de estados se toman de [`design/README.md`](design/README.md) (D5). Un solo acento (`#1D4ED8`), Roboto del sistema, retícula de 8 dp, sin sombras, solo componentes de Material 3 y sin imágenes decorativas.
14. **Nunca ejecutar `finalize_design` de OpenPencil** sobre el lienzo: sus reparaciones con criterio iOS rompen el diseño Android (D5). Los marcos se reconstruyen con los guiones de [`design/fuentes/`](design/fuentes/).
15. **Formato de valores** según `design/README.md`: el dinero llega en centavos enteros y se divide por 100 solo al mostrar; `fotoUrl` y `firmaUrl` muestran «Sin imagen» y nunca se llama a `/archivos/*`.
16. **Cantidades siempre en milésimas.** Las cantidades se manejan siempre en milésimas (dueño: «siempre en milésimas»). Si el contrato de la nube o `design/README.md` («Cantidades») no coincide con esta regla, se registra como punto abierto (`M#` en `design.md`); no se resuelve con un rodeo en el cliente.

### Credenciales y seguridad

17. **Cookies como cabeceras.** El cliente lee los `Set-Cookie` de activación, login y refresco y envía él mismo `Cookie: dispositivo_token=…` (y `refresh_token` solo bajo `/api/auth`, `csrf` donde corresponda); copia el valor de `csrf` en `X-CSRF-Token` en las escrituras de sesión y en las de administración (D1, D8; `specs/activacion-y-sesion` R0; `specs/administracion` R1.5) y no envía `Origin`. La nube no cambia.
18. **Almacén seguro.** `dispositivo_token` y `refresh_token` se guardan solo con cifrado respaldado por **Android Keystore**; nunca en preferencias planas, archivos sin cifrar, bases de datos ni almacenes de cookies sin cifrar. `accessToken` y `csrfToken` viven solo en memoria. Usuario, contraseña y código de activación nunca se guardan (`design.md`, «Almacenamiento seguro de credenciales»; D1).
19. **Credenciales fuera de registros y URL.** Ningún token, contraseña ni código aparece en registros, URL, capturas de depuración ni pruebas versionadas. Solo HTTPS con la nube (`M15` para URL y fijación de certificado).
20. **Un solo cliente API.** Ninguna pantalla hace peticiones por su cuenta; el cliente único agrega cabeceras, hace un solo refresco compartido ante 401 y traduce los errores (`design.md`, «Enfoque técnico»).

### Repositorio

21. **Prohibido el arranque automático.** Ningún contenedor, servicio, tarea ni script se registra para iniciarse solo; los compose que se agreguen usan `restart: "no"`. Las pruebas de integración usan el `docker-compose.test.yml` de `nube-inventario`, arrancado a mano ([`AGENTS.md`](../../AGENTS.md) del paraguas).
22. **Documentación en el paraguas.** La especificación, el diseño y estas reglas viven en `docs/app-nube-inventario/` del repositorio paraguas. El repositorio hijo conserva solo el código, un `README.md` mínimo (qué es, stack y cómo levantarlo) y un `AGENTS.md` mínimo que remite aquí.
23. **Idioma:** español neutro para documentación, textos visibles de la app y comentarios. Los identificadores que vienen del contrato de la nube (`dispositivo_token`, `SesionIniciada`, `ultimaAplicacion`, etc.) se conservan tal cual ([`AGENTS.md`](../../AGENTS.md) del paraguas).
