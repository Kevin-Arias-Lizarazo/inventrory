const r=screen("V19 · Proyectos");
appBar(r,"Proyectos",{back:true,actions:["search"]});
const b=body(r,{gap:12});
const ctx=R(b,{name:"Contexto",justifyContent:"space_between"});fresh(ctx,"Réplica de hace 12 min");T(ctx,"23 proyectos",{fontSize:12,fill:C.onv});
chips(b,["Estado ▾","Cliente ▾","Orden: Código ▾"],-1);
const l=list(b);
[["PRY-2026-016","Urbanización Los Pinos","Constructora Pinar","Rionegro · desde 2027-01-15",["Por iniciar","neu"]],
 ["PRY-2026-014","Torre Belén","Inmobiliaria Andes","Medellín · 2026-03-01 a 2027-02-28",["En ejecución","pri"]],
 ["PRY-2026-011","Bodega Logística Itagüí","Logística del Sur","Itagüí · 2026-02-10 a 2026-12-20",["En ejecución","pri"]],
 ["PRY-2026-009","Taller Planta Sur","Industrias Aburrá","Envigado · 2026-01-12 a 2026-06-30",["Terminado","ok"]],
 ["PRY-2025-022","Remodelación oficinas Centro","Notaría Doce","Medellín · desde 2025-09-01",["Suspendido","warn"]]].forEach(x=>
 item(l,{lead:{ic:"folder-kanban"},over:x[0]+" · "+x[2],t:x[1],s:x[3],b:[x[4]]}));
