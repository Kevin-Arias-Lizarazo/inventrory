# app-nube-inventario v1: la app Android como interfaz de la nube

App Android nativa (Kotlin, vistas clásicas, minSdk 31) que consulta la nube y expone las funciones de administración aprobadas. Base normativa: `docs/app-nube-inventario/openspec/changes/movil-v1/` (proposal, design D1-D7, specs activacion-y-sesion, consulta, frescura-de-datos), `vistas.md`, `design/README.md`, `reglas.md`; contratos `docs/contratos/contrato-acceso-v1.md` y `notificaciones.md`. Las decisiones del dueño de este documento prevalecen donde difieran.

## Specs

- S1 (dueño, 2026-12-16): «La app es requisito» de esta versión; la interfaz de la nube va en `app-nube-inventario` («se supone deben ir en aap-nube-inventario»).
- S2 (dueño, funciones de admin en la app): «Códigos y dispositivos» (emitir/anular códigos de activación; listar y revocar dispositivos) y «Token de arranque» (ver, rotar y revocar; la activación de la instalación sigue en el portal local). Claves temporales y alertas quedan fuera de esta versión.
- S3 (dueño, librerías): «Solo tests»: JUnit + androidx.test/Espresso; el cliente HTTP sigue con HttpURLConnection, sin OkHttp.
- S4 (dueño, valores por defecto): sin caché persistente (C1), sin PIN, datos viejos a las 24 h, etiqueta del dispositivo = modelo del teléfono, todas las pantallas del diseño aprobado.
- S5 (dueño, distribución): «APK firmada interna»: keystore de release que custodia el dueño; instalación por adb o archivo.
- S6 (especificación vigente): activación de dispositivo por código, login con cambio obligatorio de clave temporal, refresco de sesión único compartido, cierre de sesión, dispositivo revocado, cuarentena; consultas de solo lectura del diseño aprobado con frescura `X-Replica-*`.

## Tasks

- [ ] T0 S1,S2,S4,S5 worker (paraguas): enmendar proposal/reglas/design/vistas (D8 admin en la app, pantallas de admin y notificaciones, cierre de M4/M8/M9/M11/M14/M16; M15 URL queda abierta hasta el hosting) — propio commit
- [ ] T1 S3,S5 worker (app): Gradle wrapper, build debug + lint verdes, JUnit/androidx.test, firma de release sin secretos en el repo — propio commit
- [ ] T2 S6 worker: núcleo HTTP (URL configurable, CSRF, errores, límites) + tests
- [ ] T3 S6 worker: máquina de estados de sesión y refresco único + tests
- [ ] T4 S6 worker: almacén seguro verificado + tests
- [ ] T5 S6 worker: armazón de navegación y compuerta de sesión
- [ ] T6-T8 S6 workers: pantallas S1 activación, S2/S3 login y cambio de clave, Más/S4/S5
- [ ] T9 S4,S6 worker: kit de listados, formato y frescura
- [ ] T10-T13 S4,S6 workers: Inicio, Inventario, Personal, Buscar/Más
- [ ] T14 S2 worker: notificaciones en primer plano (si T0 lo confirma dentro de alcance)
- [ ] T15 S2 workers: admin (códigos y dispositivos; token de arranque)
- [ ] T16 S3,S5 worker: QA en emulador, seguridad y APK firmada

## Log

- L1 (2026-12-16) El dueño declara la app requisito de la versión y ubica en ella la interfaz de la nube; responde: admin = «Códigos y dispositivos» + «Token de arranque»; librerías = «Solo tests (recomendado)»; valores por defecto = «Sí, todos»; distribución = «APK firmada interna».
- L2 (2026-12-16, mapa del explorador): la app es un esqueleto (sin gradlew ni tests); el host tiene JDK 17, Android SDK 34-36, emulador Pixel_8_Android_14 y Android Studio; la especificación actual dejaba el admin «en el cliente web» (proposal.md:22, reglas.md:29) y no diseña pantallas de admin ni de notificaciones: T0 lo enmienda.
- L3 (2026-12-16, T2): deriva CSRF resuelta por contrato: login y refresh sin X-CSRF-Token; logout, cambiar-clave y escrituras de admin con doble envío.
