const r=screen("V23 · Proveedores");
appBar(r,"Proveedores",{back:true});
const b=body(r,{gap:12});
search(b,"Nombre, correo, teléfono o dirección");
const ctx=R(b,{name:"Contexto",justifyContent:"space_between"});fresh(ctx,"Réplica de hace 12 min");T(ctx,"31 proveedores",{fontSize:12,fill:C.onv});
chips(b,["Orden: Nombre ▾"],-1);
const l=list(b);
[["AD","Aceros Diaco Distribuciones","604 444 1200 · ventas@acerosdd.co"],["AM","Andamios Medellín","604 322 8890 · alquiler@andamiosmed.co"],["CA","Cementos y Agregados del Valle","300 812 4410 · pedidos@cavalle.co"],
 ["DS","Dotaciones Seguras","604 511 0099 · comercial@dotseguras.co"],["FT","Ferretería El Tornillo","315 600 2233 · eltornillo@correo.co"],["PV","Pinturas del Valle","604 290 7781 · Sin correo"]].forEach(x=>
 item(l,{lead:{ini:x[0],bg:C.s2,fg:C.onv},t:x[1],s:x[2].split(" · ")[0],s2:x[2].split(" · ")[1]}));
