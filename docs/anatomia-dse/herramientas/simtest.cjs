const Sim=require('../sim.js');
function run(falla,acts,T){const m=Sim();m.setFalla(falla);let t=0;const dt=0.05;const marks={};
 for(;t<T;t+=dt){for(const [at,f] of acts) if(Math.abs(t-at)<dt/2) m[f]();m.step(dt);const ph=m.state.fase;if(!marks[ph])marks[ph]=t.toFixed(1);}
 const v=m.view();console.log('--',falla,JSON.stringify(marks));m.state.log.forEach(l=>console.log(l.t.toFixed(1),l.nivel,l.txt));console.log('final',v.n,v.scr,v.num.kw.toFixed(0),'g52',v.g52);}
run('none',[[1,'arrancar'],[45,'parar']],70);
run('ct',[[1,'arrancar']],50);
run('rot',[[1,'arrancar']],40);
run('msc',[[1,'arrancar'],[38,'emergencia'],[45,'reconocer']],50);
