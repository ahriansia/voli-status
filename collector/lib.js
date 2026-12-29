// Logica pura della raccolta: rotte, quota, avvisi, RSS, validazione. Testabile senza rete.
const E=require('../docs/engine.js');const{dif,addD}=E;
const MAIN=['FCO','MXP'];
function routes(cfg,watch=[],all=false){const m=new Map(),add=(a,b,w,inter)=>{const k=a+'-'+b;if(!m.has(k)||m.get(k).w>w)m.set(k,{k,from:a,to:b,w,inter})};
 for(const it of E.ITIN.filter(i=>all||i.pri)){const g=it.g,it1=E.ports('IT',cfg,true);
  for(const i of it1){const w=MAIN.includes(i)?1:4;for(const a of E.ports(g[0],cfg,true))add(i,a,w,true);for(const a of E.ports(g[3],cfg,true))add(a,i,w,true)}
  for(const a of E.ports(g[1],cfg))for(const b of E.ports(g[2],cfg)){if((a==='GMP'||b==='GMP')&&!['HND','KIX'].includes(a==='GMP'?b:a))continue;add(a,b,a==='GMP'||b==='GMP'?3:1.5,false)}}
 for(const x of watch)x.legs.forEach((l,i)=>cfg.airports[l.from]&&cfg.airports[l.to]&&add(l.from,l.to,.7,i!==1));return[...m.values()]}
// Prima le rotte mai lette, poi le più vecchie rispetto al loro peso
function queue(rs,fares,src,now,minHours){return rs.map(r=>{const f=fares[r.k+'|'+src],h=f?(Date.parse(now)-Date.parse(f.checkedAt))/36e5:1e6;return{...r,h,score:h/r.w}}).filter(r=>r.h>=minHours).sort((a,b)=>b.score-a.score)}
function quota(usage,cap,now){const month=now.slice(0,7),u=usage&&usage.month===month?usage:{month,n:0},d=new Date(now),left=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate()-d.getUTCDate()+1;return{usage:u,today:Math.max(0,Math.floor((cap-u.n)/left))}}
const offerId=o=>[o.source,o.kind,...o.legs.map(l=>l.from+l.to+l.date)].join('_').replace(/[^\w-]/g,'');
function upsert(list,o,now){const id=offerId(o),i=list.findIndex(x=>x.id===id),n={...o,id,foundAt:now};if(i<0)list.push(n);else list[i]={...n,firstAt:list[i].firstAt||list[i].foundAt,prev:list[i].total};return list}
const clean=(offers,now)=>offers.filter(o=>dif(o.foundAt.slice(0,10),now.slice(0,10))<=45);
// ---------- avvisi ----------
const P={alta:3,media:2,bassa:1},eur=n=>Math.round(n)+' €';
function priceAlerts(best,hist,cfg){if(!best)return[];const a=[],p=Math.round(best.price),v=hist.map(h=>h.best),L=best.legs,trip=L.map(l=>`${l.from}-${l.to} ${l.date.slice(8)}/${l.date.slice(5,7)}`).join(', ');
 const min=v.length?Math.min(...v):null,avg=v.length?v.reduce((x,y)=>x+y)/v.length:null,add=(key,prio,title)=>a.push({key,type:'prezzo',prio,title,text:`${title}: ${eur(p)} a persona (${E.TN[best.t]}). ${trip}. Fonte: ${best.source}${best.confirm?', da confermare sul sito':''}.${best.layCheck?` Scalo da verificare: deve durare al massimo ${cfg.layover} ore.`:''}`});
 if(best.t===0)add('ecc:'+Math.floor(p/20),'alta','Prezzo eccezionale');
 else if(p<=cfg.budget)add('budget:'+Math.floor(p/20),'alta','Sotto il budget');
 else if(best.t<=cfg.alerts.tier)add('soglia:'+best.t+':'+Math.floor(p/20),'media','Prezzo '+E.TN[best.t].toLowerCase());
 if(min!=null&&v.length>=3&&p<min)add('min:'+p,p<min*.95?'alta':'media','Nuovo minimo storico');
 if(avg!=null&&v.length>=5&&p<=avg*(1-cfg.alerts.drop/100))add('media:'+Math.floor(p/20),'media',`${Math.round((1-p/avg)*100)}% sotto la media`);
 return a}
const AIRNAMES=/cathay|qatar airways|etihad|emirates|turkish|air china|china eastern|china southern|finnair|lufthansa|ita airways|korean air|asiana|\bana\b|japan airlines|\blot\b|t'?way|trinity|jeju|jin air|peach|air busan|eastar/i;
const DEST=/\b(seoul|seul|korea|corea|busan|japan|giappone|tokyo|osaka|sendai|hiroshima|fukuoka)\b/i,CODE=/promo code|coupon|voucher|codice sconto|black friday|cyber monday|sale\b|saldi/i,ERR=/error fare|mistake fare|errore tariffario/i;
const ITA=/\b(ital(y|ia|ian)|rom[ea]|milan|milano|venice|venezia|bologna|florence|firenze|pisa)\b/i,EUR=/\b(europe|european|europa|eu cities)\b/i,ROUTE=/\bfrom\s+(?!(only|just|as|€|\$|£|\d))[A-Z]|\bto\s+[A-Z]/;
// Offerte: destinazione nel titolo e partenza dall'Italia (o "Europa" nel titolo). Saldi e codici: solo di una compagnia seguita e non legati a un'altra rotta.
function classify(title,desc=''){const all=title+' '+desc,d=DEST.test(title),o=ITA.test(all)||EUR.test(title),err=ERR.test(all),sale=CODE.test(title)&&AIRNAMES.test(title)&&(d||!ROUTE.test(title));
 if(d&&o)return{prio:err?'alta':'media',kind:err?'Errore tariffario':'Offerta'};if(sale)return{prio:'bassa',kind:/black friday|cyber/i.test(title)?'Black Friday':/code|coupon|voucher|codice/i.test(title)?'Codice sconto':'Saldi'};return null}
const dec=s=>s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/<[^>]*>/g,' ').replace(/&#x([0-9a-f]+);/gi,(_,n)=>cp(parseInt(n,16))).replace(/&#(\d+);/g,(_,n)=>cp(+n)).replace(/&(lt|gt|quot|apos|nbsp|euro);/g,(_,n)=>({lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',euro:'€'})[n]).replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
const cp=n=>n>0&&n<0x110000?String.fromCodePoint(n):'';
function rss(xml,source){if(!/<(rss|feed|rdf)/i.test(xml))throw Error('Risposta non RSS');return[...xml.matchAll(/<item[\s>]([\s\S]*?)<\/item>/gi)].map(([,x])=>{const g=t=>{const m=x.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`,'i'));return m?dec(m[1]):''};const d=Date.parse(g('pubDate'));return{title:g('title').slice(0,200),url:g('link'),date:isNaN(d)?null:new Date(d).toISOString(),desc:g('description').slice(0,600),source}}).filter(i=>i.title&&/^https:\/\//.test(i.url))}
function newPromos(items,promos,now){const seen=new Set(promos.map(p=>p.url)),out=[];for(const i of items){if(seen.has(i.url)||!i.date||Date.parse(now)-Date.parse(i.date)>21*864e5)continue;const c=classify(i.title,i.desc);if(!c)continue;seen.add(i.url);out.push({id:i.url,title:i.title,url:i.url,source:i.source,date:i.date,...c})}return out}
const promoAlert=p=>({key:'promo:'+p.url,type:'promo',prio:p.prio,title:p.kind,text:`${p.kind}: ${p.title} (${p.source}) ${p.url}`});
// Apertura prenotazioni: solo se la rotta era già stata letta e l'ultima data in vendita è avanzata
function openAlerts(before,after,cfg){const last=f=>Object.keys(f?.days||{}).sort().at(-1)||null,a=[];for(const k in after){const b=before[k];if(!b||b.checkedAt===after[k].checkedAt||after[k].cached)continue;const l0=last(b)||'',l1=last(after[k]);if(!l1||l1<=l0||l1<cfg.from)continue;
  const step=l1>=cfg.prefTo&&l0<cfg.prefTo?'pref':l1>=cfg.to&&l0<cfg.to?'fine':l0<cfg.from?'inizio':null;if(!step)continue;const f=after[k];a.push({key:`apertura:${f.from}-${f.to}:${step}`,type:'disponibilità',prio:step==='pref'?'media':'bassa',title:'Prenotazioni aperte',text:`Prenotazioni aperte per ${f.from} → ${f.to} fino al ${l1.split('-').reverse().join('/')}.`})}return a}
// Fonte con prezzi in cache: unisce i nuovi ai recenti, che scadono dopo 3 giorni
function mergeCached(old,r,got,cfg,source,now){const f={from:r.from,to:r.to,stops:cfg.stops,cached:true,source,checkedAt:now,days:{},info:{},seen:{}};for(const d in old?.days||{})if(old.seen?.[d]&&Date.parse(now)-Date.parse(old.seen[d])<3*864e5&&(old.info?.[d]?.s??0)<=cfg.stops){f.days[d]=old.days[d];f.info[d]=old.info[d];f.seen[d]=old.seen[d]}
 for(const d in got){f.days[d]=got[d].price;f.info[d]=got[d].info;f.seen[d]=now}return f}
// Primi prezzi visti per un mese: segnale debole, resta nella dashboard
function firstAlerts(before,after){const a=[],ms=f=>new Set(Object.keys(f.days).map(d=>d.slice(0,7)));for(const k in after){const f=after[k],b=before[k];if(!f.cached||!b)continue;const had=ms(b);for(const m of ms(f))if(!had.has(m))a.push({key:`primi:${f.from}-${f.to}:${m}`,type:'disponibilità',prio:'bassa',title:'Primi prezzi',text:`Primi prezzi visti per ${f.from} → ${f.to}, ${m.split('-').reverse().join('/')}.`})}return a}
// Niente duplicati: stessa chiave non prima di 14 giorni
function dedupe(cands,log,now){const seen=new Map(log.map(a=>[a.key,a.at])),out=[];for(const c of[...cands].sort((x,y)=>P[y.prio]-P[x.prio])){const t=seen.get(c.key);if(t&&Date.parse(now)-Date.parse(t)<14*864e5)continue;seen.set(c.key,now);out.push({...c,at:now,sent:c.prio==='bassa'?null:false})}return out}
// Un solo messaggio per tipo prezzo nello stesso controllo: il più importante
const collapse=a=>{const p=a.filter(x=>x.type==='prezzo').sort((x,y)=>P[y.prio]-P[x.prio]);if(p.length<2)return a;const k=p[0];return[{...k,text:k.text+' Anche: '+p.slice(1).map(x=>x.title.toLowerCase()).join(', ')+'.',also:p.slice(1).map(x=>x.key)},...a.filter(x=>x.type!=='prezzo')]};
// ---------- comandi e configurazione ----------
function safeCfg(x){const n=(v,a,b,d)=>typeof v==='number'&&v>=a&&v<=b?v:d,D=E.DEF,dt=(v,d)=>/^2027-(09|1[0-2])-\d\d$/.test(v)&&!isNaN(Date.parse(v))?v:d;x=x&&typeof x==='object'?x:{};
 const obj=(o,d,a,b)=>Object.fromEntries(Object.keys(d).map(k=>[k,n(o?.[k],a,b,d[k])]));let t=Array.isArray(x.tiers)&&x.tiers.length===5&&x.tiers.every((v,i)=>typeof v==='number'&&v>0&&v<1e4&&(!i||v>x.tiers[i-1]))?x.tiers:D.tiers;
 return{pax:n(x.pax,1,9,D.pax),bag:x.bag===true,stops:n(x.stops,0,2,D.stops),layover:n(x.layover,0,24,D.layover),maxDur:n(x.maxDur,0,60,D.maxDur),eff:n(x.eff,7,20,D.eff),budget:n(x.budget,50,9999,D.budget),tiers:t,from:dt(x.from,D.from),to:dt(x.to,D.to),prefFrom:dt(x.prefFrom,D.prefFrom),prefTo:dt(x.prefTo,D.prefTo),
 airports:Object.fromEntries(Object.keys(D.airports).map(k=>[k,x.airports?.[k]!==false])),access:obj(x.access,D.access,0,999),w:obj(x.w,D.w,0,999),alerts:{tier:n(x.alerts?.tier,0,3,D.alerts.tier),drop:n(x.alerts?.drop,1,90,D.alerts.drop)},everyDays:n(x.everyDays,1,7,1)}}
function safeWatch(x){const L=x?.legs;if(!Array.isArray(L)||L.length!==3)return null;const l=L.map(y=>({from:String(y?.from),to:String(y?.to),date:String(y?.date)}));if(!l.every(y=>E.AIR[y.from]&&E.AIR[y.to]&&/^202[78]-\d\d-\d\d$/.test(y.date)&&!isNaN(Date.parse(y.date))))return null;if(!(l[0].date<l[1].date&&l[1].date<l[2].date)||!E.itOf(l))return null;return{id:l.map(y=>y.from+y.to+y.date).join('_'),legs:l}}
// Prezzo segnato a mano e inviato dalla dashboard
function safeOffer(x,now){if(!x||typeof x!=='object')return null;const w=safeWatch(x),n=(v,a,b)=>typeof v==='number'&&v>=a&&v<=b?v:null,t=n(x.total,50,20000),s=(v,m)=>typeof v==='string'?v.replace(/[\u0000-\u001f]/g,' ').slice(0,m):'';if(!w||t==null||!/^m[a-z0-9]{6,12}$/.test(x.id||''))return null;
 const at=Date.parse(x.foundAt),ok=at<=Date.parse(now)+6e4&&Date.parse(now)-at<45*864e5;return{id:x.id,kind:['multicity','separati','ar'].includes(x.kind)?x.kind:'multicity',origin:'manuale',total:t,bagFee:n(x.bagFee,0,2000),self:x.self===true,source:s(x.source,60)||'Inserito a mano',note:s(x.note,200),url:/^https:\/\/[^\s"'<>]{3,400}$/.test(x.url||'')?x.url:'',foundAt:ok?new Date(at).toISOString():now,
 legs:w.legs.map((l,i)=>({...l,price:n(x.legs[i].price,0,20000),airline:s(x.legs[i].airline,60)||null,stops:n(x.legs[i].stops,0,3),dur:n(x.legs[i].dur,0,6000),lay:n(x.legs[i].lay,0,3000),bag:x.legs[i].bag===true||null}))}}
module.exports={safeOffer,mergeCached,firstAlerts,routes,queue,quota,upsert,clean,priceAlerts,classify,rss,newPromos,promoAlert,openAlerts,dedupe,collapse,safeCfg,safeWatch,P};
