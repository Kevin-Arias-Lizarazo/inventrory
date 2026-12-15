# Borradores de issues pendientes

Repositorio destino: `api-inventario` (las issues 1 y 3 también requieren cambios en `inventario-front-end-web`).

---

## 1. La devolución al proveedor no reduce el saldo de la compra

**Problema**
Una devolución al proveedor descuenta stock, pero no modifica el valor de la compra. El saldo se calcula como `total − pagado`, así que al pagar solo lo aceptado la compra queda en `PARCIAL` de forma permanente.

**Reproducción**
1. Crear una compra de 10 unidades a $100 (total $1.000).
2. Registrar una devolución de 3 unidades.
3. Registrar un pago de $700.
4. La compra queda en `PARCIAL` con $300 de saldo.

**Comportamiento esperado**
La devolución resta del saldo su valor (cantidad × costo unitario de la línea de la compra): `saldo = total − devuelto − pagado`. Al anular la devolución, el saldo se recupera.

**Comportamiento actual**
- La devolución no guarda ni calcula ningún monto (`devoluciones/casos-de-uso.js`, `crear`). El modal lo indica de forma explícita: "No modifica el costo ni el total de la compra" (`ModalDevolucion.jsx:15`).
- `resumenPagos` y `saldoSql` ignoran las devoluciones (`compras/dominio.js:201-214`, `compras/repositorio.js:40`).
- La compra tampoco puede corregirse editando cantidades: si tiene devoluciones, responde 409 (`compras/casos-de-uso.js:256-258`).

**Decisiones pendientes**
- Devolución sobre una compra ya pagada por completo: rechazarla, o permitirla y dejar saldo a favor del proveedor (nuevo estado de pago, por ejemplo `A_FAVOR`).
- Cambio de contrato HTTP: nuevo campo `devueltoCentavos` y cambio en el significado de `saldo`. Requiere aprobación expresa (`api-inventario/CLAUDE.md`, punto 6).

---

## 2. Trazabilidad del costo de insumos

**Problema**
No se puede saber qué compra originó el costo de cada salida de inventario. Además, los recálculos automáticos de costo quedan registrados en la auditoría como ediciones del producto.

**Comportamiento actual**
- Costo promedio ponderado: se recalcula reproduciendo todos los movimientos del producto (`inventario/casos-de-uso.js:466-509`). Editar el precio de una compra antigua cambia el promedio actual.
- Último costo: se guarda en la ficha del producto y se audita como "editar producto".
- Asignaciones: guardan una foto del costo al momento de la salida (`costoUnitarioCentavos`), que no se recalcula después.

**Opciones**
1. Promedio ponderado trazable: cada recálculo queda registrado con su causa (compra y variación), sin ediciones automáticas de la ficha del producto.
2. Lotes por compra (FIFO): cada salida consume lotes concretos. Ofrece trazabilidad total, pero complica la edición y la devolución de compras ya consumidas.

**Nota**
El cambio abarca compras, devoluciones e inventario. Se recomienda tratarlo como cambio SDD (propuesta, especificación y diseño).

---

## 3. Costo mensual del empleado ingresado manualmente

**Problema**
El costo de mano de obra de un proyecto se calcula como `salario del contrato activo ÷ 30 × días con minuta` (`detalle-proyecto/dominio.js:72,97-101`). La fórmula:
- no incluye prestaciones, aportes, dominicales ni festivos;
- se recalcula en cada consulta, así que un cambio de salario reescribe el costo de proyectos pasados.

**Solicitud**
Permitir que una persona registre el costo total de cada empleado por mes (todo incluido). Los días se toman de las minutas.

**Decisión pendiente**
Base de reparto del costo mensual:
1. Entre los días con minuta del mes (recomendado): se distribuye todo el costo y no queda costo sin asignar.
2. Entre 30 días fijos (como hoy): los días sin minuta quedan como costo no asignado.

---

## 4. El rol SUPERVISOR no tiene permisos propios

**Problema**
SUPERVISOR y USUARIO tienen los mismos permisos.

**Comportamiento actual**
- Ninguna ruta de la API distingue entre ambos roles. Las de gastos de proyecto aceptan ADMIN, SUPERVISOR y USUARIO por igual (`gastos-proyecto/rutas.js:15`).
- Única diferencia: ADMIN puede restablecer la contraseña de USUARIO y LECTOR, pero no la de SUPERVISOR (`auth/casos-de-uso.js:329-330`).
- En el front, "Supervisor" solo aparece como etiqueta.

**Decisión pendiente**
Definir qué puede hacer SUPERVISOR además de USUARIO (por ejemplo, anular documentos, editar compras ya pagadas o ver costos de mano de obra), o eliminar el rol.
