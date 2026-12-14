const fs=require('fs');const j=JSON.parse(fs.readFileSync('es.json','utf8'));
const tl=j.editor.top_level_nodes.split(';').map(x=>x.split('|'));
const map={"S1-activar-equipo":"S1 · Activar este equipo","S2-iniciar-sesion":"S2 · Iniciar sesión","S3-crear-clave":"S3 · Crear clave","S5-dispositivo-revocado":"S5 · Dispositivo revocado",
"V1-inicio":"V1 · Inicio","V9-alertas":"V9 · Alertas","V2-busqueda":"V2 · Búsqueda","V3-herramientas":"V3 · Herramientas","V3-detalle-herramienta":"V3 · Detalle de herramienta",
"V4-V5-V6-materiales-consumibles-epp":"V4 · V5 · V6 · Materiales, Consumibles y EPP","V10-empleados":"V10 · Empleados","V10-detalle-empleado":"V10 · Detalle de empleado",
"V14-entregas-epp":"V14 · Entregas de EPP","V16-asignaciones-herramientas":"V16 · Asignaciones de herramientas","V18-historico-asignaciones":"V18 · Histórico de asignaciones",
"Mas-menu":"Más · Menú y sesión","V19-proyectos":"V19 · Proyectos","V19-detalle-proyecto":"V19 · Detalle de proyecto","V20-compras-cuentas-por-pagar":"V20 · Compras y cuentas por pagar",
"V23-proveedores":"V23 · Proveedores","V25-estado-replica":"V25 · Estado de la réplica","Estados-lista-herramientas":"Estados · Lista de herramientas"};
for(const [slug,name] of Object.entries(map)){const f=tl.find(t=>t[1]===name);if(!f){console.log('MISSING',name);continue;}fs.writeFileSync('roots/'+slug,f[0]);}
console.log(tl.length,'roots');
