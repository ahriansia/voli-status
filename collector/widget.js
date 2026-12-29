// Riassunto leggero per il widget iPhone. Usa le stesse regole della dashboard.
const E=require('../docs/engine.js');
function widget({cfg,fares,offers,history,checkedAt,now}){const today=now.slice(0,10),c=cfg,by={};
 const fresh=[...offers.filter(o=>E.allowed(o,c)),...E.combine(fares,c)].map(o=>E.assess(o,c,today)).filter(o=>!o.old&&o.legs.length===3&&o.it).sort((a,b)=>a.price-b.price);
 for(const o of fresh)by[o.it.id]??=o;
 const trips=Object.values(by).slice(0,6).map(o=>({id:o.id,total:o.price,t:o.t,confirm:!!o.confirm,source:o.source,foundAt:o.foundAt,legs:o.legs.map(l=>({from:l.from,to:l.to,date:l.date,price:l.price??null,stops:l.stops??null,airline:l.airline||null,url:l.url||null,dur:l.dur||null,layoverCheck:E.layOf(l,c)==='check'}))}));
 const best={out:{},mid:{},back:{}};for(const f of Object.values(fares)){if(!E.AIR[f.from]||!E.AIR[f.to]||!c.airports[f.from]||!c.airports[f.to])continue;const a=E.grp(f.from)==='IT',b=E.grp(f.to)==='IT',k=a?'out':b?'back':'mid',r=f.from+'-'+f.to;
  for(const[d,p]of Object.entries(f.days||{})){const i=f.info?.[d]||{};if(d<c.from||d>c.to||d<today||(i.s??0)>c.stops||E.layOf(E.dayLeg(f,d),c)==='long'||best[k][r]?.price<=p)continue;best[k][r]={from:f.from,to:f.to,date:d,price:p,stops:i.s??null,airline:i.a||null,url:i.l||null,dur:i.m||null,layoverCheck:E.layOf(E.dayLeg(f,d),c)==='check',seen:f.seen?.[d]||f.checkedAt}}}
 const top=o=>Object.values(o).sort((x,y)=>x.price-y.price).slice(0,3),h=history,n=h.length,cur=trips.length&&n>1&&h[n-1].at.slice(0,10)===today;
 return{v:1,checkedAt:checkedAt||null,budget:c.budget,tiers:c.tiers,prefFrom:c.prefFrom,prefTo:c.prefTo,layover:c.layover,maxDur:c.maxDur,trips,singles:{out:top(best.out),mid:top(best.mid),back:top(best.back)},history:h.slice(-30).map(({at,best})=>({at,best})),change:cur?h[n-1].best-h[n-2].best:null,min:n?Math.min(...h.map(x=>x.best)):null}}
module.exports={widget};
if(require.main===module){const{rd,wr}=require('./collect.js'),L=require('./lib.js');wr('widget',widget({cfg:L.safeCfg(rd('config',{})),fares:rd('fares',{}),offers:rd('offers',[]),history:rd('history',[]),checkedAt:rd('status',{}).checkedAt,now:new Date().toISOString()}))}
