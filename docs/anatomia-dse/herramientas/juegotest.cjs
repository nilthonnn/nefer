const {chromium}=require('playwright');
const TH=process.env.THREE_DIR||'./three/package/';
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const errs=[];
const p=await b.newPage({viewport:{width:1280,height:860}});p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));
await p.route('https://cdn.jsdelivr.net/**',r=>{const u=r.request().url().split('three@0.147.0/')[1];r.fulfill({path:TH+u,contentType:'application/javascript'})});
await p.route('https://fonts.**',r=>r.abort());
await p.goto('file://'+require('path').resolve(__dirname,'../index.html'));await p.waitForTimeout(3000);
await p.click('[data-v=planta]');await p.click('#gPlay');await p.waitForTimeout(1500);
await p.locator('#p3d').screenshot({path:'/tmp/n0.png'});
const now=()=>p.evaluate(()=>document.querySelector('#gList .now')?.textContent||'fin');
for(const lv of (process.env.LV||"1,2,3,4,5").split(",").map(Number)){
 if(lv===1)await p.click('#gSel [data-n="1"]');else await p.evaluate(n=>window.__game.start(n),lv);
 await p.waitForTimeout(900);
 if(lv>1){await p.keyboard.down('w');await p.waitForTimeout(900);await p.keyboard.up('w');}
 await p.locator('#p3d').screenshot({path:`/tmp/n${lv}a.png`});
 let last='';for(let i=0;i<160;i++){await p.evaluate(()=>window.__game.auto());await p.waitForTimeout(lv===3||lv===4?250:110);const n=await now();if(n!==last){console.log(lv,i,n);last=n;}
  if(i===14||i===40||i===70)await p.locator('#p3d').screenshot({path:`/tmp/n${lv}b${i}.png`});
  if(await p.evaluate(()=>!document.querySelector('#gEnd').hidden))break;}
 await p.waitForTimeout(lv===1?10000:3000);
 await p.locator('#p3d').screenshot({path:`/tmp/n${lv}c.png`});
 console.log('END',lv,(await p.evaluate(()=>document.querySelector('#gEnd').innerText)).replace(/\n/g,' | ').slice(0,160));
}
await p.click('#gEnd [data-g=menu]');await p.waitForTimeout(800);await p.locator('#p3d').screenshot({path:'/tmp/n5.png'});
await p.click('#gSel [data-g=exit]');await p.waitForTimeout(800);await p.locator('#p3d').screenshot({path:'/tmp/n6.png'});
console.log('errors',errs);await b.close();})();
