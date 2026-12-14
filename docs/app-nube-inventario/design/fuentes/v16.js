const r=screen("V16 · Asignaciones de herramientas");
appBar(r,"Personal",{actions:["search"]});
tabs(r,PER,2);
const b=body(r,{gap:12,padding:[12,16,24,16]});
const ctx=R(b,{name:"Contexto",justifyContent:"space_between"});fresh(ctx,"Réplica de hace 12 min");T(ctx,"57 asignaciones",{fontSize:12,fill:C.onv});
chips(b,["Todas","Sin devolver","Devueltas"],1);
chips(b,["Empleado ▾","Fecha ▾","Orden: Fecha ▾"],-1);
const l=list(b);
[["Taladro percutor DCD996","2026-12-02 · Cant. 1","Carlos Andrés Ruiz","Obra Torre Belén"],
 ["Amoladora angular GA4530","2026-11-25 · Cant. 2","Diana Patiño","Bodega Logística Itagüí"],
 ["Demoledor GSH 11 E","2026-11-21 · Cant. 1","Wilson Ortega","Urbanización Los Pinos"],
 ["Escalera tijera 6 pasos","2026-11-14 · Cant. 1","Jhon Fredy Mosquera","Obra Torre Belén"],
 ["Atornillador de impacto DTD171","2026-11-02 · Cant. 1","Ana María Rojas","Bodega central"]].forEach(x=>
 item(l,{lead:{ic:"wrench"},over:x[1],t:x[0],s:x[2],s2:x[3],b:[["Sin devolver","pri"]]}));
bottomNav(r,3);
