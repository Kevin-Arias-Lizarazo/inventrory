const fs=require('fs');
const [,,tool,argf]=process.argv;
const id=Date.now();
const body = tool==='list' ? {jsonrpc:'2.0',id,method:'tools/list',params:{}} :
 {jsonrpc:'2.0',id,method:'tools/call',params:{name:tool,arguments: argf? JSON.parse(fs.readFileSync(argf,'utf8')):{}}};
fetch('http://127.0.0.1:3100/mcp/lean',{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json, text/event-stream','Mcp-Session-Id':'openpencil'},body:JSON.stringify(body)})
.then(async r=>{const t=await r.text(); let j;
 const m=t.match(/^data: (.*)$/m); try{ j=JSON.parse(m?m[1]:t);}catch(e){console.log('RAW',r.status,t.slice(0,3000));return;}
 if(j.error){console.log('ERR',JSON.stringify(j.error));return;}
 const res=j.result;
 for(const c of res.content||[]){
  if(c.type==='text'){ let s=c.text;
    if(process.env.IMG){ try{const o=JSON.parse(s); const d=o.image_base64||o.data||o.base64; if(d){fs.writeFileSync(process.env.IMG,Buffer.from(d,'base64')); s='[saved '+process.env.IMG+'] keys '+Object.keys(o);} }catch(e){} }
    console.log(s.slice(0, +process.env.MAX||20000)); }
  else { if(process.env.IMG&&c.data) fs.writeFileSync(process.env.IMG,Buffer.from(c.data,'base64')); console.log('['+c.type+' '+(c.mimeType||'')+' len '+(c.data||'').length+']'); }
 }
 if(res.isError) console.log('ISERROR');
}).catch(e=>console.log('FETCHERR',e.message));
