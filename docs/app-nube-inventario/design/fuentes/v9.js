const r=screen("V9 · Alertas");
appBar(r,"Alertas",{back:true});
const b=body(r,{gap:12});
fresh(b,"Réplica de hace 12 min");
sec(b,"Reposición · 9");
chips(b,["Todas","Material","Consumible","EPP","Herramienta"],0);
const l=list(b);
[["EPP","Guantes de nitrilo talla M","3M","6","20"],["CONSUMIBLE","Disco de corte 4 1/2\"","Norton","3","25"],["HERRAMIENTA","Taladro percutor DCD996","DeWalt","0","2"],["MATERIAL","Ladrillo tolete común","Santa Fe","3200","5000"],["MATERIAL","Arena de río lavada","Agregados del Valle","8,5","10"]].forEach(x=>
 item(l,{over:x[0],t:x[1],s:x[2]+" · "+(x[0]==="HERRAMIENTA"?"Disponibles ":"Stock ")+x[3]+" · mínimo "+x[4],chev:true}));
sec(b,"Vencimiento de EPP · 30 días");
const v=list(b);
item(v,{over:"ENTREGA",t:"Casco de seguridad H-700",s:"Carlos Andrés Ruiz · vence 2026-12-15",r:"5 días",rc:C.warn});
item(v,{over:"EPP",t:"Arnés de cuerpo completo",s:"Bodega · vence 2026-12-22",r:"12 días",rc:C.warn});
