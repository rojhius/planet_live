"use strict";
window.GlobeView=(()=>{
const R=180/Math.PI, D=Math.PI/180, S=window.LiveSources, k=330;
function unit(lat,lon){return [Math.cos(lat*D)*Math.cos(lon*D),Math.cos(lat*D)*Math.sin(lon*D),Math.sin(lat*D)]}
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const ease=x=>x*x*(3-2*x);
const norm=(x,a,b)=>Math.max(a,Math.min(b,x));
let atlas,relief,terrainReady=false;
function load(path){
 return new Promise((ok,no)=>{
  const img=new Image();
  if(path.startsWith("https:"))img.crossOrigin="anonymous";
  img.onload=()=>{
   try{const c=document.createElement("canvas"),ratio=Math.min(1,1440/img.width);
    c.width=Math.round(img.width*ratio);c.height=Math.round(img.height*ratio);
    const d=c.getContext("2d",{willReadFrequently:true});d.drawImage(img,0,0,c.width,c.height);
    ok({w:c.width,h:c.height,data:d.getImageData(0,0,c.width,c.height).data});
   }catch(error){no(error);}
  };
  img.onerror=no;img.src=path;
 });
}
const ready=load("assets/atlas.jpg").then(a=>{atlas=a;return a});
let topoJob;
function loadRelief(){
 const source="https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-topography/january/world.topo.200401.3x5400x2700.jpg";
 topoJob??=load(source).then(a=>{relief=a;terrainReady=true;return true}).catch(()=>{topoJob=null;return false;});
 return topoJob;
}
const disk=document.createElement("canvas");disk.width=disk.height=k;const pen=disk.getContext("2d"),buf=pen.createImageData(k,k), pix=buf.data;
const directions=new Float32Array(k*k*3);
for(let y=0;y<k;y++)for(let x=0;x<k;x++){
 const sx=(x+.5-k/2)/(k/2), sy=-(y+.5-k/2)/(k/2),n=y*k+x,p=n*3;
 directions[p]=sx;directions[p+1]=sy;directions[p+2]=sx*sx+sy*sy>=1?-1:Math.sqrt(1-sx*sx-sy*sy);
}
function surface(view,time,layers){
 const tex=layers.has("relief")&&relief?relief:atlas;
 if(!tex)return false;
 const lat=view.lat*D,lon=view.lon*D,sl=Math.sin(lat),cl=Math.cos(lat),so=Math.sin(lon),co=Math.cos(lon);
 const sun=unit(...S.sun(time)),lighting=layers.has("sun"),main=tex.data,w=tex.w,h=tex.h;
 for(let i=0,o=0;i<directions.length;i+=3,o+=4){
  const u=directions[i],v=directions[i+1],axis=directions[i+2];if(axis<0){pix[o+3]=0;continue;}
  const lat0=Math.max(-1,Math.min(1,axis*sl+v*cl));const fx=axis*cl-v*sl;
  const x=fx*co-u*so,y=fx*so+u*co,lon0=Math.atan2(y,x);
  const sx=Math.max(0,Math.min(w-1,((lon0+Math.PI)/(2*Math.PI)*w)|0)),sy=Math.max(0,Math.min(h-1,((.5-Math.asin(lat0)/Math.PI)*h)|0));
  const p=(sy*w+sx)*4,shine=x*sun[0]+y*sun[1]+lat0*sun[2];
  const lit=lighting?(.27+.77*ease(norm((shine+.17)/.46,0,1))):.89;
  const air=(1-axis)**2.4, face=.86+.14*axis;
  pix[o]=Math.min(255,main[p]*lit*face+air*26);
  pix[o+1]=Math.min(255,main[p+1]*lit*face+air*55);
  pix[o+2]=Math.min(255,main[p+2]*lit*face+air*98+5);
  pix[o+3]=255;
 }
 pen.putImageData(buf,0,0);return true;
}
function geometry(canvas,v,layers){
 const orbit=layers.has("orbit"),cx=canvas.width*.5,cy=canvas.height*.49,r=Math.min(canvas.width,canvas.height)*(orbit?.328:.428)*v.zoom;
 return {cx,cy,r};
}
function project(lat,lon,v,b,alt=1){
 const a=lat*D,d=S.wrap(lon-v.lon)*D,e=v.lat*D,sd=Math.sin(d),cd=Math.cos(d),ca=Math.cos(a),sa=Math.sin(a);
 const depth=Math.sin(e)*sa+Math.cos(e)*ca*cd;
 return {x:b.cx+b.r*ca*sd*alt,y:b.cy-b.r*(Math.cos(e)*sa-Math.sin(e)*ca*cd)*alt,z:depth};
}
function chain(c,points,v,b,color,opts={}){
 c.beginPath();let last=null;for(const p of points){const lat=p.lat??p[0],lon=p.lon??p[1],loc=project(lat,lon,v,b,p.height?1+p.height/6371:1);
  if(loc.z>=.012||(opts.orbit&&Math.hypot(loc.x-b.cx,loc.y-b.cy)>b.r*1.014)){
   if(last&&Math.hypot(last.x-loc.x,last.y-loc.y)<b.r*.62)c.lineTo(loc.x,loc.y);else c.moveTo(loc.x,loc.y);last=loc;
  }else last=null;
 }c.lineWidth=opts.width??1;c.strokeStyle=color;c.setLineDash(opts.dash??[]);c.stroke();c.setLineDash([]);
}
function ring(c,x,y,r,fill,line=null,w=1){c.beginPath();c.arc(x,y,Math.max(.1,r),0,Math.PI*2);if(fill){c.fillStyle=fill;c.fill()}if(line){c.lineWidth=w;c.strokeStyle=line;c.stroke()}}
function draw(canvas,v,time,layers,events,options={}){
 const c=canvas.getContext("2d"),b=geometry(canvas,v,layers);
 const {cx,cy,r}=b,w=canvas.width,h=canvas.height,long=Math.sin(v.lon*D);
 const sky=c.createRadialGradient(cx,cy,30,cx,cy,Math.max(w,h)*.69);
 sky.addColorStop(0,"#153650");sky.addColorStop(.64,"#0a1e2f");sky.addColorStop(1,"#05101c");c.fillStyle=sky;c.fillRect(0,0,w,h);
 for(let i=0;i<75;i++){const x=((41+i*167.763)%w+w)%w,y=(14+i*53.41)%h;ring(c,x,y,i%9===0?.85:.46,i%7===0?"#a1edf3b0":"#c3d7ff58");}
 if(layers.has("orbit")){c.save();c.translate(cx,cy);c.rotate(-.43);c.scale(1,.32);ring(c,0,0,r*1.34,null,"#6de5ef23");ring(c,0,0,r*1.45,null,"#80bcca18");c.restore();}
 const halo=c.createRadialGradient(cx,cy,r*.91,cx,cy,r*1.18);halo.addColorStop(0,"#53b8ef21");halo.addColorStop(.33,"#59baff4c");halo.addColorStop(1,"#3d9ee600");ring(c,cx,cy,r*1.18,halo);
 if(surface(v,time,layers)){
  c.imageSmoothingEnabled=true;c.imageSmoothingQuality="medium";c.drawImage(disk,cx-r,cy-r,r*2,r*2);
 } else ring(c,cx,cy,r,"#114668");
 ring(c,cx,cy,r,null,"#7dccf397",.9);
 if(v.zoom<1.6){
  for(const a of [-60,-30,0,30,60])chain(c,Array.from({length:73},(_,i)=>[a,-180+i*5]),v,b,a===0?"#c0f1fa43":"#aedcee22");
  for(let lon=-180;lon<180;lon+=30)chain(c,Array.from({length:37},(_,i)=>[-90+i*5,lon]),v,b,"#aedcee22");
 }
 if(layers.has("cloud")){
  c.save();
  for(const row of options.clouds??[]){const info=S.cloudAt(row,time);if(!info)continue;const p=project(...row.coord,v,b);if(p.z<.06)continue;
   ring(c,p.x,p.y,5+Math.sqrt(info.value)*1.12,"#d4e4ff"+Math.round(19+info.value*.65).toString(16).padStart(2,"0"),"#e4f2ff58");
   c.fillStyle="#eff7ff";c.font="10px system-ui";c.fillText(info.value+"%",p.x+9,p.y-4);
  }c.restore();
 }
 if(options.aurora)for(const [lon,lat,n] of options.aurora)if(n>=12){const p=project(lat,lon,v,b);if(p.z>.04)ring(c,p.x,p.y,1+n*.065,"#6cf1ad"+Math.round(norm(n*2.35,32,175)).toString(16).padStart(2,"0"));}
 const markers=[];
 for(const e of events){
  if(e.time>time||!layers.has(e.type))continue;
  const p=project(e.lat,e.lon,v,b);if(p.z<.02)continue;
  const selected=options.selected===e.id, age=(time-e.time)/864e5;
  if(age>8&& !selected) continue;
  const tint=e.type==="quake"?"#ff9477":"#ffc05a", radius=selected?7:Math.max(2.2,Math.min(5,(e.mag??5)*.8-1));
  c.globalAlpha=selected?1:Math.max(.47,.96-age*.06);
  ring(c,p.x,p.y,radius+4, tint+"28");ring(c,p.x,p.y,radius,tint,null);
  if(selected)ring(c,p.x,p.y,13,null,tint+"ab",1.25);
  markers.push({...p,event:e});c.globalAlpha=1;
 }
 const home=project(...S.VAC,v,b);
 if(!options.hideHome&&home.z>.10){ring(c,home.x,home.y,6,null,"#7ce6ee",1);ring(c,home.x,home.y,2,"#b7fcf8");}
 if(layers.has("orbit")&&options.track?.length){
  chain(c,options.track,v,b,"#8afcff88",{orbit:true,dash:[4,3],width:1.55});
  const i=options.iss;
  if(i){const p=project(i.lat,i.lon,v,b,1+i.height/6371);if(p.z>0||Math.hypot(p.x-cx,p.y-cy)>r){ring(c,p.x,p.y,8,"#9ff4f336",null);ring(c,p.x,p.y,3.8,"#d4fefe");c.font="bold 10px system-ui";c.fillStyle="#e1ffff";c.fillText("ISS",p.x+10,p.y-5);markers.push({...p,iss:true});}}
 }
 return markers;
}
return {ready,loadRelief,draw,project,geometry,get terrainReady(){return terrainReady}};
})();
