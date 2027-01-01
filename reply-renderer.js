'use strict';
const api=window.awhatsappReply, get=id=>document.getElementById(id);
const input=get('text'), send=get('submit'), open=get('open'), cancel=get('cancel'), status=get('status');
let nl=false,submitting=false,done=false;
const t=(n,e)=>nl?n:e;
async function init(){
 const data=await api.read();if(!data){status.textContent='Reply unavailable / Antwoord niet beschikbaar';cancel.textContent='Close / Sluiten';return;}
 nl=data.language==='nl';document.documentElement.lang=nl?'nl':'en';
 get('name').textContent=data.title;get('message').textContent=data.body;get('label').textContent=t('Snel antwoorden · testversie','Quick reply · preview');
 get('input-label').textContent=t('Antwoord','Reply');input.placeholder=t('Typ een antwoord…','Type a reply…');
 send.title=t('Versturen','Send');send.setAttribute('aria-label',send.title);open.textContent=t('Open gesprek','Open chat');cancel.textContent=t('Annuleren','Cancel');
 input.disabled=false;send.disabled=false;open.disabled=false;input.focus();
}
get('form').addEventListener('submit',async e=>{
 e.preventDefault();if(submitting||done||!input.value.trim())return;
 submitting=true;send.disabled=true;input.disabled=true;open.disabled=true;cancel.disabled=true;
 status.textContent=t('Gesprek controleren…','Checking conversation…');
 try{
  const result=await api.submit(input.value);
  if(result?.ok){done=true;input.value='';status.textContent=result.test?t('Test geslaagd. Er is niets verzonden.','Test passed. Nothing was sent.'):t('Verzendactie uitgevoerd. Bezorging niet bevestigd.','Send action submitted. Delivery not confirmed.');cancel.textContent=t('Sluiten','Close');return;}
  if(result?.uncertainDraft){done=true;status.textContent=t('Niet opnieuw verstuurd. Mogelijk staat er een concept; open WhatsApp om te controleren.','Not retried. A draft may remain; open WhatsApp to check.');}
  else status.textContent=t('Niet verstuurd: het gesprek of invoerveld kon niet veilig worden bevestigd. Open het gesprek.','Not sent: the conversation or composer could not be verified. Open the chat.');
 }catch{done=true;status.textContent=t('Status onzeker. Controleer het gesprek; niet opnieuw versturen.','Status uncertain. Check the conversation; do not retry.');}
 finally{submitting=false;cancel.disabled=false;open.disabled=false;if(!done){send.disabled=false;input.disabled=false;}}
});
open.addEventListener('click',()=>api.open().catch(()=>{}));cancel.addEventListener('click',()=>api.cancel().catch(()=>{}));
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!submitting)api.cancel().catch(()=>{});});
init().catch(()=>{status.textContent='Reply unavailable / Antwoord niet beschikbaar';cancel.textContent='Close / Sluiten';});
