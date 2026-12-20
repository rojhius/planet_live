"use strict";
window.mountExperiences = ({D,G,reduce,flightTo,saveFrame,restoreFrame,liveQuake,focusGlobe,read,write}) => {
 const $=id=>document.getElementById(id);
 const node=(tag,value)=>Object.assign(document.createElement(tag),{textContent:value});
 const fmt=new Intl.DateTimeFormat("es-ES",{dateStyle:"medium",timeStyle:"short",timeZone:"UTC"});
 const date=t=>fmt.format(t)+" UTC";
 const chapters=[
  {year:2000,caption:"6 de julio de 2000 · Landsat 7", title:"La orilla de partida",text:"Sigue el contorno oscuro del agua y sus brazos. Esta será tu referencia para leer el cambio en las tomas posteriores.",time:Date.UTC(2000,6,6,18),zoom:1.04},
  {year:2021,caption:"8 de julio de 2021 · Landsat 8 · Vista de detalle",title:"La marca que dejó el agua",text:"Busca la franja clara junto a la orilla. Son depósitos minerales que quedaron expuestos donde antes había agua. Esta toma muestra otra escala.",time:Date.UTC(2021,6,8,18),zoom:1.24},
  {year:2022,caption:"3 de julio de 2022 · Landsat 8",title:"Veintidós años, una orilla distinta",text:"Desliza la línea para comparar 2000 y 2022. Fíjate en cómo se estrechan los brazos del embalse. Las imágenes son de archivo; no indican el nivel del agua hoy.",time:Date.UTC(2022,6,3,18),zoom:1.4}
 ];
 let chapter=0, locatorSerial=0;
 const mead=[36.13,-114.38],locatorView={lat:27,lon:-18,zoom:.88},locatorLayers=new Set();
 function locate(c){
  const serial=++locatorSerial,begin={...locatorView},stamp=performance.now();
  function frame(now){
   if(serial!==locatorSerial)return;
   const p=reduce.matches?1:Math.min((now-stamp)/730,1),t=p*p*(3-2*p);
   Object.assign(locatorView,{lat:begin.lat+(mead[0]-begin.lat)*t,lon:D.wrap(begin.lon+D.wrap(mead[1]-begin.lon)*t),zoom:begin.zoom+(c.zoom*.9-begin.zoom)*t});
   const canvas=$("expedition-earth");G.draw(canvas,locatorView,c.time,locatorLayers,[]);
   const pt=G.project(...mead,locatorView,G.geometry(canvas,locatorView,locatorLayers));
   if(pt.z>.08){const ctx=canvas.getContext("2d");ctx.strokeStyle="#fff";ctx.lineWidth=1;ctx.beginPath();ctx.arc(pt.x,pt.y,5,0,2*Math.PI);ctx.stroke();ctx.fillStyle="#a7f2ef";ctx.beginPath();ctx.arc(pt.x,pt.y,2.1,0,2*Math.PI);ctx.fill();}
   if(p<1)requestAnimationFrame(frame);
  }
  G.ready.then(()=>requestAnimationFrame(frame)).catch(()=>{});
 }
 $("expedition-show").onclick=()=>focusGlobe();
 const chapterButtons=chapters.map((c,i)=>{
  const b=node("button",String(c.year));b.type="button";b.onclick=()=>expedition(i,true);$("expedition-dates").append(b);return b;
 });
 function wipe(){
  const v=Number($("expedition-range").value);$("expedition-after").style.clipPath="inset(0 0 0 "+v+"%)";$("expedition-line").style.left=v+"%";
  $("expedition-line").style.height=$("expedition-before").getBoundingClientRect().height+"px";
  $("expedition-range").setAttribute("aria-valuetext",v+"% de la toma de 2000");
 }
 function expedition(i,globe=false){
  chapter=i;const c=chapters[i];const show=i===2;
  $("expedition-controls").hidden=false;$("expedition-start").hidden=true;
  $("expedition-chapter").textContent=c.title;$("expedition-text").textContent=c.text;
  const before=$("expedition-before");const year=show?2000:c.year;before.src="assets/mead-"+year+".webp";
  before.alt="Vista satelital del lago Mead, julio de "+year;
  const after=$("expedition-after");if(show){after.src="assets/mead-2022.webp";after.alt="Vista satelital del lago Mead, julio de 2022";}
  after.hidden=$("expedition-line").hidden=$("expedition-scrubber").hidden=!show;
  $("expedition-caption").textContent=show?"2000 · Landsat 7 / "+c.caption:c.caption;
  $("expedition-prev").disabled=i===0;$("expedition-next").disabled=show;
  chapterButtons.forEach((b,n)=>n===i?b.setAttribute("aria-current","step"):b.removeAttribute("aria-current"));
  if(show){$("expedition-range").value=50;wipe();}
  if(globe){$("expedition-locator").hidden=false;locate(c);flightTo(...mead,c.zoom,c.time);}
 }
 $("expedition-start").onclick=()=>{expedition(0,true);chapterButtons[0].focus({preventScroll:true});};
 $("expedition-prev").onclick=()=>{expedition(chapter-1,true);if(chapter===0)chapterButtons[0].focus({preventScroll:true});};
 $("expedition-next").onclick=()=>{expedition(chapter+1,true);if(chapter===2)chapterButtons[2].focus({preventScroll:true});};
 $("expedition-range").oninput=wipe;$("expedition-before").onload=()=>{if(chapter===2)wipe();};
 window.addEventListener("resize",()=>{if(chapter===2)wipe();});
 const tv=$("tv"),screen=$("tv-earth"),tvView={lat:21,lon:-8,zoom:.97}, tvLayer=new Set(["sun"]);
 let tvTimer=0,tvPaused=false,tvAdvanced=false,lastPaint=0,lastText="",fullscreenOwned=false;
 function tvCopy(t){
  const data=liveQuake();
  $("tv-clock").dateTime=new Date(t).toISOString();
  $("tv-clock").textContent=new Date(t).toISOString().slice(11,19)+" UTC";
  const {feed,event,status}=data;
  const title=event?"M "+Number(event.mag).toFixed(1)+" · "+event.title+" · "+date(event.time):"Sin sismo disponible para mostrar";
  const line=feed?.time?title+" | USGS · "+status+" · Catálogo: "+date(feed.time):"Datos sísmicos no disponibles · USGS";
  if(line!==lastText){lastText=line;$("tv-event").textContent=line;}
 }
 function tvFit(){
  const {width,height}=screen.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,1.5);
  screen.width=Math.max(2,Math.floor(width*d));screen.height=Math.max(2,Math.floor(height*d));lastPaint=0;
 }
 function tvTick(){
  if(!tv.open||document.hidden)return;
  const now=Date.now();tvCopy(now);
  if(!tvPaused&&!reduce.matches){tvView.lon=D.wrap(tvView.lon+(tvAdvanced ? .56 : .04));tvAdvanced=true;}
  if(lastPaint===0||(!tvPaused&&!reduce.matches)||now-lastPaint>2500){G.draw(screen,tvView,now,tvLayer,[]);lastPaint=now;}
 }
 function tvMotion(){ const locked=reduce.matches;$("tv-rotate").disabled=locked;$("tv-rotate").textContent=locked?"Movimiento reducido":tvPaused?"Reanudar giro":"Pausar giro";$("tv-rotate").setAttribute("aria-pressed",String(tvPaused||locked));}
 $("tv-open").onclick=()=>{tv.showModal();tvFit();tvMotion();tvTick();tvTimer=setInterval(tvTick,250);G.ready.then(()=>{lastPaint=0;tvTick();}).catch(()=>{});};
 $("tv-rotate").onclick=()=>{tvPaused=!tvPaused;tvMotion();};
 $("tv-close").onclick=()=>tv.close();
 $("tv-full").hidden=!(document.fullscreenEnabled&&tv.requestFullscreen);
 $("tv-full").onclick=async()=>{try{if(document.fullscreenElement===tv)await document.exitFullscreen();else{await tv.requestFullscreen();fullscreenOwned=true;}}catch{$("tv-full").hidden=true;$("tv-close").focus();}};
 document.addEventListener("fullscreenchange",()=>{if(tv.open){$("tv-full").textContent=document.fullscreenElement===tv?"Salir de pantalla completa":"Pantalla completa";tvFit();tvTick();}});
 tv.addEventListener("close",()=>{clearInterval(tvTimer);if(fullscreenOwned&&document.fullscreenElement===tv)void document.exitFullscreen().catch(()=>{});fullscreenOwned=false;$("tv-open").focus({preventScroll:true});});
 window.addEventListener("resize",()=>{if(tv.open){tvFit();tvTick();}});reduce.addEventListener("change",()=>{tvMotion();if(tv.open){lastPaint=0;tvTick();}});

 const CAP=6, keys=new Set(["quake","fire","sun","relief","cloud","orbit"]);
 const chaptersList=$("notebook-list");
 function validPose(p){return Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)&&Math.abs(p[0])<=90&&Math.abs(p[1])<=180&&p[2]>=.65&&p[2]<=2.2}
 function sanitize(x){
  if(!Array.isArray(x))return [];
  return x.slice(0,CAP).filter(p=>p&&typeof p.name==="string"&&p.name.trim()&&p.view&&validPose(p.view.a)&&Number.isFinite(p.view.t)&&p.view.t>=Date.UTC(2000,0,1)&&p.view.t<=Date.now()+600000&&Array.isArray(p.view.l)).map(p=>({
   name:p.name.trim().slice(0,40),note:typeof p.note==="string"?p.note.slice(0,160):"",
   view:{a:p.view.a,b:validPose(p.view.b)?p.view.b:p.view.a,t:p.view.t,l:p.view.l.filter(l=>keys.has(l)).slice(0,6),s:p.view.s===true,e:typeof p.view.e==="string"?p.view.e.slice(0,100):""}
  }));
 }
 let list=sanitize(read("routes",[])),tour=[],routeIndex=0,returnFocus=null;
 const message=t=>$("notebook-message").textContent=t;
 function persist(){const ok=write("routes",list);render();return ok;}
 function render(){
  chaptersList.replaceChildren(...list.map(({name,note,view},i)=>{
   const row=document.createElement("li"),info=document.createElement("div"),actions=document.createElement("div");
   actions.className="group";info.append(node("strong",(i+1)+". "+name),node("p",date(view.t)));
   if(note)info.append(node("p",note));
   const link=node("button","Ver en globo"),up=node("button","Subir"),down=node("button","Bajar"),del=node("button","Quitar");
   for(const b of [link,up,down,del]){b.type="button";b.setAttribute("aria-label",b.textContent+" · "+name);}
   up.disabled=i===0;down.disabled=i===list.length-1;
   link.onclick=()=>{restoreFrame(view);focusGlobe();};
   const move=(j,chain)=>{[list[i],list[j]]=[list[j],list[i]];const ok=persist();message(ok?"Orden actualizado.":"Orden actualizado solo para esta sesión.");const controls=chaptersList.children[j].querySelectorAll("button");(controls[chain].disabled?controls[0]:controls[chain]).focus({preventScroll:true});};
   up.onclick=()=>move(i-1,1);down.onclick=()=>move(i+1,2);
   del.onclick=()=>{list.splice(i,1);const ok=persist();message(ok?"Parada quitada.":"Parada quitada solo para esta sesión.");(chaptersList.children[Math.min(i,list.length-1)]?.querySelector("button")||$("notebook-name")).focus();};
   actions.append(link,up,down,del);row.append(info,actions);return row;
  }));
  $("notebook-add").disabled=list.length>=CAP;
  for(const id of ["notebook-preview","notebook-share"])$(id).disabled=list.length===0;
 }
 $("notebook-form").onsubmit=e=>{
  e.preventDefault();if(list.length>=CAP)return;
  const name=$("notebook-name").value.trim()||"Parada "+(list.length+1),note=$("notebook-note").value.trim();
  const next=sanitize([{name,note,view:saveFrame()}])[0];if(!next){message("La vista actual no se ha podido guardar.");return;}
  list.push(next);const ok=persist();e.target.reset();message((ok?"Parada guardada.":"Guardada para esta sesión.")+" "+list.length+" de "+CAP+" paradas.");
 };
 const panel=$("notebook-tour");
 function showStop(){
  const stop=tour[routeIndex];if(!stop)return;
  panel.hidden=false;$("notebook-tour-step").textContent="PARADA "+(routeIndex+1)+" DE "+tour.length+" · "+date(stop.view.t);
  $("notebook-tour-title").textContent=stop.name;$("notebook-tour-note").textContent=stop.note;
  $("notebook-tour-prev").disabled=routeIndex===0;$("notebook-tour-next").disabled=routeIndex===tour.length-1;
  restoreFrame(stop.view);focusGlobe(false);$("notebook-tour-title").focus({preventScroll:true});
 }
 function startRoute(v,trigger){tour=v.slice();routeIndex=0;returnFocus=trigger;showStop();}
 function endRoute(){panel.hidden=true;returnFocus?.focus();returnFocus=null;}
 $("notebook-preview").onclick=e=>startRoute(list,e.currentTarget);
 $("notebook-tour-prev").onclick=()=>{if(routeIndex>0){routeIndex--;showStop();}};
 $("notebook-tour-next").onclick=()=>{if(routeIndex<tour.length-1){routeIndex++;showStop();}};
 $("notebook-tour-close").onclick=endRoute;
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!panel.hidden&&!tv.open&&!$("detail").open)endRoute();});
 $("notebook-share").onclick=async()=>{
  const u=new URL(location.href);u.searchParams.delete("v");u.hash="ruta="+encodeURIComponent(JSON.stringify(list));
  const field=$("notebook-link-field"),input=$("notebook-link");
  field.hidden=false;input.value=u.href;
  try{await navigator.clipboard.writeText(u.href);message("Enlace copiado. Cualquiera con el enlace podrá leer las notas incluidas.");}
  catch{message("Copia este enlace. Cualquiera con el enlace podrá leer las notas incluidas.");input.focus();input.select();}
 };
 function bootShared(){
  if(!location.hash.startsWith("#ruta="))return;
  try{const raw=location.hash.slice(6);if(raw.length>22000)throw Error();const v=sanitize(JSON.parse(decodeURIComponent(raw)));if(!v.length)throw Error();startRoute(v,$("notebook-title"));}
  catch{message("El enlace del recorrido no se pudo abrir.");$("cuaderno").scrollIntoView();}
 }
 $("notebook-title").tabIndex=-1;
 render();
 return bootShared;
};
