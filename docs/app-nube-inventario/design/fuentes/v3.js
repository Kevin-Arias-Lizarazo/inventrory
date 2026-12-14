const r=screen("V3 · Herramientas");
appBar(r,"Inventario",{actions:["search"]});
tabs(r,INV,0);
const b=body(r,{gap:12,padding:[12,16,24,16]});
const ctx=R(b,{name:"Contexto",justifyContent:"space_between"});fresh(ctx,"Réplica de hace 12 min");T(ctx,"86 herramientas",{fontSize:12,fill:C.onv});
chips(b,["Todas","Disponibles","Asignadas","Dañadas","Perdidas"],0);
chips(b,["Marca ▾","Orden: Nombre ▾"],-1);
const l=list(b);
[["Amoladora angular GA4530","Makita · HER-0031","Total 6 · Disp. 4 · Asig. 2",32990000,null],
 ["Cortadora de baldosa 1200 mm","Rubi · HER-0044","Total 2 · Disp. 2 · Asig. 0",145000000,null],
 ["Escalera tijera 6 pasos","Werner · HER-0007","Total 5 · Disp. 3 · Asig. 1",41500000,["1 dañada","warn"]],
 ["Martillo demoledor GSH 11 E","Bosch · HER-0019","Total 1 · Disp. 0 · Asig. 1",389000000,["Bajo mínimo","warn"]],
 ["Nivel láser GLL 3-80","Bosch · HER-0052","Total 3 · Disp. 2 · Asig. 0",219900000,["1 perdida","err"]],
 ["Taladro percutor DCD996","DeWalt · HER-0012","Total 4 · Disp. 1 · Asig. 3",68990000,null]].forEach(x=>
 item(l,{lead:{ic:"wrench"},over:x[1],t:x[0],s:x[2],b:x[4]?[x[4]]:null,r:money(x[3]),r2:"Último costo"}));
bottomNav(r,2);
