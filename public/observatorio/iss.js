"use strict";
window.mountCabin=({D,G,reduce,elements})=>{
const $=id=>document.getElementById(id);
const dlg=$("iss-cabin"),cv=$("iss-view"),ctx=cv.getContext("2d",{alpha:false});
const buffer=document.createElement("canvas"),paint=buffer.getContext("2d");
const rads=Math.PI/180, earth=6371;
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const unit=(lat,lon)=>[Math.cos(lat*rads)*Math.cos(lon*rads),Math.cos(lat*rads)*Math.sin(lon*rads),Math.sin(lat*rads)];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>{const h=Math.hypot(...a)||1;return a.map(v=>v/h)};
const utc=t=>new Date(t).toISOString().slice(0,19).replace("T"," ")+" UTC";
const coord=(v,p,n)=>Math.abs(v).toFixed(1)+"° "+(v<0?n:p);
const stars=Array.from({length:190},(_,i)=>[((i*137.508+.7)%100)/100,((i*71.37+3)%100)/100,i%9===0?.73:.29]);
let atlas, frame, rays, mode="now", bound, data, duration, offset=0, active=false, tick=0, timer=0, intro=0, last=0, launchFocus, ro, lastRead=-1;
function size(){
 const rect=cv.getBoundingClientRect();if(!rect.width||!rect.height)return;
 const w=Math.min(1000,Math.round(rect.width)),h=Math.min(620,Math.round(rect.height));
 if(cv.width===w&&cv.height===h&&frame)return;
 cv.width=w;cv.height=h;
 const scale=Math.min(1,370/w,260/h), bw=Math.max(1,Math.round(w*scale)),bh=Math.max(1,Math.round(h*scale));
 buffer.width=bw;buffer.height=bh;frame=paint.createImageData(bw,bh);rays=new Float32Array(bw*bh*3);
 const f=.94;
 for(let y=0,k=0;y<bh;y++)for(let x=0;x<bw;x++){
  const a=(2*(x+.5)-bw)/bh*f,b=(bh-2*(y+.5))/bh*f,q=1/Math.hypot(a,b,1);
  rays[k++]=a*q;rays[k++]=b*q;rays[k++]=q;
 }
}
function drawScene(p,next,t,progress){
 size();if(!frame)return;
 const w=cv.width,h=cv.height;
 const sky=ctx.createLinearGradient(0,0,0,h);sky.addColorStop(0,"#02050d");sky.addColorStop(1,"#081324");ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
 for(const [x,y,a] of stars){ctx.fillStyle="rgba(178,219,244,"+a+")";ctx.fillRect(x*w,y*h,a>.5?1.6:1,a>.5?1.6:1);}
 if(!p||!atlas)return;
 const up=unit(p.lat,p.lon),future=unit(next?.lat??p.lat,next?.lon??p.lon+1), dif=dot(future,up);
 const ahead=norm(future.map((v,i)=>v-dif*up[i])), s=progress*progress*(3-2*progress);
 const altitude=p.height+(1-s)*14200, tilt=(3+s*39)*rads, co=Math.cos(tilt),si=Math.sin(tilt);
 const look=up.map((v,i)=>-co*v+si*ahead[i]),right=norm(cross(look,ahead)),vertical=norm(cross(right,look));
 const distance=earth+altitude,r=distance/earth, b2=r*r-1,rim2=r*r-(1.012)**2;
 const px=up[0]*r,py=up[1]*r,pz=up[2]*r, sun=unit(...D.sun(t));
 const [l0,l1,l2]=look,[v0,v1,v2]=vertical,[r0,r1,r2]=right,[sun0,sun1,sun2]=sun;
 const src=atlas.data,tw=atlas.w,th=atlas.h, out=frame.data;
 for(let i=0,o=0;i<rays.length;i+=3,o+=4){
  const u=rays[i],v=rays[i+1],f=rays[i+2];
  const d=r*(v*si-f*co),disc=d*d-b2;
  if(d>=0){out[o+3]=0;continue;}
  if(disc<=0){const haze=clamp((d*d-rim2)/(b2-rim2),0,1);out[o]=46;out[o+1]=148;out[o+2]=230;out[o+3]=haze*haze*200;continue;}
  const at=-d-Math.sqrt(disc), x=px+at*(u*r0+v*v0+f*l0),y=py+at*(u*r1+v*v1+f*l1),z=pz+at*(u*r2+v*v2+f*l2);
  const a=clamp(((Math.atan2(y,x)/(2*Math.PI)+.5)*tw)|0,0,tw-1),b=clamp(((.5-Math.asin(clamp(z,-1,1))/Math.PI)*th)|0,0,th-1),j=(a+b*tw)*4;
  const zSun=x*sun0+y*sun1+z*sun2, lit=clamp((zSun+.18)/.5,0,1), light=.27+.73*lit*lit*(3-2*lit), haze=Math.exp(-7*Math.sqrt(disc)), glow=(.36+.64*lit)*haze;
  out[o]=src[j]*light+42*glow;out[o+1]=src[j+1]*light+109*glow;out[o+2]=src[j+2]*light+171*glow+3;out[o+3]=255;
 }
 paint.putImageData(frame,0,0);ctx.imageSmoothingEnabled=true;ctx.drawImage(buffer,0,0,w,h);
}
function getTime(){return mode==="lap"?bound+offset:Date.now();}
function render(progress=1){
 const time=getTime(), p=D.orbit(data,time);
 drawScene(p,D.orbit(data,time+12000),time,progress);
 const sec=Math.floor(time/1000);
 if(!Number.isFinite(sec)||sec!==lastRead){
  $("iss-clock").textContent=Number.isFinite(time)?utc(time):"—";
  lastRead=sec;
  
  $("iss-position").textContent=p?coord(p.lat,"N","S")+" · "+coord(p.lon,"E","O"):"Sin posición estimable";
  $("iss-height").textContent=p?Math.round(p.height)+" km":"—";
  $("iss-height").previousElementSibling.textContent=p?.method==="SGP4"?"Altitud estimada":p?"Altitud aproximada":"Altitud";
 }
 if(mode==="lap"){const range=$("iss-scrub"), min=Math.floor(offset/60000),sec=Math.floor(offset/1000)%60;
  range.value=String(offset);range.setAttribute("aria-valuetext",min+" min "+sec+" s de órbita");
  $("iss-progress").textContent=min+":"+String(sec).padStart(2,"0")+" / "+Math.round(duration/60000)+" min reales";
 }
}
function controls(){
 const on=mode==="lap";
 $("iss-mode-now").setAttribute("aria-pressed",String(!on));$("iss-mode-lap").setAttribute("aria-pressed",String(on));
 $("iss-transport").hidden=!on;
 $("iss-play").textContent=active?"Pausar":offset>=duration?"Repetir órbita":"Reproducir";
}
function loop(ms){
 tick=0;if(!dlg.open||document.hidden)return;
 if(!intro)intro=ms;
 const elapsed=Math.max(0,ms-intro), length=reduce.matches?0:1160;
 if(active&&mode==="lap"&&last&&elapsed>=length)offset=Math.min(duration,offset+Math.min(ms-last,125)*duration/34000);
 if(offset>=duration&&active){active=false;controls();}
 const progress=length?Math.min(elapsed/length,1):1;
 render(progress); last=ms;
 if(active||elapsed<length||mode==="now")schedule();
}
function stopLoop(){cancelAnimationFrame(tick);clearTimeout(timer);tick=timer=0;}
function schedule(){
 if(tick||timer||!dlg.open||document.hidden)return;
 const animating=active||(!reduce.matches&&(!intro||performance.now()-intro<1160));
 const delay=Math.max(0,(animating?40:780)-(performance.now()-last));
 const run=()=>{timer=0;tick=requestAnimationFrame(loop);};
 if(delay>5)timer=setTimeout(run,delay);else run();
}
function sync(message=true){
 data=elements();
 const current=!!D.orbit(data,Date.now());
 const known=!!D.orbit(data,data?.t);
 $("iss-mode-now").disabled=!current;$("iss-mode-lap").disabled=!known;
 const link=$("iss-provider");link.href=data?.source==="Where the ISS at?"?"https://wheretheiss.at/w/developer":"https://celestrak.org/NORAD/elements/";
 link.textContent=data?.source??(data?"Copia guardada":"CelesTrak");
 $("iss-epoch").textContent=data?"Elementos del "+utc(data.t):"Sin elementos orbitales";
 if(message)$("iss-source-status").textContent=current?"Posición calculada, no telemetría en directo.":known?"No hay datos recientes para mostrar la posición actual. Puedes recorrer una órbita de archivo.":"No hay elementos orbitales disponibles.";
 if(!current&&mode==="now"){mode="lap";active=false;}
 if(mode==="lap"&&(bound==null||!D.orbit(data,bound))){bound=current?Date.now():data?.t;offset=0;}
 duration=Math.round(86400000/(data?.day??15.5));
 $("iss-scrub").max=String(Math.floor(duration));$("iss-scrub").disabled=!known;
 $("iss-play").disabled=!known;$("iss-reset").disabled=!known;
 controls();
}
function choose(next){
 mode=next;active=false;bound=null;offset=0;last=0;lastRead=-1;stopLoop();intro=performance.now()-2000;sync();render();if(mode==="now")schedule();
}
function open(){
 if(dlg.open)return;
 launchFocus=document.activeElement;mode="now";bound=null;offset=0;active=false;intro=last=0;lastRead=-1;
 dlg.showModal();sync();size();
 render(reduce.matches?1:0);schedule();
 G.ready.then(x=>{atlas=x;if(dlg.open)render(reduce.matches?1:Math.min(1,Math.max(0,(performance.now()-intro)/1160)));}).catch(()=>{
  if(dlg.open)$("iss-texture-note").textContent="No se ha podido cargar la cartografía. Los datos orbitales siguen disponibles.";
 });
}
$("iss-mode-now").addEventListener("click",()=>choose("now"));$("iss-mode-lap").addEventListener("click",()=>choose("lap"));
$("iss-play").addEventListener("click",()=>{if(offset>=duration)offset=0;active=!active;stopLoop();intro=performance.now()-2000;last=0;controls();render();schedule();});
$("iss-reset").addEventListener("click",()=>{active=false;stopLoop();offset=0;last=0;controls();render();});
$("iss-scrub").addEventListener("input",e=>{active=false;stopLoop();offset=Number(e.target.value);last=0;controls();render();});
$("iss-close").addEventListener("click",()=>dlg.close());
dlg.addEventListener("close",()=>{stopLoop();active=false;launchFocus?.focus?.({preventScroll:true});});
document.addEventListener("visibilitychange",()=>{if(document.hidden){stopLoop();last=0;}else if(dlg.open){render();schedule();}});
reduce.addEventListener("change",()=>{if(dlg.open){stopLoop();intro=performance.now()-2000;active=false;controls();render();if(mode==="now")schedule();}});
ro=new ResizeObserver(()=>{if(dlg.open)render(reduce.matches||!intro?1:Math.min(1,(performance.now()-intro)/1160));});ro.observe(cv);
return {open,sync:()=>{if(dlg.open){const was=mode;if(!active)sync();if(was!==mode||!active)render();if(mode==="now")schedule();}}};
};
