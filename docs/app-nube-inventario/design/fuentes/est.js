const bd=I(null,{type:"frame",name:"Estados · Lista de herramientas",width:"fit_content",height:"fit_content",layout:"horizontal",gap:40,padding:40,fill:"#E9EBF0",alignItems:"start"});
function col(cap,sub){const c=F(bd,{name:"Columna "+cap,width:360,gap:12});const h=F(c,{name:"Rótulo",gap:2});T(h,cap,{fontSize:16,fontWeight:500,lineHeight:1.5});TW(h,sub,{fontSize:12,lineHeight:1.33,fill:C.onv});return phone(c,"Estado · "+cap);}
function head(p){appBar(p,"Inventario",{actions:["search"]});tabs(p,INV,0);}
function rows(l,n){const d=[["Amoladora angular GA4530","Makita · HER-0031","Total 6 · Disp. 4 · Asig. 2",32990000],["Cortadora de baldosa 1200 mm","Rubi · HER-0044","Total 2 · Disp. 2 · Asig. 0",145000000],["Escalera tijera 6 pasos","Werner · HER-0007","Total 5 · Disp. 3 · Asig. 1",41500000]];
 d.slice(0,n).forEach(x=>item(l,{lead:{ic:"wrench"},over:x[1],t:x[0],s:x[2],r:money(x[3]),r2:"Último costo"}));}
// 1 Cargando
let p=col("Cargando","Petición en curso; no se mezclan datos viejos.");head(p);
R(p,{name:"Indicador lineal",height:4,fill:C.priC});
let b=body(p,{gap:12,padding:[12,16,24,16]});R(b,{name:"Barra frescura",width:180,height:32,cornerRadius:16,fill:C.s2});
const sl=list(b);for(let i=0;i<7;i++)skRow(sl);bottomNav(p,2);
// 2 Vacío
p=col("Vacío","200 con «contenido» vacío y cabeceras de frescura.");head(p);
b=body(p,{gap:12,padding:[12,16,24,16]});fresh(b,"Réplica de hace 12 min");chips(b,["Todas","Disponibles","Asignadas","Dañadas","Perdidas"],4);
stateBox(b,{t:"No hay registros",d:"Ninguna herramienta coincide con «Perdidas». Datos de la réplica de hace 12 min.",ic:"search-x",btn:"Quitar filtros",bv:"tonal"});bottomNav(p,2);
// 3 Sin datos en la nube
p=col("Sin datos en la nube","200 sin X-Replica-Seq ni X-Replica-Fecha.");head(p);
b=body(p,{gap:12,padding:[12,16,24,16]});stateBox(b,{t:"La nube aún no recibió datos",d:"Cuando la empresa envíe la primera copia, la información aparecerá aquí.",ic:"cloud-off",btn:"Reintentar",bv:"tonal"});bottomNav(p,2);
// 4 Desactualizado
p=col("Desactualizado","X-Replica-Fecha más antigua que el umbral (24 h).");head(p);
b=body(p,{gap:12,padding:[12,16,24,16]});fresh(b,"Réplica de hace 2 días",true);
banner(b,{tone:"warn",ic:"triangle-alert",t:"Datos desactualizados",d:"La última copia llegó el 2026-12-08 a las 07:40 y supera el umbral de 24 h.",a:"Ver estado de la réplica"});
let l=list(b);rows(l,3);bottomNav(p,2);
// 5 401 No autorizado
p=col("401 · No autorizado","Falló el único refresco compartido: vuelve a S2.");
b=body(p,{padding:[48,24,24,24],gap:24});const tt=F(b,{name:"Títulos",gap:4});T(tt,"Iniciar sesión",{fontSize:28,lineHeight:1.29});TW(tt,"app-nube-inventario · consulta del inventario en la nube",{fontSize:14,fill:C.onv});
banner(b,{tone:"err",ic:"log-in",t:"No autorizado",d:"Su sesión venció o se cerró. Inicie sesión de nuevo."});
const fm=F(b,{name:"Formulario",gap:16});field(fm,"Usuario","lgomez");field(fm,"Contraseña","",{trail:"eye",focus:true});btn(fm,"Iniciar sesión","filled");
// 6 403 Acceso denegado
p=col("403 · Acceso denegado","El rol no puede ver la pantalla; se oculta en el menú.");head(p);
b=body(p,{gap:12,padding:[12,16,24,16]});stateBox(b,{t:"Sin permiso",d:"Acceso denegado. Su rol no permite ver esta información.",ic:"lock",btn:"Volver al inicio",bv:"tonal"});bottomNav(p,2);
// 7 403 clave temporal
p=col("403 · Clave temporal","Solo en el login: «Debe cambiar la clave temporal» lleva a S3.");
b=body(p,{padding:[48,24,24,24],gap:24});const t2=F(b,{name:"Títulos",gap:4});T(t2,"Iniciar sesión",{fontSize:28,lineHeight:1.29});
banner(b,{tone:"info",ic:"key-round",t:"Debe cambiar la clave temporal",d:"Es su primer ingreso. Cree una clave propia para continuar.",a:"Crear clave"});
const f2=F(b,{name:"Formulario",gap:16});field(f2,"Usuario","jmosquera");field(f2,"Contraseña","••••••••••••",{trail:"eye"});btn(f2,"Crear clave","filled");
// 8 429
p=col("429 · Demasiados intentos","Cuenta regresiva con Retry-After; nada se reenvía antes.");head(p);
b=body(p,{gap:12,padding:[12,16,24,16]});stateBox(b,{t:"Demasiados intentos. Espere unos minutos",d:"Podrá reintentar en 9:42.",ic:"timer",bg:C.warnC,fg:C.warn,btn:"Reintentar en 9:42",bv:"outlined"});bottomNav(p,2);
// 9 503 cuarentena
p=col("503 · Servicio en cuarentena","Aviso de mantenimiento con Retry-After; sin reintentos en bucle.");head(p);
b=body(p,{gap:12,padding:[12,16,24,16]});stateBox(b,{t:"Servicio en cuarentena",d:"La nube está en mantenimiento. Podrá reintentar en 15:00.",ic:"construction",bg:C.warnC,fg:C.warn,btn:"Reintentar en 15:00",bv:"outlined"});bottomNav(p,2);
// 10 503/500 con requestId
p=col("503 / 500 · Con requestId","«Servicio no disponible. Intente más tarde» o «Error interno».");head(p);
b=body(p,{gap:12,padding:[12,16,24,16]});stateBox(b,{t:"Servicio no disponible. Intente más tarde",d:"Si el problema sigue, comparta este código con soporte:",ic:"server-crash",bg:C.errC,fg:C.err,code:"req_7f3a9c21e04b",btn:"Reintentar",bv:"tonal"});bottomNav(p,2);
