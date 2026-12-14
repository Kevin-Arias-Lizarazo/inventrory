const r=screen("V2 · Búsqueda");
const top=F(r,{name:"Búsqueda",padding:[8,16,8,16],gap:8});
const s=R(top,{name:"Campo de búsqueda",height:56,cornerRadius:28,fill:C.s2,padding:[0,4,0,16],gap:12});Ic(s,"search",24,C.onv);T(s,"tor",{fontSize:16,lineHeight:1.5,fill:C.on,width:"fill_container"});iconBtn(s,"x",C.onv);
const b=body(r,{gap:12,padding:[0,16,24,16]});
T(b,"5 resultados",{fontSize:12,fill:C.onv});
[["Proyectos",[["folder-kanban","Torre Belén"]]],["Proveedores",[["truck","Ferretería El Tornillo"]]],["Consumibles",[["droplets","Tornillo para drywall 6 × 1\""]]],["EPP",[["hard-hat","Protector auditivo de copa"]]],["Herramientas",[["wrench","Atornillador de impacto DTD171"]]]].forEach(g=>{
 sec(b,g[0]);const l=list(b);g[1].forEach(x=>item(l,{lead:{ic:x[0]},t:x[1]}));});
banner(b,{tone:"neu",ic:"info",d:"La búsqueda no incluye empleados ni entregas. Búsquelos en Personal."});
bottomNav(r,1);
