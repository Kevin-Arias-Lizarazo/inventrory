// node build.js <screen.js> <x> <y> <slug>
const fs=require('fs');const {execFileSync}=require('child_process');
const [,,file,x,y,slug,nosb]=process.argv;
const script=fs.readFileSync('lib.js','utf8')+'\n'+fs.readFileSync(file,'utf8');
const post=async(name,args)=>{const r=await fetch('http://127.0.0.1:3100/mcp/lean',{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json, text/event-stream','Mcp-Session-Id':'openpencil'},body:JSON.stringify({jsonrpc:'2.0',id:Date.now(),method:'tools/call',params:{name,arguments:args}})});
 const t=await r.text();const m=t.match(/^data: (.*)$/m);return JSON.parse(m?m[1]:t);};
(async()=>{
 const j=await post('batch_design',{script});
 const txt=(j.result&&j.result.content||[]).filter(c=>c.type==='text').map(c=>c.text).join('\n');
 if(j.error||j.result.isError){console.log('FAIL',JSON.stringify(j.error)||txt.slice(0,3000));return;}
 const o=JSON.parse(txt); if(o.errors&&o.errors.length){console.log('ERRS',JSON.stringify(o.errors).slice(0,3000));return;}
 const root=o.results[0].nodeId; console.log('root',root,'nodes',o.nodeCount);
 let sbid=null; if(!nosb){const sbj=await post('batch_design',{script:fs.readFileSync('lib.js','utf8')+'\nsbar("'+root+'");'});
 const sbo=JSON.parse(sbj.result.content.filter(c=>c.type==='text')[0].text); if(!sbo.results){console.log('SBFAIL',JSON.stringify(sbo).slice(0,500));return;}
 sbid=sbo.results[0].nodeId;}
 const u=await post('batch_design',{operations:`D("${root}-status-bar")\n`+(sbid?`M("${sbid}","${root}",0)\n`:'')+`U("${root}",{"x":${x},"y":${y}})`});
 console.log('move',JSON.stringify(u.result.content[0].text).slice(0,200));
 fs.writeFileSync('roots/'+slug,root);
 const s=await post('get_screenshot',{nodeId:root});
 for(const c of s.result.content){if(c.type==='image'){fs.writeFileSync((process.env.CAP||"B:/proyectos/github/inventrory/docs/app-nube-inventario/design/capturas")+'/'+slug+'.png',Buffer.from(c.data,'base64'));console.log('png ok');}}
})().catch(e=>console.log('ERR',e));
