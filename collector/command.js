// Esegue un comando aperto dalla dashboard come issue. Il workflow accetta solo issue del proprietario.
const fs=require('fs'),L=require('./lib.js'),{rd,wr}=require('./collect.js');
function command(body){const m=String(body).match(/```json\s*([\s\S]*?)```/);if(!m)throw Error('Comando non trovato');const c=JSON.parse(m[1]);
 if(c.action==='config'){wr('config',L.safeCfg(c.config));return'Impostazioni applicate dal prossimo controllo.'}
 if(c.action==='offer'){const o=L.safeOffer(c.offer,new Date().toISOString()),l=rd('offers',[]),h=rd('history',[]);if(!o)throw Error('Prezzo non valido');if(l.some(x=>x.id===o.id))return'Questo prezzo è già salvato.';l.push(o);wr('offers',l);
  const d=o.foundAt.slice(0,10),i=h.findIndex(x=>x.at.slice(0,10)===d),p={at:o.foundAt,best:Math.round(o.total),source:o.source};if(i<0)h.push(p);else if(p.best<h[i].best)h[i]=p;h.sort((a,b)=>a.at.localeCompare(b.at));wr('history',h);return'Prezzo salvato. Compare su tutti i dispositivi tra qualche minuto.'}
 const w=rd('watch',[]);
 if(c.action==='watch'){const x=L.safeWatch(c);if(!x)throw Error('Combinazione non valida');if(w.some(y=>y.id===x.id))return'Questa combinazione è già seguita.';if(w.length>=10)throw Error('Puoi seguire al massimo 10 combinazioni');w.push(x);wr('watch',w);return'Ora seguo questa combinazione.'}
 if(c.action==='unwatch'){wr('watch',w.filter(y=>y.id!==c.id));return'Non seguo più questa combinazione.'}
 throw Error('Comando sconosciuto')}
module.exports={command};
if(require.main===module){const ev=JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH,'utf8'));let msg,code=0;try{msg=command(ev.issue.body)}catch(e){msg='Comando non eseguito: '+e.message;code=1}fs.writeFileSync(process.env.REPLY_FILE||'reply.txt',msg);console.log(msg);process.exitCode=0}
