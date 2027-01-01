'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {noticeData,replyText,noticeAllowed,validRecord,composerGuard,MAX_AGE}=require('./quick-reply.cjs');
const jid='31612345678@c.us', id='aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
const payload={id,tag:jid,title:'Example',body:'Hello'};
test('only exact known conversation tag, never sender/display name',()=>{
 assert.equal(noticeData(payload).jid,jid);
 for(const tag of ['Example','chat:'+jid,jid+'x','31612345678','status@broadcast','12345@newsletter',''])assert.equal(noticeData({...payload,tag}),null);
 for(const value of [null,{...payload,id:'other'},{...payload,title:''},{...payload,body:'x'.repeat(2001)}])assert.equal(noticeData(value),null);
 assert.equal(noticeData({...payload,tag:'12345-12345@g.us'}).jid,'12345-12345@g.us');
});
test('reply is explicit bounded single-line text',()=>{
 assert.equal(replyText(' hello 🙂 '),'hello 🙂');
 for(const raw of [null,'','  ','hello\nworld','x'.repeat(1001),'hi\u0000'])assert.equal(replyText(raw),null);
});
test('privacy, lock, DND, unsupported desktop, call and offline disable replies',()=>{
 const good={enabled:true,actions:true};assert.equal(noticeAllowed(good),true);
 for(const settings of [{enabled:false},{actions:false},{privacy:true},{locked:true},{dnd:true},{online:false},{call:true}])assert.equal(noticeAllowed({...good,...settings}),false);
});
test('expired, future or consumed notifications cannot send',()=>{
 assert.equal(validRecord({created:100},100),true);assert.equal(validRecord({created:100},100+MAX_AGE+1),false);
 assert.equal(validRecord({created:100,used:true},100),false);assert.equal(validRecord({created:100},99),false);
});
function fixture({ids=[jid],draft='',editors=1,buttons=1,disabled=false,accept=true,marker=jid}={}){
 let clicks=0,inserts=0;
 const editor={innerText:draft,isConnected:true,focus(){doc.activeElement=this;},contains(){return false;}};
 const send={isConnected:true,disabled,getAttribute:k=>k==='data-testid'?'compose-btn-send':null,querySelector:()=>null,click(){clicks++;}};
 const main={isConnected:true,getAttribute:k=>k==='data-chat-id'?marker:null,querySelectorAll:s=>s.startsWith('header')?[]:s==='[data-id]'?ids.map(i=>({getAttribute:()=> 'false_'+i+'_1234'})):s.startsWith('footer [')?Array(editors).fill(editor):Array(buttons).fill(send)};
 const doc={querySelector:s=>s==='#main'?main:null,querySelectorAll:()=>[],execCommand:(cmd,_,text)=>{inserts++;if(accept)editor.innerText=text;return accept;}};
 return {doc,editor,main,clicks:()=>clicks,inserts:()=>inserts};
}
test('only matched, empty, unambiguous chat and exact text can submit',()=>{
 const f=fixture();assert.equal(composerGuard(jid,'check','hello',f.doc).ok,true);assert.equal(composerGuard(jid,'insert','hello',f.doc).ok,true);
 assert.equal(composerGuard(jid,'send','hello',f.doc).ok,true);assert.equal(f.clicks(),1);
});
test('other chat, mixed identifiers, no messages, ambiguous editor or existing draft: no insertion or send',()=>{
 for(const opts of [{ids:['31699999999@c.us']},{ids:[jid,'31699999999@c.us']},{ids:[]},{marker:null},{marker:'31699999999@c.us'},{editors:2},{draft:'existing'}]){
  const f=fixture(opts);assert.equal(composerGuard(jid,'insert','hello',f.doc).ok,false);assert.equal(f.inserts(),0);assert.equal(f.clicks(),0);
 }
});
test('changed draft, changed target, missing or ambiguous send control cannot submit',()=>{
 for(const opts of [{draft:'different'},{ids:['31699999999@c.us'],draft:'hello'},{draft:'hello',buttons:0},{draft:'hello',buttons:2},{draft:'hello',disabled:true}]){
  const f=fixture(opts);assert.equal(composerGuard(jid,'send','hello',f.doc).ok,false);assert.equal(f.clicks(),0);
 }
});
