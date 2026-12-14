const sb=I("n11",{type:"frame",name:"Barra de estado",role:"status-bar",width:"fill_container",height:24,layout:"horizontal",padding:[0,16],alignItems:"center",justifyContent:"space_between"});
I(sb,{type:"text",content:"9:41",fontFamily:"Roboto",fontSize:12,fontWeight:500,fill:"#1B1B1F"});
const r=I(sb,{type:"frame",name:"Iconos",width:"fit_content",height:"fit_content",layout:"horizontal",gap:4,alignItems:"center"});
I(r,{type:"icon_font",iconFontName:"wifi",iconFontFamily:"lucide",width:14,height:14,fill:"#1B1B1F"});
I(r,{type:"icon_font",iconFontName:"signal",iconFontFamily:"lucide",width:14,height:14,fill:"#1B1B1F"});
I(r,{type:"icon_font",iconFontName:"battery-full",iconFontFamily:"lucide",width:14,height:14,fill:"#1B1B1F"});
