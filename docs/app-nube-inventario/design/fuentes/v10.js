const r=screen("V10 · Empleados");
appBar(r,"Personal",{actions:[]});
tabs(r,PER,0);
const b=body(r,{gap:12,padding:[12,16,24,16]});
search(b,"Nombre, documento, cargo o correo");
const ctx=R(b,{name:"Contexto",justifyContent:"space_between"});fresh(ctx,"Réplica de hace 12 min");T(ctx,"38 empleados",{fontSize:12,fill:C.onv});
chips(b,["Contratados","Cargo ▾","Orden: Nombre ▾"],0);
const l=list(b);
[["AR","Ana María Rojas","Almacenista · EMP-004",null],["CR","Carlos Andrés Ruiz","Oficial de obra · EMP-011",null],["DP","Diana Patiño","Residente de obra · EMP-002",null],
 ["JM","Jhon Fredy Mosquera","Ayudante · EMP-017",null],["LG","Luisa Fernanda Gómez","Auxiliar SST · EMP-008",null],["WO","Wilson Ortega","Maestro de obra · EMP-003",["Sin contrato","neu"]]].forEach(x=>
 item(l,{lead:{ini:x[0]},t:x[1],s:x[2],b:x[3]?[x[3]]:null}));
bottomNav(r,3);
