'use strict';

// Remember only successful updates; no native operation if the displayed state is unchanged.
function cachedEffect() {
  let hasValue=false, previous, result;
  return {
    apply(key, effect, force=false) {
      if(!force && hasValue && Object.is(key,previous)) return result;
      let next;
      try{next=effect();}catch(error){hasValue=false;throw error;}
      // Some Electron APIs report lack of support using false instead of throwing.
      if(next!==false){hasValue=true;previous=key;result=next;}
      else {hasValue=false;result=undefined;}
      return next;
    },
    reset(){hasValue=false;previous=undefined;result=undefined;}
  };
}
function trayImageKey(theme, count) {
  return theme+':'+(count>9?'9+':Math.max(0,count));
}

// One scheduled publish at a time; no wakeups while the consumer is hidden or closed.
function coalescedPublisher({canSend,send,delay=250,setTimer=setTimeout,clearTimer=clearTimeout}) {
  let pending=false,timer=null;
  const available=()=>{try{return canSend();}catch{return false;}};
  function cancel(){if(timer!==null){clearTimer(timer);timer=null;}}
  function flush(){
    cancel();
    if(!pending||!available())return false;
    try{send();pending=false;return true;}catch{return false;}
  }
  function mark(){
    pending=true;
    if(!available()||timer!==null)return;
    timer=setTimer(()=>{timer=null;flush();},delay);
  }
  return {mark,flush,cancel};
}

function trimDownloadHistory(records, limit=100){
  let completed=0;
  // Never evict active downloads. Bound completed entries even when many finish together.
  return records.filter(record=>record.item || ++completed<=limit);
}

function dismissTrackedNotice(active, notice){
  if(!notice)return;
  active.delete(notice);
  try{notice.close();}catch{}
}

module.exports={cachedEffect,trayImageKey,coalescedPublisher,trimDownloadHistory,dismissTrackedNotice};
