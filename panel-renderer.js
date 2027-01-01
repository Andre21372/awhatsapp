'use strict';
const api=window.awhatsappPanel;
const content=document.getElementById('content'), feedback=document.getElementById('feedback');
let state, latestDownloads;
function t(n,e){return state?.language==='nl'?n:e;}
function el(tag,props={},...children){const node=document.createElement(tag);for(const [k,v] of Object.entries(props)){if(k==='class')node.className=v;else if(k==='text')node.textContent=v;else if(k.startsWith('on'))node.addEventListener(k.slice(2),v);else node[k]=v;}for(const child of children){if(child)node.append(child);}return node;}
function section(title){const s=el('section',{},el('h2',{text:title}));content.append(s);return s;}
function row(s,title,control,detail){s.append(el('div',{class:'row'},el('label',{text:title,htmlFor:control.id||''},detail?el('small',{text:detail}):null),control));}
function button(label,fn){return el('button',{type:'button',text:label,onclick:fn});}
async function run(name,value,refresh=true){try{const result=await api.action(name,value);feedback.textContent=result?.message||'';if(refresh && result?.ok!==false)await load();return result;}catch{feedback.textContent=t('Actie mislukt.','Action failed.');return null;}}
function toggle(s,key,title,detail,disabled=false){const cb=el('input',{id:'setting-'+key,type:'checkbox',checked:!!state[key],disabled,onchange:async()=>{cb.disabled=true;const r=await run('set',{key,value:cb.checked});if(!r?.ok){cb.checked=!cb.checked;cb.disabled=disabled;}}});row(s,title,cb,detail);}
function textField(label,id){return [el('label',{htmlFor:id,text:label}),el('input',{id,type:'password',inputMode:'numeric',autocomplete:'off',maxLength:12,placeholder:'••••'})];}
function renderLock(){document.getElementById('subtitle').textContent=t('Vergrendeld','Locked');const s=section(t('Ontgrendel AWhatsapp','Unlock AWhatsapp'));s.className='locked';const [l,p]=textField(t('Pincode','PIN'),'unlock-pin');const form=el('form',{class:'form',onsubmit:async ev=>{ev.preventDefault();const pin=p.value;p.value='';await run('unlock',pin,false);}},l,p,el('button',{type:'submit',text:t('Ontgrendelen','Unlock')}));s.append(form);p.focus();}
function renderDownloads(target){target.replaceChildren();if(!state.downloads.length){target.append(el('p',{class:'hint',text:t('Nog geen downloads in deze sessie.','No downloads in this session.')}));return;}
  for(const d of state.downloads){const status=d.state==='completed'?t('Voltooid','Completed'):d.state==='progressing'?t('Bezig','Downloading'):d.state==='cancelled'?t('Geannuleerd','Cancelled'):t('Onderbroken','Interrupted');
    const actions=el('div',{class:'actions'});
    if(d.state==='completed')actions.append(button(t('Toon bestand','Show file'),()=>run('reveal',d.id,false)));
    if(d.active)actions.append(button(t('Annuleren','Cancel'),()=>run('cancelDownload',d.id)));
    target.append(el('div',{class:'row'},el('div',{class:'name'},el('div',{text:d.name}),el('small',{text:status+(d.total?' · '+Math.round(d.received/d.total*100)+'%':'')})),actions));}}
function renderSettings(){
  document.getElementById('subtitle').textContent=t('Instellingen en downloads','Settings and downloads');
  let s=section(t('Algemeen','General'));
  toggle(s,'autostart',t('Starten met systeemstart','Start at login'),null,!state.autostartAvailable);
  toggle(s,'startMinimized',t('Geminimaliseerd starten','Start minimized'));
  toggle(s,'closeToTray',t('Sluiten naar systeemvak','Close to tray'),null,!state.trayAvailable);
  toggle(s,'spellcheck',t('Spellingcontrole','Spell check'),state.spellLanguages.join(', '));
  const zoom=el('input',{type:'range',min:60,max:200,step:5,value:Math.round(state.zoom*100)}), percent=el('span',{text:Math.round(state.zoom*100)+'%'});
  zoom.oninput=()=>{percent.textContent=zoom.value+'%';};zoom.onchange=()=>run('set',{key:'zoom',value:Number(zoom.value)/100});
  row(s,t('Zoomniveau','Zoom level'),el('div',{class:'actions'},zoom,percent,button(t('Herstel','Reset'),()=>run('set',{key:'zoom',value:1}))));
  s=section(t('Meldingen','Notifications'));toggle(s,'dnd',t('Niet storen','Do not disturb'),t('Onderdrukt nieuwe meldingen vanuit de app.','Suppresses new app notifications.'));toggle(s,'fallback',t('Extra meldingen','Extra notifications'),t('Kan dubbele meldingen geven.','May duplicate normal notifications.'));
  toggle(s,'quickReply',t('Snel antwoorden (test)','Quick reply (preview)'),state.quickReplySupported?t('Alleen bij een veilig herkenbaar gesprek; uitgeschakeld in privacymodus.','Only for identifiable chats; disabled in privacy mode.'):t('Je bureaublad ondersteunt mogelijk geen meldingsknoppen.','Your desktop may not support notification actions.'),!state.quickReplySupported);
  row(s,t('Meldingen testen','Test notifications'),el('div',{class:'actions'},button(t('Desktopmelding','Desktop notification'),()=>run('testNotice',null,false)),button(t('Teller','Badge'),()=>run('testBadge',null,false)),state.quickReply&&state.quickReplySupported?button(t('Snel antwoord','Quick reply'),()=>run('testNotice','quick-reply',false)):null));
  s=section(t('Bellen en video','Calls and video'));toggle(s,'audio',t('Microfoon toestaan','Allow microphone'));toggle(s,'video',t('Camera toestaan','Allow camera'));row(s,t('Schermdeling','Screen sharing'),el('span',{text:t('Toestemming per gesprek','Consent each time')}),t('Afhankelijk van WhatsApp Web en Linux.','Depends on WhatsApp Web and Linux.'));row(s,t('Apparaten testen','Test devices'),button(t('Test','Test'),()=>run('deviceTest',null,false)),t('Controleer beschikbare microfoons en camera’s.','Check available microphones and cameras.'));
  s=section(t('Privacy','Privacy'));toggle(s,'privacy',t('Privacymodus','Privacy mode'),t('Verbergt het chatvenster wanneer het niet actief is.','Conceals the chat view while unfocused.'));
  const [oldLabel,oldPin]=textField(t('Huidige pincode','Current PIN'),'old-pin'),[newLabel,newPin]=textField(t('Nieuwe pincode (4–12 cijfers)','New PIN (4–12 digits)'),'new-pin'),[confirmLabel,confirmPin]=textField(t('Herhaal nieuwe pincode','Repeat new PIN'),'confirm-pin');
  const pinForm=el('form',{class:'form',onsubmit:async e=>{e.preventDefault();const value={old:oldPin.value,pin:newPin.value,confirm:confirmPin.value};if(!value.pin||value.pin!==value.confirm){feedback.textContent=t('De nieuwe pincodes komen niet overeen.','The new PINs do not match.');return;}oldPin.value='';newPin.value='';confirmPin.value='';await run('pin',value);}},state.pinEnabled?oldLabel:null,state.pinEnabled?oldPin:null,newLabel,newPin,confirmLabel,confirmPin,el('button',{type:'submit',text:state.pinEnabled?t('Wijzig pincode','Change PIN'):t('Pincode instellen','Set PIN')}));
  if(state.pinEnabled){pinForm.append(button(t('Pincode verwijderen','Remove PIN'),()=>{const old=oldPin.value;oldPin.value='';newPin.value='';confirmPin.value='';run('pin',{old,pin:''});}));pinForm.append(button(t('Nu vergrendelen','Lock now'),()=>run('lock',null,false)));}
  s.append(pinForm,el('p',{class:'hint',text:t('De pincode vergrendelt de interface bij starten of handmatig. Het profiel wordt niet versleuteld.','The PIN locks the interface at startup or manually. It does not encrypt the profile.')}));
  s=section(t('Downloads','Downloads'));row(s,t('Voorkeursmap','Preferred folder'),el('div',{class:'actions'},button(t('Kies map','Choose folder'),()=>run('chooseDir')),button(t('Standaard','Default'),()=>run('clearDir'))),state.downloadDir||t('Standaard downloadvenster','Default download dialog'));
  row(s,t('Downloadgeschiedenis','Download history'),button(t('Wissen','Clear'),()=>run('clearDownloads')),t('Alleen deze sessie. Bestanden worden niet verwijderd.','This session only. Files are not deleted.'));
  const downloadList=el('div',{id:'downloads'});s.append(downloadList);renderDownloads(downloadList);
  s=section(t('Updates','Updates'));toggle(s,'checkUpdates',t('Automatisch controleren','Check automatically'));row(s,t('Geïnstalleerde versie','Installed version'),el('div',{class:'actions'},button(t('Controleer','Check'),()=>run('checkUpdate',null,false)),button(t('Downloads','Downloads'),()=>run('openReleases',null,false))),state.version);
  s=section(t('Onderhoud en hulp','Maintenance and help'));
  row(s,t('Status van de pagina','Page status'),el('span',{id:'connection-state',text:connectionLabel(state.connection)}),t('Status van paginalading, niet van WhatsApp-berichtenservers.','Page-load status, not WhatsApp messaging-server status.'));
  row(s,t('WhatsApp opnieuw laden','Reload WhatsApp'),button(t('Opnieuw laden','Reload'),()=>run('reload',null,false)),t('Een lopend gesprek kan worden onderbroken.','An active call may be interrupted.'));
  row(s,t('Lokale aanmeldsessie wissen','Clear local login session'),button(t('Wissen…','Clear…'),()=>run('resetSession',null,false)),t('Je moet WhatsApp daarna opnieuw koppelen.','You will need to link WhatsApp again.'));
  row(s,t('WhatsApp Helpcentrum','WhatsApp Help Center'),button(t('Openen','Open'),()=>run('help',null,false)));
  if(state.section==='downloads')downloadList.scrollIntoView({block:'center'});
}
function rememberDownloads(update){
  if(!update||!Number.isSafeInteger(update.revision)||!Array.isArray(update.downloads))return;
  if(!latestDownloads||update.revision>latestDownloads.revision)latestDownloads=update;
  if(state?.mode!=='settings'||latestDownloads.revision<=state.downloadRevision)return;
  state.downloadRevision=latestDownloads.revision;state.downloads=latestDownloads.downloads;
  const target=document.getElementById('downloads');if(target)renderDownloads(target);
}
function connectionLabel(value){
  const labels={idle:['Nog niet geladen','Not yet loaded'],loading:['Laden…','Loading…'],loaded:['Pagina geladen','Page loaded'],retrying:['Automatisch herstel…','Retrying…'],offline:['Netwerk offline','Network offline'],deferred:['Herstel uitgesteld','Recovery deferred'],paused:['Herstel gepauzeerd','Recovery paused'],error:['Laden mislukt','Load failed']};
  const pair=labels[value]||labels.idle;return t(...pair);
}
let connectionUpdate=null;
const unsubscribeConnection=api.onConnection(value=>{
  if(typeof value!=='string')return;
  connectionUpdate=value;
  if(state?.mode==='settings')state.connection=value;
  const target=document.getElementById('connection-state');if(target)target.textContent=connectionLabel(value);
});
const unsubscribe=api.onDownloads(rememberDownloads);
async function load(){
  connectionUpdate=null;
  const next=await api.read();
  if(next.mode==='settings'&&connectionUpdate!==null)next.connection=connectionUpdate;
  if(next.mode==='settings'&&latestDownloads&&latestDownloads.revision>next.downloadRevision){
    next.downloadRevision=latestDownloads.revision;next.downloads=latestDownloads.downloads;
  }
  state=next;document.documentElement.lang=state.language;content.replaceChildren();
  if(state.mode==='lock')renderLock();else renderSettings();
}
load().catch(()=>{feedback.textContent='AWhatsapp settings unavailable.';});
window.addEventListener('beforeunload',()=>{unsubscribe();unsubscribeConnection();});
