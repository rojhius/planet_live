"use strict";
(()=>{
const $=id=>document.getElementById(id), G=GlobeView, D=LiveSources, rad=Math.PI/180, reduce=matchMedia("(prefers-reduced-motion: reduce)");
const rounds=[
 {name:"Delta del Lena · Siberia, Rusia",lat:72.21,lon:126.15,alt:"Vista satelital de canales ramificados que desembocan en el agua",date:"27 de julio de 2000",sensor:"Landsat 7 · falso color",credit:"NASA Earth Observatory / USGS EROS",source:"https://science.nasa.gov/earth/earth-observatory/lena-river-delta-2704/",detail:"Los brazos del Lena se abren al llegar al mar de Láptev. Los colores de esta imagen destacan detalles usando bandas que el ojo humano no puede ver."},
 {name:"Monte Taranaki · Nueva Zelanda",lat:-39.30,lon:174.07,alt:"Vista satelital de una cima blanca rodeada por un anillo de bosque y campos verdes",date:"Junio de 2023",sensor:"Landsat 8 · OLI",credit:"NASA Earth Observatory / datos Landsat de USGS",source:"https://science.nasa.gov/earth/earth-observatory/mount-taranakis-ring-of-forest-153342/",detail:"El círculo oscuro alrededor del volcán es bosque protegido. Al otro lado de ese límite se distinguen los campos."},
 {name:"Sermeq Kujalleq (Jakobshavn) · Groenlandia",lat:69.18,lon:-49.80,alt:"Vista satelital de una lengua de hielo rodeada de roca oscura y agua",date:"4 de septiembre de 2022",sensor:"Landsat 8 · OLI",credit:"NASA / USGS",source:"https://science.nasa.gov/photojournal/retreat-of-greenlands-jakobshavn-isbrae-glacier/",detail:"La lengua de hielo llega al fiordo de Ilulissat, en la costa occidental de Groenlandia. El glaciar también se conoce como Jakobshavn Isbræ."}
];
const canvas=$("geo-earth"),ctx=canvas.getContext("2d"),layers=new Set(),base={lat:17,lon:8,zoom:.95};
const camera={...base};let idx=0,guess=null,revealed=false,path=[],traces=0,frame=0,motion=0,visible=false;
let entries=[];
const integer=new Intl.NumberFormat("es-ES");
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi));
const distance=(a,b)=>{
 const dlat=(b[0]-a[0])*rad,dlon=D.wrap(b[1]-a[1])*rad;
 const h=Math.sin(dlat/2)**2+Math.cos(a[0]*rad)*Math.cos(b[0]*rad)*Math.sin(dlon/2)**2;
 return 6371*2*Math.asin(Math.sqrt(clamp(h,0,1)));
};
const coords=(lat,lon)=>integer.format(Math.round(Math.abs(lat)))+"° "+(lat<0?"S":"N")+" · "+integer.format(Math.round(Math.abs(lon)))+"° "+(lon<0?"O":"E");
const unit=([lat,lon])=>[Math.cos(lat*rad)*Math.cos(lon*rad),Math.cos(lat*rad)*Math.sin(lon*rad),Math.sin(lat*rad)];
const dot=(a,b)=>a.reduce((x,v,i)=>x+v*b[i],0),norm=a=>Math.hypot(...a);
const geographic=([x,y,z])=>[Math.atan2(z,Math.hypot(x,y))/rad,Math.atan2(y,x)/rad];
function route(a,b){
 const u=unit(a),v=unit(b),cos=clamp(dot(u,v),-1,1),angle=Math.acos(cos);
 if(angle<1e-8)return [a,b];
 let tangent=v.map((x,i)=>x-cos*u[i]), tnorm=norm(tangent);
 if(tnorm<1e-8){const ref=Math.abs(u[2])<.9?[0,0,1]:[1,0,0];tangent=ref.map((x,i)=>x-dot(ref,u)*u[i]);tnorm=norm(tangent);}
 const k=tangent.map(x=>x/tnorm);
 return Array.from({length:97},(_,i)=>i===96?b:geographic(u.map((x,j)=>x*Math.cos(angle*i/96)+k[j]*Math.sin(angle*i/96))));
}
function projectInverse(x,y){
 const g=G.geometry(canvas,camera,layers),east=(x-g.cx)/g.r,north=(g.cy-y)/g.r,r2=east*east+north*north;
 if(r2>1)return null;
 const z=Math.sqrt(1-r2), c=camera.lat*rad;
 return [Math.asin(clamp(z*Math.sin(c)+north*Math.cos(c),-1,1))/rad,D.wrap(camera.lon+Math.atan2(east,z*Math.cos(c)-north*Math.sin(c))/rad)];
}
function draw(){
 if(!visible)return;
 const g=G.geometry(canvas,camera,layers);
 G.draw(canvas,camera,Date.UTC(2026,0,1),layers,[],{hideHome:true});
 if(path.length>1){
  ctx.strokeStyle="#ffe19c";ctx.lineWidth=2.4;ctx.lineCap="round";ctx.lineJoin="round";ctx.shadowColor="#e9a43c";ctx.shadowBlur=6;ctx.beginPath();
  let pen=false;
  for(let i=0;i<Math.max(1,Math.ceil(path.length*traces));i++){
   const p=G.project(...path[i],camera,g);
   if(p.z<0){pen=false;continue;}
   if(pen)ctx.lineTo(p.x,p.y);else ctx.moveTo(p.x,p.y);pen=true;
  }
  ctx.stroke();ctx.shadowBlur=0;
 }
 function marker(point,label,color,shape){
  if(!point)return;
  const {x,y,z}=G.project(...point,camera,g);
  if(z<-.001||x<4||x>canvas.width-4||y<4||y>canvas.height-4)return;
  ctx.fillStyle="#071723";ctx.strokeStyle=color;ctx.lineWidth=2.4;ctx.beginPath();
  if(shape==="diamond"){ctx.moveTo(x,y-7);ctx.lineTo(x+7,y);ctx.lineTo(x,y+7);ctx.lineTo(x-7,y);ctx.closePath();}
  else ctx.arc(x,y,6,0,Math.PI*2);
  ctx.fill();ctx.stroke();ctx.fillStyle=color;ctx.font="600 15px system-ui";ctx.textBaseline="middle";
  const right=x+14+ctx.measureText(label).width+11,tx=right<=canvas.width-8?x+14:x-14-ctx.measureText(label).width;
  ctx.lineWidth=4;ctx.strokeStyle="#061322";ctx.strokeText(label,tx,y);ctx.fillText(label,tx,y);
 }
 if(!revealed){
  ctx.strokeStyle="#dfedf49a";ctx.lineWidth=1;ctx.beginPath();
  ctx.moveTo(g.cx-11,g.cy);ctx.lineTo(g.cx-4,g.cy);ctx.moveTo(g.cx+4,g.cy);ctx.lineTo(g.cx+11,g.cy);
  ctx.moveTo(g.cx,g.cy-11);ctx.lineTo(g.cx,g.cy-4);ctx.moveTo(g.cx,g.cy+4);ctx.lineTo(g.cx,g.cy+11);ctx.stroke();
 }
 marker(guess,"Tu marca","#87f4ef","diamond");
 if(revealed){const r=rounds[idx];marker([r.lat,r.lon],"Lugar real","#ffe19c");}
}
function paint(){
 if(frame)return;frame=requestAnimationFrame(()=>{frame=0;draw();});
}
function flight(lat,lon,zoom,drawTrace=false){
 const id=++motion,start={...camera},t0=performance.now(),len=reduce.matches?0:1120;
 const from=[start.lat,start.lon],to=[lat,lon], flightPath=route(from,to);
 function tick(now){
  if(id!==motion)return;
  const p=len?Math.min(1,(now-t0)/len):1,s=p*p*(3-2*p),select=Math.round(s*(flightPath.length-1));
  [camera.lat,camera.lon]=flightPath[select];camera.zoom=start.zoom+(zoom-start.zoom)*s;
  if(drawTrace)traces=Math.min(1,s*1.35);
  paint();if(p<1)requestAnimationFrame(tick);
 }
 if(len)requestAnimationFrame(tick);else tick(t0);
}
function cancelFlight(){motion++;if(revealed)traces=1;}
function mark(p){
 if(revealed)return;
 if(!p){$("geo-status").textContent=guess?"La marca sigue en "+coords(...guess)+". Toca dentro del globo para cambiarla.":"Toca dentro del globo para marcar un punto.";return;}
 guess=p;$("geo-status").textContent="Tu marca: "+coords(...p)+". Puedes moverla o revelar el lugar.";$("geo-reveal").disabled=false;paint();
}
function point(e){
 const r=canvas.getBoundingClientRect();return projectInverse((e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height);
}
bindGlobeGesture(canvas,{
 dragClass:"is-dragging",start:cancelFlight,
 move:(dx,dy)=>{
  const scale=canvas.width/canvas.getBoundingClientRect().width*.35/camera.zoom;
  camera.lon=D.wrap(camera.lon-dx*scale);camera.lat=clamp(camera.lat+dy*scale,-88,88);paint();
 },
 tap:e=>{if(!revealed)mark(point(e));}
});
function zoom(d){cancelFlight();camera.zoom=clamp(camera.zoom+d,.7,1.56);paint();}
canvas.addEventListener("keydown",e=>{
 const k=e.key;if(!["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Enter"," ","+","=","-"].includes(k))return;e.preventDefault();
 if(k==="Enter"||k===" "){mark([camera.lat,camera.lon]);return;}
 if(k==="+"||k==="="||k==="-"){zoom(k==="-"?-.16:.16);return;}
 cancelFlight();const n=e.shiftKey?2:12;camera.lon=D.wrap(camera.lon+(k==="ArrowLeft"?-n:k==="ArrowRight"?n:0));camera.lat=clamp(camera.lat+(k==="ArrowUp"?n:k==="ArrowDown"?-n:0),-88,88);paint();
});
$("geo-mark").onclick=()=>mark([camera.lat,camera.lon]);
$("geo-plus").onclick=()=>zoom(.16);$("geo-minus").onclick=()=>zoom(-.16);
for(const [id,x,y] of [["geo-north",0,18],["geo-south",0,-18],["geo-west",-18,0],["geo-east",18,0]])$(id).onclick=()=>{cancelFlight();camera.lat=clamp(camera.lat+y,-88,88);camera.lon=D.wrap(camera.lon+x);paint();};
$("geo-reset-view").onclick=()=>{const r=rounds[idx];if(revealed)flight(r.lat,r.lon,1.13);else flight(base.lat,base.lon,base.zoom);};
function reveal(skip=false){
 if(revealed||(!guess&&!skip))return;
 const r=rounds[idx],target=[r.lat,r.lon],selected=skip?null:guess; if(skip)guess=null;
 revealed=true;path=selected?route(selected,target):[];traces=0;
 const km=selected?distance(selected,target):null;entries[idx]=km;
 $("geo-step").textContent="Paisaje "+(idx+1)+" de "+rounds.length+" · Revelado";
 $("geo-place").textContent=r.name;
 $("geo-distance").textContent=km==null?"Lugar revelado sin marcar una respuesta.":km<1?"Has quedado a menos de 1 km del punto de referencia.":"Has quedado a "+integer.format(Math.round(km))+" km del punto de referencia.";
 $("geo-detail").textContent=r.detail;
 $("geo-credit").textContent=r.date+" · "+r.sensor+" · "+r.credit;
 $("geo-source").href=r.source;
 $("geo-caption").textContent=r.name+" · "+r.date;
 $("geo-status").textContent=km==null?"Lugar revelado.":"Marca turquesa: tu respuesta. Círculo dorado: lugar real.";
 $("geo-result").hidden=false;
 $("geo-reveal").hidden=$("geo-skip").hidden=true;$("geo-mark").disabled=true;
 $("geo-route").hidden=!selected;$("geo-next").hidden=false;$("geo-next").textContent=idx===rounds.length-1?"Ver resultado final":"Siguiente paisaje";
 if(selected){flight(r.lat,r.lon,1.10,true);}else flight(r.lat,r.lon,1.10);
 $("geo-next").focus({preventScroll:true});
}
$("geo-reveal").onclick=()=>reveal();$("geo-skip").onclick=()=>reveal(true);
$("geo-route").onclick=()=>{if(path.length){const middle=path[Math.floor(path.length/2)];traces=1;flight(...middle,.9);}};
function round(i){
 idx=i;guess=null;revealed=false;path=[];traces=0;cancelFlight();Object.assign(camera,base);
 const r=rounds[idx];$("geo-image").src="assets/reto-"+(idx+1)+".webp";$("geo-image").alt=r.alt;
 $("geo-step").textContent="Paisaje "+(idx+1)+" de "+rounds.length;
 $("geo-caption").textContent="Imagen de satélite · El lugar y la fuente se revelan después";
 $("geo-status").textContent="Aún no has marcado ningún punto.";
 $("geo-result").hidden=$("geo-summary").hidden=$("geo-next").hidden=$("geo-route").hidden=true;
 $("geo-reveal").hidden=$("geo-skip").hidden=false;$("geo-reveal").disabled=true;$("geo-mark").disabled=false;
 paint();
}
function summary(){
 const list=$("geo-results");list.replaceChildren(...rounds.map((r,i)=>{
  const row=document.createElement("li"),km=entries[i];row.textContent=r.name+" · "+(km==null?"sin respuesta":km<1?"menos de 1 km":integer.format(Math.round(km))+" km");return row;
 }));
 const n=entries.filter(x=>x!=null);
 $("geo-score").textContent=n.length?"Has marcado "+n.length+" de "+rounds.length+" paisajes. Distancia media: "+integer.format(Math.round(n.reduce((a,b)=>a+b,0)/n.length))+" km.":"Has revelado los tres paisajes sin marcar una respuesta. Si quieres medir la distancia, vuelve a jugar.";
 const ending=$("geo-summary");ending.hidden=false;ending.focus();
}
$("geo-next").onclick=()=>{if(idx===rounds.length-1){summary();return;}round(idx+1);$("geo-title").focus();};
$("geo-restart").onclick=()=>{entries=[];round(0);$("geo-title").focus();};
 const io=new IntersectionObserver(x=>{visible=x[0].isIntersecting;if(visible)paint();},{rootMargin:"150px"});
 io.observe(canvas);G.ready.then(paint).catch(()=>{});
})();
