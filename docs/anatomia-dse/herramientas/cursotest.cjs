const {chromium}=require('playwright');
const TH=process.env.THREE_DIR||'./three/package/';
const MAP={"Tensión del alternador L1-L2-L3-N":"44–47","Tensión de la barra común":"48–51","Secundarios de los TC 1500/5 A":"52–56","Orden de velocidad al ECM (TSC1)":"26–28","Reparto de carga con los otros DSE":"32–34","Bias de tensión al regulador CDVR":"38–39","+24 Vcc y 0 V de la batería":"1–2","Lazo de paro de emergencia":"3","Orden de arranque remoto al EMCP":"42–43","Orden de cierre del 52G (vía K1)":"7–14"};
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const errs=[];
const vp=process.env.M?{width:390,height:844}:{width:1280,height:900};const tag=process.env.M?'m':'d';
const p=await b.newPage({viewport:vp});p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));
await p.route('https://cdn.jsdelivr.net/**',r=>{const u=r.request().url().split('three@0.147.0/')[1];r.fulfill({path:TH+u,contentType:'application/javascript'})});
await p.route('https://fonts.**',r=>r.abort());
await p.goto('file://'+require('path').resolve(__dirname,'../index.html'));await p.waitForTimeout(2500);
await p.locator('#curso').scrollIntoViewIfNeeded();await p.screenshot({path:`/tmp/cu-${tag}-0.png`});
const P='#cuPanel .cusim ';const shot=async n=>{await p.locator('#cuPanel').screenshot({path:`/tmp/cu-${tag}-${n}.png`});};
const qs=async()=>{for(const k of [0,1])await p.click(`#cuPanel .cuqi[data-q="${k}"] button[data-ok="1"]`);};
// M1
for(const i of [0,1,2,3])await p.click(`${P}[data-g="${i}"]`);for(const i of [0,1,2,3])await p.click(`${P}[data-b="${i}"]`);await p.click(`${P}[data-b="r"]`);await shot(1);await qs();
console.log('m1',await p.textContent('#cuPanel .cures'));await p.click('#cuPanel [data-n="1"]');
// M2
for(let k=0;k<10;k++){const s=(await p.textContent(P+'.cusig')).trim();await p.click(`${P}[data-b="${MAP[s]}"]`);}await shot(2);await qs();console.log('m2',await p.textContent('#cuPanel .cures'));await p.click('#cuPanel [data-n="1"]');
// M3
for(const i of [0,1,3,4])await p.click(`${P}[data-t="${i}"]`);await shot(3);await qs();console.log('m3',await p.textContent('#cuPanel .cures'));await p.click('#cuPanel [data-n="1"]');
// M4
for(let k=0;k<14;k++)await p.click(`${P}[data-a="f+"]`);for(let k=0;k<12;k++)await p.click(`${P}[data-a="v+"]`);
for(let k=0;k<300;k++){const a=await p.evaluate(()=>{const t=[...document.querySelectorAll('#cuPanel .cuscope text')].map(x=>x.textContent).find(x=>/°$/.test(x)&&x!=="0°");return parseFloat(t);});if(Math.abs(a+3)<8){await p.click(`${P}[data-a="close"]`);break;}await p.waitForTimeout(40);}
await shot(4);console.log('m4 st',(await p.textContent(P+'.cust')).slice(0,90));await qs();console.log('m4',await p.textContent('#cuPanel .cures'));await p.click('#cuPanel [data-n="1"]');
// M5
await p.evaluate(()=>{const r=document.querySelector('#cuPanel [data-a="load"]');r.value=2730;r.dispatchEvent(new Event('input',{bubbles:true}));});await p.click(`${P}[data-g="3"]`);await p.click(`${P}[data-a="msc"]`);await shot(5);await qs();console.log('m5',await p.textContent('#cuPanel .cures'));await p.click('#cuPanel [data-n="1"]');
// M6
await p.evaluate(()=>{const r=document.querySelector('#cuPanel [data-a="m"]');r.value=36;r.dispatchEvent(new Event('input',{bubbles:true}));});await p.selectOption(`${P}[data-a="t"]`,'12');await shot(6);await qs();console.log('m6',await p.textContent('#cuPanel .cures'));await p.click('#cuPanel [data-n="1"]');
// M7
for(let k=0;k<6;k++){await p.click(`${P}[data-k="0"]`);await p.waitForTimeout(500);}await shot(7);await qs();console.log('m7',await p.textContent('#cuPanel .cures'));await p.click('#cuPanel [data-n="1"]');
// M8
for(let k=0;k<10;k++)await p.click(`${P}[data-k="1"]`);await shot(8);await qs();console.log('m8',await p.textContent('#cuPanel .cures'));await p.click('#cuPanel [data-n="1"]');
// examen
await p.click('#cuStart');for(let k=0;k<10;k++){await p.click('#cuPanel .cuqi button[data-ok="1"]');await p.waitForTimeout(800);}
await p.fill('#cuName','Participante de prueba');await shot(9);console.log('head',await p.textContent('#cuPct'));
console.log('overflow',await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth));
console.log('errors',errs);await b.close();})();
