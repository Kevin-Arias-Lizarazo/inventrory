const r=screen("V20 · Compras y cuentas por pagar");
appBar(r,"Compras",{back:true,actions:["search"]});
tabs(r,["Compras","Cuentas por pagar"],1);
const b=body(r,{gap:12,padding:[12,16,24,16]});
const ctx=R(b,{name:"Contexto",justifyContent:"space_between"});fresh(ctx,"Réplica de hace 12 min");T(ctx,"12 con saldo",{fontSize:12,fill:C.onv});
chips(b,["Estado de pago ▾","Proveedor ▾","Fechas ▾"],-1);
const l=list(b);
[["FAC-8812 · 2026-12-04","Ferretería El Tornillo",438000000,200000000,["Parcial","warn"]],
 ["FE-20931 · 2026-12-02","Cementos y Agregados del Valle",987000000,0,["Pendiente","err"]],
 ["7741 · 2026-11-27","Andamios Medellín",240000000,120000000,["Parcial","warn"]],
 ["FV-1102 · 2026-11-20","Dotaciones Seguras",315055050,0,["Pendiente","err"]],
 ["A-339 · 2026-11-15","Aceros Diaco Distribuciones",1264000000,1000000000,["Parcial","warn"]]].forEach(x=>
 item(l,{over:x[0],t:x[1],s:"Total "+money(x[2]),s2:"Pagado "+money(x[3]),b:[x[4]],r:money(x[2]-x[3]),r2:"Saldo",rc:C.on}));
