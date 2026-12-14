const fs=require('fs');const CAP="B:/proyectos/github/inventrory/docs/app-nube-inventario/design/capturas";
(async()=>{for(const slug of process.argv.slice(2)){const root=fs.readFileSync('roots/'+slug,'utf8');
 const r=await fetch('http://127.0.0.1:3100/mcp/lean',{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json, text/event-stream','Mcp-Session-Id':'openpencil'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'get_screenshot',arguments:{nodeId:root}}})});
 const t=await r.text();const m=t.match(/^data: (.*)$/m);const j=JSON.parse(m?m[1]:t);let ok=false;
 for(const c of j.result.content){if(c.type==='image'){fs.writeFileSync(CAP+'/'+slug+'.png',Buffer.from(c.data,'base64'));ok=true;}}console.log(slug,root,ok);}})();
