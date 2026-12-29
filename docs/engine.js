// Motore: itinerari, costi, valutazione. Nessun accesso al DOM (usabile anche da Node).
const AIR={FCO:['Roma Fiumicino','IT'],MXP:['Milano Malpensa','IT'],BLQ:['Bologna','IT'],FLR:['Firenze','IT'],PSA:['Pisa','IT'],VCE:['Venezia','IT'],
ICN:['Seul Incheon','SEL'],GMP:['Seul Gimpo','SEL'],PUS:['Busan','PUS'],HND:['Tokyo Haneda','TYO'],NRT:['Tokyo Narita','TYO'],KIX:['Osaka Kansai','OSA'],SDJ:['Sendai','SDJ'],HIJ:['Hiroshima','HIJ'],FUK:['Fukuoka','FUK']};
const CITY={IT:'Italia',SEL:'Seul',PUS:'Busan',TYO:'Tokyo',OSA:'Osaka',SDJ:'Sendai',HIJ:'Hiroshima',FUK:'Fukuoka'};
const KR=['SEL','PUS'],JP=['TYO','OSA','SDJ','HIJ','FUK'];
// Treni: [euro, ore]. Cambi BCE del 28/12/2026: 173,58 yen e 1430 won per euro.
const RAIL={'OSA-TYO':[84,2.5],'SDJ-TYO':[66,1.5],'HIJ-TYO':[113,4],'HIJ-OSA':[61,1.5],'FUK-OSA':[91,2.5],'FUK-HIJ':[55,1.1],'FUK-TYO':[137,5],'OSA-SDJ':[149,4.5],'PUS-SEL':[38,2.7]};
const rail=(a,b)=>a===b?[0,0]:RAIL[[a,b].sort().join('-')]||null;
const DEF={pax:2,bag:false,stops:1,layover:3,maxDur:20,eff:10,budget:800,tiers:[600,700,800,900,1100],from:'2027-10-01',to:'2027-12-31',prefFrom:'2027-10-20',prefTo:'2027-11-15',
airports:Object.fromEntries(Object.keys(AIR).map(k=>[k,true])),access:{FCO:0,MXP:40,BLQ:0,FLR:0,PSA:0,VCE:35},
w:{hour:8,stop:20,self:60,day:40,fav:30},alerts:{tier:2,drop:15},everyDays:1};
const TN=['Eccezionale','Ottimo','Buono','Accettabile','Caro','Molto caro'];
const merge=(d,c)=>{const o={...d};for(const k in c||{})if(k in d)o[k]=d[k]&&typeof d[k]==='object'&&!Array.isArray(d[k])?merge(d[k],c[k]):c[k];return o};
const addD=(s,n)=>{const d=new Date(s+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
const dif=(a,b)=>Math.round((Date.parse(b+'T12:00:00Z')-Date.parse(a+'T12:00:00Z'))/864e5);
// Itinerari: g = [arrivo 1, partenza verso il secondo paese, arrivo 2, partenza verso l'Italia]
const MID={SEL:JP,PUS:['TYO','OSA','FUK']};
const PRI={'SEL-SEL-SDJ-OSA':'A','SEL-SEL-OSA-TYO':'B','SEL-SEL-HIJ-TYO':'C','TYO-OSA-SEL-SEL':'D','OSA-TYO-SEL-SEL':'E','OSA-SDJ-SEL-SEL':'E'};
const ITIN=(()=>{const o=[];const kp=[['SEL','SEL'],['SEL','PUS'],['PUS','SEL']];
for(const[a,b]of kp)for(const c of JP)for(const d of JP){if(c===d&&!['TYO','OSA'].includes(c))continue;if(!rail(c,d))continue;
if(MID[b].includes(c))o.push([a,b,c,d]);if(MID[a].includes(d))o.push([c,d,a,b])}
return o.map(g=>{const id=g.join('-'),r=[rail(g[0],g[1]),rail(g[2],g[3])];return{id,g,pri:PRI[id]||'',cost:r[0][0]+r[1][0],hrs:r[0][1]+r[1][1]}})
.sort((x,y)=>(x.pri||'Z').localeCompare(y.pri||'Z')||x.hrs-y.hrs||x.id.localeCompare(y.id))})();
const itById=Object.fromEntries(ITIN.map(i=>[i.id,i]));
const grp=a=>AIR[a]?AIR[a][1]:null;
const itOf=l=>l.length===3?itById[[grp(l[0].to),grp(l[1].from),grp(l[1].to),grp(l[2].from)].join('-')]:null;
const itName=i=>'Italia → '+i.g.map(x=>CITY[x]).filter((x,k,a)=>k===0||x!==a[k-1]).join(' → ')+' → Italia';
// Aeroporti ammessi per gruppo; Gimpo solo per i voli regionali
const ports=(g,cfg,inter)=>Object.keys(AIR).filter(a=>AIR[a][1]===g&&cfg.airports[a]&&!(inter&&a==='GMP'));
// Scalo massimo in ore (0 = nessun limite). Senza durata nota non si indovina: il volo resta "da verificare"
// Stima: se lo scalo non è noto, un volo da o per l'Italia oltre maxDur ore in tutto (0 = nessun limite) è trattato come scalo troppo lungo
const tooLong=(l,cfg)=>!!cfg.maxDur&&l.stops!==0&&l.lay==null&&l.dur>cfg.maxDur*60&&(grp(l.from)==='IT')!==(grp(l.to)==='IT');
const dayLeg=(f,d)=>{const i=f.info?.[d]||{};return{from:f.from,to:f.to,stops:i.s,lay:i.lay,dur:i.m}};
const layOf=(l,cfg)=>tooLong(l,cfg)?'long':!cfg.layover||l.stops===0?'ok':l.lay==null?'check':l.lay<=cfg.layover*60?'ok':'long';
const tier=(p,t)=>{const i=t.findIndex(x=>p<x);return i<0?t.length:i};
function assess(o,cfg,today){const L=o.legs,it=itOf(L),w=cfg.w;let bagKnown=true,bag=0;
 if(cfg.bag&&!L.every(l=>l.bag===true)){if(typeof o.bagFee==='number')bag=o.bagFee;else bagKnown=false}
 const price=o.total+bag,acc=(cfg.access[L[0].from]||0)+(cfg.access[L[L.length-1].to]||0),train=it?it.cost:0;
 const inter=[L[0],L[L.length-1]],hrs=inter.reduce((s,l)=>s+Math.max(0,(l.dur||0)/60-15),0),st=inter.reduce((s,l)=>s+(l.stops||0),0);
 const eff=dif(L[0].date,L[L.length-1].date)-1,dd=eff<cfg.eff?cfg.eff-eff:Math.max(0,eff-cfg.eff-1)*.4;
 const pen=hrs*w.hour+st*w.stop+(o.self?w.self:0)+dd*w.day-(it&&it.pri==='A'?w.fav:0);
 const t=tier(price,cfg.tiers),old=o.foundAt?dif(o.foundAt.slice(0,10),today)>14:false;
 return{...o,it,layCheck:L.some(l=>layOf(l,cfg)==='check'),price,bag,bagKnown,acc,train,extra:acc+train,pen,eff,weighted:Math.round(price+acc+train+pen),t,old,awk:t<=2&&acc+train+pen>250,maxStops:Math.max(0,...inter.map(l=>l.stops||0))}}
const allowed=(o,cfg)=>o.legs.every(l=>layOf(l,cfg)!=='long')&&o.legs.every(l=>cfg.airports[l.from]&&cfg.airports[l.to])&&[o.legs[0],o.legs[o.legs.length-1]].every(l=>(l.stops||0)<=cfg.stops)&&o.legs[0].date>=cfg.from&&o.legs[o.legs.length-1].date<=cfg.to;
// Biglietti separati: unisce le tariffe di sola andata per data. fares: {'FCO-ICN':{from,to,stops,days:{data:prezzo},source,checkedAt}}
function combine(fares,cfg){const F=Object.values(fares).filter(f=>cfg.airports[f.from]&&cfg.airports[f.to]);if(!F.length)return[];
 const memo={},IT=['IT'];const leg=(ga,gb,date,inter)=>{const k=ga+gb+date;if(k in memo)return memo[k];let b=null;
  for(const f of F){if(grp(f.from)!==ga||grp(f.to)!==gb)continue;if(inter&&((f.stops??1)>cfg.stops||f.from==='GMP'||f.to==='GMP'))continue;const p=f.days&&f.days[date];if(typeof p!=='number'||(inter&&(f.info?.[date]?.s??0)>cfg.stops)||layOf(dayLeg(f,date),cfg)==='long')continue;
   const c=p+(ga==='IT'?cfg.access[f.from]||0:0)+(gb==='IT'?cfg.access[f.to]||0:0);if(!b||c<b.c)b={c,p,f}}return memo[k]=b};
 const out={};for(let D=cfg.from;D<=cfg.to;D=addD(D,1))for(const it of ITIN){const g=it.g,a=leg('IT',g[0],D,1);if(!a)continue;
  for(const e of[-2,-1,0,1,2,3].map(x=>cfg.eff+x)){const R=addD(D,e+1);if(R>cfg.to)continue;const c=leg(g[3],'IT',R,1);if(!c)continue;
   for(let n=3;n<=e-3;n++){const M=addD(D,1+n),b=leg(g[1],g[2],M);if(!b)continue;const s=a.c+b.c+c.c+(e<cfg.eff?cfg.eff-e:Math.max(0,e-cfg.eff-1)*.4)*cfg.w.day,k=it.id+D;
    if(!out[k]||s<out[k].s)out[k]={s,x:[[a,D],[b,M],[c,R]]}}}}
 return Object.entries(out).map(([k,v])=>({id:'c-'+k,kind:'separati',origin:'calcolo',total:Math.round(v.x.reduce((s,[z])=>s+z.p,0)),
  confirm:v.x.some(([z])=>z.f.cached),legs:v.x.map(([z,d])=>{const i=z.f.info?.[d]||{};return{from:z.f.from,to:z.f.to,date:d,price:z.p,stops:i.s??null,airline:i.a||null,dur:i.m||null,lay:i.lay??null,url:i.l||null,bag:null}}),bagFee:null,self:false,
  source:[...new Set(v.x.map(([z])=>z.f.source))].join(', '),foundAt:v.x.map(([z,d])=>z.f.seen?.[d]||z.f.checkedAt).sort()[0]}))}
// Soglie proposte dallo storico
const suggest=h=>{if(h.length<8)return null;const s=h.map(x=>x.best).sort((a,b)=>a-b),q=p=>Math.round(s[Math.min(s.length-1,Math.floor(p*s.length))]/10)*10;const r=[q(.05),q(.2),q(.4),q(.65),q(.9)];for(let i=1;i<5;i++)if(r[i]<=r[i-1])r[i]=r[i-1]+20;return r};
function changes(h,now){if(!h.length)return{};const last=h[h.length-1],f=n=>{const lim=Date.parse(last.at)-n*864e5,tol=n===1?.5:n*.35;const c=h.slice(0,-1).filter(x=>Math.abs(Date.parse(x.at)-lim)<=tol*864e5).sort((a,b)=>Math.abs(Date.parse(a.at)-lim)-Math.abs(Date.parse(b.at)-lim))[0];return c?last.best-c.best:null};return{d1:f(1),d7:f(7),d30:f(30)}}
// Oltre questo anticipo molte compagnie non vendono ancora (ITA circa 331 giorni)
const OPEN_DAYS=331;
const notOpen=(date,today,fares)=>{if(dif(today,date)<=OPEN_DAYS)return false;return!Object.values(fares||{}).some(f=>f.days&&f.days[date]!=null)};
if(typeof module!=='undefined')module.exports={layOf,tooLong,dayLeg,ITIN,DEF,AIR,assess,combine,allowed,itOf,itName,suggest,changes,merge,addD,dif,tier,rail,ports,PRI,TN,itById,grp,notOpen,OPEN_DAYS};
