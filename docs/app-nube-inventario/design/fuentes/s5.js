const r=screen("S5 · Dispositivo revocado");
const b=body(r,{padding:[0,24,32,24],gap:0});
stateBox(b,{t:"Este equipo ya no está activado",d:"La nube respondió «Dispositivo no activado». Por seguridad se borraron la sesión y los datos guardados en este teléfono.",ic:"shield-off",bg:C.errC,fg:C.err});
const ft=F(b,{name:"Acciones",gap:12});
TW(ft,"La activación venció o el administrador la revocó. Pida un código nuevo para volver a entrar.",{fontSize:12,lineHeight:1.33,fill:C.onv,textAlign:"center"});
btn(ft,"Activar este equipo","filled");
