const {chromium}=require('playwright');const fs=require('fs');
const TH=process.env.THREE_DIR||'./three/package/';
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p=await b.newPage({viewport:{width:1000,height:700}});p.on('pageerror',e=>console.log('ERR',e.message));
await p.route('https://cdn.jsdelivr.net/**',r=>{const u=r.request().url().split('three@0.147.0/')[1];r.fulfill({path:TH+u,contentType:'application/javascript'})});
await p.setContent(`<body style=margin:0><div id=h style="width:1000px;height:700px;position:relative"></div><script src="https://cdn.jsdelivr.net/npm/three@0.147.0/build/three.min.js"></script><script src="https://cdn.jsdelivr.net/npm/three@0.147.0/examples/js/controls/OrbitControls.js"></script><script src="https://cdn.jsdelivr.net/npm/three@0.147.0/examples/js/exporters/GLTFExporter.js"></script><script>${fs.readFileSync('../planta3d.js','utf8')}</script>`);
const out=await p.evaluate(()=>new Promise((ok,ko)=>{const pl=Planta3D(document.getElementById('h'));
 const set=k=>({rpm:1800,g52:1,kw:682,b:'run',scr:['PARALELO 4/4','682kW','isócrono · MSC'],txt:''});pl.update({sets:[0,1,2,3].map(set),total:2730,mscFail:false});
 const S=pl.scene,root=new THREE.Group();root.name='PLANTA_4_GRUPOS';
 const CAT={'c8834d':'BARRAS_Y_CABLE_CU','3e63dd':'MSC','30a46c':'ETHERNET','e57610':'J1939','1b1d21':'CABLE_FUERZA','ffa040':null};
 const kids=[...S.children].filter(o=>(o.isMesh||o.isGroup)&&!(o.geometry&&o.geometry.type==='PlaneGeometry'&&o.material.type==='MeshStandardMaterial'&&o.material.roughness>0.9));
 const tris={};
 for(const o of kids){if(o.isMesh){const hx=o.material.color.getHexString();const n=CAT[hx];if(n===null)continue;o.name=n||'OBRA_CIVIL_Y_EQUIPOS'}
  o.updateMatrixWorld(true);o.traverse(m=>{if(!m.isMesh)return;const lay=(o.isGroup?o.name:o.name);const g=m.geometry.index?m.geometry.toNonIndexed():m.geometry;const a=g.attributes.position;const v=new THREE.Vector3();const arr=(tris[lay]=tris[lay]||[]);
   for(let i=0;i<a.count;i++){v.fromBufferAttribute(a,i).applyMatrix4(m.matrixWorld);arr.push(+(v.x*1000).toFixed(1),+(-v.z*1000).toFixed(1),+(v.y*1000).toFixed(1))}});}
 kids.forEach(o=>root.add(o));
 new THREE.GLTFExporter().parse(root,res=>{const u=new Uint8Array(res);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));ok({glb:btoa(s),tris})},ko,{binary:true})}));
fs.writeFileSync('../export/planta-4-grupos.glb',Buffer.from(out.glb,'base64'));fs.writeFileSync('../export/planta-tris.json',JSON.stringify(out.tris));
console.log('glb',Buffer.from(out.glb,'base64').length,Object.fromEntries(Object.entries(out.tris).map(([k,v])=>[k,v.length/9])));await b.close();})();
