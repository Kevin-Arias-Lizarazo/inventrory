const r=screen("V18 · Histórico de asignaciones");
appBar(r,"Personal",{actions:[]});
tabs(r,PER,3);
const b=body(r,{gap:12,padding:[12,16,24,16]});
fresh(b,"Réplica de hace 12 min");
chips(b,["Incluir anuladas","Tipo ▾","Destinatario ▾","Fechas ▾"],0);
const l=list(b);
[["HERRAMIENTA · 2026-12-02","Taladro percutor DCD996","Carlos Andrés Ruiz (empleado)","Cant. 1",["Activa","pri"]],
 ["MATERIAL · 2026-12-01","Cemento gris uso general 50 kg","Torre Belén (proyecto)","Cant. 40",["Entregada","ok"]],
 ["EPP · 2026-11-30","Arnés de cuerpo completo","Wilson Ortega (empleado)","Cant. 1",["Entregada","ok"]],
 ["HERRAMIENTA · 2026-11-03","Taladro percutor DCD996","Jhon Fredy Mosquera (empleado)","Cant. 1",["Devuelta 2026-11-28","neu"]],
 ["CONSUMIBLE · 2026-10-29","Disco de corte 4 1/2\"","Bodega Logística Itagüí (proyecto)","Cant. 12,5",["Anulada","err"]]].forEach(x=>
 item(l,{over:x[0],t:x[1],s:x[2],s2:x[3],b:[x[4]]}));
bottomNav(r,3);
