const {chromium}=require('playwright');const fs=require('fs');
const TH=process.env.THREE_DIR||'./three/package/'; // carpeta con three@0.147.0 descomprimido
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.message));
await p.route('https://cdn.jsdelivr.net/**',r=>{const u=r.request().url().split('three@0.147.0/')[1];r.fulfill({path:TH+u,contentType:'application/javascript'})});
await p.goto('file://'+process.cwd()+'/t3d.html');await p.waitForTimeout(4500);
await p.addScriptTag({url:'https://cdn.jsdelivr.net/npm/three@0.147.0/examples/js/exporters/GLTFExporter.js'});
const b64=await p.evaluate(()=>new Promise((ok,ko)=>{v.setState('par');const r=v.root;r.traverse(o=>{if(o.isMesh)for(const m of [].concat(o.material)){m.transparent=false;m.opacity=1}});
 r.name='Tablero_grupo_DSE8610';r.scale.setScalar(0.005);r.children.forEach((g,i)=>g.name=`${String(g.userData.n).padStart(3,'0')}_${g.userData.part}`);
 new THREE.GLTFExporter().parse(r,res=>{const u=new Uint8Array(res);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));ok(btoa(s))},ko,{binary:true,onlyVisible:true})}));
fs.writeFileSync('export/tablero-dse8610.glb',Buffer.from(b64,'base64'));console.log('glb bytes',Buffer.from(b64,'base64').length);await b.close();})();
