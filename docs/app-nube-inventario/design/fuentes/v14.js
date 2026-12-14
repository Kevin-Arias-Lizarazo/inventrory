const r=screen("V14 · Entregas de EPP");
appBar(r,"Personal",{actions:["search"]});
tabs(r,PER,1);
const b=body(r,{gap:12,padding:[12,16,24,16]});
const ctx=R(b,{name:"Contexto",justifyContent:"space_between"});fresh(ctx,"Réplica de hace 12 min");T(ctx,"214 entregas",{fontSize:12,fill:C.onv});
chips(b,["Empleado ▾","EPP ▾","Fechas ▾","Orden: Fecha ▾"],-1);
const l=list(b);
[["2026-12-09","Guantes de nitrilo talla M","Jhon Fredy Mosquera","Vence 2027-01-09",null],
 ["2026-12-05","Monogafas claras","Diana Patiño","Sin fecha de vencimiento",null],
 ["2026-11-30","Arnés de cuerpo completo","Wilson Ortega","Vence 2026-12-22",["Vence en 12 días","warn"]],
 ["2026-06-12","Casco de seguridad H-700","Carlos Andrés Ruiz","Vence 2026-12-15",["Vence en 5 días","warn"]],
 ["2026-06-02","Botas de seguridad dieléctricas","Ana María Rojas","Vence 2027-06-02",null]].forEach(x=>
 item(l,{lead:{ic:"hard-hat"},over:x[0],t:x[1],s:x[2],s2:x[3],b:x[4]?[x[4]]:null}));
bottomNav(r,3);
