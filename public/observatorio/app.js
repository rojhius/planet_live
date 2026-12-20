(() => {
"use strict";
const $=id=>document.getElementById(id), D=LiveSources, G=GlobeView, H=D.HOUR;
const reduce=matchMedia("(prefers-reduced-motion: reduce)");
const set=new Set(["quake","sun"]), memoryKey="planet-observatorio-v1", rad=Math.PI/180;
const initial={lat:27,lon:-18,zoom:1}, a={...initial}, b={lat:13,lon:-166,zoom:1};
const state={time:Date.now(),live:true,selected:null,split:false,places:[]},cache={}, feeds={}, orbitMemo={}, hits=new Map();
let seismo;
const cabin=mountCabin({D,G,reduce,elements:()=>cache.tle});
for(const id of ["iss-launch","iss-orbit-launch"])$(id).addEventListener("click",cabin.open);
let quakes=[],fires=[],moving=false,orbitDisplayed=null,toastTimer, tourToken=0, tourIndex=0, tourTimer, tourEntries=[], historyTimer, stormTimer, syncing=false, animation=0, animationB=0,eventLimit=7, forecast=[], coast=[];
function read(key,fallback){try{const x=localStorage.getItem(memoryKey+key);return x?JSON.parse(x):fallback}catch{return fallback}}
function write(key,value){try{localStorage.setItem(memoryKey+key,JSON.stringify(value));return true}catch{return false}}
function toast(message){const out=$("status");out.textContent=message;out.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>out.hidden=true,3200);}
const mk=(tag,text,klass)=>{const a=document.createElement(tag);if(text!=null)a.textContent=String(text);if(klass)a.className=klass;return a;};
function external(label,url){const a=mk("a",label);if(D.safe(url)){a.href=url;a.target="_blank";a.rel="noopener noreferrer";}return a;}
function child(root,...list){root.replaceChildren(...list.filter(Boolean))}
function ftime(t){return D.fmt(t)+" CET/CEST";}
function phase(key){
 const item=feeds[key];if(!item)return "Sin datos";
 if(Date.now()-(item.time??0)>D.defs[key].max && Number.isFinite(item.time))return "Desactualizada";
 if(item.copy)return "Última copia";
 if(item.unavailable)return "Sin conexión";
 return item.label??"Fuente consultada";
}
function pulseState(){
 const ul=$("feeds-detail");
 child(ul,...Object.entries(D.defs).map(([k,def])=>{
  const e=mk("li"), item=feeds[k],title=mk("strong",def.name);
  e.append(title,mk("span",phase(k)+" · "+def.type,"fine"));
  if(item?.time)e.append(mk("span","Fecha : "+ftime(item.time),"fine"));
  if(item?.check)e.append(mk("span","Consulta: "+ftime(item.check),"fine"));
  if(item?.note)e.append(mk("span",item.note,"fine"));
  e.append(external("Fuente",def.link));return e;
 }));
 const n=quakes.length, f=fires.length;
 $("feeds-short").textContent=n?String(n)+" sismos en el catálogo · "+phase("quake")+(f?" · "+f+" incendios":""):"Sin registros todavía. Consulta las fuentes.";
}
function all(){return quakes.concat(fires);}
function at(list,time){
 return list.flatMap(e=>{
  if(e.history){const p=e.history.findLast(x=>x.time<=time);return p?[{...e,...p}]:[]}
  return e.time<=time?[e]:[];
 });
}
function timeChoices(){
 const now=Date.now();if(state.live)state.time=now;
 $("history").value=String(Math.max(0,Math.min(168,168-Math.round((now-state.time)/H))));
 $("date-label").textContent=state.live?"Ahora":D.fmt(state.time);
 $("utc-clock").value=new Date(state.time).toISOString().slice(11,16)+" UTC";
}
function eventsList(){
 timeChoices();
 const xs=at(all(),state.time).filter(e=>state.time-e.time<=7*24*H && set.has(e.type));
 const v=$("order").value;
 xs.sort((x,y)=>v==="near"?D.distance(D.VAC,[x.lat,x.lon])-D.distance(D.VAC,[y.lat,y.lon]):v==="mag"?(y.mag??-1)-(x.mag??-1):y.time-x.time);
 child($("event-list"),...(xs.length?xs.slice(0,eventLimit).map(e=>{
  const li=mk("li"), button=mk("button",null,"event-button"), bulb=mk("i");button.type="button";bulb.style.setProperty("--key",e.type==="quake"?"#ff9477":"#ffc05a");
  const label=mk("span",e.mag!=null?"M "+e.mag+" · "+e.title:e.title);
  label.append(mk("small",(v==="near"?Math.round(D.distance(D.VAC,[e.lat,e.lon])).toLocaleString("es")+" km · ":"")+D.fmt(e.time)+" · "+e.source));
  button.append(bulb,label);button.addEventListener("click",()=>selectEvent(e));li.append(button);return li;
 }):[mk("li","No hay eventos con las capas y fecha elegidas.","fine")]));
 $("more-events").hidden=xs.length<=eventLimit;
}
function orbitAt(){
 if(!set.has("orbit")||!cache.tle)return {track:[],iss:null};
 const minute=Math.floor(state.time/60000);
 if(orbitMemo.key===minute)return orbitMemo;
 const iss=D.orbit(cache.tle,state.time),track=[];
 for(let i=-46;i<=46;i+=2){const n=D.orbit(cache.tle,state.time+i*60000);if(n)track.push(n);}
 Object.assign(orbitMemo,{key:minute,track,iss});return orbitMemo;
}
function draw(){
 const opts=orbitAt(),selected=state.selected?.id;
 const ev=at(all(),state.time);
 const auroraOn=Boolean(cache.showAurora&&cache.aurora&&Math.abs(state.time-cache.auroraAt)<2*H);
 const layerOptions={...opts,selected,clouds:cache.clouds,aurora:auroraOn?cache.aurora:null};
 hits.set("earth",G.draw($("earth"),a,state.time,set,ev,layerOptions));
 if(state.split)hits.set("earth2",G.draw($("earth2"),b,state.time,set,ev,layerOptions));
}
let drawRequest=0;
function askDraw(){if(drawRequest)return;drawRequest=requestAnimationFrame(()=>{drawRequest=0;draw();});}
function flight(which,lat,lon,zoom=which.zoom,callback){
 const start={...which},id=which===a?++animation:++animationB,time=performance.now(),length=reduce.matches?0:820;
 const diff=D.wrap(lon-start.lon);
 if(length===0){Object.assign(which,{lat,lon:D.wrap(lon),zoom});askDraw();callback?.();return;}
 function go(now){if(id!==(which===a?animation:animationB))return;const p=Math.min(1,(now-time)/length),s=p*p*(3-2*p);
  Object.assign(which,{lat:start.lat+(lat-start.lat)*s,lon:D.wrap(start.lon+diff*s),zoom:start.zoom+(zoom-start.zoom)*s});askDraw();
  if(p<1)requestAnimationFrame(go);else callback?.();
 }
 requestAnimationFrame(go);
}
function cancelFlight(which){if(which===a)animation++;else animationB++}
function moveZoom(v,value,sync=true){
 cancelFlight(v);v.zoom=Math.max(.68,Math.min(2.1,value));
 if(state.split&&sync){const other=v===a?b:a;other.zoom=v.zoom;}
 askDraw();
}
function shiftView(v,dx,dy){
 for(const p of (state.split?[a,b]:[v])){
  cancelFlight(p);p.lon=D.wrap(p.lon+dx);p.lat=Math.max(-85,Math.min(85,p.lat+dy));
 }
 askDraw();
}
for(const [id,v] of [["earth",a],["earth2",b]]){
 const el=$(id);
 bindGlobeGesture(el,{
  move:(dx,dy)=>{const f=el.width/el.getBoundingClientRect().width/v.zoom*.39;shiftView(v,-dx*f,dy*f);},
  tap:({clientX,clientY})=>{
   const rect=el.getBoundingClientRect(),x=(clientX-rect.left)*el.width/rect.width,y=(clientY-rect.top)*el.height/rect.height;
   const hit=(hits.get(id)??[]).map(p=>({...p,d:Math.hypot(x-p.x,y-p.y)})).filter(p=>p.d<(p.iss?26:15)).sort((a,b)=>a.d-b.d)[0];
   if(hit?.iss)cabin.open();else if(hit)selectEvent(hit.event);
  }
 });
 el.addEventListener("keydown",e=>{
  const keys=["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","+","=","-"];if(!keys.includes(e.key))return;e.preventDefault();
  if(e.key==="+"||e.key==="="||e.key==="-")moveZoom(v,v.zoom+(e.key==="-"?-.16:.16));
  else {const dx=e.key==="ArrowLeft"?-9:e.key==="ArrowRight"?9:0,dy=e.key==="ArrowUp"?8:e.key==="ArrowDown"?-8:0;
   shiftView(v,dx,dy);}
 });
}
for(const [id,x,y] of [["globe-n",0,15],["globe-s",0,-15],["globe-w",-15,0],["globe-e",15,0]])$(id).addEventListener("click",()=>shiftView(a,x,y));
function layersChanged(){
 for(const button of document.querySelectorAll("[data-layer]"))button.setAttribute("aria-pressed",String(set.has(button.dataset.layer)));
 $("iss-orbit-launch").hidden=!set.has("orbit");
 $("mode-label").textContent=set.has("orbit")?"ÓRBITA · ISS CIVIL":"VISTA TERRESTRE";
 $("map-note").textContent=(set.has("cloud")?"Nubosidad estimada, en puntos muestreados. ":"")+(set.has("orbit")&&!cache.tle?"No hay elementos orbitales vigentes. ":"")+(set.has("relief")?"Relieve sombreado fijo de NASA Blue Marble; no es una imagen en directo. ":"")+"Las capas no sustituyen a un servicio de alertas.";
 eventsList();askDraw();
}
function updateSplit(value){
 state.split=value;$("second").hidden=!value;$("split-toggle").setAttribute("aria-pressed",String(value));$("split-toggle").textContent=value?"Una sola vista":"Comparar regiones";
 $("left-region").textContent=value?"Vista A · giros enlazados":"";askDraw();
}
$("layers").addEventListener("click",async e=>{const btn=e.target.closest("[data-layer]");if(!btn)return;const l=btn.dataset.layer;
 if(l==="relief"&&!G.terrainReady){btn.disabled=true;toast("Cargando el relieve fijo de Blue Marble…");const ok=await G.loadRelief();btn.disabled=false;if(!ok){toast("No cargó el relieve de NASA en este navegador.");return;}}
 if(l==="cloud"&&!cache.clouds?.length)toast("Nubosidad aún sin respuesta de la fuente.");
 set.has(l)?set.delete(l):set.add(l);layersChanged();
});
$("split-toggle").addEventListener("click",()=>updateSplit(!state.split));
$("reg-b").addEventListener("change",e=>{const [lat,lon]=D.region[e.target.value];flight(b,lat,lon,a.zoom);});
$("home").addEventListener("click",()=>{flight(a,...D.VAC,1.08);$("order").value="near";eventLimit=7;eventsList();toast("Vacarisses · sin usar GPS.");});
$("zoom-in").addEventListener("click",()=>moveZoom(a,a.zoom+.18));$("zoom-out").addEventListener("click",()=>moveZoom(a,a.zoom-.18));
$("order").addEventListener("change",()=>{eventLimit=7;eventsList();});$("more-events").addEventListener("click",()=>{eventLimit+=10;eventsList();});
function obs(on){document.documentElement.classList.toggle("observing",on);$("exit-focus").hidden=!on;$(on?"exit-focus":"focus-mode").focus({preventScroll:true});}
$("focus-mode").addEventListener("click",()=>obs(true));$("exit-focus").addEventListener("click",()=>obs(false));
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("detail").open&&document.documentElement.classList.contains("observing"))obs(false);});
function setTime(t,live=false){state.time=t;state.live=live;eventsList();askDraw();}
function stopPlay(){if(historyTimer){clearInterval(historyTimer);historyTimer=null;}$("animate-time").textContent="Reproducir semana";}
$("history").addEventListener("input",e=>{stopPlay();if(Number(e.target.value)===168)setTime(Date.now(),true);else setTime(Date.now()-(168-Number(e.target.value))*H);});
$("now").addEventListener("click",()=>{stopPlay();setTime(Date.now(),true);});
$("animate-time").addEventListener("click",()=>{
 if(historyTimer){stopPlay();return}if(reduce.matches){setTime(Date.now()-24*H);toast("Movimiento reducido: vista de hace 24 horas. Usa el control para explorar.");return;}
 let h=168;$("animate-time").textContent="Pausar semana";setTime(Date.now()-h*H);
 historyTimer=setInterval(()=>{h-=4;if(h<=0){setTime(Date.now(),true);stopPlay()}else setTime(Date.now()-h*H);},190);
});

function setFeed(key,time,copy=false,note="",label){
 feeds[key]={time,check:Date.now(),copy,note,label};
}
function unavailable(key){
 if(feeds[key]?.time)feeds[key]={...feeds[key],copy:true,check:Date.now(),note:"No se pudo renovar en esta consulta."};
 else feeds[key]={unavailable:true,check:Date.now()};
}
async function loadSnapshot(){
 try{const j=await D.fetchValue("assets/snapshot.json");
  if(j.quakes?.length){quakes=D.makeSnapshot(j.quakes);setFeed("quake",j.quakesAt,true);}
  if(j.events){fires=D.makeFires(j.events);setFeed("fire",Math.max(...fires.map(x=>x.time),0)||Date.now(),true);}
  if(j.aurora){cache.aurora=j.aurora;cache.auroraAt=Date.parse(j.auroraAt);cache.auroraObserved=Date.parse(j.auroraObserved);setFeed("aurora",cache.auroraAt,true);}
  if(j.tle){const p=D.readTle(j.tle);if(p){p.source="Copia orbital guardada";cache.tle=p;setFeed("orbit",p.t,true);}}
 }catch{}
 pulseState();eventsList();cielo();seismo?.sync();askDraw();
}
async function refresh(){
 if(syncing)return;syncing=true;$("refresh").disabled=true;
 await Promise.all([
  D.fetchValue(D.urls.quake).then(r=>{const rows=D.makeUSGS(r);if(!Array.isArray(r?.features)||!Number.isFinite(r?.metadata?.generated))throw Error();quakes=rows;setFeed("quake",r.metadata.generated);}).catch(()=>unavailable("quake")),
  D.fetchValue(D.urls.fire).then(r=>{if(!Array.isArray(r?.events))throw Error();fires=D.makeFires(r);setFeed("fire",fires.length?Math.max(...fires.map(x=>x.time)):null,false,fires.length?"La fecha indica el último punto de los eventos listados.":"Sin eventos listados por la fuente.");}).catch(()=>unavailable("fire")),
  D.fetchValue(D.urls.aurora).then(r=>{if(!r?.coordinates?.length)throw Error();cache.aurora=r.coordinates.filter(([x,y,n])=>x%5===0&&y%3===0&&n>=5||(x>=1&&x<=3&&y>=40&&y<=44));cache.auroraAt=Date.parse(r["Forecast Time"]);cache.auroraObserved=Date.parse(r["Observation Time"]);setFeed("aurora",cache.auroraAt);}).catch(()=>unavailable("aurora")),
  D.cloudModel().then(r=>{if(!r.length)throw Error();cache.clouds=r;setFeed("clouds",null,false,"La hora de cada punto se muestra en «Cielo».");}).catch(()=>unavailable("clouds")),
  D.fetchValue(D.urls.orbit,"text").then(r=>Object.assign(D.readTle(r),{source:"CelesTrak"})).catch(()=>D.fetchValue(D.urls.orbitBackup).then(r=>Object.assign(D.readTle(r),{source:"Where the ISS at?"}))).then(t=>{if(!cache.tle||t.t>=cache.tle.t){cache.tle=t;delete orbitMemo.key;}setFeed("orbit",cache.tle.t,false,"Época del conjunto de elementos orbitales.");}).catch(()=>unavailable("orbit")),
  D.fetchValue(D.urls.storms).then(r=>{if(!Array.isArray(r?.activeStorms))throw Error();cache.activeStorms=r.activeStorms;setFeed("storms",null,false,r.activeStorms.length?r.activeStorms.length+" tormentas activas en su área de cobertura.":"Ninguna tormenta activa en su área de cobertura.");}).catch(()=>unavailable("storms")),
 ]);
 syncing=false;$("refresh").disabled=false;pulseState();eventsList();drawStorm();cielo();checkWatch();seismo?.sync();askDraw();
}
$("refresh").addEventListener("click",()=>void refresh());
function pulseGo(i){
 if(i>=tourEntries.length){endTour();return;}
 const token=++tourToken;clearTimeout(tourTimer);tourIndex=i;
 const e=tourEntries[i];$("tour").hidden=false;$("tour-index").textContent="PULSO · "+(i+1)+" / "+tourEntries.length;$("tour-title").textContent=e.title;$("tour-text").textContent=e.note;$("tour-next").textContent=i===tourEntries.length-1?"Terminar":"Siguiente";
 if(e.layer)set.add(e.layer);if(e.id)state.selected=all().find(x=>x.id===e.id)??null;
 layersChanged();flight(a,e.lat,e.lon,e.zoom??1);
 if(!reduce.matches)tourTimer=setTimeout(()=>{if(token===tourToken)pulseGo(i+1)},10000);
}
function endTour(){tourToken++;clearTimeout(tourTimer);$("tour").hidden=true;}
$("pulse").addEventListener("click",()=>{
 const now=Date.now(),ls=at(all(),now).filter(e=>now-e.time<7*24*H).sort((a,b)=>(b.mag??4)-(a.mag??4)||b.time-a.time);
 const latest=ls[0], fire=ls.find(x=>x.type==="fire");
 const [sunLat,sunLon]=D.sun(now);
 tourEntries=[
  latest?{title:(latest.mag!=null?"M "+latest.mag+" · ":"")+latest.title,note:"Registro de "+latest.source+" · "+ftime(latest.time)+". Su posición procede del catálogo.",id:latest.id,lat:latest.lat,lon:latest.lon,layer:latest.type,zoom:1.04}:{title:"Vacarisses",note:"Punto de partida fijo, sin acceder a tu GPS.",lat:D.VAC[0],lon:D.VAC[1],zoom:1},
  fire&&fire.id!==latest?.id?{...fire,note:"Punto catalogado por NASA EONET; no representa el perímetro.",layer:"fire"}:{title:"La luz sobre la Tierra",note:"La frontera del día y la noche cambia con la hora seleccionada.",lat:sunLat,lon:D.wrap(sunLon+78),layer:"sun"},
  {title:"Tu observatorio",note:"Vuelve a Vacarisses y ordena los eventos por distancia.",lat:D.VAC[0],lon:D.VAC[1]},
 ];setTime(now,true);pulseGo(0);$("globo").scrollIntoView({block:"start"});
});
$("tour-next").addEventListener("click",()=>pulseGo(tourIndex+1));$("tour-stop").addEventListener("click",endTour);
function keyValue(k,v){const d=mk("div");d.append(mk("dt",k),mk("dd",v));return d;}
function detailBase(e){
 const root=$("detail-data"),h2=$("detail-title");
 h2.textContent=e.title;const since=Number.isFinite(e.time)?D.fmt(e.time,"UTC")+" UTC":"Sin fecha";
 const zone=D.resolveZone(e.lat,e.lon);
 const local=zone.zone?D.fmt(e.time,zone.zone):D.fmt(e.time+zone.offset*H,"UTC");
 const facts=mk("dl");facts.append(keyValue("En tu zona · Vacarisses",D.fmt(e.time)),keyValue(zone.name,local),keyValue("Registro original",since),keyValue("Distancia en línea recta",Math.round(D.distance(D.VAC,[e.lat,e.lon])).toLocaleString("es")+" km"));
 if(Number.isFinite(e.mag)){facts.append(keyValue("Magnitud · "+(e.magType||"escala no indicada"),String(e.mag)),keyValue("Profundidad estimada",Number.isFinite(e.depth)?e.depth.toFixed(1)+" km":"No indicada"));}
 const distKm=D.distance(D.VAC,[e.lat,e.lon]);
 const scaleHuman=mk("p",distKm>=100?"Escala: equivale a unos "+Math.round(distKm/D.distance(D.VAC,[41.3851,2.1734]))+" trayectos en línea recta de Vacarisses a Barcelona.":"Escala: unos "+Math.round(distKm*1000).toLocaleString("es")+" metros en línea recta desde Vacarisses.","fine");
 const stage=mk("p","Estado: "+(e.state==="reviewed"?"revisado por USGS":e.state==="automatic"?"estimación automática de USGS":e.type==="fire"?"punto de observación catalogado":"estado del proveedor sin confirmar")+".","fine");
 const first=mk("p",e.type==="quake"?"USGS registró un sismo en esta zona. La magnitud describe la fuente del sismo; no mide el daño.":"NASA EONET lista observaciones relacionadas con este incendio. Los puntos no delimitan el área quemada.");
 const evolution=mk("ul");
 if(e.history?.length)for(const p of e.history.slice(-7))evolution.append(mk("li",D.fmt(p.time,"UTC")+" UTC · "+p.lat.toFixed(2)+", "+p.lon.toFixed(2)));
 else {evolution.append(mk("li","Origen: "+since));if(Number.isFinite(e.updated))evolution.append(mk("li","Última revisión de la ficha: "+D.fmt(e.updated,"UTC")+" UTC"));}
 const related=all().filter(x=>x.id!==e.id&&x.type===e.type&&Math.abs(x.time-e.time)<72*H&&D.distance([x.lat,x.lon],[e.lat,e.lon])<=220).slice(0,5);
 const neighbours=mk("ul");
 for(const n of related){const li=mk("li"), b=mk("button",(n.mag!=null?"M "+n.mag+" · ":"")+n.title);b.addEventListener("click",()=>{state.selected=n;detailBase(n);flight(a,n.lat,n.lon,1.18)});li.append(b);neighbours.append(li);}
 const creds=mk("p",null,"fine");creds.append(external(e.source,e.link));if(e.original)creds.append(" · ",external("Operador original",e.original));
 const compareBox=mk("div");compareBox.className="fine";
 child(root,first,stage,facts,scaleHuman,mk("h3","Evolución y revisiones"),evolution,mk("h3","Registros próximos"),mk("p",related.length?"Hasta 220 km y 72 h del mismo tipo. La proximidad no demuestra una causa común.":"Sin registros de este catálogo a menos de 220 km y 72 h.", "fine"),neighbours,creds,compareBox);
 if(e.type==="quake"){
  if(Number.isFinite(e.depth)){
   const section=mk("button","Ver bajo la superficie");section.classList.add("primary");section.addEventListener("click",()=>{$("detail").close();if(document.documentElement.classList.contains("observing"))obs(false);seismo.inspect(e);});root.insertBefore(section,root.children[1]);
  }
  const compare=mk("button","Comparar con EMSC");compare.addEventListener("click",async()=>{
   compare.disabled=true;const res=mk("p","Consultando EMSC…");compareBox.append(res);
   try{const m=await D.emsc(e);if(!m){res.textContent="No hay una coincidencia probable en esta ventana.";return;}
    res.textContent="Coincidencia probable · USGS: M "+e.mag+" ("+(e.magType||"escala no indicada")+") · EMSC: M "+m.mag+" ("+(m.magType||"escala no indicada")+") · "+Math.round(m.d)+" km entre localizaciones publicadas.";
    const source=mk("p","EMSC: "+D.fmt(m.updated||m.time,"UTC")+" UTC · ","fine");source.append(external("Abrir EMSC",m.href));compareBox.append(source);
   }catch{res.textContent="EMSC no ha respondido. No se presupone que los dos registros coincidan.";compare.disabled=false;}
  });compareBox.append(compare);
 }
}
function selectEvent(e){
 endTour();state.selected=e;
 if(!set.has(e.type)){set.add(e.type);layersChanged();}
 flight(a,e.lat,e.lon,1.19,()=>{
  if(state.selected?.id!==e.id)return;
  $("detail-feedback").textContent="";$("detail-url").hidden=true;detailBase(e);
  if(!$("detail").open)$("detail").showModal();askDraw();
 });
}
$("close-detail").addEventListener("click",()=>$("detail").close());
function setPhotos(){
 const before=$("photo-old"),after=$("photo-new"),files=["assets/mead-old.jpg","assets/mead-new.jpg"];
 let n=0,error=0;const still=[$("archive-summary"),$("photo-credit")];
 still[0].textContent="Lago Mead, Estados Unidos · 2000 frente a 2022. La línea de costa retrocedió entre ambas tomas.";
 still[1].append("NASA Earth Observatory / Lauren Dauphin · ",external("Abrir fotografías y contexto originales",D.urls.images));
 $("old-date").textContent="6 jul 2000 · Landsat 7";$("new-date").textContent="3 jul 2022 · Landsat 8";
 for(const [i,img] of [before,after].entries()){
  img.addEventListener("load",()=>{n++;if(n===2){$("sat-compare").hidden=false;$("photo-range").disabled=false;photoCut();}});
  img.addEventListener("error",()=>{if(img.getAttribute("src")===files[i])img.src=D.photoURL[i];else if(++error===1)still[0].textContent+=" Las imágenes no cargaron aquí; puedes consultarlas en la fuente de NASA.";});
  img.src=D.photoURL[i];
 }
}
function photoCut(){const p=Number($("photo-range").value);$("photo-new").style.clipPath="inset(0 0 0 "+p+"%)";$("divider").style.left=p+"%";}
$("photo-range").addEventListener("input",photoCut);
function drawStorm(){
 const c=$("storm-map").getContext("2d"),w=560,h=230; c.fillStyle="#0a2033";c.fillRect(0,0,w,h);
 const pos=(lat,lon)=>[(lon+99)/39*w,h-((lat-17)/18)*h];
 for(const p of coast){if(!p.length)continue;c.beginPath();for(const [i,xy]of p.entries()){const [x,y]=pos(xy[1],xy[0]);i?c.lineTo(x,y):c.moveTo(x,y);}c.fillStyle="#234f5e";c.fill();c.strokeStyle="#4a7c7e";c.lineWidth=.6;c.stroke();}
 const i=Number($("storm-range").value),track=D.observed.slice(0,i+1), last=track.at(-1);
 const series=(points,color,dashed)=>{c.beginPath();c.setLineDash(dashed?[6,4]:[]);for(const [i,p]of points.entries()){const [x,y]=pos(p.lat,p.lon);i?c.lineTo(x,y):c.moveTo(x,y);}c.strokeStyle=color;c.lineWidth=2.4;c.stroke();c.setLineDash([]);};
 series(track,"#80eced",false);if($("forecast").checked&&forecast.length)series(forecast,"#ffb873",true);
 for(const p of track){const [x,y]=pos(p.lat,p.lon);c.beginPath();c.arc(x,y,p===last?5:3,0,Math.PI*2);c.fillStyle="#a5fcf1";c.fill();}
 c.font="700 12px system-ui";c.fillStyle="#e8fafa";c.fillText("MILTON · OCT 2024",12,20);
 c.font="10px system-ui";c.fillStyle="#90e5e8";c.fillText("Cian: trayectoria revisada (NHC)",12,204);
 if($("forecast").checked){c.fillStyle="#ffc48c";c.fillText("Naranja: pronóstico emitido el 8 de octubre",12,219);}
 const meta=$("storm-meta");child(meta,mk("span",last?D.fmt(Date.parse(last.time),"UTC")+" UTC · "+last.kt+" kt de viento máximo sostenido · ":""),external("Informe del NHC",D.urls.stormReport));
 if($("forecast").checked)meta.append(" · ",external("Pronóstico original",D.urls.stormForecast));
 const n=cache.activeStorms?.length;$("storm-text").textContent="Archivo: Milton, octubre de 2024. El trazo continuo es la reconstrucción posterior; la línea discontinua es un pronóstico emitido entonces."+(Number.isInteger(n)?" NHC lista "+n+" tormentas activas en su área de cobertura en la última consulta.":"");
}
$("storm-range").max=D.observed.length-1;$("storm-range").value=D.observed.length-1;
$("storm-range").addEventListener("input",drawStorm);$("forecast").addEventListener("change",drawStorm);
$("storm-play").addEventListener("click",()=>{
 if(stormTimer){clearInterval(stormTimer);stormTimer=null;$("storm-play").textContent="Reproducir rastro";return;}
 if(reduce.matches){$("storm-range").value=D.observed.length-1;drawStorm();return;}
 let i=0;$("storm-range").value=i;drawStorm();$("storm-play").textContent="Pausar rastro";
 stormTimer=setInterval(()=>{i++;$("storm-range").value=i;drawStorm();if(i===D.observed.length-1){clearInterval(stormTimer);stormTimer=null;$("storm-play").textContent="Reproducir rastro";}},540);
});
function cielo(){
 cabin.sync();
 const ul=$("passes"),now=Date.now(),pos=D.orbit(cache.tle,now);
 const ep=cache.tle?ftime(cache.tle.t):null;
 $("iss-now").textContent=pos?"Posición estimada · "+Math.round(pos.height)+" km de altitud. Elementos del "+ep+".":ep?"Hay elementos del "+ep+", pero la predicción actual no es suficientemente fiable.":"Sin elementos orbitales vigentes; no se calcula un paso ficticio.";
 if(window.satellite&&cache.tle&&(!orbitDisplayed||orbitDisplayed.epoch!==cache.tle.t||now-orbitDisplayed.time>30*60e3))orbitDisplayed={epoch:cache.tle.t,time:now,result:D.passes(cache.tle,now)};
 const pass=orbitDisplayed?.result??[];
 child(ul,...(pass.length?pass.map(p=>mk("li",ftime(p.time)+" · elevación máxima "+Math.round(p.peak)+"°")):[mk("li",window.satellite&&cache.tle?"No aparecen pasos visibles con los criterios usados en las próximas 42 h.":"Consulta los pasos que estima NASA para tu localidad.","fine")]));
 if(!pass.length){const li=mk("li");li.append(external("NASA · Spot the Station","https://spotthestation.nasa.gov/sightings/"));ul.append(li);}
 const valid=Number.isFinite(cache.auroraAt)&&Math.abs(now-cache.auroraAt)<2*H;
 const actual=cache.aurora?.filter(([x,y])=>x>=1&&x<=3&&y>=40&&y<=44)??[];
 const n=actual.length?Math.max(...actual.map(p=>p[2])):null;
 $("aurora-state").textContent=valid?"Pronóstico para "+ftime(cache.auroraAt)+" · observado a las "+ftime(cache.auroraObserved)+".":cache.aurora?"Última copia: "+ftime(cache.auroraAt)+". No se usa para inferir la visibilidad actual.":"Pronóstico no disponible. No se puede estimar qué se verá.";
 const q=D.cloudAt(cache.clouds?.[0],valid?cache.auroraAt:now);
 const twilight=Number.isFinite(cache.auroraAt)?D.altitude(D.VAC,D.sun(cache.auroraAt)):null;
 child($("aurora-kpi"), keyValue("Señal del modelo cerca de Vacarisses",valid&&n!=null?n+" / 100 · no es probabilidad visual":"Sin estimación actual"),keyValue("Cielo en Vacarisses",q?q.value+"% de nubes a las "+D.fmt(q.time):"Sin dato de nubosidad"),keyValue("Oscuridad para esa hora",valid&&twilight!=null?(twilight<-12?"Noche":twilight<-6?"Crepúsculo":"Todavía hay luz"):"Sin ventana confirmada"));
}
$("show-orbit").addEventListener("click",()=>{set.add("orbit");layersChanged();const p=D.orbit(cache.tle,Date.now());if(p)flight(a,p.lat,p.lon,.94);else toast("No hay una posición orbital verificada para ahora.");$("globo").scrollIntoView();});
$("aurora-pole").addEventListener("click",()=>{cache.showAurora=true;setTime(Date.now(),true);flight(a,68,-7,1.08);$("globo").scrollIntoView();if(!cache.aurora||Math.abs(Date.now()-cache.auroraAt)>=2*H)toast("Última copia fuera de su ventana; no se pinta como pronóstico actual.");});
function snapshot(){
 return {a:[+a.lat.toFixed(2),+a.lon.toFixed(2),+a.zoom.toFixed(2)],b:[+b.lat.toFixed(2),+b.lon.toFixed(2),+b.zoom.toFixed(2)],l:[...set],t:Math.round(state.time/60000)*60000,s:state.split,e:state.selected?.id??""};
}
function applySaved(p){
 if(!p||!Array.isArray(p.a)||p.a.length!==3||!p.a.every(Number.isFinite)||!Array.isArray(p.l))return false;
 a.lat=Math.max(-85,Math.min(85,p.a[0]));a.lon=D.wrap(p.a[1]);a.zoom=Math.max(.68,Math.min(2.1,p.a[2]));
 if(Array.isArray(p.b)&&p.b.length===3&&p.b.every(Number.isFinite)){b.lat=Math.max(-85,Math.min(85,p.b[0]));b.lon=D.wrap(p.b[1]);b.zoom=Math.max(.68,Math.min(2.1,p.b[2]));}
 set.clear();if(p.l.includes("relief"))void G.loadRelief().then(ok=>{if(ok)askDraw();else{set.delete("relief");layersChanged();}});for(const l of p.l)if(["quake","fire","sun","relief","cloud","orbit"].includes(l))set.add(l);
 const t=Number(p.t);state.time=Number.isFinite(t)&&t>Date.UTC(2000,0,1)&&t<=Date.now()+10*60000?t:Date.now();state.live=false;
 state.selected=all().find(e=>e.id===p.e)??null;updateSplit(Boolean(p.s));layersChanged();return true;
}
let saved=read("views",[]);if(!Array.isArray(saved))saved=[];
function savedList(){
 child($("saved-views"),...saved.map(({name,data},i)=>{const li=mk("li"),open=mk("button",name),del=mk("button","Quitar");del.setAttribute("aria-label","Quitar "+name);
  open.addEventListener("click",()=>{if(applySaved(data)){$("globo").scrollIntoView();toast("Vista recuperada: "+name);}});
  del.addEventListener("click",()=>{saved.splice(i,1);write("views",saved);savedList();});li.append(open," ",del);return li;}));
}
$("save-view").addEventListener("click",()=>{const name=$("view-name").value.trim()||"Vista "+(saved.length+1);saved=[{name,data:snapshot()},...saved].slice(0,12);const persist=write("views",saved);savedList();toast(persist?"Vista guardada en este navegador.":"Guardada para esta sesión: el navegador no permite guardarla de forma permanente.");});
function directLink(){
 const u=new URL(location.href);u.searchParams.set("v",JSON.stringify(snapshot()));u.hash="globo";return u.href;
}
async function share(detail=false){
 const u=directLink();
 try{await navigator.clipboard.writeText(u);if(detail)$("detail-feedback").textContent="Enlace copiado.";else toast("Enlace copiado con fecha, capas y encuadre.");}
 catch{const out=$(detail?"detail-url":"share-value");out.hidden=false;out.value=u;out.focus();out.select();}
}
$("share-view").addEventListener("click",()=>void share());$("detail-share").addEventListener("click",()=>void share(true));
function reportPng(){
 const file=document.createElement("canvas");file.width=1100;file.height=860;const c=file.getContext("2d");c.fillStyle="#061825";c.fillRect(0,0,file.width,file.height);
 c.font="700 43px system-ui";c.fillStyle="#86ecee";c.fillText("Planet Live · Observatorio",38,65);
 c.font="20px system-ui";c.fillStyle="#ceecf4";c.fillText(D.fmt(state.time,"UTC")+" UTC · mapa de contexto",38,104);
 const globe=$("earth");c.drawImage(globe,37,129,750,600);
 const e=state.selected, text=e?(Number.isFinite(e.mag)?"M "+e.mag+" · ":"")+e.title:"Vista del planeta";
 c.font="700 21px system-ui";const lineWidth=255;let row="",y=207;
 for(const word of text.split(" ")){if(c.measureText(row+word).width>lineWidth&&row){c.fillText(row,820,y);row="";y+=27}row+=word+" ";}
 c.fillText(row,820,y);y+=36;c.font="16px system-ui";c.fillStyle="#b6cedb";
 if(e){c.fillText("Fuente: "+e.source,820,y);c.fillText(D.fmt(e.time,"UTC")+" UTC",820,y+25);c.fillText(e.lat.toFixed(2)+", "+e.lon.toFixed(2),820,y+50);}
 c.fillText("Cartografía: Natural Earth · datos: USGS, NASA EONET y NOAA según las capas.",38,807);
 file.toBlob(blob=>{if(!blob){toast("No se pudo crear el PNG.");return}const uri=URL.createObjectURL(blob),link=mk("a");link.href=uri;link.download="Planet Live - Informe.png";document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(uri),30e3);});
}
$("export-view").addEventListener("click",reportPng);$("detail-report").addEventListener("click",reportPng);
let watch=read("watch",null),seen=new Set(read("seen",[])),notices=[];
function showWatch(){
 $("watch-on").setAttribute("aria-pressed",String(Boolean(watch)));$("watch-on").textContent=watch?"Detener vigilancia":"Activar vigilancia";
 child($("watch-log"),...(notices.length?notices.map(e=>{const li=mk("li"),btn=mk("button",e.title);btn.addEventListener("click",()=>selectEvent(e));li.append(btn);return li;}):[mk("li",watch?"Vigilancia activa en esta pestaña. Sin coincidencias nuevas.":"Sin vigilancia activa.","fine")]));
}
function checkWatch(){
 if(!watch)return;
 for(const e of all().filter(e=>e.type===watch.type&&e.time>=watch.since&&D.distance(watch.coord,[e.lat,e.lon])<=watch.radius&&(e.type!=="quake"||e.mag>=watch.mag)).sort((a,b)=>a.time-b.time)){
  if(seen.has(e.id))continue;seen.add(e.id);notices=[e,...notices].slice(0,9);toast("Vigilancia local · "+e.title);
 }
 write("seen",[...seen].slice(-150));showWatch();
}
$("watch-on").addEventListener("click",()=>{if(watch){watch=null;notices=[];}else{
 const center=$("watch-region").value==="center";watch={coord:center?[a.lat,a.lon]:D.VAC,type:$("watch-type").value,radius:Math.min(2000,Math.max(25,Number($("watch-radius").value)||500)),mag:Math.min(9,Math.max(0,Number($("watch-mag").value)||0)),since:Date.now()};
 }write("watch",watch);showWatch();if(watch)void refresh();});
if(watch){$("watch-radius").value=watch.radius;$("watch-type").value=watch.type;$("watch-mag").value=watch.mag;}
savedList();showWatch();setPhotos();
D.fetchValue("assets/storm-coast.json").then(x=>{coast=x;drawStorm()}).catch(drawStorm);
D.fetchValue("assets/storm-forecast.json").then(x=>{forecast=x;drawStorm()}).catch(()=>{$("forecast").disabled=true;drawStorm()});
const bootShared=mountExperiences({
 D,G,reduce,read,write,
 flightTo:(lat,lon,zoom,time)=>{endTour();stopPlay();setTime(time);state.selected=null;updateSplit(false);flight(a,lat,lon,zoom);},
 saveFrame:snapshot,restoreFrame:v=>{endTour();stopPlay();cancelFlight(a);cancelFlight(b);return applySaved(v);},
 liveQuake:()=>({feed:feeds.quake,event:quakes.find(e=>e.mag!=null),status:phase("quake")}),
 focusGlobe:(focus=true)=>{$("globo").scrollIntoView({block:"start"});if(focus)$("earth").focus({preventScroll:true});}
});
seismo=mountSeismo({D,G,reduce,quakes:()=>quakes,feed:()=>({time:feeds.quake?.time,status:phase("quake")})});
const params=new URLSearchParams(location.search);
Promise.all([G.ready.catch(()=>null),loadSnapshot()]).then(()=>{
 try{const p=JSON.parse(params.get("v")||"null");if(p&&applySaved(p)&&p.e&&!state.selected)toast("El evento original ya no está en el catálogo; se conserva su encuadre aproximado.");}catch{}
 bootShared();draw();void refresh();
});

window.addEventListener("satellite-ready",()=>{delete orbitMemo.key;cielo();askDraw()});
setInterval(()=>{if(document.visibilityState==="visible"){if(state.live)setTime(Date.now(),true);void refresh();}},8*60e3);
})();
