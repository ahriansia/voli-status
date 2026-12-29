// Fonti: [nome, gruppo, stato, spiegazione, collegamento]
const SRC=[
['SerpApi (Google Flights)','api','scegli','Pronta nel codice: si attiva aggiungendo una chiave. 250 ricerche al mese gratis, poi 25 $ al mese. Una sola ricerca copre i prezzi di 92 giorni su una rotta. Legge Google senza un suo accordo: Google le ha fatto causa e l\'ha ritirata il 17/12/2026, ma può ripresentarla.','https://serpapi.com/google-flights-calendar-api'],
['Travelpayouts (Aviasales)','api','scegli','Pronta nel codice: si attiva aggiungendo un token. API ufficiale. Mostra solo prezzi cercati di recente da altri utenti, quindi può avere buchi, e solo voli singoli.','https://support.travelpayouts.com/hc/en-us/articles/203956163'],
['Duffel','api','esclusa','API ufficiale per chi vende voli: 3 $ a ordine, 0,005 $ per ricerca oltre quota. Il contratto è per uso professionale e limita chi cerca senza prenotare.','https://duffel.com/pricing'],
['Amadeus Self-Service','api','chiusa','Portale chiuso il 17 luglio 2026. Resta solo la versione per aziende.','https://www.phocuswire.com/amadeus-shut-down-self-service-apis-portal-developers'],
['Skyscanner Partners','api','esclusa','Solo aziende con oltre 100.000 visite al mese.','https://skyscannerpartnersupport.zendesk.com/hc/en-us/articles/10881149122717-What-is-the-acceptance-criteria-for-the-Travel-API'],
['Google Flights','cmp','manuale','Nessuna API pubblica. Offre avvisi email gratuiti per rotta, anche con "Qualsiasi data".','https://www.google.com/travel/flights?hl=it&curr=EUR'],
['KAYAK','cmp','manuale','API solo per aziende partner. La ricerca a tre voli si apre già compilata.','https://www.kayak.it/flights'],
['Momondo','cmp','manuale','Stessa ricerca a tre voli di KAYAK, con gli stessi limiti.','https://www.momondo.it/'],
['Skyscanner','cmp','manuale','Collegamento per singolo volo già compilato.','https://www.skyscanner.it/'],
['Kiwi','cmp','manuale','API Tequila solo su invito dal 2024.','https://www.kiwi.com/it/'],
['Trip.com','cmp','manuale','Nessun accesso aperto ai prezzi trovato.','https://it.trip.com/flights/'],
['ITA Matrix','cmp','manuale','Nessuna API pubblica trovata. Utile per cercare multitratta.','https://matrix.itasoftware.com/'],
['Jetcost','cmp','manuale','Nessun accesso aperto trovato.','https://www.jetcost.it/'],
['Siti di Korean Air e ITA Airways','cmp','rif','Tariffe "a partire da" lette ogni lunedì, come riferimento. Non mostrano i prezzi per le tue date.','https://www.koreanair.com/flights/it-it/flights-from-italy'],
['Fly4free','promo','rss','Feed RSS pubblico.','https://www.fly4free.com/feed/'],
['Travel-Dealz','promo','rss','Feed RSS pubblico.','https://travel-dealz.com/feed'],
['Secret Flying','promo','manuale','Avvisi email per città solo a pagamento. Nessun feed indicato nelle FAQ.','https://www.secretflying.com/'],
['PiratinViaggio','promo','manuale','Nessun feed trovato: si consulta il sito.','https://www.piratinviaggio.it/voli'],
["Jack's Flight Club",'promo','manuale','Servizio via email. Nessuna API trovata.','https://jacksflightclub.com/']];
const AIRL=[['Cathay Pacific','cathaypacific.com'],['Qatar Airways','qatarairways.com'],['Etihad Airways','etihad.com'],['Emirates','emirates.com'],['Turkish Airlines','turkishairlines.com'],['Air China','airchina.com'],['China Eastern','ceair.com'],['China Southern','csair.com'],['Finnair','finnair.com'],['Lufthansa','lufthansa.com'],['ITA Airways','ita-airways.com'],['Korean Air','koreanair.com'],['Asiana Airlines','flyasiana.com'],['ANA','ana.co.jp'],['Japan Airlines','jal.co.jp'],['LOT Polish Airlines','lot.com'],["T'way Air (ora Trinity Airways)",'twayair.com'],['Jeju Air','jejuair.net'],['Jin Air','jinair.com'],['Peach Aviation','flypeach.com'],['Air Busan','airbusan.com'],['Eastar Jet','eastarjet.com']];
// Dati di esempio: inventati, generati al momento, mai salvati
function demoData(today){let s=7;const r=()=>(s=s*16807%2147483647)/2147483647,fares={};
const add=(a,b,base,stops)=>{const days={};for(let d='2027-10-01';d<='2027-12-31';d=addD(d,1)){const x=dif('2027-10-01',d);days[d]=Math.round(base*(1+.13*Math.sin(x/5)+(x>78?.3:0)+(r()-.5)*.16))}fares[a+'-'+b]={from:a,to:b,stops,days,source:'Esempio',checkedAt:today+'T08:41:00Z'}};
[['FCO','ICN',345,0],['MXP','ICN',330,1],['FCO','HND',390,0],['VCE','ICN',360,1],['FCO','KIX',400,1],['ICN','FCO',350,0],['HND','FCO',385,0],['KIX','FCO',355,1],['KIX','MXP',345,1],['ICN','SDJ',95],['ICN','KIX',62],['ICN','HIJ',88],['ICN','FUK',50],['PUS','FUK',45],['KIX','ICN',60],['NRT','ICN',68],['SDJ','ICN',98],['ICN','NRT',66]].forEach(x=>add(...x));
const lg=(from,to,date,airline,stops,dur,price,bag=true)=>({from,to,date,airline,stops,dur,price,bag});
const offers=[{id:'d1',kind:'multicity',total:668,legs:[lg('FCO','ICN','2027-10-25','Compagnia A',1,980,null),lg('ICN','SDJ','2027-10-30','Compagnia B',0,130,null,false),lg('KIX','FCO','2027-11-05','Compagnia A',1,1040,null)],bagFee:35,source:'Esempio',foundAt:today+'T08:41:00Z'},
{id:'d2',kind:'multicity',total:585,legs:[lg('MXP','ICN','2027-11-08','Compagnia C',1,1980,null,false),lg('ICN','KIX','2027-11-12','Compagnia D',0,110,null,false),lg('NRT','MXP','2027-11-16','Compagnia C',1,2100,null,false)],bagFee:120,self:true,source:'Esempio',foundAt:today+'T08:41:00Z'}];
const history=[];let p=905;for(let i=98;i>=0;i-=7){p+=(r()-.56)*70;if(i===0)p=585;const d=addD(today,-i);history.push({id:d,at:d+'T08:41:00Z',best:Math.round(p)})}
return{fares,offers,history,promos:[{id:'p',title:'Esempio: tariffa scontata Milano → Seul',source:'Esempio',date:today,url:''}],alerts:[{key:'e',type:'prezzo',prio:'alta',title:'Esempio: nuovo minimo storico',text:'Avviso inventato per mostrare come appare.',at:today+'T08:41:00Z'}],status:{checkedAt:today+'T08:41:00Z'}}}
