"use strict";
// Keep gestures that start on the globe separate from ordinary page scroll.
// Touch Events provide a direct path for iPhone/Safari and embedded WebKit.
window.bindGlobeGesture=(canvas,{start,move,tap,dragClass="dragging"})=>{
 let drag=null;
 const tapsBlockedUntil={time:0};
 function clear(kind,id){
  if(!drag||drag.kind!==kind||(id!=null&&drag.id!==id))return;
  drag=null;canvas.classList.remove(dragClass);
 }
 function begin(kind,id,x,y){drag={kind,id,x,y,lastX:x,lastY:y,active:false};}
 function step(kind,id,x,y){
  if(!drag||drag.kind!==kind||drag.id!==id)return;
  if(!drag.active){
   if(Math.hypot(x-drag.x,y-drag.y)<5)return;
   drag.active=true;canvas.classList.add(dragClass);start?.();
  }
  move(x-drag.lastX,y-drag.lastY);
  drag.lastX=x;drag.lastY=y;
 }
 function end(kind,id,x,y){
  if(!drag||drag.kind!==kind||drag.id!==id)return;
  const isTap=!drag.active&&Math.hypot(x-drag.x,y-drag.y)<5;
  clear(kind,id);if(isTap)tap?.({clientX:x,clientY:y});
 }
 function finger(list,id){return Array.from(list??[]).find(i=>i.identifier===id);}
 canvas.addEventListener("touchstart",e=>{
  if(e.touches.length!==1){clear("touch");return;}
  const t=e.changedTouches[0];if(t)begin("touch",t.identifier,t.clientX,t.clientY);
 },{passive:true});
 canvas.addEventListener("touchmove",e=>{
  if(drag?.kind!=="touch")return;
  if(e.touches.length!==1){clear("touch");return;}
  const t=finger(e.touches,drag.id);if(!t)return;
  // Some embedded Safari builds still recognize a vertical page gesture on canvas.
  if(e.cancelable)e.preventDefault();
  step("touch",t.identifier,t.clientX,t.clientY);
 },{passive:false});
 canvas.addEventListener("touchend",e=>{
  if(drag?.kind!=="touch")return;
  const t=finger(e.changedTouches,drag.id);if(!t)return;
  if(e.cancelable)e.preventDefault();
  tapsBlockedUntil.time=performance.now()+500;
  end("touch",t.identifier,t.clientX,t.clientY);
 },{passive:false});
 canvas.addEventListener("touchcancel",()=>clear("touch"),{passive:true});
 canvas.addEventListener("pointerdown",e=>{
  if(e.pointerType==="touch"||e.isPrimary===false||e.button!==0||drag?.kind==="touch")return;
  if(e.pointerType==="mouse"&&performance.now()<tapsBlockedUntil.time&&e.sourceCapabilities?.firesTouchEvents!==false)return;
  begin("pointer",e.pointerId,e.clientX,e.clientY);
  try{canvas.setPointerCapture(e.pointerId);}catch{}
 });
 canvas.addEventListener("pointermove",e=>step("pointer",e.pointerId,e.clientX,e.clientY));
 canvas.addEventListener("pointerup",e=>end("pointer",e.pointerId,e.clientX,e.clientY));
 for(const name of ["pointercancel","lostpointercapture"])canvas.addEventListener(name,e=>clear("pointer",e.pointerId));
};
