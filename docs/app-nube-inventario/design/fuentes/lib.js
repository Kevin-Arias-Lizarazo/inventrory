const C={pri:"#1D4ED8",onPri:"#FFFFFF",priC:"#DCE4FF",onPriC:"#0B2A7A",bg:"#FBFBFE",s1:"#F3F4F9",s2:"#ECEEF4",s3:"#E4E7EF",on:"#1A1C22",onv:"#5A5F6B",out:"#757A86",outv:"#D7DAE2",err:"#B3261E",errC:"#F9DEDC",onErrC:"#410E0B",ok:"#146C2E",okC:"#D7F2DF",warn:"#7A5200",warnC:"#FFEBC2",scrim:"#2E3036"};
function clean(o){Object.keys(o).forEach(k=>{if(o[k]===undefined)delete o[k];});return o;}
function F(p,o){return I(p,clean(Object.assign({type:"frame",width:"fill_container",height:"fit_content",layout:"vertical"},o||{})));}
function R(p,o){return F(p,Object.assign({layout:"horizontal",alignItems:"center"},o||{}));}
function T(p,t,o){return I(p,Object.assign({type:"text",content:t,fontFamily:"Roboto",fontSize:14,fontWeight:400,lineHeight:1.43,fill:C.on},o||{}));}
function TW(p,t,o){return T(p,t,Object.assign({width:"fill_container",textGrowth:"fixed-width"},o||{}));}
function Ic(p,n,s,c){return I(p,{type:"icon_font",name:"Icono "+n,iconFontName:n,iconFontFamily:"lucide",width:s||24,height:s||24,fill:c||C.onv});}
function screen(name){return I(null,{type:"frame",name:name,width:360,height:800,layout:"vertical",fill:C.bg,clipContent:true});}
function sbar(r,dark){const c=dark?"#FFFFFF":C.on;const sb=R(r,{name:"Barra de estado Android",height:24,padding:[0,16],justifyContent:"space_between"});
 T(sb,"9:41",{fontSize:12,fontWeight:500,lineHeight:1.33,fill:c});const ic=R(sb,{name:"Iconos",width:"fit_content",gap:4});
 Ic(ic,"wifi",14,c);Ic(ic,"signal",14,c);Ic(ic,"battery-full",14,c);return sb;}
function iconBtn(p,n,c,o){const b=R(p,Object.assign({name:"Botón "+n,width:48,height:48,justifyContent:"center",cornerRadius:24},o||{}));Ic(b,n,24,c||C.onv);return b;}
function appBar(r,title,o){o=o||{};const b=R(r,{name:"Barra superior",height:64,padding:[0,4,0,o.back?4:16],gap:4,fill:o.fill||C.bg});
 if(o.back)iconBtn(b,"arrow-left",C.on);
 const tt=F(b,{name:"Título",gap:0});T(tt,title,{fontSize:22,lineHeight:1.27,fill:C.on,width:"fill_container"});if(o.sub)T(tt,o.sub,{fontSize:12,lineHeight:1.33,fill:C.onv});
 (o.actions||[]).forEach(a=>iconBtn(b,a,C.onv));return b;}
function body(r,o){return F(r,Object.assign({name:"Contenido",role:"scroll-area",height:"fill_container",clipContent:true,padding:[8,16,24,16],gap:12},o||{}));}
const NAV=[["house","Inicio"],["search","Buscar"],["package","Inventario"],["users","Personal"],["menu","Más"]];
function bottomNav(r,act){const n=R(r,{name:"Navegación inferior",role:"bottom-tab-bar",height:80,fill:C.s1,padding:[12,0,16,0],alignItems:"start"});
 NAV.forEach((d,i)=>{const it=F(n,{name:"Destino "+d[1],gap:4,alignItems:"center"});
  const pill=R(it,{name:"Indicador",width:64,height:32,cornerRadius:16,justifyContent:"center",fill:i===act?C.priC:undefined});
  Ic(pill,d[0],24,i===act?C.onPriC:C.onv);T(it,d[1],{fontSize:12,fontWeight:i===act?700:500,lineHeight:1.33,fill:i===act?C.on:C.onv});});return n;}
function fresh(p,t,stale){const c=R(p,{name:"Frescura de la réplica",width:"fit_content",height:32,gap:6,padding:[0,12,0,10],cornerRadius:16,fill:stale?C.warnC:C.s2});
 Ic(c,stale?"cloud-alert":"cloud",16,stale?C.warn:C.onv);T(c,t,{fontSize:12,fontWeight:500,lineHeight:1.33,fill:stale?C.warn:C.onv});Ic(c,"chevron-right",16,stale?C.warn:C.onv);return c;}
function chips(p,ls,sel,o){const row=R(p,Object.assign({name:"Filtros",gap:8,clipContent:true},o||{}));
 ls.forEach((l,i)=>{const on=(Array.isArray(sel)?sel.indexOf(i)>=0:i===sel);const dd=l.endsWith(" ▾");const lab=dd?l.slice(0,-2):l;
  const c=R(row,{name:"Chip "+lab,width:"fit_content",height:32,gap:6,padding:[0,dd?8:12,0,on?8:12],cornerRadius:8,fill:on?C.priC:undefined,stroke:on?undefined:{thickness:1,align:"inside",fill:C.outv}});
  if(on)Ic(c,"check",16,C.onPriC);T(c,lab,{fontSize:14,fontWeight:500,lineHeight:1.43,fill:on?C.onPriC:C.onv});if(dd)Ic(c,"chevron-down",16,on?C.onPriC:C.onv);});return row;}
function search(p,ph){const s=R(p,{name:"Campo de búsqueda",height:48,cornerRadius:24,fill:C.s2,padding:[0,16],gap:12});Ic(s,"search",24,C.onv);T(s,ph,{fontSize:16,lineHeight:1.5,fill:C.onv,width:"fill_container"});return s;}
function lead(p,x){if(!x)return;if(x.ini){const a=R(p,{name:"Avatar",width:40,height:40,cornerRadius:20,justifyContent:"center",fill:x.bg||C.priC});T(a,x.ini,{fontSize:14,fontWeight:500,fill:x.fg||C.onPriC});return a;}
 const a=R(p,{name:"Icono inicial",width:40,height:40,cornerRadius:12,justifyContent:"center",fill:x.bg||C.s2});Ic(a,x.ic,20,x.fg||C.onv);return a;}
function badge(p,t,tone){const m={ok:[C.okC,C.ok],warn:[C.warnC,C.warn],err:[C.errC,C.err],pri:[C.priC,C.onPriC],neu:[C.s2,C.onv]}[tone||"neu"];
 const b=R(p,{name:"Etiqueta "+t,width:"fit_content",height:20,padding:[0,8],cornerRadius:10,fill:m[0]});T(b,t,{fontSize:11,fontWeight:500,lineHeight:1.45,fill:m[1]});return b;}
function item(p,o){const it=R(p,{name:"Fila "+o.t,gap:16,padding:[10,16,10,16],alignItems:"center"});lead(it,o.lead);
 const tx=F(it,{name:"Textos",gap:2});if(o.over)T(tx,o.over,{fontSize:12,fontWeight:500,lineHeight:1.33,fill:C.onv});
 TW(tx,o.t,{fontSize:16,lineHeight:1.5,fill:C.on});if(o.s)TW(tx,o.s,{fontSize:14,lineHeight:1.43,fill:C.onv});if(o.s2)TW(tx,o.s2,{fontSize:14,lineHeight:1.43,fill:C.onv});if(o.b){const br=R(tx,{name:"Etiquetas",gap:6});o.b.forEach(x=>badge(br,x[0],x[1]));}
 if(o.r||o.r2){const rt=F(it,{name:"Valor",width:"fit_content",alignItems:"end",gap:2});if(o.r)T(rt,o.r,{fontSize:o.rs||14,fontWeight:500,lineHeight:1.43,fill:o.rc||C.on});if(o.r2)T(rt,o.r2,{fontSize:12,lineHeight:1.33,fill:o.r2c||C.onv});}
 if(o.chev!==false&&!o.r&&!o.r2)Ic(it,"chevron-right",20,C.out);return it;}
function list(p,o){return F(p,Object.assign({name:"Lista",cornerRadius:16,fill:C.s1,padding:[4,0],clipContent:true},o||{}));}
function sec(p,t,act){const h=R(p,{name:"Encabezado "+t,height:fitH(),padding:[8,4,0,4],justifyContent:"space_between"});T(h,t,{fontSize:14,fontWeight:500,lineHeight:1.43,fill:C.onv});if(act)Ic(h,"chevron-right",20,C.onv);return h;}
function fitH(){return "fit_content";}
function card(p,o){return F(p,Object.assign({name:"Tarjeta",cornerRadius:16,fill:C.s1,padding:16,gap:8},o||{}));}
function btn(p,l,v,o){v=v||"filled";const m={filled:[C.pri,C.onPri],tonal:[C.priC,C.onPriC],text:[undefined,C.pri],outlined:[undefined,C.pri]}[v];
 const b=R(p,Object.assign({name:"Botón "+l,width:"fill_container",height:48,cornerRadius:24,justifyContent:"center",gap:8,padding:[0,24],fill:m[0],stroke:v==="outlined"?{thickness:1,align:"inside",fill:C.out}:undefined},o||{}));
 if(o&&o.icon)Ic(b,o.icon,18,m[1]);T(b,l,{fontSize:14,fontWeight:500,lineHeight:1.43,fill:m[1]});return b;}
function field(p,lab,val,o){o=o||{};const w=F(p,{name:"Campo "+lab,gap:4});const er=!!o.error;
 const f=R(w,{name:"Contenedor",height:56,cornerRadius:4,padding:[0,o.trail?12:16,0,16],gap:12,stroke:{thickness:o.focus||er?2:1,align:"inside",fill:er?C.err:(o.focus?C.pri:C.out)}});
 const tx=F(f,{name:"Valor",gap:0});if(val!==""){T(tx,lab,{fontSize:12,lineHeight:1.33,fill:er?C.err:(o.focus?C.pri:C.onv)});T(tx,val,{fontSize:16,lineHeight:1.5,fill:C.on});}else T(tx,lab,{fontSize:16,lineHeight:1.5,fill:C.onv});
 if(o.trail)Ic(f,o.trail,24,er?C.err:C.onv);const sup=o.error||o.help;if(sup){const sw=F(w,{name:"Texto de apoyo",padding:[0,16]});TW(sw,sup,{fontSize:12,lineHeight:1.33,fill:er?C.err:C.onv});}return w;}
function banner(p,o){const m={warn:[C.warnC,C.warn],err:[C.errC,C.onErrC],info:[C.priC,C.onPriC],neu:[C.s2,C.on]}[o.tone||"info"];
 const b=R(p,{name:"Aviso "+(o.t||""),gap:12,padding:[12,16],cornerRadius:12,fill:m[0],alignItems:"start"});Ic(b,o.ic||"info",20,m[1]);
 const tx=F(b,{name:"Textos",gap:2});if(o.t)TW(tx,o.t,{fontSize:14,fontWeight:500,lineHeight:1.43,fill:m[1]});if(o.d)TW(tx,o.d,{fontSize:14,lineHeight:1.43,fill:m[1]});
 if(o.a){const a=R(tx,{name:"Acciones",gap:8,padding:[4,0,0,0]});T(a,o.a,{fontSize:14,fontWeight:500,lineHeight:1.43,fill:o.tone==="err"?C.err:C.pri});}return b;}
function snack(r,t,a){const w=F(r,{name:"Snackbar",padding:[0,16,8,16]});const s=R(w,{name:"Snackbar contenido",height:48,cornerRadius:4,fill:C.scrim,padding:[0,8,0,16],gap:8});
 TW(s,t,{fontSize:14,lineHeight:1.43,fill:"#F1F0F7"});if(a){const aw=R(s,{name:"Acción",width:"fit_content",height:40,padding:[0,8]});T(aw,a,{fontSize:14,fontWeight:500,lineHeight:1.43,fill:"#B4C5FF"});}return w;}
function tabs(r,ls,sel){const w=F(r,{name:"Pestañas",gap:0,fill:C.bg});const t=R(w,{name:"Fila de pestañas",height:48,alignItems:"end",padding:[0,8],gap:0});
 ls.forEach((l,i)=>{const x=F(t,{name:"Pestaña "+l,width:"fit_content",height:48,alignItems:"center",justifyContent:"end",gap:12,padding:[0,8]});T(x,l,{fontSize:14,fontWeight:500,lineHeight:1.43,fill:i===sel?C.pri:C.onv});
  R(x,{name:"Indicador",width:"fill_container",height:3,cornerRadius:2,fill:i===sel?C.pri:C.bg});});
 R(w,{name:"Divisor",height:1,fill:C.outv});return w;}
function kv(p,rows){const l=list(p,{padding:[4,0]});rows.forEach(r=>{const it=R(l,{name:"Dato "+r[0],padding:[10,16],gap:16,justifyContent:"space_between",alignItems:"start"});
 T(it,r[0],{fontSize:14,lineHeight:1.43,fill:C.onv});T(it,r[1],{fontSize:14,fontWeight:500,lineHeight:1.43,fill:r[2]||C.on,textAlign:"right"});});return l;}
function fab(p,ic){const w=R(p,{name:"Fila FAB",justifyContent:"end",padding:[0,16,16,16]});return w;}
function money(c){const s=Math.floor(c/100).toString().replace(/\B(?=(\d{3})+(?!\d))/g,".");const d=c%100;return "$ "+s+(d?","+String(d).padStart(2,"0"):"");}
function tile(p,l,v,o){const t=F(p,Object.assign({name:"Indicador "+l,cornerRadius:12,fill:C.s1,padding:[12,12],gap:2},o||{}));T(t,v,{fontSize:22,fontWeight:500,lineHeight:1.27,fill:(o&&o.vc)||C.on});T(t,l,{fontSize:12,lineHeight:1.33,fill:C.onv});return t;}
function stateBox(p,o){const w=F(p,{name:"Estado "+o.t,height:"fill_container",alignItems:"center",justifyContent:"center",gap:16,padding:[0,24,48,24]});
 const c=R(w,{name:"Icono de estado",width:72,height:72,cornerRadius:36,justifyContent:"center",fill:o.bg||C.s2});Ic(c,o.ic,32,o.fg||C.onv);
 const tx=F(w,{name:"Textos",gap:8,alignItems:"center"});TW(tx,o.t,{fontSize:22,lineHeight:1.27,textAlign:"center",fill:C.on});if(o.d)TW(tx,o.d,{fontSize:14,textAlign:"center",fill:C.onv});
 if(o.code){const cc=R(tx,{name:"Código de soporte",width:"fit_content",height:32,gap:8,padding:[0,12],cornerRadius:8,fill:C.s2});T(cc,o.code,{fontSize:13,fontFamily:"Roboto Mono",lineHeight:1.4,fill:C.on});Ic(cc,"copy",16,C.onv);}
 if(o.btn){const bw=R(w,{name:"Acción",width:"fit_content"});btn(bw,o.btn,o.bv||"tonal",{width:"fit_content"});}return w;}
function phone(p,name){const f=F(p,{name:name,width:360,height:800,fill:C.bg,clipContent:true});sbar(f);return f;}
function skRow(p){const it=R(p,{name:"Fila esqueleto",gap:16,padding:[14,16]});R(it,{name:"Bloque",width:40,height:40,cornerRadius:12,fill:C.s3});
 const tx=F(it,{name:"Barras",gap:8});R(tx,{name:"Barra",width:160,height:12,cornerRadius:6,fill:C.s3});R(tx,{name:"Barra",width:220,height:10,cornerRadius:5,fill:C.s2});R(it,{name:"Barra",width:56,height:12,cornerRadius:6,fill:C.s3});}
const INV=["Herramientas","Materiales","Consumibles","EPP"];
const PER=["Empleados","Entregas","Asignaciones","Histórico"];
