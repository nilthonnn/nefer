const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch();
 for(const [w,h,tag] of [[1280,900,'d'],[390,844,'m']]){
  const p=await b.newPage({viewport:{width:w,height:h}});
  const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));
  await p.route(/fonts\.(googleapis|gstatic)/,r=>r.abort());
  await p.goto('file://'+require('path').join(__dirname,'..','index.html'));
  const res=[];
  for(let i=0;i<6;i++){
   await p.click(`#pre button[data-i="${i}"]`);
   let fixes=0;
   for(let s=0;s<40;s++){
     if(await p.$('#bFix')){fixes++;await p.click('#bFix');continue}
     if(await p.isDisabled('#bNext'))break;
     await p.click('#bNext');
   }
   res.push([i,fixes,await p.textContent('#cnt'),(await p.textContent('#diag')).slice(0,80)]);
  }
  const reg=await p.evaluate(()=>{const q=s=>[...document.querySelectorAll(s)];
   return{marcas:q('#ev button').length,filas:q('#registro tbody').map(t=>t.rows.length),
    fuera:q('#ev button.b').filter(b=>{const r=b.getBoundingClientRect(),c=b.parentElement.getBoundingClientRect();return r.left<c.left-1||r.right>c.right+1}).length}});
  if(reg.marcas!==18||reg.filas.join()!=='18,8'||reg.fuera)errs.push('registro '+JSON.stringify(reg));
  await p.click('#pre button[data-i="1"]');
  for(let s=0;s<3;s++)await p.click('#bNext');
  const ov=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
  await p.screenshot({path:`/tmp/papujune-${tag}.png`});
  console.log(tag,'overflow',ov,'errs',errs);res.forEach(r=>console.log(JSON.stringify(r)));
 }
 await b.close();
})();
