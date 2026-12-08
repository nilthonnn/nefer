{
const $=id=>document.getElementById(id);
const money=v=>'S/ '+v.toFixed(2);
const toast=t=>{const e=$('toast');e.textContent=t;e.classList.add('on');setTimeout(()=>e.classList.remove('on'),1800)};
const copyText=async t=>{try{await navigator.clipboard.writeText(t);toast('Copiado')}catch(e){toast('No se pudo copiar: selecciona el texto')}};

if(document.querySelector('svg.scene')){
/* encuadre móvil: centra la alpaca */
const sc=document.querySelector('svg.scene'),mq=matchMedia('(max-width:600px)');
const frame=()=>sc.setAttribute('viewBox',mq.matches?'300 -260 640 900':'0 0 1200 640');
mq.addEventListener('change',frame);frame();
}
if(document.querySelector('svg.scene')){
/* ichu tufts */
let s=7,g='';const rnd=()=>(s=s*16807%2147483647)/2147483647;
for(let i=0;i<46;i++){const x=rnd()*1200,y=525+rnd()*110,k=.6+rnd()*.8;g+=`<use href="#ichu" transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) scale(${k.toFixed(2)})"/>`}
$('tufts').innerHTML=g;

}
/* cortes */
/* ilustraciones de los cortes, estilo foto sobre pizarra (reemplazables por fotos reales con img:'ruta.jpg') */
const salt=(xs)=>xs.map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r||1.6}" fill="#f4efe6" opacity=".85"/>`).join('');
const pep=(xs)=>xs.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="2.2" fill="#2a1d14"/><circle cx="${x-.6}" cy="${y-.7}" r=".7" fill="#7a6250"/>`).join('');
const sprig=(x,y,ang,len)=>{let l='';for(let i=0;i<9;i++){const t=i/8*len,sd=i%2?1:-1;l+=`<path d="M${t} 0 q${4} ${sd*9} ${12} ${sd*11}" stroke="#4f6b3a" stroke-width="3.2" stroke-linecap="round" fill="none"/>`}return `<g transform="translate(${x} ${y}) rotate(${ang})"><path d="M0 0 L${len+10} 0" stroke="#5d4a2c" stroke-width="2"/>${l}</g>`};
const shadow=(cx,cy,rx,ry)=>`<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#000" opacity=".45" filter="url(#cblur)"/>`;
const medal=(x,y,r,h)=>`<g>${shadow(x+4,y+h+4,r+4,r*.55)}<path d="M${x-r} ${y} v${h} a${r} ${r*.6} 0 0 0 ${2*r} 0 v${-h}" fill="url(#cside)"/><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r*.6}" fill="url(#cface)"/><ellipse cx="${x}" cy="${y}" rx="${r*.72}" ry="${r*.42}" fill="none" stroke="#e0606f" stroke-opacity=".35" stroke-width="1.2"/><ellipse cx="${x-r*.1}" cy="${y-1}" rx="${r*.4}" ry="${r*.22}" fill="none" stroke="#e0606f" stroke-opacity=".3" stroke-width="1"/><path d="M${x-r*.7} ${y-r*.35} q${r*.5} ${-r*.2} ${r*1.1} ${-r*.08}" stroke="#fff" stroke-opacity=".35" stroke-width="2" fill="none" stroke-linecap="round"/></g>`;
const cube=(x,y,s)=>{const a=s*.87,b=s*.5;return `<g><path d="M${x} ${y} l${a} ${b} l${a} ${-b} l${-a} ${-b}Z" fill="url(#cface)"/><path d="M${x} ${y} l${a} ${b} v${s} l${-a} ${-b}Z" fill="#8a1a2d"/><path d="M${x+a} ${y+b} l${a} ${-b} v${s} l${-a} ${b}Z" fill="#5f0f1f"/><path d="M${x+a*.35} ${y-b*.15} l${a*.9} ${-b*.1}" stroke="#fff" stroke-opacity=".3" stroke-width="1.5"/><path d="M${x+3} ${y+6} l${a-4} ${b-2}" stroke="#e7d9c3" stroke-opacity=".35" stroke-width="1"/></g>`};
const strip=(x,y,len,ang,w)=>`<g transform="translate(${x} ${y}) rotate(${ang})"><rect x="0" y="0" width="${len}" height="${w}" rx="${w/2}" fill="url(#cmeat)"/><rect x="0" y="${w*.62}" width="${len}" height="${w*.38}" rx="${w*.19}" fill="#5f0f1f" opacity=".55"/><path d="M${w} ${w*.3} H${len-w}" stroke="#fff" stroke-opacity=".32" stroke-width="1.6" stroke-linecap="round"/></g>`;
const bg='<rect width="300" height="170" fill="url(#cslate)"/><path d="M0 40 Q150 30 300 52 M0 120 Q120 132 300 112" stroke="#fff" stroke-opacity=".03" stroke-width="18" fill="none"/>';
const shapes={
lf:shadow(118,116,92,20)+`<path d="M30 96 C40 70 90 58 150 60 C200 62 222 74 214 92 C206 110 160 116 110 114 C70 113 32 112 30 96Z" fill="url(#cmeat)"/><path d="M60 78 C100 66 160 64 200 74" stroke="#fff" stroke-opacity=".28" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M48 92 C90 84 150 82 206 88" stroke="#e9d8d0" stroke-opacity=".18" stroke-width="6" fill="none"/>`+medal(236,104,30,14)+medal(262,62,22,12)+sprig(40,40,-12,70)+salt([[180,140],[190,146],[70,140,1.3],[150,150],[24,150,1.2]])+pep([[200,148],[90,150]]),
ll:shadow(120,120,100,18)+`<path d="M26 74 L196 66 Q206 66 206 76 L206 112 Q206 120 196 120 L30 124 Q20 124 20 114 L20 82 Q20 74 26 74Z" fill="url(#cmeat)"/><path d="M24 74 L200 66 Q206 66 206 70 L206 76 L22 84Z" fill="#efe2cc"/><path d="M24 80 L206 72" stroke="#d8c3a2" stroke-width="2"/><path d="M40 96 H190 M40 106 H180" stroke="#e0606f" stroke-opacity=".18" stroke-width="2"/><path d="M40 90 H180" stroke="#fff" stroke-opacity=".25" stroke-width="2.4" stroke-linecap="round"/>`+`<g>${shadow(256,128,40,12)}<path d="M218 86 h70 v34 h-70z" fill="#6a1222"/><path d="M218 70 h70 l0 18 h-70z" fill="url(#cface)"/><path d="M218 70 h70 v5 h-70z" fill="#efe2cc"/><path d="M228 82 h50" stroke="#e0606f" stroke-opacity=".35"/></g>`+sprig(200,30,8,64)+salt([[60,140],[72,146],[140,148],[250,150,1.2]])+pep([[110,146],[262,40]]),
sa:shadow(150,112,110,24)+strip(40,74,120,-12,16)+strip(70,94,130,6,15)+strip(112,64,110,-24,15)+strip(56,112,112,-4,16)+strip(150,90,110,14,16)+strip(128,114,104,-10,14)+strip(96,84,96,-30,14)+`<g fill="none" stroke-width="4"><ellipse cx="248" cy="52" rx="26" ry="16" stroke="#8d3a74"/><ellipse cx="248" cy="52" rx="18" ry="10" stroke="#c97fb3"/><ellipse cx="44" cy="44" rx="20" ry="12" stroke="#8d3a74"/></g><rect x="236" y="120" width="40" height="7" rx="3.5" fill="#f2b632" transform="rotate(-20 256 124)"/><rect x="226" y="134" width="36" height="7" rx="3.5" fill="#e59a1c" transform="rotate(10 244 137)"/>`+salt([[200,150],[30,150]]),
bi:shadow(150,116,112,22)+`<path d="M40 100 C40 70 90 54 150 58 C190 61 214 76 208 98 C200 120 150 128 100 126 C62 124 40 118 40 100Z" fill="url(#cmeat)" transform="rotate(-6 120 90)"/><path d="M110 92 C110 64 160 48 216 54 C256 58 276 76 268 98 C260 120 214 126 168 122 C130 120 110 112 110 92Z" fill="url(#cface)"/><g stroke="#e0606f" stroke-opacity=".28" stroke-width="1.3" fill="none"><path d="M130 80 C170 70 220 70 256 82"/><path d="M126 96 C170 88 222 88 262 98"/><path d="M134 110 C176 104 220 104 250 112"/></g><path d="M140 70 C180 60 220 60 246 68" stroke="#fff" stroke-opacity=".3" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M60 86 C90 74 130 70 160 72" stroke="#fff" stroke-opacity=".22" stroke-width="2.4" fill="none" stroke-linecap="round" transform="rotate(-6 120 90)"/>`+`<g transform="translate(40 30)"><ellipse rx="16" ry="11" fill="#efe4d0"/><path d="M-10 -4 q10 -6 20 0" stroke="#d1bf9f" fill="none"/></g><g transform="translate(66 22) rotate(30)"><ellipse rx="11" ry="8" fill="#e8dcc6"/></g>`+salt([[260,140],[30,140],[200,150]])+pep([[240,146],[90,148]]),
ad:shadow(150,128,112,20)+cube(70,92,30)+cube(118,98,28)+cube(162,90,30)+cube(96,70,28)+cube(142,66,30)+cube(186,74,27)+cube(210,104,28)+`<g transform="translate(46 132)"><path d="M0 0 q-14 -18 6 -30 q4 14 -6 30Z" fill="#9c2a17"/><path d="M8 4 q-8 -24 14 -32 q2 18 -14 32Z" fill="#7f1f10"/></g><g transform="translate(262 40)"><ellipse rx="12" ry="9" fill="#efe4d0"/><ellipse cx="16" cy="8" rx="10" ry="8" fill="#e6d8c0"/></g>`+salt([[240,150],[30,40],[60,30]])+pep([[262,140],[250,70]]),
pd:shadow(150,124,118,22)+`<path d="M40 96 C40 62 90 48 150 48 C214 48 262 62 262 96 C262 126 214 138 150 138 C90 138 40 128 40 96Z" fill="url(#cmeat)"/><path d="M60 72 C100 58 200 56 244 72" stroke="#fff" stroke-opacity=".28" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M50 104 C100 112 200 112 254 102" stroke="#4a0c18" stroke-opacity=".5" stroke-width="5" fill="none"/>`+[78,112,146,180,214].map(x=>`<path d="M${x} 50 C${x-10} 80 ${x-10} 110 ${x} 138" stroke="#efe2c8" stroke-width="3.2" fill="none"/><path d="M${x} 50 C${x-10} 80 ${x-10} 110 ${x} 138" stroke="#b9a47e" stroke-width="1" stroke-dasharray="2 3" fill="none"/>`).join('')+sprig(150,30,-4,80)+salt([[30,150],[272,148],[150,156,1.3]])+pep([[40,40],[270,36]])
};
Object.keys(shapes).forEach(k=>shapes[k]=bg+`<g filter="url(#ctex)">${shapes[k]}</g>`);
const cutDefs='<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><radialGradient id="cmeat" cx=".45" cy=".35" r=".8"><stop offset="0" stop-color="#b3323a"/><stop offset=".55" stop-color="#8c1f27"/><stop offset="1" stop-color="#4f0e14"/></radialGradient><radialGradient id="cface" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#cf4a4e"/><stop offset=".7" stop-color="#a62c35"/><stop offset="1" stop-color="#7e1c25"/></radialGradient><linearGradient id="cside" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#8a1a2d"/><stop offset="1" stop-color="#560d1b"/></linearGradient><linearGradient id="cslate" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3a3134"/><stop offset="1" stop-color="#1f191b"/></linearGradient><filter id="ctex" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".015 .45" numOctaves="2" seed="4" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2 1.05" result="a"/><feComposite in="a" in2="SourceGraphic" operator="in" result="m"/><feComponentTransfer in="m" result="d"><feFuncA type="linear" slope=".35"/></feComponentTransfer><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="d"/></feMerge></filter><filter id="cblur" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="6"/></filter></defs></svg>';
/* catálogo inicial: solo lomos y pierna deshuesada */
const cuts=[
{id:'lf',n:'Lomo fino',t:'El más tierno',d:'Solomillo sin cordón, entero o en medallones de 4 cm. A la plancha, 58 °C al centro.',p:64,r:55,x:2,k:.5,sh:'lf'},
{id:'ll',n:'Lomo largo',t:'Para la parrilla',d:'Bife angosto deshuesado y madurado 7 días. Steaks de 2 cm: sellado fuerte y 5 min de reposo.',p:48,r:65,x:1,k:.5,sh:'ll'},
{id:'sa',n:'Tiras para saltado',t:'Para lomo saltado',d:'Pulpa de pierna cortada en tiras. Lomo saltado de alpaca en 10 minutos.',p:38,r:70,x:2,k:.5,sh:'sa'},
{id:'bi',n:'Bisteck de pierna',t:'Para la sartén',d:'Bola y tapa de pierna en filetes de 1 cm. Apanado, a lo pobre o encebollado.',p:38,r:70,x:2,k:.5,sh:'bi'},
{id:'ad',n:'Pierna para adobo',t:'Adobo del domingo',d:'Cubos de 4 cm sin hueso ni tendón, listos para la chicha de jora y el ají panca.',p:34,r:70,x:1,k:1,sh:'ad'},
{id:'pd',n:'Pierna deshuesada entera',t:'Para el horno',d:'Pieza de unos 2,5 kg abierta en mariposa y amarrada. Se cobra el peso real a S/ 34 el kilo.',p:34,r:70,x:0,k:2.5,u:'pieza',sh:'pd'}
];

if($('cuts')){
const zones=[['Cercado',0],['Yanahuara',0],['Cayma',0],['José Luis Bustamante y Rivero',0],['Sachaca',5],['Cerro Colorado',8],['Paucarpata',5],['Socabaya',8],['Mariano Melgar',5],['Recojo en tienda',0]];
const FREE=99;
let st={q:{},z:0};
try{const r=JSON.parse(localStorage.getItem('paqocha')||'null');if(r&&r.q)st=r}catch(e){}
Object.keys(st.q).forEach(id=>{if(!cuts.some(c=>c.id===id))delete st.q[id]});
cuts.forEach(c=>{if(c.u&&st.q[c.id])st.q[c.id]=Math.round(st.q[c.id])});
const qtx=(c,k)=>c.u?`${k} ${c.u}${k===1?'':(c.u==='rack'?'s':'s')}`:k.toLocaleString('es-PE')+' kg';
const unitP=c=>c.u?c.p*c.k:c.p;
const save=()=>{try{localStorage.setItem('paqocha',JSON.stringify(st))}catch(e){}};
$('cuts').innerHTML=cutDefs+cuts.map(c=>`<div class="cut"><div class="ph">${c.img?`<img src="${c.img}" alt="${c.n} de alpaca" loading="lazy">`:`<svg viewBox="0 0 300 170" role="img" aria-label="Ilustración: ${c.n}">${shapes[c.sh]}</svg><span class="il">Ilustración</span>`}</div><div class="row"><h3 style="margin:0">${c.n}</h3><span class="pr">S/ ${c.u?+(c.p*c.k).toFixed(2):c.p}<small style="font-size:13px;color:var(--mute)">/${c.u||'kg'}</small></span></div><span class="tag">${c.t}</span><p>${c.d}</p><div class="qty"><button type="button" data-id="${c.id}" data-d="${c.u?-1:-0.5}" aria-label="Quitar ${c.u?'un '+c.u:'medio kilo'} de ${c.n}">−</button><output id="q-${c.id}">0</output><button type="button" data-id="${c.id}" data-d="${c.u?1:0.5}" aria-label="Agregar ${c.u?'un '+c.u:'medio kilo'} de ${c.n}">+</button></div></div>`).join('');
$('zone').innerHTML=zones.map((z,i)=>`<option value="${i}">${z[0]}${z[1]?` (S/ ${z[1]})`:''}</option>`).join('');
const render=()=>{
let sub=0,lines=[],txt=[];
let n=0;cuts.forEach(c=>{const k=st.q[c.id]||0;$('q-'+c.id).textContent=qtx(c,k);if(k>0){n++;const v=k*unitP(c);sub+=v;lines.push(`<li><span>${c.n} · ${qtx(c,k)}</span><span class="nw">${money(v)}</span></li>`);txt.push(`• ${c.n}: ${qtx(c,k)} (${money(v)})`)}});
const z=zones[st.z]||zones[0];const fee=sub>=FREE||sub===0?0:z[1];const tot=sub+fee;
$('lines').innerHTML=lines.join('');$('empty').style.display=lines.length?'none':'block';
$('zone').value=st.z;$('total').textContent=money(tot);
$('fee').textContent=sub===0?`Delivery gratis desde S/ ${FREE}.`:fee?`Incluye delivery ${money(fee)}. Gratis desde S/ ${FREE}.`:'Delivery gratis.';
const who=$('who').value.trim();
const m=`Hola Paqocha, quiero hacer un pedido:\n${txt.join('\n')||'(sin cortes aún)'}\nTotal: ${money(tot)}\nPorcionado: ${$('cutp').value}\nEntrega: ${z[0]}, ${$('when').value}${who?`\nNombre: ${who}`:''}`;
$('msg').value=m;const href='https://wa.me/51900000000?text='+encodeURIComponent(m);$('wa').href=href;$('wa').textContent=n?`Enviar pedido · ${money(tot)}`:'Enviar pedido';
$('obar').hidden=!n;$('obn').textContent=`${n} ${n===1?'corte':'cortes'} · ${money(tot)}`;$('obgo').href=href;document.body.classList.toggle('hasbar',!!n);save()};
$('cuts').addEventListener('click',e=>{const b=e.target.closest('button[data-id]');if(!b)return;const id=b.dataset.id;st.q[id]=Math.max(0,Math.min(50,(st.q[id]||0)+Number(b.dataset.d)));render()});
window.addCut=id=>{const c=cuts.find(x=>x.id===id);if(!c)return;st.q[id]=(st.q[id]||0)+(c.u?1:0.5);render();toast(`${c.n} agregado al pedido`)};
if('IntersectionObserver' in window){const io=new IntersectionObserver(es=>{document.body.classList.toggle('cartin',es[0].isIntersecting)});io.observe(document.querySelector('.cart'))}
$('zone').addEventListener('change',e=>{st.z=Number(e.target.value);render()});
$('who').addEventListener('input',render);$('when').addEventListener('change',render);$('cutp').addEventListener('change',render);
$('cp').addEventListener('click',()=>copyText($('msg').value));
$('clr').addEventListener('click',()=>{st.q={};render();toast('Pedido vaciado')});
render();

}
if($('nut')){
/* nutricion */
const meats=['Alpaca','Res magra','Cerdo (lomo)','Pollo sin piel'];
const nut=[['Grasa','g',[2,6,7,1.5]],['Colesterol','mg',[55,65,70,75]],['Hierro','mg',[3,2.4,0.9,0.7]],['Proteína','g',[22,21,21,23]],['Energía','kcal',[110,140,145,115]]];
$('nut').innerHTML=nut.map(([h,u,v])=>{const mx=Math.max(...v);return `<div><h3>${h} <span class="small">por 100 g</span></h3>${v.map((x,i)=>`<div class="bar${i?'':' a'}"><span>${meats[i]}</span><i style="width:${(x/mx*100).toFixed(1)}%"></i><em>${x.toLocaleString('es-PE')} ${u}</em></div>`).join('')}</div>`}).join('');

}
if($('posts')){
/* blog */
const posts=[
{id:'nutricion-alpaca',k:['lf','ll','sa'],t:'Perfil nutricional de la carne de alpaca',m:'Nutrición · 9 min',h:`
<p>La carne de alpaca (<i>Vicugna pacos</i>) es una de las carnes rojas más magras disponibles en el Perú. Los análisis de pulpa de <i>longissimus</i> y pierna reportan alrededor de 21 a 23 g de proteína y entre 1 y 3 g de grasa por 100 g, con colesterol en el rango de 50 a 60 mg.</p>
<h3>Grasa: poca y bien repartida</h3>
<p>La alpaca deposita la grasa sobre todo en cavidad y subcutánea, no entre las fibras. Por eso la grasa intramuscular es baja y la pulpa limpia queda por debajo de 3 %. Para el comprador significa dos cosas: rendimiento alto de carne aprovechable y necesidad de técnica para no resecar.</p>
<h3>Perfil de ácidos grasos</h3>
<p>Los camélidos son pseudorumiantes: fermentan el forraje en el primer compartimento del estómago (C1), donde ocurre biohidrogenación parcial. Por eso su grasa contiene ácido linoleico conjugado (CLA) y ácido vaccénico, como en vacunos y ovinos. Los estudios en llamas y alpacas criadas a pasto describen una proporción de poliinsaturados relativamente alta frente a otras carnes rojas y una relación omega-6/omega-3 favorable cuando la alimentación es de pastos naturales.</p>
<div class="note">Con tan poca grasa total, la cantidad de omega-3 o CLA por porción es pequeña. Lo que esta carne aporta de forma clara es poca grasa saturada por cada gramo de proteína.</div>
<h3>Hierro hemo y micronutrientes</h3>
<p>El hierro de la carne es hierro hemo, que se absorbe varias veces mejor que el de vegetales. La alpaca aporta alrededor de 2,5 a 3,5 mg por 100 g. En un país donde la anemia infantil sigue siendo un problema de salud pública, es un aporte que importa, también para gestantes y deportistas. Aporta además zinc y vitamina B12.</p>
<h3>Qué puedes esperar de esta carne</h3>
<ul><li>Una carne roja magra, alta en proteína y fuente de hierro.</li><li>Menos grasa que la mayoría de cortes de res y cerdo.</li><li>Colesterol parecido al de otras carnes: tiene, como toda carne. Ningún alimento cura ni previene enfermedades por sí solo; para una dieta específica, consulta a tu nutricionista.</li></ul>
<p class="small">Referencias: Salvá et al., Meat Science 82 (2009) 450–455; Polidori et al., estudios sobre composición de carne de llama (2007); Tabla Peruana de Composición de Alimentos, INS-CENAN.</p>`},
{id:'sanidad-sarcocistosis',k:['ad','sa'],t:'Sanidad: sarcocistosis y por qué importa el camal',m:'Inocuidad · 8 min',h:`
<p>Mucha gente desconfía de la carne de alpaca por el «arrocillo». Aquí explicamos qué es, qué riesgo tiene y cómo se controla en la carne que pasa por camal.</p>
<h3>Qué es</h3>
<p>Son quistes de protozoarios del género <i>Sarcocystis</i>. En camélidos sudamericanos se describen sobre todo <i>S. aucheniae</i>, que forma macroquistes blancos visibles parecidos a granos de arroz, y <i>S. lamacanis</i>, de quistes microscópicos. El ciclo necesita un hospedador definitivo, el perro, que se infecta al comer carne o vísceras crudas y luego contamina pastos con sus heces.</p>
<h3>Riesgo para el consumidor</h3>
<p>Comer carne infectada cruda o poco cocida puede causar un cuadro gastrointestinal agudo (náuseas, dolor, diarrea) atribuido a una toxina sensible al calor. La cocción adecuada y la congelación prolongada reducen el riesgo.</p>
<h3>Qué hace el sistema formal</h3>
<ul><li>El beneficio en camal autorizado incluye inspección veterinaria ante y post mortem; las carcasas con quistes visibles se decomisan.</li><li>La trazabilidad por lote permite saber de qué comunidad y fecha proviene cada pieza.</li><li>La cadena de frío evita además contaminación bacteriana de la superficie.</li></ul>
<h3>Recomendación práctica para cocina</h3>
<p>Para máxima seguridad, cocinar a término medio o más: 63 °C en el centro con 3 minutos de reposo, la referencia habitual para piezas enteras de carne roja. Los cortes muy tiernos (lomo fino, lomo largo) quedan jugosos en ese punto si se respeta el reposo. No recomendamos tartar ni carpaccio de alpaca.</p>`},
{id:'despiece-cortes',k:['lf','ll','pd'],t:'Despiece: de dónde sale cada corte',m:'Carnicería · 10 min',h:`
<p>Una alpaca adulta de saca pesa alrededor de 50 a 65 kg en pie y da una carcasa de unos 25 a 32 kg, con rendimientos cercanos al 50–58 % según edad, ayuno y faena. El lomo fino y el lomo largo son una fracción pequeña de esa carcasa: de ahí su precio.</p>
<div class="scroll"><table><thead><tr><th>Corte</th><th>Región</th><th class="n">% aprox. de carcasa</th><th>Uso ideal</th></tr></thead><tbody>
<tr><td>Lomo fino</td><td>Sublumbar, bajo las vértebras</td><td class="n">1–2 %</td><td>Medallones, plancha</td></tr>
<tr><td>Lomo largo</td><td>Dorso, <i>longissimus</i></td><td class="n">5–7 %</td><td>Steaks, parrilla</td></tr>
<tr><td>Costillar (rack)</td><td>Costillas 6ª a 13ª</td><td class="n">6–8 %</td><td>French rack al horno</td></tr>
<tr><td>Pierna</td><td>Miembro posterior</td><td class="n">30–35 %</td><td>Asado, escalopes, adobo</td></tr>
<tr><td>Brazuelo y paleta</td><td>Miembro anterior</td><td class="n">18–22 %</td><td>Guisos, molida</td></tr>
<tr><td>Cuello, falda y recortes</td><td>Varias</td><td class="n">15–20 %</td><td>Molida, charqui, embutidos</td></tr>
</tbody></table></div>
<p class="small">Porcentajes orientativos de despiece comercial; varían con el estilo de corte y el nivel de limpieza.</p>
<h3>Qué hace tierno a un corte</h3>
<ul><li><b>Edad:</b> animales jóvenes (tuis o adultos de menos de 3 años) dan carne más tierna y de color rojo cereza.</li><li><b>Maduración:</b> 5 a 10 días al vacío entre 0 y 2 °C mejoran la terneza por acción de las calpaínas, sin sabores extraños.</li><li><b>Limpieza:</b> retirar fascia y cordón; un lomo sin fascia se cocina parejo y no se encoge.</li><li><b>Porcionado:</b> porciones constantes (180 o 220 g) son lo que pide un restaurante para costear su plato.</li></ul>
<h3>Por qué vendemos solo lomos y pierna</h3>
<p>Juntos suman cerca de la mitad de la carcasa y son los cortes que salen limpios del deshuese: dan steaks, medallones, tiras, bisteck y cubos de tamaño parejo. Brazuelo, costillar y osobuco tienen más colágeno y hueso; son buenos para el chairo y el picante con cocción lenta, pero por ahora no los vendemos.</p>`},
{id:'coccion-carne-magra',k:['sa','bi','ad'],t:'Técnicas de cocción para una carne muy magra',m:'Cocina · 8 min',h:`
<p>El error más común con la alpaca es tratarla como res marmoleada. Sin grasa intramuscular que la proteja, pasa de jugosa a seca en pocos grados.</p>
<h3>Temperaturas internas de referencia</h3>
<div class="scroll"><table><thead><tr><th>Punto</th><th class="n">Retirar del fuego</th><th class="n">Tras reposo</th><th>Para</th></tr></thead><tbody>
<tr><td>Término medio</td><td class="n">60 °C</td><td class="n">63 °C</td><td>Lomo fino, lomo largo</td></tr>
<tr><td>Tres cuartos</td><td class="n">65 °C</td><td class="n">68 °C</td><td>Pierna asada</td></tr>
<tr><td>Cocción lenta</td><td class="n">90–95 °C</td><td class="n">—</td><td>Pierna para adobo</td></tr>
</tbody></table></div>
<h3>Cinco reglas</h3>
<ol><li>Sacar la carne del refrigerador 30 minutos antes.</li><li>Salmuera seca: sal 1 % del peso, 1 a 12 horas antes. Mejora jugosidad.</li><li>Sellado corto y fuerte; terminar a fuego bajo o en horno a 120–140 °C (sellado inverso).</li><li>Agregar grasa en la cocción: mantequilla con ajo y romero, o bañado con su jugo.</li><li>Reposo de 5 minutos por cada 2 cm de espesor.</li></ol>
<h3>Recetas arequipeñas que funcionan con alpaca</h3>
<ul><li><b>Adobo de alpaca:</b> pierna en cubos con chicha de jora, ají panca, comino y orégano; reposo de una noche y cocción lenta en olla de barro.</li><li><b>Rocoto relleno:</b> pierna de alpaca picada a cuchillo en lugar de res; el bajo contenido de grasa se compensa con el queso y el huevo.</li><li><b>Lomo saltado:</b> tiras de pierna a fuego máximo, en tandas pequeñas de 90 segundos para que no suelten jugo.</li><li><b>Lomo a la piedra:</b> steaks de lomo largo sellados en piedra caliente y servidos con solterito.</li></ul>`},
{id:'sostenibilidad-origen',k:['pd','ad'],t:'Origen y sostenibilidad: la economía de la puna',m:'Origen · 6 min',h:`
<p>El Perú concentra alrededor del 80 % de las alpacas del mundo. Puno, Cusco y Arequipa son las regiones con más animales; en Arequipa la producción se concentra en provincias altas como Caylloma, a más de 4 000 m de altitud.</p>
<h3>Por qué la alpaca es una ganadería de bajo impacto</h3>
<ul><li>Patas con almohadillas que compactan menos el suelo que las pezuñas de vacunos y ovinos.</li><li>Corta el pasto sin arrancarlo de raíz, lo que favorece la recuperación de los bofedales y pajonales.</li><li>Convierte eficientemente forrajes pobres de altura donde otras especies rinden poco.</li></ul>
<h3>Carne y fibra van juntas</h3>
<p>La mayoría de criadores son familias de comunidades altoandinas que viven de la fibra y de la carne. La carne aporta ingreso en la saca de animales adultos o de descarte de fibra. Pagar un precio justo por carcasas bien manejadas mejora la sanidad del rebaño y la economía familiar.</p>`}
];
const pick=id=>{const p=posts.find(x=>x.id===id)||posts[0];const ck=(p.k||[]).map(k=>cuts.find(c=>c.id===k)).filter(Boolean);$('read').innerHTML=`<h2>${p.t}</h2><div class="meta">${p.m}</div>${p.h}<div class="bcta"><b>Pide los cortes de este artículo</b><div class="acts">${ck.map(c=>`<button class="btn ghost" type="button" data-add="${c.id}">+ ${c.n}</button>`).join('')}<a class="btn" href="#oferta">Ver la caja del sábado</a></div></div>`;document.querySelectorAll('#posts a').forEach(a=>a.setAttribute('aria-current',a.dataset.id===p.id?'true':'false'))};
$('read').addEventListener('click',e=>{const b=e.target.closest('[data-add]');if(b&&window.addCut)window.addCut(b.dataset.add)});
$('posts').innerHTML=posts.map(p=>`<a href="#${p.id}" data-id="${p.id}"><b>${p.t}</b><span>${p.m}</span></a>`).join('');
const route=()=>{const h=location.hash.slice(1);if(posts.some(p=>p.id===h)){pick(h);$('blog').scrollIntoView()}};
window.addEventListener('hashchange',route);
pick(posts[0].id);route();

}
if($('cal')){
/* campañas */
const cal=[
['Ene–Feb','Verano','Parrilla magra de verano','Lomo largo y tiras para saltado en playa y piscina; combos «parrilla ligera».','Familias jóvenes, gimnasios · Instagram, TikTok'],
['Mar–Abr','Semana Santa','Adobo para la Semana Santa','Preventa de pierna para adobo antes del Jueves Santo.','Hogares tradicionales · Facebook, WhatsApp'],
['Mayo','Día de la Madre','Caja regalo «Mamá cocina gourmet»','Lomo fino + lomo largo + receta impresa, con tarjeta personalizada.','Hijos de 25–45 años · Instagram, Facebook'],
['Junio','Día del Padre','Kit parrillero andino','Lomo largo, lomo fino, sal de Maras y chimichurri de huacatay.','Regalo para papá · Meta, influencers de parrilla'],
['Julio','Fiestas Patrias','Orgullo de la puna','Mensaje de origen peruano; descuento en pierna para reuniones familiares.','Hogares · Facebook, radio local'],
['Agosto','Aniversario de Arequipa (15)','Sabor mistiano','La fecha fuerte del año: adobo y rocoto relleno con alpaca, alianzas con picanterías.','Toda la ciudad · Meta, ferias, picanterías'],
['Set–Oct','Ferias gastronómicas','Degustación y B2B','Stands de degustación y visitas a restaurantes novoandinos con fichas técnicas.','Chefs y compradores · LinkedIn, visitas'],
['Nov–Dic','Navidad y Año Nuevo','La cena distinta','Pierna entera deshuesada para el horno y lomo fino para la cena; venta corporativa de canastas.','Familias y empresas · Meta, correo, WhatsApp']
];
$('cal').innerHTML=cal.map(c=>`<li><div class="mo">${c[0]}<small>${c[1]}</small></div><div><h3>${c[2]}</h3><p>${c[3]}</p></div><div><p class="small" style="margin-top:4px">Público y canales</p><p>${c[4]}</p></div></li>`).join('');
const copies=[
['Hogares saludables','Carne roja, pero magra.\nLa alpaca tiene ≈ 2 g de grasa por 100 g y más hierro que la res. Lomo fino y pierna empacados al vacío, en tu casa de Arequipa en 24 h.\nPide por WhatsApp.'],
['Deportistas y gimnasios','22 g de proteína y hierro hemo en cada 100 g.\nCambia la pechuga de siempre por alpaca: magra, tierna y de la puna arequipeña. Packs semanales de 2 kg porcionados.'],
['Restaurantes y chefs','Alpaca de Caylloma porcionada a tu receta.\nLomo fino en porciones de 180 g, lomo largo en steaks y pierna en tiras, al vacío, con lote y fecha de beneficio. Precio por volumen y entrega programada en Arequipa.'],
['Aniversario de Arequipa','Este 15 de agosto, el adobo va con alpaca.\nPierna de alpaca de Caylloma lista para tu adobo y tu rocoto relleno. Delivery gratis desde S/ 99.'],
['Regalo (Madre o Padre)','Un regalo que se cocina juntos.\nCaja con lomo fino, lomo largo y receta paso a paso. Tarjeta personalizada y entrega el día que elijas.']
];
$('copies').innerHTML=copies.map((c,i)=>`<div class="copy"><span class="tag">${c[0]}</span><blockquote id="cp${i}">${c[1]}</blockquote><button class="btn ghost" type="button" data-cp="${i}">Copiar texto</button></div>`).join('');
$('copies').addEventListener('click',e=>{const b=e.target.closest('[data-cp]');if(b)copyText(copies[b.dataset.cp][1])});

}
/* calculadora */
const num=id=>Math.max(0,Number($(id).value)||0);
const fmt=v=>Math.round(v).toLocaleString('es-PE');

if($('estf')){
const est=()=>{const b=num('eb'),cpm=num('ecpm')||1,ctr=num('ectr')/100,cv=num('ecv')/100,tk=num('etk'),mg=Math.min(100,num('emg'))/100;
const imp=b/cpm*1000,clk=imp*ctr,ord=clk*cv,rev=ord*tk,net=rev*mg-b;
$('rimp').textContent=fmt(imp);$('rclk').textContent=fmt(clk);$('rord').textContent=fmt(ord);$('rrev').textContent='S/ '+fmt(rev);
$('rroas').textContent=(b?rev/b:0).toFixed(1)+'×';$('rcpa').textContent=ord?'S/ '+fmt(b/ord):'—';
$('rnet').textContent=(net<0?'−':'')+'S/ '+fmt(Math.abs(net));
const be=mg?1/mg:0;
$('rtip').textContent=b?`Con ${Math.round(mg*100)} % de margen necesitas un ROAS de ${be.toFixed(1)}× para no perder. ${net>=0?'La campaña se paga sola; prueba subir el ticket con combos.':'Sube el ticket con combos o mejora la conversión con respuestas rápidas en WhatsApp antes de aumentar presupuesto.'} Una parte de los clientes vuelve a comprar: ese valor no está en este cálculo.`:'Ingresa un presupuesto.'};
$('estf').addEventListener('input',est);est();
}
if($('stack')){
/* oferta */
const stack=[['1 kg de lomo largo madurado 7 días, en steaks de 2 cm',48],['500 g de lomo fino en medallones',32],['1 kg de pierna deshuesada en mariposa para la parrilla',34],['Chimichurri de huacatay, 250 ml',15,1],['Termómetro digital de cocina',25,1],['Guía de cocción paso a paso con video',0,1],['Delivery refrigerado el sábado',10,1]];
$('stack').innerHTML=stack.map(([n,v,b])=>`<div class="sk"><span>${b?'<b class="bon">Bono</b>':''}${n}</span><em>${v?'S/ '+v:'Incluida'}</em></div>`).join('');
$('sval').textContent='S/ '+stack.reduce((a,x)=>a+x[1],0);
const nd=new Date();nd.setDate(nd.getDate()+((4-nd.getDay()+7)%7||(nd.getHours()>=18?7:0)));
$('dead').textContent=nd.toLocaleDateString('es-PE',{weekday:'long',day:'numeric',month:'long'})+', 18:00';
const om='Hola Paqocha, quiero la Caja Parrillera Mistiana (S/ 149) para este sábado. Mi distrito es: ';
$('offwa').href='https://wa.me/51900000000?text='+encodeURIComponent(om);
$('offcp').addEventListener('click',()=>copyText(om));
if($('lmn')){const lm=()=>{const n=$('lmn').value.trim();$('lmwa').href='https://wa.me/51900000000?text='+encodeURIComponent('RECETARIO'+(n?' - '+n:''))};
$('lmn').addEventListener('input',lm);lm();}

}
if($('seq')){
/* secuencia */
const seq=[
['Al instante','Palabra RECETARIO','Hola {nombre}. Aquí tienes tu recetario de 7 platos arequipeños con alpaca: {enlace}\n\nUna pregunta para recomendarte bien: ¿lo cocinarás para la familia, para una reunión o para tu dieta?'],
['Tras su respuesta','Calificado','Perfecto. Para eso te recomiendo la Caja Parrillera Mistiana: lomo largo madurado, medallones de lomo fino, pierna en mariposa, chimichurri de huacatay y termómetro de regalo. S/ 149 con entrega el sábado y garantía «tierna o te la reponemos». ¿Te separo una? Esta semana quedan pocas.'],
['Día 1','Sin compra','{nombre}, ¿pudiste ver el recetario? El adobo de alpaca es el favorito. Si quieres, te separo la caja hoy y la pagas al recibir.'],
['Día 3','Sin compra','Último aviso de la semana: cerramos pedidos el jueves a las 18:00 porque el beneficio es semanal. ¿Te anoto para el sábado? Si no es el momento, dime y no te vuelvo a escribir.'],
['Entrega + 2 h','Compró','{nombre}, ¿qué tal quedó? Mándanos una foto del plato y una reseña, y te regalamos 500 g de tiras para saltado en tu próximo pedido.'],
['Día 14','Recompra','Hola {nombre}, ya toca la siguiente parrilla. Esta semana tenemos lomo fino. Responde CAJA y te la separo con tu regalo incluido.'],
['Día 2','Referidos','{nombre}, ¿cómo estuvo la cena? Si un amigo pide con el código {NOMBRE}20, él recibe S/ 20 en su primer pedido y tú S/ 20 en el siguiente. Reenvíale este mensaje.']
];
$('seq').innerHTML=seq.map((x,i)=>`<li><div class="when">${x[0]}<small>${x[1]}</small></div><blockquote>${x[2]}</blockquote><button class="btn ghost" type="button" data-sq="${i}">Copiar</button></li>`).join('');
$('seq').addEventListener('click',e=>{const b=e.target.closest('[data-sq]');if(b)copyText(seq[b.dataset.sq][2])});

}
if($('ltvf')){
/* valor de vida */
const ltv=()=>{const t=num('lt1'),f=num('lt2'),m=Math.min(100,num('lt3'))/100,c=num('lt4');const v=t*f*m;
$('lltv').textContent='S/ '+fmt(v);$('lmax').textContent='S/ '+fmt(v/3);
$('lratio').textContent=c?(v/c).toFixed(1)+' : 1':'—';
$('ltip').textContent=!c?'Ingresa tu costo por cliente.':v/c>=3?'Sano: puedes subir el presupuesto de anuncios mientras el costo por cliente no pase de '+('S/ '+fmt(v/3))+'.':'Por debajo de 3 a 1: sube el ticket con bonos y combos, o la frecuencia con la secuencia de recompra, antes de gastar más en anuncios.'};
$('ltvf').addEventListener('input',ltv);ltv();
}
if($('kw')){
/* marketing */
const kw=[
['carne de alpaca Arequipa','Compra local','Inicio','a'],
['carne de alpaca delivery','Compra local','Cortes y pedido','a'],
['comprar carne de alpaca','Compra','Cortes y pedido','a'],
['lomo fino de alpaca precio','Compra','Cortes y pedido','a'],
['beneficios de la carne de alpaca','Informativa','Blog: perfil nutricional','a'],
['cómo cocinar carne de alpaca','Informativa','Blog: técnicas de cocción','a'],
['carne de alpaca colesterol','Informativa','Blog: perfil nutricional','m'],
['arrocillo en carne de alpaca','Informativa','Blog: sanidad','m'],
['adobo de alpaca receta','Receta','Blog: técnicas de cocción','m'],
['proveedor de carne de alpaca para restaurantes','Compra B2B','Cortes y preguntas frecuentes','m']
];
$('kw').innerHTML=kw.map(k=>`<tr><td>${k[0]}</td><td>${k[1]}</td><td>${k[2]}</td><td><span class="pri ${k[3]}">${k[3]==='a'?'Alta':'Media'}</span></td></tr>`).join('');
const mk=[
['Facebook · receta','¿Ya probaste el adobo arequipeño con alpaca?\nPierna de alpaca de Caylloma, chicha de jora y ají panca. Más magra que el cerdo y con más hierro.\nEscribe RECETARIO por WhatsApp y te enviamos la receta completa gratis.'],
['Facebook · oferta del jueves','Quedan cupos de la Caja Parrillera Mistiana para este sábado.\nLomo largo madurado, medallones de lomo fino, pierna en mariposa, chimichurri de huacatay y termómetro de regalo. S/ 149 con garantía «tierna o te la reponemos».\nPedidos hasta hoy a las 18:00 por WhatsApp.'],
['Facebook · origen','Esta carne viene de la puna de Caylloma, a más de 4 000 m.\nBeneficio en camal autorizado, inspección veterinaria y lote en cada etiqueta. Sabes de dónde viene lo que sirves.'],
['WhatsApp · estado','Reparto de este sábado: quedan cajas parrilleras y lomo fino.\nResponde a este estado con CAJA y te la separo.'],
['Google · publicación semanal','Caja Parrillera Mistiana a S/ 149: lomo largo, lomo fino, pierna en mariposa y termómetro de cocina. Delivery refrigerado en Arequipa. Pide por WhatsApp.'],
['WhatsApp · descripción del perfil','Cortes de alpaca en Arequipa. Lomo fino, lomo largo y pierna deshuesada de Caylloma. Camal autorizado, empaque al vacío, delivery en 24 h. Lun a sáb, 8:00 a 19:00.']
];
$('mkc').innerHTML=mk.map((c,i)=>`<div class="copy"><span class="tag">${c[0]}</span><blockquote>${c[1]}</blockquote><button class="btn ghost" type="button" data-mk="${i}">Copiar texto</button></div>`).join('');
$('mkc').addEventListener('click',e=>{const b=e.target.closest('[data-mk]');if(b)copyText(mk[b.dataset.mk][1])});
}
if($('ladder')){
/* mercado y precios */
const lad=[['Carcasa al productor','Perú, 2021',12,''],['Carne de alpaca en mercado','Arequipa, con hueso',17,'','S/ 15–17'],['Pierna de cerdo deshuesada','carnicería de Lima',25,''],['Paqocha: pierna para adobo','precio sugerido',34,'us'],['Paqocha: lomo largo','precio sugerido',48,'us'],['Paqocha: lomo fino de alpaca','precio sugerido',64,'us'],['Lomo fino de res','carnicerías de Lima',80,'','S/ 64–95'],['Lomo fino de res','Metro y Wong',89.9,'','S/ 89.90'],['Lomo de alpaca servido en restaurante','240 g a S/ 47',196,'rs']];
$('ladder').innerHTML=lad.map(l=>`<div class="lr ${l[3]}"><span>${l[0]}<small>${l[1]}</small></span><i style="width:${(l[2]/196*100).toFixed(1)}%"></i><em>${l[4]||'S/ '+l[2]}</em></div>`).join('');
const up9=v=>Math.ceil(v-0.9)+0.9;
const packTxt=k=>k<1?(k*1000)+' g':String(k).replace('.',',')+' kg';
const price=()=>{
const cc=Math.max(1,num('s1')),pr=num('s2'),cm=Math.min(60,num('s3'))/100,g=Number($('s4').value)||1;
const cost=c=>cc/(c.r/100)+pr+c.x;
let rows=[],loss=[],csv=['categoria,producto,descripcion,presentacion,precio_soles'];
const den=1/g-cm;
cuts.forEach(c=>{const k=cost(c),net=c.p/g,gp=net-k,mg=gp/net;
const app=den>0?up9(c.p*c.k/(g*den)):0,ga=app/g-app*cm-k*c.k;
if(c.p/g-c.p*cm-k<0)loss.push(c.n);
rows.push(`<tr><td>${c.n}</td><td class="n">S/ ${k.toFixed(2)}</td><td class="n">S/ ${c.p.toFixed(2)}</td><td class="n${gp<0?' neg':''}">S/ ${gp.toFixed(2)}</td><td class="n${gp<0?' neg':''}">${Math.round(mg*100)} %</td><td class="n">${packTxt(c.k)}</td><td class="n">S/ ${app.toFixed(2)}</td><td class="n${ga<0?' neg':''}">S/ ${ga.toFixed(2)}</td></tr>`);
csv.push(['Carne de alpaca',c.n,'"'+c.d.replace(/"/g,"'")+'"','"'+packTxt(c.k)+'"',app.toFixed(2)].join(','))});
const byId=id=>cuts.find(c=>c.id===id);
const ck=cost(byId('ll'))+.5*cost(byId('lf'))+cost(byId('pd'))+28,cn=149/g,cg=cn-ck,capp=den>0?up9(149/(g*den)):0,cga=capp/g-capp*cm-ck;
rows.push(`<tr class="cj"><td>Caja Parrillera Mistiana</td><td class="n">S/ ${ck.toFixed(2)}</td><td class="n">S/ 149.00</td><td class="n">S/ ${cg.toFixed(2)}</td><td class="n">${Math.round(cg/cn*100)} %</td><td class="n">1 caja</td><td class="n">S/ ${capp.toFixed(2)}</td><td class="n${cga<0?' neg':''}">S/ ${cga.toFixed(2)}</td></tr>`);
csv.push(['Cajas','Caja Parrillera Mistiana','"Lomo largo 1 kg, lomo fino 500 g, pierna en mariposa 1 kg, chimichurri de huacatay y termometro"','1 caja',capp.toFixed(2)].join(','));
$('ptb').innerHTML=rows.join('');$('csv').value=csv.join('\n');
const best=[...cuts].sort((a,b)=>(b.p/g-cost(b))-(a.p/g-cost(a)))[0];
$('palert').textContent=(loss.length?`Con ${Math.round(cm*100)} % de comisión, cobrar en la app el mismo precio que en la web deja en pérdida: ${loss.join(', ')}. Usa los precios de la columna «Precio en app». `:`Con ${Math.round(cm*100)} % de comisión ningún corte pierde al mismo precio, pero la ganancia baja; usa los precios de la app. `)+`El corte que más deja por kilo es ${best.n} (S/ ${(best.p/g-cost(best)).toFixed(2)}).`};
$('setf').addEventListener('input',price);$('setf').addEventListener('change',price);price();
$('csvcp').addEventListener('click',()=>copyText($('csv').value));
}
}
