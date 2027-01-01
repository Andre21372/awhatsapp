'use strict';
// Exact known conversation identifiers only. Never guess from names or message text.
const jidPattern=/^(?:[0-9]{5,32}@(c\.us|lid|s\.whatsapp\.net)|[0-9]{5,32}(?:-[0-9]{5,32})?@g\.us)$/;
const noticeIdPattern=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const MAX_AGE=5*60*1000;
function noticeData(raw) {
  if(!raw||typeof raw.id!=='string'||!noticeIdPattern.test(raw.id)||typeof raw.tag!=='string'||!jidPattern.test(raw.tag))return null;
  if(typeof raw.title!=='string'||!raw.title.trim()||raw.title.length>200||typeof raw.body!=='string'||raw.body.length>2000)return null;
  return {id:raw.id,jid:raw.tag,title:raw.title,body:raw.body,silent:raw.silent===true};
}
function replyText(raw){
  if(typeof raw!=='string'||raw.length>1000||/[\x00-\x1f\x7f\u2028\u2029]/.test(raw))return null;
  return raw.trim()||null;
}
function noticeAllowed({enabled=false,actions=false,dnd=false,privacy=false,locked=false,online=true,call=false}={}){
  return enabled&&actions&&!dnd&&!privacy&&!locked&&online&&!call;
}
function validRecord(record,now=Date.now()){
  return !!record&&!record.used&&Number.isFinite(record.created)&&now>=record.created&&now-record.created<=MAX_AGE;
}
// In the trusted top-level document: no private JS APIs or storage. Never
// accept name matching. Fail closed if DOM format or chat identity changes.
function composerGuard(jid, phase, text, doc=document){
  const main=doc.querySelector('#main');
  if(!main||!main.isConnected)return {ok:false,reason:'chat'};
  const ids=new Set();
  for(const node of main.querySelectorAll('[data-id]')){
    const match=/^(?:true|false)_([^_]+)_/.exec(node.getAttribute('data-id')||'');
    if(match)ids.add(match[1]);
  }
  if(ids.size!==1||!ids.has(jid))return {ok:false,reason:'chat'};
  // Message nodes alone may briefly belong to a previous chat during a
  // navigation. Require an independent exact identifier on the current
  // conversation container/header or selected conversation row as well.
  const markers=[main,...main.querySelectorAll('header[data-chat-id],header[data-jid],header[data-id]'),...doc.querySelectorAll('#pane-side [aria-selected="true"]')];
  const confirmed=new Set();
  for(const node of markers)for(const attr of ['data-chat-id','data-jid','data-id']){
    const value=node.getAttribute(attr);if(typeof value==='string'&&/^[0-9-]+@(c\.us|lid|s\.whatsapp\.net|g\.us)$/.test(value))confirmed.add(value);
  }
  if(confirmed.size!==1||!confirmed.has(jid))return {ok:false,reason:'chat'};
  const editors=Array.from(main.querySelectorAll('footer [contenteditable="true"][role="textbox"]'));
  if(editors.length!==1||!editors[0].isConnected)return {ok:false,reason:'composer'};
  const editor=editors[0];
  const read=()=>String(editor.innerText??editor.textContent??'').replace(/[\u200b\ufeff]/g,'').trim();
  if(phase==='check')return read()===''?{ok:true}:{ok:false,reason:'draft'};
  if(phase==='insert'){
    if(read()!=='')return {ok:false,reason:'draft'};
    editor.focus();
    if(doc.activeElement!==editor&&!editor.contains(doc.activeElement))return {ok:false,reason:'composer'};
    if(!doc.execCommand('insertText',false,text)||read()!==text)return {ok:false,reason:'draft'};
    return {ok:true};
  }
  if(phase==='send'){
    if(read()!==text)return {ok:false,reason:'draft'};
    const buttons=Array.from(main.querySelectorAll('footer button')).filter(b=>b.getAttribute('data-testid')==='compose-btn-send'||b.querySelector('[data-icon="send"], [data-icon="wds-ic-send-filled"]'));
    if(buttons.length!==1||!buttons[0].isConnected||buttons[0].disabled||buttons[0].getAttribute('aria-disabled')==='true')return {ok:false,reason:'composer'};
    buttons[0].click(); // Submitted to WhatsApp's UI, not confirmed delivery.
    return {ok:true};
  }
  return {ok:false,reason:'composer'};
}
module.exports={noticeData,replyText,noticeAllowed,validRecord,composerGuard,MAX_AGE};
