"use strict";
window.mountSeismo=({D,G,reduce,quakes,feed})=>{
 const $=id=>document.getElementById(id);
 const mk=(tag,copy="",cls="")=>{const x=document.createElement(tag);x.textContent=copy;if(cls)x.className=cls;return x;};
 const sv=(tag,attrs={},copy="")=>{const x=document.createElementNS("http://www.w3.org/2000/svg",tag);for(const [k,v] of Object.entries(attrs))x.setAttribute(k,String(v));if(copy)x.textContent=copy;return x;};
 const decimal=new Intl.NumberFormat("es-ES",{minimumFractionDigits:1,maximumFractionDigits:1});
 const df=new Intl.DateTimeFormat("es-ES",{dateStyle:"medium",timeStyle:"short",timeZone:"UTC"});
 const stamp=t=>df.format(t)+" UTC", mag=e=>Number.isFinite(e.mag)?"M "+decimal.format(e.mag):"Sin magnitud";
 const depth=e=>decimal.format(e.depth)+" km";
 const wanted=e=>e&&Number.isFinite(e.time)&&Number.isFinite(e.depth)&&Number.isFinite(e.lat)&&Number.isFinite(e.lon);
 const recent=()=>quakes().filter(wanted).sort((a,b)=>b.time-a.time);
 const noteable=e=>Number.isFinite(e.mag)&&e.depth>=0;
 let pool=[], choice=[null,null], audioRows=[], isOpen=false;
 const panels=["a","b"].map((id,i)=>{
  const panel=$("seismo-"+id);panel.className="seismo-panel";
  const label=mk("label",i===0?"Primer sismo":"Segundo sismo");label.htmlFor="seismo-pick-"+id;
  const select=mk("select");select.id=label.htmlFor;
  const view=mk("div","","seismo-render");view.setAttribute("aria-hidden","true");
  const globe=mk("canvas");globe.width=340;globe.height=255;
  const cut=sv("svg",{viewBox:"0 0 340 255"});
  const facts=mk("p","","seismo-facts"),time=mk("div","","seismo-time"), key=mk("div","","seismo-key");
  key.append(mk("span","Epicentro"),mk("span","Hipocentro"));
  const link=mk("a","Ficha original de USGS");link.target="_blank";link.rel="noopener noreferrer";
  view.append(globe,cut);panel.append(label,select,view,key,facts,time,link);
  select.addEventListener("change",()=>{const next=pool.find(e=>e.id===select.value);if(next){choice[i]=next;renderCompare(false);}});
  return {select,view,globe,cut,facts,time,link,key,id};
 });
 const globeLayers=new Set();
 function magnitudeDistance(a,b){return Number.isFinite(a.mag)&&Number.isFinite(b.mag)?Math.abs(a.mag-b.mag):9;}
 function counterpart(first){
  const valid=pool.filter(x=>x.id!==first.id&&x.depth>=0);
  const similar=valid.filter(x=>magnitudeDistance(x,first)<=.3+1e-8);
  const rank=(a,b)=>Math.abs(b.depth-first.depth)-Math.abs(a.depth-first.depth)||magnitudeDistance(a,first)-magnitudeDistance(b,first);
  return (similar.length?similar.sort(rank):valid.sort((a,b)=>magnitudeDistance(a,first)-magnitudeDistance(b,first)||rank(a,b)))[0]??null;
 }
 function bestPair(){
  const v=pool.filter(noteable);let best=null;
  for(let i=0;i<v.length;i++)for(let j=i+1;j<v.length;j++){
   const a=v[i],b=v[j],m=magnitudeDistance(a,b);if(m>.3+1e-8)continue;
   const d=Math.abs(a.depth-b.depth),scaleBonus=(a.magType===b.magType&&a.magType?24:0);
   const score=d+scaleBonus-m*20;
   if(!best||score>best.score)best={score,pair:a.depth<=b.depth?[a,b]:[b,a]};
  }
  return best?.pair??(v[0]?[v[0],counterpart(v[0])]:[pool[0]??null,pool[1]??null]);
 }
 function updateSelects(){
  for(const [i,p] of panels.entries()){
   const q=choice[i],other=choice[1-i];
   const options=pool.map(e=>{const option=mk("option",mag(e)+" · "+depth(e)+" · "+e.title);option.value=e.id;option.disabled=e.id===other?.id;return option;});
   p.select.replaceChildren(...options);if(q)p.select.value=q.id;p.select.disabled=!pool.length;
  }
 }
 function updateCopy(){
  const {status,time}=feed();
  $("seismo-feed").textContent=pool.length?"USGS · "+status+(time?" · Catálogo: "+stamp(time):""):"No hay datos sísmicos con profundidad disponible.";
 }
 let globePaint=0;
 function renderCompare(opening){
  updateSelects();
  const scale=Math.max(100,Math.ceil(Math.max(...choice.map(e=>e?.depth??0))/100)*100);
  const serial=++globePaint;
  for(const [i,p] of panels.entries()){
   const e=choice[i],id="earth-mineral-"+p.id;
   if(opening)p.view.classList.remove("is-cut");
   if(!e){p.cut.replaceChildren();p.facts.textContent="No hay un segundo sismo para comparar.";p.time.textContent="";p.link.hidden=p.key.hidden=true;continue;}
   p.facts.textContent=mag(e)+(e.magType?" ("+e.magType+")":"")+" · "+depth(e);
   p.time.textContent=e.title+" · "+stamp(e.time);p.link.hidden=!D.safe(e.link);if(!p.link.hidden)p.link.href=e.link;
   p.key.hidden=false;
   const defs=sv("defs"),gradient=sv("linearGradient",{id,x2:"80%",y2:"100%"});
   for(const [offset,color] of [["0%","#a56b43"],["25%","#653641"],["66%","#2e2644"],["100%","#121a32"]])gradient.append(sv("stop",{offset,"stop-color":color}));
   defs.append(gradient);
   const hemi="M170 16 A109 109 0 0 1 170 234 Z";
   const art=[defs,sv("path",{d:hemi,fill:"url(#"+id+")",stroke:"#ffd3a0","stroke-opacity":".67","stroke-width":1.5}),
    sv("path",{d:"M170 27 A98 98 0 0 1 170 223 M170 52 A73 73 0 0 1 170 198 M170 88 A37 37 0 0 1 170 162",fill:"none",stroke:"#ffb478","stroke-opacity":".22"}),
    sv("line",{x1:199,y1:30,x2:199,y2:215,stroke:"#e0f6ff","stroke-opacity":".65"}),
    sv("circle",{cx:182,cy:30,r:4,fill:"#8df3ef"})];
   for(let j=0;j<=4;j++){
    const y=30+185*j/4,n=scale*j/4;
    art.push(sv("line",{x1:195,y1:y,x2:205,y2:y,stroke:"#dceffc","stroke-opacity":".72"}),sv("text",{x:211,y:y+4,fill:"#f1f8fd","font-size":11,"font-family":"system-ui, sans-serif"},n+" km"));
   }
   if(e.depth>=0&&e.depth<=scale){
    const y=30+185*e.depth/scale;
    art.push(sv("line",{x1:182,y1:30,x2:182,y2:y,stroke:"#ffd0a4","stroke-dasharray":"3 4","stroke-opacity":".9"}),
     sv("circle",{cx:182,cy:y,r:8,fill:"#ffc58c","fill-opacity":".2",stroke:"#ffc58c","stroke-opacity":".62"}),
     sv("circle",{cx:182,cy:y,r:3.1,fill:"#fff0d3"}));
   }else p.time.append(" · El valor negativo del catálogo se conserva; no se dibuja bajo la superficie.");
   p.cut.replaceChildren(...art);
   G.ready.then(()=>{
    if(serial!==globePaint)return;
    const c=p.globe;G.draw(c,{lat:e.lat,lon:e.lon,zoom:1},e.time,globeLayers,[]);
    const ctx=c.getContext("2d");ctx.strokeStyle="#8df3ef";ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(168,125,6,0,Math.PI*2);ctx.stroke();
   }).catch(()=>{});
  }
  const [a,b]=choice;
  if(a&&b&&a.depth>=0&&b.depth>=0){
   const diff=Math.abs(a.depth-b.depth),m=magnitudeDistance(a,b);
   $("seismo-result").textContent=(diff===0?"La profundidad registrada es la misma.":(a.depth>b.depth?"El primer":"El segundo")+" sismo se originó "+decimal.format(diff)+" km más abajo.")+(m<=.3+1e-8?" Sus magnitudes publicadas son parecidas.":"");
  } else $("seismo-result").textContent="La comparación gráfica requiere dos profundidades no negativas.";
  if(opening){if(reduce.matches)panels.forEach(p=>p.view.classList.add("is-cut"));else requestAnimationFrame(()=>requestAnimationFrame(()=>{if(isOpen)panels.forEach(p=>p.view.classList.add("is-cut"));}));}
 }
 function toggle(on){
  const previous=isOpen;isOpen=on;$("seismo-open").setAttribute("aria-expanded",String(on));
  $("seismo-open").textContent=on?"Cerrar el globo":"Abrir el globo";$("seismo-compare").hidden=!on;
  if(on){if(!choice[0])choice=bestPair();renderCompare(!previous);}
 }
 $("seismo-open").onclick=()=>toggle(!isOpen);
 $("seismo-example").onclick=()=>{choice=bestPair();toggle(true);};
 function inspect(e){
  if(!wanted(e))return;
  if(!pool.some(x=>x.id===e.id))pool=[e,...pool];
  choice=[e,counterpart(e)];toggle(true);$("subsuperficie").scrollIntoView();$("seismo-title").focus({preventScroll:true});
 }

 let audio,voices=[],timer=0,run=0,active=-1;
 const play=$("seismo-play"),stop=$("seismo-stop"), status=$("seismo-audio-status");
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));
 function paintAudio(){
  const list=$("seismo-track");
  list.replaceChildren(...audioRows.map((e,i)=>{
   const item=mk("li"),button=mk("button"),chart=mk("span","","note-area"),bar=mk("span");
   chart.setAttribute("aria-hidden","true");bar.style.setProperty("--note-height",Math.round(28+68*(1-clamp(e.depth,0,700)/700))+"%");chart.append(bar);
   button.append(chart,mk("strong",(i+1)+" · "+mag(e)),mk("span",depth(e),"fine"));
   button.setAttribute("aria-label","Escuchar solo nota "+(i+1)+": "+mag(e)+", "+depth(e)+", "+e.title+", "+stamp(e.time));
   button.onclick=()=>void sound([i],true);item.append(button);return item;
  }));
  play.disabled=!audioRows.length;
  if(!audioRows.length)status.textContent=feed().time?"No hay registros con magnitud y profundidad para escuchar.":"Cargando catálogo sísmico…";
  else if(!status.dataset.started)status.textContent=audioRows.length+" notas listas. Pulsa «Escuchar secuencia» o elige una nota individual.";
 }
 function mark(i,showDetails){
  active=i;
  [...$("seismo-track").querySelectorAll("button")].forEach((b,j)=>j===i?b.setAttribute("aria-current","true"):b.removeAttribute("aria-current"));
  if(showDetails&&i>=0){
   const e=audioRows[i];status.textContent="Nota "+(i+1)+" · "+e.title+" · "+mag(e)+" · "+depth(e)+" · "+stamp(e.time);
  }
 }
 function halt(message="",update=true){
  run++;clearInterval(timer);timer=0;
  if(audio){
   const now=audio.currentTime;
   voices.forEach(({osc,gain})=>{try{gain.gain.cancelScheduledValues(now);gain.gain.setTargetAtTime(0,now,.008);osc.stop(now+.04);}catch{}});
  }
  voices=[];stop.disabled=true;play.textContent="Escuchar secuencia";mark(-1,false);
  if(message)status.textContent=message;
  if(update)paintAudioIfChanged();
 }
 function paintAudioIfChanged(){
  const next=recent().filter(noteable).slice(0,8).reverse();
  if(next.map(e=>e.id+":"+e.mag+":"+e.depth).join("|")!==audioRows.map(e=>e.id+":"+e.mag+":"+e.depth).join("|")){audioRows=next;paintAudio();}
 }
 function oscillator(e,t,dur){
  const freq=622*Math.pow(2,-1.7*clamp(e.depth,0,700)/700),gain=audio.createGain(),osc=audio.createOscillator();
  osc.type="sine";osc.frequency.value=freq;osc.connect(gain);gain.connect(audio.destination);
  gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.105,t+.027);gain.gain.exponentialRampToValueAtTime(.0001,t+dur);osc.start(t);osc.stop(t+dur+.018);osc.onended=()=>{osc.disconnect();gain.disconnect();};
  voices.push({osc,gain});
 }
 async function sound(indices,single=false){
  if(!indices.length)return;
  status.dataset.started="yes";halt("",false);const serial=run;const ctor=window.AudioContext||window.webkitAudioContext;
  if(!ctor){status.textContent="Este navegador no puede reproducir las notas. Los datos se pueden leer debajo.";return;}
  try{audio??=new ctor();if(audio.state!=="running")await audio.resume();}catch{if(serial===run)status.textContent="No se ha podido activar el sonido en este navegador.";return;}
  if(serial!==run)return;
  stop.disabled=false;play.textContent="Reiniciar secuencia";
  const speed=Number($("seismo-audio-speed").value),begin=audio.currentTime+.06;
  const scheduled=indices.map((i,n)=>{
   const e=audioRows[i],t=begin+n*.91*speed,dur=(.25+clamp((e.mag-4.5)/3,0,1)*.52)*speed;
   oscillator(e,t,dur);return {i,t,end:t+dur};
  });
  const done=scheduled.at(-1).end+.16;
  timer=setInterval(()=>{
   if(serial!==run)return;
   const now=audio.currentTime;
   if(now>=done){halt(single?"Nota terminada.":"Secuencia terminada.");return;}
   const point=scheduled.findLast(n=>n.t<=now);
   if(point&&point.i!==active)mark(point.i,true);
  },44);
 }
 play.onclick=()=>void sound(audioRows.map((_,i)=>i));
 stop.onclick=()=>halt("Reproducción detenida.");
 document.addEventListener("visibilitychange",()=>{if(document.hidden&&(timer||voices.length))halt("Reproducción detenida al cambiar de pestaña.");});
 window.addEventListener("pagehide",()=>{if(timer||voices.length)halt("",false);});
 function sync(){
  const sorted=recent(), map=new Map(sorted.map(e=>[e.id,e]));
  for(const e of choice)if(e&&!map.has(e.id))map.set(e.id,e);
  pool=[...map.values()];updateCopy();
  $("seismo-open").disabled=pool.length===0;$("seismo-example").disabled=pool.length<2;
  if(isOpen){choice=choice.map(e=>e&&map.get(e.id));if(!choice[0])choice=bestPair();renderCompare(false);}
  if(!timer)paintAudioIfChanged();
 }
 paintAudio();sync();
 return {sync,inspect};
};
