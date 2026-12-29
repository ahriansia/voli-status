// Esegue un comando aperto dalla dashboard come issue. Il workflow accetta solo issue del proprietario.
const fs=require('fs'),L=require('./lib.js'),{rd,wr}=require('./collect.js');
function command(body){const m=String(body).match(/```json\s*([\s\S]*?)```/);if(!m)throw Error('Comando non trovato');const c=JSON.parse(m[1]);
 if(c.action==='config'){wr('config',L.safeCfg(c.config));return'Impostazioni applicate dal prossimo controllo.'}
 const w=rd('watch',[]);
 if(c.action==='watch'){const x=L.safeWatch(c);if(!x)throw Error('Combinazione non valida');if(w.some(y=>y.id===x.id))return'Questa combinazione è già seguita.';if(w.length>=10)throw Error('Puoi seguire al massimo 10 combinazioni');w.push(x);wr('watch',w);return'Ora seguo questa combinazione.'}
 if(c.action==='unwatch'){wr('watch',w.filter(y=>y.id!==c.id));return'Non seguo più questa combinazione.'}
 throw Error('Comando sconosciuto')}
module.exports={command};
if(require.main===module){const ev=JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH,'utf8'));let msg,code=0;try{msg=command(ev.issue.body)}catch(e){msg='Comando non eseguito: '+e.message;code=1}fs.writeFileSync(process.env.REPLY_FILE||'reply.txt',msg);console.log(msg);process.exitCode=0}
