const r=screen("V4 · V5 · V6 · Materiales, Consumibles y EPP");
appBar(r,"Inventario",{actions:["search"]});
tabs(r,INV,1);
const b=body(r,{gap:12,padding:[12,16,24,16]});
const ctx=R(b,{name:"Contexto",justifyContent:"space_between"});fresh(ctx,"Réplica de hace 12 min");T(ctx,"154 materiales",{fontSize:12,fill:C.onv});
chips(b,["Marca ▾","Unidad ▾","Orden: Nombre ▾"],-1);
const l=list(b);
[["Arena de río lavada","Agregados del Valle","18,5","m3","10",9800000,null],
 ["Cemento gris uso general 50 kg","Argos","142","bolsa","40",3290000,null],
 ["Ladrillo tolete común","Santa Fe","3200","unidad","5000",95000,["Bajo mínimo","warn"]],
 ["Malla electrosoldada 15 × 15","Acesco","24","lámina","10",18700000,null],
 ["Tubo PVC sanitario 4\"","Pavco","36","tubo","20",6430000,null],
 ["Varilla corrugada 1/2\"","Diaco","410","unidad","300",2175000,null]].forEach(x=>
 item(l,{lead:{ic:"layers"},over:x[1],t:x[0],s:"Stock "+x[2]+" "+x[3]+" · mínimo "+x[4],b:x[6]?[x[6]]:null,r:money(x[5]),r2:"Último costo"}));
bottomNav(r,2);
