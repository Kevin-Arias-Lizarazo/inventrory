# Propuesta: movil-v1 — Cliente móvil nativo de solo lectura para la nube

## Intención

`nube-inventario` replica en la nube, en solo lectura, los datos de una instalación local de `api-inventario` y los expone por una API de consulta con control por dispositivo, sesión y rol (`nube-v1`, proposal «Intent»). Hoy el único cliente previsto de esa API es el navegador. Las personas autorizadas necesitan consultar esos datos desde el teléfono, fuera de la oficina, sin poder modificarlos.

## Qué incluye

- **Repositorio nuevo** `app-nube-inventario/`, junto a los demás repositorios hijos.
- **Aplicación Android nativa** llamada `app-nube-inventario`, en Kotlin con las vistas clásicas de la plataforma (layouts XML, sin Jetpack Compose), Android 12 (API 31) como versión mínima y el mínimo de bibliotecas (`design.md`, D4 y D6).
- **Compatibilidad con MIUI:** sin trabajo en segundo plano ni arranque automático; toda consulta ocurre con la app en primer plano (D4).
- **Diseño de pantallas aprobado** en `design/` como referencia visual de la v1 (D5).
- **Activación del equipo y sesión** contra la nube: código de activación → credencial de dispositivo → login → renovación con rotación → cierre de sesión (nube: `activacion-dispositivos` R5, R6, R10; `docs/contrato-acceso-v1.md` §3–§5).
- **Consulta** de los recursos de la API de solo lectura de la nube, filtrados por el rol del usuario (nube: `consulta` §2, R2–R4).
- **Frescura de datos:** mostrar la antigüedad de la réplica y advertir si está desactualizada, en la medida en que la nube lo exponga (nube: `consulta` R7).
- **Manejo de errores** 401, 403, 429 y 503 según el catálogo de la nube (`docs/contrato-acceso-v1.md` §6).

## Fuera de alcance

- **Toda escritura de datos del negocio:** altas, ediciones, bajas, anulaciones, pagos, ajustes, asignaciones, entregas. La nube las rechaza de todos modos (`consulta` R1).
- **Edición sin conexión** y cualquier cola de cambios para enviar después.
- **Operaciones de administración de la nube:** emitir o revocar códigos, revocar dispositivos o la instalación, emitir claves temporales, marcar alertas (`docs/contrato-acceso-v1.md` §5.3). Siguen en el cliente web.
- **Acceso a la API local** `api-inventario` y la recuperación de contraseña con `secretoRoot` del cliente web.
- **Archivos** (fotos, firmas, `/archivos/*`): la nube no los replica en v1 (`consulta` §5, supuesto 1).
- **Auditoría e intentos de login:** Decisión del dueño (2026-12-09), «se envian datos del inventario todo menos logs y claves». La nube no tiene `auditoria` ni `intentos_login`; el móvil no muestra historial de auditoría (`design.md`, D3).
- **Cambios en `nube-inventario`.** Lo que el móvil necesite de la nube se registra como punto abierto y se resuelve allí.

## Capacidades

| Capacidad | Resumen | Requisitos |
|---|---|---|
| `activacion-y-sesion` | Activación del equipo, login, transporte nativo de credenciales (D1), cambio de clave temporal dentro de la app (flujo confirmado en D2; pantalla S3 por D7), renovación, cierre, revocación | R0–R7 |
| `consulta` | Pantallas de solo lectura sobre el catálogo de la nube, por rol | R1–R7 |
| `frescura-de-datos` | Antigüedad de la réplica, estado «sin sincronizar» y «desactualizado» | R1–R4 |

## Enfoque

- El móvil es un **cliente más** del contrato de acceso de la nube, igual que el navegador. No pide rutas propias mientras los puntos abiertos no lo exijan.
- Las diferencias entre un navegador y un cliente nativo (cookies, CSRF, CORS, almacenamiento) se resuelven en el cliente por la Decisión del dueño (2026-12-09) (`design.md`, D1): el móvil envía las cookies como cabeceras y guarda los tokens cifrados con Android Keystore; **no** se rediseña la nube.
- La tecnología está decidida: Android nativo en Kotlin con vistas XML, `minSdk 31`, compatible con MIUI y muy ligera pero bien trabajada (`design.md`, D4 y D6). No hay versión iOS en este cambio.

## Áreas afectadas

| Área | Impacto |
|---|---|
| `app-nube-inventario/` | Nuevo. Por ahora contiene especificación y diseño aprobado (`design/`), sin código de la app |
| `nube-inventario/` | Ninguno en este cambio. `M2` y `M3` se resolvieron sin cambios en la nube (D1); posibles cambios de seguimiento según `M4`–`M5` |

## Riesgos

| Riesgo | Probabilidad | Mitigación |
|---|---|---|
| La credencial de dispositivo se diseñó como cookie HttpOnly de navegador; en el cliente nativo `HttpOnly` no protege los tokens | Alta | Decisión del dueño (2026-12-09) (D1, resuelve `M2`): cookies como cabeceras y tokens solo en el almacén cifrado con Android Keystore |
| La frescura de la réplica (`consulta` R7) aún no está implementada en la nube | Alta | `M6`: el spec de frescura depende de esa entrega; sin ella, la pantalla muestra «desconocida» |
| El catálogo de consulta de la nube aún no existe en código | Alta | El tramo de consulta espera la entrega de la nube; se valida contra la tabla real |
| Robo del teléfono con sesión abierta | Media | Almacenamiento seguro, revocación del dispositivo desde la web (`ACT` R7), sesión de 24 h como máximo |
| MIUI restringe el trabajo en segundo plano y el arranque automático | Alta | La app no depende de ellos: consulta solo en primer plano, al abrir o al deslizar para actualizar (D4) |

## Plan de reversión

La aplicación no escribe datos. Revertir consiste en dejar de distribuirla y revocar sus dispositivos desde el cliente web (`DELETE /api/dispositivos/:id`, `docs/contrato-acceso-v1.md` §5.3).

## Dependencias

- Entregas de `nube-inventario`: módulo `consulta` (catálogo y frescura) y resolución de `M4`–`M6` (`M2` y `M3` resueltos por D1).
- Decisiones del dueño sobre plataforma (`M1`, resuelto por D4 y D6) y cambio de clave (`M7`, resuelto por D7): tomadas el 2026-12-10.
- Aprobación del dueño de cada biblioteca, complemento o SDK con versión exacta antes de agregarlo (D6).

## Criterios de éxito

- [ ] Un teléfono sin activar no llega al login ni ve datos.
- [ ] Un LECTOR consulta listados y detalles permitidos; un no ADMIN no ve usuarios; nadie ve auditoría (D3).
- [ ] La aplicación no ofrece ninguna acción de escritura de datos del negocio.
- [ ] Un usuario con clave temporal crea su clave en la app (S3) y no ve datos antes (D2, D7).
- [ ] La app funciona en un teléfono con MIUI sin depender de segundo plano ni de arranque automático (D4).
- [ ] Cada pantalla muestra la antigüedad de la réplica o la indica como desconocida.
- [ ] Revocar el dispositivo desde la web deja la aplicación en «Activar este equipo» en la petición siguiente.
