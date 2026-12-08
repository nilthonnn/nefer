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
const shapes={
lomo:'<path d="M20 60 Q40 22 120 26 Q210 30 230 56 Q214 80 130 82 Q40 84 20 60Z"/>',
rack:'<path d="M30 80 L60 36 L200 36 L220 80 Z"/><g stroke="var(--fleece2)" stroke-width="6" stroke-linecap="round"><path d="M70 36 L64 8 M100 36 L96 6 M130 36 L128 6 M160 36 L160 6 M190 36 L192 8"/></g>',
pierna:'<path d="M30 70 Q30 26 110 20 Q190 18 214 44 Q226 60 200 70 L120 86 Q40 92 30 70Z"/><circle cx="196" cy="54" r="9" fill="var(--card)"/>',
oso:'<circle cx="125" cy="50" r="38"/><circle cx="125" cy="50" r="12" fill="var(--card)"/>',
molida:'<path d="M40 76 Q60 30 125 28 Q190 30 210 76 Z"/><g fill="var(--card)" opacity=".5"><circle cx="100" cy="56" r="4"/><circle cx="130" cy="46" r="4"/><circle cx="150" cy="62" r="4"/><circle cx="116" cy="68" r="4"/></g>',
tiras:'<g transform="rotate(-8 125 50)"><rect x="40" y="22" width="150" height="11" rx="5"/><rect x="60" y="40" width="160" height="11" rx="5"/><rect x="35" y="58" width="140" height="11" rx="5"/><rect x="80" y="76" width="130" height="11" rx="5"/></g>',
chuleta:'<path d="M60 50 Q60 18 120 18 Q180 18 186 46 Q190 78 130 82 Q70 84 60 50Z"/><rect x="150" y="42" width="80" height="12" rx="6" fill="var(--fleece2)"/>',
costilla:'<g><rect x="30" y="30" width="55" height="40" rx="8"/><rect x="98" y="24" width="55" height="46" rx="8"/><rect x="166" y="32" width="55" height="40" rx="8"/></g><g fill="var(--fleece2)"><rect x="52" y="26" width="10" height="48" rx="4"/><rect x="120" y="20" width="10" height="54" rx="4"/><rect x="188" y="28" width="10" height="48" rx="4"/></g>',
charqui:'<g transform="rotate(-6 125 50)"><rect x="40" y="30" width="170" height="16" rx="6"/><rect x="50" y="54" width="150" height="14" rx="6"/></g>'
};
const cuts=[
{id:'lf',n:'Lomo fino',t:'El más tierno',d:'Centro del solomillo, sin cordón. Medallones a la plancha.',p:64,r:55,x:2,k:.5,sh:'lomo'},
{id:'fr',n:'French rack',t:'Para lucirse',d:'Costillar de 8 huesos limpios, unos 0,8 kg. Al horno, 58 °C al centro.',p:56,r:60,x:2,k:.8,u:'rack',sh:'rack'},
{id:'ll',n:'Lomo largo',t:'Parrilla',d:'Bife angosto. Steaks de 2 cm, sellado fuerte y reposo de 5 min.',p:48,r:65,x:1,k:.5,sh:'lomo'},
{id:'sa',n:'Tiras para saltado',t:'Más pedido',d:'Pierna limpia cortada en tiras. Lomo saltado de alpaca en 10 minutos.',p:38,r:70,x:2,k:.5,sh:'tiras'},
{id:'pd',n:'Centro de pierna',t:'Versátil',d:'Deshuesado y limpio. Asado, escalopes o adobo arequipeño.',p:34,r:70,x:0,k:1,sh:'pierna'},
{id:'cu',n:'Chuletas',t:'Más pedido',d:'Chuletas de lomo con hueso, de 2 cm. A la plancha o a la piedra.',p:32,r:92,x:1,k:.5,sh:'chuleta'},
{id:'co',n:'Costillar trozado',t:'Para chicharrón',d:'Costilla en trozos para chicharrón, frito o caldo.',p:26,r:95,x:0,k:1,sh:'costilla'},
{id:'br',n:'Brazuelo trozado',t:'Para adobo y estofado',d:'Paleta con hueso en trozos. Adobo, estofado y picante.',p:25,r:95,x:0,k:1,sh:'pierna'},
{id:'os',n:'Osobuco',t:'Cocción lenta',d:'Corte transversal de pierna con caña. Estofados y chairo.',p:26,r:95,x:1,k:1,sh:'oso'},
{id:'mo',n:'Molida premium',t:'Más pedido',d:'Pulpa 90/10 sin tendón. Rocoto relleno, albóndigas y salsas.',p:28,r:100,x:2,k:.5,sh:'molida'},
{id:'hb',n:'Hamburguesas',t:'Listas para la plancha',d:'Pack de 4 discos de 150 g con sal de Maras y pimienta.',p:36,r:100,x:6,k:.6,u:'pack',sh:'oso'},
{id:'ch',n:'Charqui artesanal',t:'Salado y oreado',d:'Para chairo, olluquito y sarza. Unos 3 kg de carne fresca por kilo.',p:85,r:30,x:10,k:.25,u:'bolsa',sh:'charqui'}
];

if($('cuts')){
const zones=[['Cercado',0],['Yanahuara',0],['Cayma',0],['José Luis Bustamante y Rivero',0],['Sachaca',5],['Cerro Colorado',8],['Paucarpata',5],['Socabaya',8],['Mariano Melgar',5],['Recojo en tienda',0]];
let st={q:{},z:0};
try{const r=JSON.parse(localStorage.getItem('paqocha')||'null');if(r&&r.q)st=r}catch(e){}
cuts.forEach(c=>{if(c.u&&st.q[c.id])st.q[c.id]=Math.round(st.q[c.id])});
const qtx=(c,k)=>c.u?`${k} ${c.u}${k===1?'':(c.u==='rack'?'s':'s')}`:k.toLocaleString('es-PE')+' kg';
const unitP=c=>c.u?c.p*c.k:c.p;
const save=()=>{try{localStorage.setItem('paqocha',JSON.stringify(st))}catch(e){}};
$('cuts').innerHTML=cuts.map(c=>`<div class="cut"><svg viewBox="0 0 250 96" aria-hidden="true" fill="var(--wine)">${shapes[c.sh]}</svg><div class="row"><h3 style="margin:0">${c.n}</h3><span class="pr">S/ ${c.u?(c.p*c.k).toFixed(2):c.p}<small style="font-size:13px;color:var(--mute)">/${c.u||'kg'}</small></span></div><span class="tag">${c.t}</span><p>${c.d}</p><div class="qty"><button type="button" data-id="${c.id}" data-d="${c.u?-1:-0.5}" aria-label="Quitar ${c.u?'un '+c.u:'medio kilo'} de ${c.n}">−</button><output id="q-${c.id}">0</output><button type="button" data-id="${c.id}" data-d="${c.u?1:0.5}" aria-label="Agregar ${c.u?'un '+c.u:'medio kilo'} de ${c.n}">+</button></div></div>`).join('');
$('zone').innerHTML=zones.map((z,i)=>`<option value="${i}">${z[0]}${z[1]?` (S/ ${z[1]})`:''}</option>`).join('');
const render=()=>{
let sub=0,lines=[],txt=[];
let n=0;cuts.forEach(c=>{const k=st.q[c.id]||0;$('q-'+c.id).textContent=qtx(c,k);if(k>0){n++;const v=k*unitP(c);sub+=v;lines.push(`<li><span>${c.n} · ${qtx(c,k)}</span><span class="nw">${money(v)}</span></li>`);txt.push(`• ${c.n}: ${qtx(c,k)} (${money(v)})`)}});
const z=zones[st.z]||zones[0];const fee=sub>=149||sub===0?0:z[1];const tot=sub+fee;
$('lines').innerHTML=lines.join('');$('empty').style.display=lines.length?'none':'block';
$('zone').value=st.z;$('total').textContent=money(tot);
$('fee').textContent=sub===0?'Delivery gratis desde S/ 149.':fee?`Incluye delivery ${money(fee)}. Gratis desde S/ 149.`:'Delivery gratis.';
const who=$('who').value.trim();
const m=`Hola Paqocha, quiero hacer un pedido:\n${txt.join('\n')||'(sin cortes aún)'}\nTotal: ${money(tot)}\nEntrega: ${z[0]}, ${$('when').value}${who?`\nNombre: ${who}`:''}`;
$('msg').value=m;const href='https://wa.me/51900000000?text='+encodeURIComponent(m);$('wa').href=href;$('wa').textContent=n?`Enviar pedido · ${money(tot)}`:'Enviar pedido';
$('obar').hidden=!n;$('obn').textContent=`${n} ${n===1?'corte':'cortes'} · ${money(tot)}`;$('obgo').href=href;document.body.classList.toggle('hasbar',!!n);save()};
$('cuts').addEventListener('click',e=>{const b=e.target.closest('button[data-id]');if(!b)return;const id=b.dataset.id;st.q[id]=Math.max(0,Math.min(50,(st.q[id]||0)+Number(b.dataset.d)));render()});
window.addCut=id=>{const c=cuts.find(x=>x.id===id);if(!c)return;st.q[id]=(st.q[id]||0)+(c.u?1:0.5);render();toast(`${c.n} agregado al pedido`)};
if('IntersectionObserver' in window){const io=new IntersectionObserver(es=>{document.body.classList.toggle('cartin',es[0].isIntersecting)});io.observe(document.querySelector('.cart'))}
$('zone').addEventListener('change',e=>{st.z=Number(e.target.value);render()});
$('who').addEventListener('input',render);$('when').addEventListener('change',render);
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
<div class="note">Matiz importante: con tan poca grasa total, la cantidad absoluta de omega-3 o CLA por porción es pequeña. El argumento sólido es el bajo aporte de grasa saturada por gramo de proteína, no un efecto «funcional».</div>
<h3>Hierro hemo y micronutrientes</h3>
<p>El hierro de la carne es hierro hemo, que se absorbe varias veces mejor que el de vegetales. La alpaca aporta alrededor de 2,5 a 3,5 mg por 100 g. En un país donde la anemia infantil sigue siendo un problema de salud pública, es un argumento nutricional real, también para gestantes y deportistas. Aporta además zinc y vitamina B12.</p>
<h3>Cómo comunicarlo sin exagerar</h3>
<ul><li>Sí: «carne roja magra, alta en proteína y fuente de hierro».</li><li>Sí: «menos grasa que la mayoría de cortes de res y cerdo».</li><li>No: «cura», «previene enfermedades» o «sin colesterol». No es cierto y la publicidad de alimentos no puede atribuir propiedades curativas.</li></ul>
<p class="small">Referencias: Salvá et al., Meat Science 82 (2009) 450–455; Polidori et al., estudios sobre composición de carne de llama (2007); Tabla Peruana de Composición de Alimentos, INS-CENAN.</p>`},
{id:'sanidad-sarcocistosis',k:['pd','sa'],t:'Sanidad: sarcocistosis y por qué importa el camal',m:'Inocuidad · 8 min',h:`
<p>La principal objeción del consumidor urbano a la carne de alpaca es el «arrocillo». Conviene explicarlo con datos, porque bien manejado no es un problema para el producto formal.</p>
<h3>Qué es</h3>
<p>Son quistes de protozoarios del género <i>Sarcocystis</i>. En camélidos sudamericanos se describen sobre todo <i>S. aucheniae</i>, que forma macroquistes blancos visibles parecidos a granos de arroz, y <i>S. lamacanis</i>, de quistes microscópicos. El ciclo necesita un hospedador definitivo, el perro, que se infecta al comer carne o vísceras crudas y luego contamina pastos con sus heces.</p>
<h3>Riesgo para el consumidor</h3>
<p>Comer carne infectada cruda o poco cocida puede causar un cuadro gastrointestinal agudo (náuseas, dolor, diarrea) atribuido a una toxina sensible al calor. La cocción adecuada y la congelación prolongada reducen el riesgo.</p>
<h3>Qué hace el sistema formal</h3>
<ul><li>El beneficio en camal autorizado incluye inspección veterinaria ante y post mortem; las carcasas con quistes visibles se decomisan.</li><li>La trazabilidad por lote permite saber de qué comunidad y fecha proviene cada pieza.</li><li>La cadena de frío evita además contaminación bacteriana de la superficie.</li></ul>
<h3>Recomendación práctica para cocina</h3>
<p>Para máxima seguridad, cocinar a término medio o más: 63 °C en el centro con 3 minutos de reposo, la referencia habitual para piezas enteras de carne roja. Los cortes muy tiernos (lomo fino, french rack) quedan jugosos en ese punto si se respeta el reposo. No recomendamos tartar ni carpaccio de alpaca.</p>
<div class="note">En campañas, este tema se trabaja como prueba de confianza: «beneficio en camal autorizado, inspección veterinaria, lote en la etiqueta». No hace falta mencionar el parásito en un anuncio; sí explicarlo bien en el blog y en la atención por WhatsApp.</div>`},
{id:'despiece-cortes',k:['lf','fr','ll'],t:'Despiece y cortes premium de la alpaca',m:'Carnicería · 10 min',h:`
<p>Una alpaca adulta de saca pesa alrededor de 50 a 65 kg en pie y da una carcasa de unos 25 a 32 kg, con rendimientos cercanos al 50–58 % según edad, ayuno y faena. Los cortes premium son una fracción pequeña de esa carcasa: de ahí su precio.</p>
<div class="scroll"><table><thead><tr><th>Corte</th><th>Región</th><th class="n">% aprox. de carcasa</th><th>Uso ideal</th></tr></thead><tbody>
<tr><td>Lomo fino</td><td>Sublumbar, bajo las vértebras</td><td class="n">1–2 %</td><td>Medallones, plancha</td></tr>
<tr><td>Lomo largo</td><td>Dorso, <i>longissimus</i></td><td class="n">5–7 %</td><td>Steaks, parrilla</td></tr>
<tr><td>Costillar (rack)</td><td>Costillas 6ª a 13ª</td><td class="n">6–8 %</td><td>French rack al horno</td></tr>
<tr><td>Pierna</td><td>Miembro posterior</td><td class="n">30–35 %</td><td>Asado, escalopes, adobo</td></tr>
<tr><td>Brazuelo y paleta</td><td>Miembro anterior</td><td class="n">18–22 %</td><td>Guisos, molida</td></tr>
<tr><td>Cuello, falda y recortes</td><td>Varias</td><td class="n">15–20 %</td><td>Molida, charqui, embutidos</td></tr>
</tbody></table></div>
<p class="small">Porcentajes orientativos de despiece comercial; varían con el estilo de corte y el nivel de limpieza.</p>
<h3>Qué hace «premium» a un corte</h3>
<ul><li><b>Edad:</b> animales jóvenes (tuis o adultos de menos de 3 años) dan carne más tierna y de color rojo cereza.</li><li><b>Maduración:</b> 5 a 10 días al vacío entre 0 y 2 °C mejoran la terneza por acción de las calpaínas, sin sabores extraños.</li><li><b>Limpieza:</b> retirar fascia y cordón; un french rack con huesos limpios se vende por presentación.</li><li><b>Porcionado:</b> porciones constantes (180 o 220 g) son lo que pide un restaurante para costear su plato.</li></ul>
<h3>Valorizar la carcasa entera</h3>
<p>El negocio no se sostiene solo con lomos. La estrategia rentable es vender lomo y rack a restaurantes y consumidores premium, pierna a hogares, y transformar recortes en molida, hamburguesas y charqui, que tiene alta demanda en la cocina arequipeña.</p>`},
{id:'coccion-carne-magra',k:['sa','br','mo'],t:'Técnicas de cocción para una carne muy magra',m:'Cocina · 8 min',h:`
<p>El error más común con la alpaca es tratarla como res marmoleada. Sin grasa intramuscular que la proteja, pasa de jugosa a seca en pocos grados.</p>
<h3>Temperaturas internas de referencia</h3>
<div class="scroll"><table><thead><tr><th>Punto</th><th class="n">Retirar del fuego</th><th class="n">Tras reposo</th><th>Para</th></tr></thead><tbody>
<tr><td>Término medio</td><td class="n">60 °C</td><td class="n">63 °C</td><td>Lomo fino, rack, lomo largo</td></tr>
<tr><td>Tres cuartos</td><td class="n">65 °C</td><td class="n">68 °C</td><td>Pierna asada</td></tr>
<tr><td>Cocción lenta</td><td class="n">90–95 °C</td><td class="n">—</td><td>Osobuco, brazuelo</td></tr>
</tbody></table></div>
<h3>Cinco reglas</h3>
<ol><li>Sacar la carne del refrigerador 30 minutos antes.</li><li>Salmuera seca: sal 1 % del peso, 1 a 12 horas antes. Mejora jugosidad.</li><li>Sellado corto y fuerte; terminar a fuego bajo o en horno a 120–140 °C (sellado inverso).</li><li>Agregar grasa en la cocción: mantequilla con ajo y romero, o bañado con su jugo.</li><li>Reposo de 5 minutos por cada 2 cm de espesor.</li></ol>
<h3>Recetas arequipeñas que funcionan con alpaca</h3>
<ul><li><b>Adobo de alpaca:</b> pierna en cubos con chicha de jora, ají panca, comino y orégano; reposo de una noche y cocción lenta en olla de barro.</li><li><b>Rocoto relleno:</b> molida premium en lugar de res; el bajo contenido de grasa se compensa con el queso y el huevo.</li><li><b>Chairo:</b> charqui y osobuco con chuño, habas y trigo.</li><li><b>Chuleta a la piedra:</b> french rack porcionado, sellado en piedra caliente y servido con ensalada de solterito.</li></ul>`},
{id:'sostenibilidad-origen',k:['ch','pd'],t:'Origen y sostenibilidad: la economía de la puna',m:'Origen · 6 min',h:`
<p>El Perú concentra alrededor del 80 % de las alpacas del mundo. Puno, Cusco y Arequipa son las regiones con más animales; en Arequipa la producción se concentra en provincias altas como Caylloma, a más de 4 000 m de altitud.</p>
<h3>Por qué la alpaca es una ganadería de bajo impacto</h3>
<ul><li>Patas con almohadillas que compactan menos el suelo que las pezuñas de vacunos y ovinos.</li><li>Corta el pasto sin arrancarlo de raíz, lo que favorece la recuperación de los bofedales y pajonales.</li><li>Convierte eficientemente forrajes pobres de altura donde otras especies rinden poco.</li></ul>
<h3>Carne y fibra van juntas</h3>
<p>La mayoría de criadores son familias de comunidades altoandinas que viven de la fibra y de la carne. La carne aporta ingreso en la saca de animales adultos o de descarte de fibra. Pagar un precio justo por carcasas bien manejadas mejora la sanidad del rebaño y la economía familiar.</p>
<div class="note">En la comunicación, el origen es el diferencial más difícil de copiar: provincia, comunidad, altitud y fecha de beneficio en la etiqueta. Solo afirma lo que puedas demostrar con tu cadena de proveedores.</div>`}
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
['Ene–Feb','Verano','Parrilla magra de verano','Lomo largo y molida para hamburguesas en playa y piscina; combos «parrilla ligera».','Familias jóvenes, gimnasios · Instagram, TikTok'],
['Mar–Abr','Semana Santa','Charqui y adobo para la semana','Preventa de charqui y pierna para chairo y adobo antes del Jueves Santo.','Hogares tradicionales · Facebook, WhatsApp'],
['Mayo','Día de la Madre','Caja regalo «Mamá cocina gourmet»','Lomo fino + french rack + receta impresa, con tarjeta personalizada.','Hijos de 25–45 años · Instagram, Facebook'],
['Junio','Día del Padre','Kit parrillero andino','Rack, lomo largo, sal de Maras y chimichurri de huacatay.','Regalo para papá · Meta, influencers de parrilla'],
['Julio','Fiestas Patrias','Orgullo de la puna','Mensaje de origen peruano; descuento en pierna para reuniones familiares.','Hogares · Facebook, radio local'],
['Agosto','Aniversario de Arequipa (15)','Sabor mistiano','La fecha fuerte del año: adobo y rocoto relleno con alpaca, alianzas con picanterías.','Toda la ciudad · Meta, ferias, picanterías'],
['Set–Oct','Ferias gastronómicas','Degustación y B2B','Stands de degustación y visitas a restaurantes novoandinos con fichas técnicas.','Chefs y compradores · LinkedIn, visitas'],
['Nov–Dic','Navidad y Año Nuevo','La cena distinta','Pierna entera deshuesada y french rack para la cena; venta corporativa de canastas.','Familias y empresas · Meta, correo, WhatsApp']
];
$('cal').innerHTML=cal.map(c=>`<li><div class="mo">${c[0]}<small>${c[1]}</small></div><div><h3>${c[2]}</h3><p>${c[3]}</p></div><div><p class="small" style="margin-top:4px">Público y canales</p><p>${c[4]}</p></div></li>`).join('');
const copies=[
['Hogares saludables','Carne roja, pero magra.\nLa alpaca tiene ≈ 2 g de grasa por 100 g y más hierro que la res. Lomo fino y pierna empacados al vacío, en tu casa de Arequipa en 24 h.\nPide por WhatsApp.'],
['Deportistas y gimnasios','22 g de proteína y hierro hemo en cada 100 g.\nCambia la pechuga de siempre por alpaca: magra, tierna y de la puna arequipeña. Packs semanales de 2 kg porcionados.'],
['Restaurantes y chefs','Alpaca premium porcionada a tu receta.\nFrench rack limpio, lomo fino de 180 g, madurado al vacío, con lote y fecha de beneficio. Precio por volumen y entrega programada en Arequipa.'],
['Aniversario de Arequipa','Este 15 de agosto, el adobo va con alpaca.\nPierna de alpaca de Caylloma lista para tu adobo y tu rocoto relleno. Delivery gratis desde S/ 149.'],
['Regalo (Madre o Padre)','Un regalo que se cocina juntos.\nCaja con lomo fino, french rack y receta paso a paso. Tarjeta personalizada y entrega el día que elijas.']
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
const stack=[['1 kg de lomo largo madurado 7 días',48],['1 french rack de 8 huesos, unos 0,8 kg',45],['4 hamburguesas de alpaca de 150 g',22],['Chimichurri de huacatay, 250 ml',15,1],['Termómetro digital de cocina',25,1],['Guía de cocción paso a paso con video',20,1],['Delivery refrigerado el sábado',10,1]];
$('stack').innerHTML=stack.map(([n,v,b])=>`<div class="sk"><span>${b?'<b class="bon">Bono</b>':''}${n}</span><em>S/ ${v}</em></div>`).join('');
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
['Al instante','Palabra RECETARIO','¡Hola {nombre}! Aquí tienes tu recetario de 7 platos arequipeños con alpaca: {enlace}\n\nUna pregunta para recomendarte bien: ¿lo cocinarás para la familia, para una reunión o para tu dieta?'],
['Tras su respuesta','Calificado','Perfecto. Para eso te recomiendo la Caja Parrillera Mistiana: lomo largo madurado, french rack, hamburguesas, chimichurri de huacatay y termómetro de regalo. S/ 149 con entrega el sábado y garantía «tierna o te la reponemos». ¿Te separo una? Esta semana quedan pocas.'],
['Día 1','Sin compra','{nombre}, ¿pudiste ver el recetario? El adobo de alpaca es el favorito. Si quieres, te separo la caja hoy y la pagas al recibir.'],
['Día 3','Sin compra','Último aviso de la semana: cerramos pedidos el jueves a las 18:00 porque el beneficio es semanal. ¿Te anoto para el sábado? Si no es el momento, dime y no te vuelvo a escribir.'],
['Entrega + 2 h','Compró','{nombre}, ¿qué tal quedó? Mándanos una foto del plato y una reseña, y te regalamos 500 g de hamburguesas en tu próximo pedido.'],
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
['Facebook · oferta del jueves','Quedan cupos de la Caja Parrillera Mistiana para este sábado.\nLomo largo madurado, french rack, hamburguesas, chimichurri de huacatay y termómetro de regalo. S/ 149 con garantía «tierna o te la reponemos».\nPedidos hasta hoy a las 18:00 por WhatsApp.'],
['Facebook · origen','Esta carne viene de la puna de Caylloma, a más de 4 000 m.\nBeneficio en camal autorizado, inspección veterinaria y lote en cada etiqueta. Sabes de dónde viene lo que sirves.'],
['WhatsApp · estado','Reparto de este sábado: quedan cajas parrilleras y lomo fino.\nResponde a este estado con CAJA y te la separo.'],
['Google · publicación semanal','Caja Parrillera Mistiana a S/ 149: lomo largo, french rack, hamburguesas de alpaca y termómetro de cocina. Delivery refrigerado en Arequipa. Pide por WhatsApp.'],
['WhatsApp · descripción del perfil','Carne de alpaca premium en Arequipa. Lomo fino, french rack, pierna y charqui de Caylloma. Camal autorizado, empaque al vacío, delivery en 24 h. Lun a sáb, 8:00 a 19:00.']
];
$('mkc').innerHTML=mk.map((c,i)=>`<div class="copy"><span class="tag">${c[0]}</span><blockquote>${c[1]}</blockquote><button class="btn ghost" type="button" data-mk="${i}">Copiar texto</button></div>`).join('');
$('mkc').addEventListener('click',e=>{const b=e.target.closest('[data-mk]');if(b)copyText(mk[b.dataset.mk][1])});
}
if($('ladder')){
/* mercado y precios */
const lad=[['Carcasa al productor','Perú, 2021',12,''],['Carne de alpaca en mercado','Arequipa, 2026',17,''],['Paqocha: brazuelo trozado','precio sugerido',25,'us'],['Paqocha: centro de pierna','precio sugerido',34,'us'],['Paqocha: lomo fino','precio sugerido',64,'us'],['Lomo de alpaca servido en restaurante','240 g a S/ 47',196,'rs']];
$('ladder').innerHTML=lad.map(l=>`<div class="lr ${l[3]}"><span>${l[0]}<small>${l[1]}</small></span><i style="width:${(l[2]/196*100).toFixed(1)}%"></i><em>S/ ${l[2]}${l[2]===17?'':''}</em></div>`).join('');
$('ladder').children[1].querySelector('em').textContent='S/ 15–17';
const up9=v=>Math.ceil(v-0.9)+0.9;
const packTxt=k=>k<1?(k*1000)+' g':k+' kg';
const price=()=>{
const cc=Math.max(1,num('s1')),pr=num('s2'),cm=Math.min(60,num('s3'))/100,g=Number($('s4').value)||1;
const cost=c=>cc/(c.r/100)+pr+c.x;
let rows=[],loss=[],csv=['categoria,producto,descripcion,presentacion,precio_soles'];
const den=1/g-cm;
cuts.forEach(c=>{const k=cost(c),net=c.p/g,gp=net-k,mg=gp/net;
const app=den>0?up9(c.p*c.k/(g*den)):0,ga=app/g-app*cm-k*c.k;
if(c.p/g-c.p*cm-k<0)loss.push(c.n);
rows.push(`<tr><td>${c.n}</td><td class="n">S/ ${k.toFixed(2)}</td><td class="n">S/ ${c.p.toFixed(2)}</td><td class="n${gp<0?' neg':''}">S/ ${gp.toFixed(2)}</td><td class="n${gp<0?' neg':''}">${Math.round(mg*100)} %</td><td class="n">${packTxt(c.k)}</td><td class="n">S/ ${app.toFixed(2)}</td><td class="n${ga<0?' neg':''}">S/ ${ga.toFixed(2)}</td></tr>`);
csv.push(['Carne de alpaca',c.n,'"'+c.d.replace(/"/g,"'")+'"',packTxt(c.k),app.toFixed(2)].join(','))});
const byId=id=>cuts.find(c=>c.id===id);
const ck=cost(byId('ll'))+.8*cost(byId('fr'))+.6*cost(byId('hb'))+28,cn=149/g,cg=cn-ck,capp=den>0?up9(149/(g*den)):0,cga=capp/g-capp*cm-ck;
rows.push(`<tr class="cj"><td>Caja Parrillera Mistiana</td><td class="n">S/ ${ck.toFixed(2)}</td><td class="n">S/ 149.00</td><td class="n">S/ ${cg.toFixed(2)}</td><td class="n">${Math.round(cg/cn*100)} %</td><td class="n">1 caja</td><td class="n">S/ ${capp.toFixed(2)}</td><td class="n${cga<0?' neg':''}">S/ ${cga.toFixed(2)}</td></tr>`);
csv.push(['Cajas','Caja Parrillera Mistiana','"Lomo largo, french rack, 4 hamburguesas, chimichurri de huacatay y termometro"','1 caja',capp.toFixed(2)].join(','));
$('ptb').innerHTML=rows.join('');$('csv').value=csv.join('\n');
const best=[...cuts].sort((a,b)=>(b.p/g-cost(b))-(a.p/g-cost(a)))[0];
$('palert').textContent=(loss.length?`Con ${Math.round(cm*100)} % de comisión, cobrar en la app el mismo precio que en la web deja en pérdida: ${loss.join(', ')}. Usa los precios de la columna «Precio en app». `:`Con ${Math.round(cm*100)} % de comisión ningún corte pierde al mismo precio, pero la ganancia baja; usa los precios de la app. `)+`El corte que más deja por kilo es ${best.n} (S/ ${(best.p/g-cost(best)).toFixed(2)}).`};
$('setf').addEventListener('input',price);$('setf').addEventListener('change',price);price();
$('csvcp').addEventListener('click',()=>copyText($('csv').value));
}
}
