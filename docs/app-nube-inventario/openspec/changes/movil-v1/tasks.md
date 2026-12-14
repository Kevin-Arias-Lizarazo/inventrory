# Tareas: movil-v1

Plan por tramos. El código no está iniciado; el Tramo 0 tiene decisiones tomadas y el diseño de pantallas está aprobado (D5). Cada tramo se abre solo cuando sus puntos abiertos (`M#`, en `design.md`) están resueltos por el dueño. Ningún tramo modifica `nube-inventario`: lo que falte allí se pide como cambio de seguimiento en ese repositorio.

## Tramo 0 — Decisiones previas

- [x] 0.1 Resolver `M1` (plataforma y lenguaje): Android nativo, compatible con MIUI, nombre `app-nube-inventario` (D4); Kotlin con vistas XML, sin Compose, bibliotecas mínimas, `minSdk 31` (D6).
- [x] 0.2 Resolver `M2` (transporte nativo de credenciales) y `M3` (CSRF y origen para nativos): Decisión del dueño (2026-12-09), D1 en `design.md`; sin cambios en `nube-inventario`.
- [x] 0.3 Decidir `M7`: el cambio de clave temporal se hace en la app, pantalla S3 (D7).
- [ ] 0.4 Decidir `M4` (política de caché) y `M8` (bloqueo local de la app).
- [ ] 0.5 Informar al dueño de la nube las diferencias D-1 a D-4 del diseño.
- [x] 0.6 Repositorio git creado (rama `main`).
- [x] 0.7 Diseño de pantallas aprobado en `design/` (D5).

## Tramo 1 — Esqueleto del proyecto (requiere 0.1)

- [ ] 1.1 Proponer versiones exactas de Gradle, del complemento de Android, de Kotlin y de cada biblioteca, con motivo; esperar aprobación (bibliotecas mínimas, D6).
- [ ] 1.2 Crear el proyecto Android mínimo `app-nube-inventario` (Kotlin, vistas XML, `minSdk 31`), sin pantallas de datos, sin servicios en segundo plano ni receptores de arranque (D4).
- [ ] 1.2b Tema de la app con los tokens de `design/README.md` (color, tipografía, espaciado, radios).
- [ ] 1.3 Cliente API único con configuración de URL de la nube y HTTPS obligatorio (`M15`).
- [ ] 1.4 Almacén seguro de credenciales según `design.md` (cifrado con Android Keystore, D1) y manejo propio de `Cookie`, `Set-Cookie` y `X-CSRF-Token` sin `Origin` (`activacion-y-sesion` R0).
- [ ] 1.5 Pruebas unitarias del cliente API y del almacén (sin credenciales reales).

## Tramo 2 — Activación y sesión (requiere 0.2, 0.3 y `M15`, `M16`)

- [ ] 2.1 Máquina de estados de `CAV1` §4 (`activacion-y-sesion` R1).
- [ ] 2.2 Pantalla «Activar este equipo» (R2), etiqueta según `M16`.
- [ ] 2.3 Login y manejo de 401, 403 y 429 (R3).
- [ ] 2.4 Pantalla S3 «Crear clave» con `POST /api/auth/cambiar-clave` (R3.5, D7).
- [ ] 2.5 Renovación única compartida y rotación del refresco (R4).
- [ ] 2.6 Cierre de sesión (R5) y revocación del dispositivo (R6).
- [ ] 2.7 Cuarentena y fallas con `requestId` (R7).
- [ ] 2.8 Pruebas de cada transición contra `docker-compose.test.yml` de la nube, arrancado a mano.

## Tramo 3 — Consulta base (requiere el módulo `consulta` de la nube y `M11`)

- [ ] 3.1 Confirmar el catálogo real de la nube contra `CON` §2 y fijar el subconjunto de v1 (`M11`).
- [ ] 3.2 Navegación por rol (`consulta` R2), sin pantalla de Auditoría (D3).
- [ ] 3.3 Listado paginado genérico con búsqueda, filtros y orden en el servidor (R3).
- [ ] 3.4 Pantallas de listado del subconjunto elegido.
- [ ] 3.5 Formato de dinero en centavos (R5) y marcador sin imagen (R6).
- [ ] 3.6 Pruebas por rol: LECTOR, USUARIO, SUPERVISOR y ADMIN.

## Tramo 4 — Detalles y caché (requiere 0.4)

- [ ] 4.1 Detalles y subrecursos (`consulta` R4).
- [ ] 4.2 Política de caché elegida en `M4`, con borrado al cerrar sesión y al revocar.
- [ ] 4.3 Pruebas de 404, anulados y borrado de caché.

## Tramo 5 — Frescura de datos (requiere `M6` entregado en la nube y `M9`)

- [ ] 5.1 Antigüedad en cada pantalla (`frescura-de-datos` R1).
- [ ] 5.2 Estado «sin datos» (R2) y «desactualizada» con el umbral de `M9` (R3).
- [ ] 5.3 «Antigüedad desconocida» cuando no hay valores (R4).
- [ ] 5.4 Pruebas con réplica vacía, reciente y vieja.

## Tramo 6 — Cierre de v1

- [ ] 6.1 Revisión de seguridad: sin credenciales en registros, URL ni almacenamiento plano.
- [ ] 6.1b Prueba en un teléfono con MIUI y Android 12: todo funciona en primer plano, sin permisos de segundo plano ni de arranque automático (D4).
- [ ] 6.2 Verificar los criterios de éxito de `proposal.md`.
- [ ] 6.3 Decidir distribución (`M14`).
