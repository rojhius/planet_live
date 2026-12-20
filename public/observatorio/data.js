"use strict";
window.LiveSources=(()=>{
const HOUR=3600000, VAC=[41.60726,1.91787], rad=Math.PI/180;
const urls={
 quake:"https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_month.geojson",
 fire:"https://eonet.gsfc.nasa.gov/api/v3/events?category=wildfires&status=open&limit=45",
 aurora:"https://services.swpc.noaa.gov/json/ovation_aurora_latest.json",
 clouds:"https://api.open-meteo.com/v1/forecast",
 orbit:"https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=TLE",
 orbitBackup:"https://api.wheretheiss.at/v1/satellites/25544/tles",
 storms:"https://www.nhc.noaa.gov/CurrentStorms.json",
 stormReport:"https://www.nhc.noaa.gov/data/tcr/AL142024_Milton.pdf#page=15",
 stormForecast:"https://www.nhc.noaa.gov/archive/2024/al14/al142024.fstadv.014.shtml",
 images:"https://science.nasa.gov/missions/landsat/mapping-reservoirs-for-better-water-management/",
};
const photoURL=[
 "https://assets.science.nasa.gov/dynamicimage/assets/science/missions/landsat/outreach/lakemeadwide_etm_2000188_annotated1.jpg?fit=clip&h=600&w=720",
 "https://assets.science.nasa.gov/dynamicimage/assets/science/missions/landsat/outreach/lakemeadwide_oli2_2022184_annotated.jpg?fit=clip&h=600&w=720"
];
const observed=[
 ["05T12:00",22,-95.5,30],["06T00:00",22.7,-95.5,35],["07T00:00",22.5,-93.4,75],
 ["07T20:00",21.8,-90.9,155],["08T12:00",22.5,-88.8,125],["09T00:00",23,-86.9,140],
 ["09T12:00",25,-84.8,135],["10T00:30",27.4,-82.6,100],["10T12:00",29,-79.5,65],["11T18:00",29.3,-65.9,50]
].map(([time,lat,lon,kt])=>({time:"2024-10-"+time+":00Z",lat,lon,kt}));
const defs={
 quake:{name:"Sismos · USGS",type:"Observación instrumental y parámetros estimados",max:2*HOUR,link:"https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php"},
 fire:{name:"Incendios · NASA EONET",type:"Recopilación de observaciones; no es un perímetro",max:48*HOUR,link:"https://eonet.gsfc.nasa.gov/docs/v3"},
 aurora:{name:"Auroras · NOAA SWPC",type:"Pronóstico OVATION",max:2*HOUR,link:"https://www.swpc.noaa.gov/products/aurora-30-minute-forecast"},
 clouds:{name:"Nubosidad · Open-Meteo",type:"Estimación del modelo en puntos muestreados",max:4*HOUR,link:"https://open-meteo.com/en/docs"},
 orbit:{name:"Órbita civil · ISS",type:"Posición calculada desde elementos GP/TLE",max:5*24*HOUR,link:"https://celestrak.org/NORAD/documentation/gp-data-formats.php"},
 storms:{name:"Tormentas activas · NOAA NHC",type:"Atlántico y Pacífico oriental/central",max:6*HOUR,link:"https://www.nhc.noaa.gov/gis/"},
};
const region={vacarisses:[...VAC,"Vacarisses"],pacific:[13,-166,"Pacífico"],america:[26,-98,"América"],asia:[34,107,"Asia"],africa:[7,24,"África"]};
const fmt=(ms,zone="Europe/Madrid")=>Number.isFinite(ms)?new Intl.DateTimeFormat("es-ES",{timeZone:zone,day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(ms):"no indicada";
const wrap=n=>((n+180)%360+360)%360-180;
const iso=t=>Number.isFinite(t)?new Date(t).toISOString():"";
const distance=(a,b)=>{
 const dd=(b[0]-a[0])*rad,dl=wrap(b[1]-a[1])*rad;
 return 12742*Math.asin(Math.min(1,Math.sqrt(Math.sin(dd/2)**2+Math.cos(a[0]*rad)*Math.cos(b[0]*rad)*Math.sin(dl/2)**2)));
};
const zoneCache=new Map();
const resolveZone=(lat,lon)=>{
 const key=lat.toFixed(2)+":"+lon.toFixed(2);
 if(zoneCache.has(key))return zoneCache.get(key);
 try{
  const tz=window.tzlookup?.(lat,lon);
  if(tz&&!tz.startsWith("Etc/")){
   new Intl.DateTimeFormat("es",{timeZone:tz}).format();
   const v={name:"Hora local · "+tz.replaceAll("_"," "),zone:tz};zoneCache.set(key,v);return v;
  }
 }catch{}
 const offset=Math.max(-12,Math.min(14,Math.round(lon/15)));
 const v={name:"Hora aproximada por longitud (UTC"+(offset>=0?"+":"")+offset+")",offset};zoneCache.set(key,v);return v;
};
function sun(t){
 // Approximate solar declination and apparent longitude from NOAA's fractional-year equation.
 const d=new Date(t),day=(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate())-Date.UTC(d.getUTCFullYear(),0,1))/864e5+1;
 const h=d.getUTCHours()+d.getUTCMinutes()/60+d.getUTCSeconds()/3600,g=2*Math.PI/365*(day-1+(h-12)/24);
 const eq=229.18*(.000075+.001868*Math.cos(g)-.032077*Math.sin(g)-.014615*Math.cos(2*g)-.040849*Math.sin(2*g));
 const dec=.006918-.399912*Math.cos(g)+.070257*Math.sin(g)-.006758*Math.cos(2*g)+.000907*Math.sin(2*g)-.002697*Math.cos(3*g)+.00148*Math.sin(3*g);
 return [dec/rad,wrap(180-h*15-eq/4)];
}
function altitude(coord,light){
 const [a,b]=coord.map(x=>x*rad),[c,d]=light.map(x=>x*rad);
 return Math.asin(Math.sin(a)*Math.sin(c)+Math.cos(a)*Math.cos(c)*Math.cos(b-d))/rad;
}
function makeUSGS(raw){
 return (raw?.features??[]).flatMap(f=>{
  const p=f.properties??{},[x,y,z]=f.geometry?.coordinates??[];
  if(![x,y,p.time].every(Number.isFinite)||typeof f.id!=="string")return [];
  return [{id:f.id,title:p.place||p.title||"Sismo",lon:x,lat:y,depth:z,mag:p.mag,time:p.time,updated:p.updated,state:p.status,magType:p.magType,type:"quake",source:"USGS",link:"https://earthquake.usgs.gov/earthquakes/eventpage/"+encodeURIComponent(f.id)}];
 });
}
function makeSnapshot(q){
 return q.map(([id,title,lon,lat,depth,mag,time,updated,state,magType])=>({id,title,lon,lat,depth,mag,time,updated,state,magType,type:"quake",source:"USGS",link:"https://earthquake.usgs.gov/earthquakes/eventpage/"+encodeURIComponent(id)}));
}
function makeFires(raw){
 return (raw?.events??[]).flatMap(e=>{
  const points=(e.geometry??[]).flatMap(g=>{
   if(g.type!=="Point"||!g.coordinates?.slice(0,2).every(Number.isFinite)||!Number.isFinite(Date.parse(g.date)))return [];
   return [{lat:g.coordinates[1],lon:g.coordinates[0],time:Date.parse(g.date),measure:g.magnitudeValue,unit:g.magnitudeUnit}];
  }).sort((a,b)=>a.time-b.time);
  if(!points.length||!e.id)return [];
  const p=points.at(-1),href=(e.sources??[]).find(x=>safe(x.url))?.url;
  return [{...p,id:String(e.id),title:e.title||"Incendio",history:points,source:"NASA EONET",original:href,link:"https://eonet.gsfc.nasa.gov/api/v3/events/"+encodeURIComponent(e.id),type:"fire",state:e.closed?"cerrado":"evento catalogado"}];
 });
}
function safe(s){try{return new URL(s).protocol==="https:"}catch{return false}}
async function fetchValue(u,type="json",milliseconds=6900){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),milliseconds);
 try{const response=await fetch(u,{signal:controller.signal,cache:"no-cache"});if(!response.ok)throw Error("Fuente no disponible");return await(type==="text"?response.text():response.json());}finally{clearTimeout(timer);}
}
function timeOfTle(l1){
 const n=l1.slice(18,32).trim();
 if(!/^\d{5}\.\d+$/.test(n))return NaN;
 const year=Number(n.slice(0,2));return Date.UTC(year>=57?1900+year:2000+year,0,1)+(Number(n.slice(2))-1)*86400000;
}
function readTle(raw){
 const lines=(typeof raw==="string"?raw.split(/\r?\n/):[raw?.line1,raw?.line2]).map(x=>x?.trim());
 const a=lines.find(x=>x?.startsWith("1 25544")),b=lines.find(x=>x?.startsWith("2 25544"));
 if(!a||!b)return null;const t=timeOfTle(a);
 const incline=Number(b.slice(8,16)),node=Number(b.slice(17,25)),ecc=Number("0."+b.slice(26,33).trim()),arg=Number(b.slice(34,42)),mean=Number(b.slice(43,51)),day=Number(b.slice(52,63));
 if(![t,incline,node,ecc,arg,mean,day].every(Number.isFinite)||day<12||day>18||ecc<0||ecc>.04)return null;
 return {a,b,t,incline,node,ecc,arg,mean,day};
}
function orbit(tle,time){
 if(!tle||!Number.isFinite(time)||Math.abs(time-tle.t)>5*24*HOUR)return null;
 if(window.satellite){
  try{
   tle.record??=window.satellite.twoline2satrec(tle.a,tle.b);
   const p=window.satellite.propagate(tle.record,new Date(time)).position;
   if(p&&typeof p==="object"){
    const gst=window.satellite.gstime(new Date(time)),geo=window.satellite.eciToGeodetic(p,gst),ecf=window.satellite.eciToEcf(p,gst);
    return {lat:geo.latitude/rad,lon:wrap(geo.longitude/rad),height:geo.height,ecf,method:"SGP4"};
   }
  }catch{}
 }
 // A simplified two-body propagation is intentionally restricted to ±12 hours.
 // It is used only for the visual track, never to claim observation passes.
 if(Math.abs(time-tle.t)>12*HOUR)return null;
 const n=tle.day*2*Math.PI/86400, a=Math.cbrt(398600.4418/(n*n));
 const inc=tle.incline*rad, dt=(time-tle.t)/1000,p=a*(1-tle.ecc*tle.ecc);
 const j=1.5*.00108262668*n*(6378.137/p)**2;
 const omega=tle.node*rad-j*Math.cos(inc)*dt,arg=tle.arg*rad+j*.5*(5*Math.cos(inc)**2-1)*dt;
 const mean=tle.mean*rad+n*dt;let ea=mean;for(let i=0;i<5;i++)ea=mean+tle.ecc*Math.sin(ea);
 const nu=Math.atan2(Math.sqrt(1-tle.ecc*tle.ecc)*Math.sin(ea),Math.cos(ea)-tle.ecc),r=a*(1-tle.ecc*Math.cos(ea)),u=arg+nu;
 const x=r*(Math.cos(omega)*Math.cos(u)-Math.sin(omega)*Math.sin(u)*Math.cos(inc)),y=r*(Math.sin(omega)*Math.cos(u)+Math.cos(omega)*Math.sin(u)*Math.cos(inc)),z=r*Math.sin(u)*Math.sin(inc);
 const jd=time/86400000+2440587.5,T=(jd-2451545)/36525, gst=wrap(280.46061837+360.98564736629*(jd-2451545)+.000387933*T*T)*rad;
 const lat=Math.asin(z/r)/rad,lon=wrap(Math.atan2(y,x)/rad-gst/rad);
 return {lat,lon,height:r-6371,method:"Órbita aproximada de dos cuerpos"};
}
function passes(tle,start,local=VAC){
 const sat=window.satellite;if(!sat||!tle)return [];
 let pack=null;const results=[],obs={latitude:local[0]*rad,longitude:local[1]*rad,height:.25};
 for(let t=start;t<start+42*HOUR;t+=30_000){
  const pt=orbit(tle,t);if(!pt?.ecf)continue;
  const {elevation}=sat.ecfToLookAngles(obs,pt.ecf),deg=elevation/rad,sl=sun(t);
  const localSun=altitude(local,sl),satSun=altitude([pt.lat,pt.lon],sl);
  const illuminated=satSun> -Math.acos(6371/(6371+pt.height))/rad;
  if(deg>10&&localSun<-5&&illuminated){
   if(!pack)pack={start:t,time:t,peak:deg,end:t};
   if(deg>pack.peak){pack.peak=deg;pack.time=t;}pack.end=t;
  }else if(pack){if(pack.end-pack.start>=60_000)results.push(pack);pack=null;}
 }
 return results.slice(0,6);
}
async function cloudModel(){
 const coords=[[41.60726,1.91787],[51.5,0],[39.8,-105],[40.72,-74],[35.68,139.76],[-33.8,151.2],[-23.55,-46.6],[59.9,10.7],[64.15,-21.94],[1.35,103.8],[34.05,-118.24],[30.04,31.23]];
 const u=new URL(urls.clouds);
 u.search=new URLSearchParams({latitude:coords.map(x=>x[0]).join(","),longitude:coords.map(x=>x[1]).join(","),hourly:"cloud_cover",forecast_days:"2",timezone:"GMT"});
 const ans=await fetchValue(u);return (Array.isArray(ans)?ans:[ans]).flatMap((a,i)=>a.hourly?.time?.length?[{coord:coords[i],times:a.hourly.time.map(t=>Date.parse(t+"Z")),cover:a.hourly.cloud_cover}]:[]);
}
function cloudAt(series,time){if(!series?.times?.length||time<series.times[0]-HOUR*.5||time>series.times.at(-1)+HOUR*.5)return null;const i=series.times.reduce((best,t,n)=>Math.abs(t-time)<Math.abs(series.times[best]-time)?n:best,0);return Number.isFinite(series.cover[i])?{value:series.cover[i],time:series.times[i]}:null}
async function emsc(event){
 const u=new URL("https://www.seismicportal.eu/fdsnws/event/1/query");
 u.search=new URLSearchParams({format:"json",starttime:iso(event.time-2*60e3),endtime:iso(event.time+2*60e3),latitude:String(event.lat),longitude:String(event.lon),maxradius:"1",limit:"20"});
 const raw=await fetchValue(u);const matches=(raw?.features??[]).flatMap(f=>{
  const p=f.properties??{}, t=Date.parse(p.time),[x,y]=f.geometry?.coordinates??[];
  if(![t,x,y,p.mag].every(Number.isFinite))return [];
  const d=distance([event.lat,event.lon],[y,x]);if(d>75||Math.abs(event.time-t)>100e3)return [];
  return [{title:p.flynn_region,mag:p.mag,magType:p.magtype,updated:Date.parse(p.lastupdate),time:t,d,href:"https://www.emsc-csem.org/"}];
 }).sort((a,b)=>a.d-b.d);return matches[0]??null;
}
return {urls,defs,photoURL,observed,VAC,HOUR,region,fmt,wrap,iso,distance,resolveZone,sun,altitude,makeUSGS,makeSnapshot,makeFires,safe,fetchValue,readTle,orbit,passes,cloudModel,cloudAt,emsc};
})();
