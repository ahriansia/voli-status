// Controllo automatico: node collector/collect.js [--force]
const fs=require('fs'),path=require('path'),E=require('../docs/engine.js'),L=require('./lib.js'),S=require('./sources.js'),{widget}=require('./widget.js');
const DIR=process.env.DATA_DIR||path.join(__dirname,'../docs/data');
const rd=(f,d)=>{const p=path.join(DIR,f+'.json');if(!fs.existsSync(p))return d;return JSON.parse(fs.readFileSync(p,'utf8'))};
const wr=(f,x)=>{const p=path.join(DIR,f+'.json');fs.mkdirSync(DIR,{recursive:true});fs.writeFileSync(p+'.tmp',JSON.stringify(x,null,1));fs.renameSync(p+'.tmp',p)};
async function run({now=new Date().toISOString(),force=false,log=console.log}={}){
 const cfg=L.safeCfg(rd('config',{})),status=rd('status',{sources:{}}),fares=rd('fares',{}),before=structuredClone(fares),hist=rd('history',[]),promos=rd('promos',[]),alog=rd('alerts',[]),watch=rd('watch',[]);let offers=rd('offers',[]);
 if(!force&&status.checkedAt&&(Date.parse(now)-Date.parse(status.checkedAt))/864e5<cfg.everyDays-.4){log('Non ancora il momento: frequenza ogni',cfg.everyDays,'giorni');return{skipped:true}}
 const src=status.sources||={},mark=(n,ok,note,extra)=>{src[n]={...src[n],ok,note:note||'',checkedAt:now,...extra};log((ok?'OK  ':'ERR ')+n+(note?': '+note:''))};
 const rs=L.routes(cfg,watch),today=now.slice(0,10);
 const {SERPAPI_KEY:sk,TRAVELPAYOUTS_TOKEN:tk}=process.env;
 if(sk){const N='SerpApi (Google Flights)',cap=Number(process.env.SERPAPI_MONTHLY_CAP||240),q=L.quota(status.usage,cap,now);status.usage=q.usage;let left=q.today,err='',n=0,stop=false;const multi=left>=4?Math.min(2,1+(watch.length>1)):0;
  const spend=async f=>{left--;status.usage.n++;return f()};
  for(const r of L.queue(rs,fares,'serpapi',now,72)){if(left<=multi||stop)break;try{const days=await spend(()=>S.serpCalendar(r,cfg,sk,[cfg.from,cfg.to]));fares[r.k+'|serpapi']={from:r.from,to:r.to,stops:cfg.stops,days,source:N,checkedAt:now};n++}catch(e){err=e.message;stop=!!e.stop}}
  // Verifica del biglietto unico: combinazioni seguite, poi le migliori calcolate
  if(left>0&&!stop){const best=E.combine(fares,cfg).map(o=>E.assess(o,cfg,today)).sort((a,b)=>a.weighted-b.weighted),t=[...watch.map(w=>({legs:w.legs,last:w.checkedAt||''})).sort((a,b)=>a.last.localeCompare(b.last)),...best.slice(0,2)];const done=new Set();
   for(const c of t){if(left<=0||stop)break;const legs=c.legs.map(({from,to,date})=>({from,to,date})),k=JSON.stringify(legs);if(done.has(k)||legs[0].date<today)continue;done.add(k);const rec=offers.find(o=>o.kind==='multicity'&&JSON.stringify(o.legs.map(({from,to,date})=>({from,to,date})))===k);if(rec&&(Date.parse(now)-Date.parse(rec.foundAt))/36e5<20)continue;
    try{const o=await spend(()=>S.serpMulti(legs,cfg,sk));for(const w of watch)if(JSON.stringify(w.legs)===k)w.checkedAt=now;if(o)L.upsert(offers,o,now);n++}catch(e){err=e.message;stop=!!e.stop}}}
  mark(N,!err,err||(n?'':'quota di oggi già usata o dati ancora freschi'),{used:status.usage.n,cap})}
 if(tk){const N='Travelpayouts (Aviasales)',months=['2027-10','2027-11','2027-12'];let err='',n=0;for(const r of L.queue(L.routes(cfg,watch,true),fares,'travelpayouts',now,force?0:20)){try{const got=await S.tpMonths(r,cfg,tk,months),k=r.k+'|travelpayouts';fares[k]=L.mergeCached(fares[k],r,got,cfg,N,now);n+=Object.keys(got).length}catch(e){err=e.message;if(e.stop)break}}mark(N,!err,err||n+' prezzi trovati')}
 for(const k in fares)if(E.dif(fares[k].checkedAt.slice(0,10),today)>21)delete fares[k];
 let found=[];for(const[N,u]of[['Fly4free','https://www.fly4free.com/feed/'],['Travel-Dealz','https://travel-dealz.com/feed']]){try{const it=L.rss(await S.feed(u),N);found.push(...L.newPromos(it,[...promos,...found],now));mark(N,true,it.length+' articoli letti')}catch(e){mark(N,false,e.message)}}
 promos.push(...found);offers=L.clean(offers,now);
 const fresh=[...offers.filter(o=>E.allowed(o,cfg)),...E.combine(fares,cfg)].map(o=>E.assess(o,cfg,today)).filter(o=>!o.old).sort((a,b)=>a.price-b.price),best=fresh[0]||null;
 const keepToday=!(sk||tk),past=hist.filter(h=>keepToday||h.at.slice(0,10)!==today);
 const alerts=L.dedupe(L.collapse([...L.priceAlerts(best,past.filter(h=>h.at!==best?.foundAt),cfg),...found.map(L.promoAlert),...L.openAlerts(before,fares,cfg),...L.firstAlerts(before,fares)]),alog,now);alog.push(...alerts);
 if(best&&(best.origin!=='manuale'||best.foundAt.slice(0,10)===today)&&!(keepToday&&past.some(h=>h.at.slice(0,10)===today))){const by={};for(const o of fresh)if(o.it&&!(by[o.it.id]<=o.price))by[o.it.id]=Math.round(o.price);past.push({at:now,best:Math.round(best.price),source:best.source,by});}
 for(const a of alog.filter(a=>a.sent===false&&Date.parse(now)-Date.parse(a.at)<3*864e5)){try{const r=await S.telegram((a.prio==='alta'?'🔴 ':'')+a.text);if(r===null){a.sent=null;continue}a.sent=true;mark('Telegram',true)}catch(e){mark('Telegram',false,e.message);break}}
 Object.assign(status,{checkedAt:now,best:best?{price:Math.round(best.price),t:best.t}:null,configured:{serpapi:!!sk,travelpayouts:!!tk,telegram:!!(process.env.TELEGRAM_BOT_TOKEN&&process.env.TELEGRAM_CHAT_ID)}});
 const ref=process.env.REF_FILE||path.join(__dirname,'../voli-status.json');if(fs.existsSync(ref))try{wr('riferimento',JSON.parse(fs.readFileSync(ref,'utf8')))}catch{log('ERR voli-status.json non leggibile')}
 wr('config',cfg);wr('fares',fares);wr('offers',offers);wr('history',past);wr('promos',promos.slice(-100));wr('alerts',alog.slice(-200));wr('watch',watch);wr('status',status);wr('widget',widget({cfg,fares,offers,history:past,checkedAt:now,now}));
 log('Miglior totale:',best?best.price+' €':'nessuno','| nuovi avvisi:',alerts.length);return{best,alerts,status}}
module.exports={run,rd,wr,DIR};
if(require.main===module)run({force:process.argv.includes('--force')}).catch(e=>{console.error('Controllo fallito:',e.message);process.exit(1)});
