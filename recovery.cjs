'use strict';

// Narrow allowlist: never retry certificate, login, proxy-policy, blocked or aborted requests.
const { isTrusted }=require('./policy.cjs');
const TRANSIENT = new Map([
  [-7,'ERR_TIMED_OUT'],[-21,'ERR_NETWORK_CHANGED'],[-100,'ERR_CONNECTION_CLOSED'],
  [-101,'ERR_CONNECTION_RESET'],[-102,'ERR_CONNECTION_REFUSED'],[-103,'ERR_CONNECTION_ABORTED'],
  [-105,'ERR_NAME_NOT_RESOLVED'],[-106,'ERR_INTERNET_DISCONNECTED'],
  [-109,'ERR_ADDRESS_UNREACHABLE'],[-118,'ERR_CONNECTION_TIMED_OUT'],[-137,'ERR_NAME_RESOLUTION_FAILED']
]);
const names = new Set(TRANSIENT.values());
function transientFailure(error) {
  if(typeof error==='number')return TRANSIENT.has(error);
  if(typeof error==='string')return names.has(error);
  if(error&&typeof error==='object'){
    // An explicit numeric code is authoritative, even if a string contradicts it.
    if(Number.isInteger(error.errno))return TRANSIENT.has(error.errno);
    return names.has(error.code);
  }
  return false;
}
function recoverableNavigation(code,url,isMainFrame){return isMainFrame===true&&isTrusted(url)&&transientFailure(code);}
function desktopSession(env=process.env,argv=process.argv) {
  const explicit=argv.find(value=>/^--ozone-platform=(wayland|x11)$/.test(value));
  if(explicit)return explicit.split('=')[1];
  const session=env.XDG_SESSION_TYPE?.toLowerCase();
  if(session==='wayland'||session==='x11')return session;
  if(env.WAYLAND_DISPLAY)return 'wayland';
  if(env.DISPLAY)return 'x11';
  return 'unknown';
}

// Do not attempt to replace a page while it is being used for a known call,
// download, screen-selection, protected session or another navigation.
function canRecoverPage({quitting,resetting,locked,contents,callCount,downloads,choosingCapture}){
  if(quitting||resetting||locked||callCount||downloads||choosingCapture||!contents)return false;
  try{return !contents.isDestroyed()&&!contents.isCrashed()&&!contents.isLoadingMainFrame()&&!contents.isCurrentlyAudible();}
  catch{return false;}
}

function createRecovery({online,canReload,reload,onState=()=>{},setTimer=setTimeout,clearTimer=clearTimeout,
  delays=[2000,5000,10000,20000,30000,60000],waitDelay=15000,resumeDelay=2000}) {
  let timer=null,pending=false,running=false,suspended=false,stopped=false,attempts=0,generation=0,status='idle';
  const safe=(fn,fallback)=>{try{return fn();}catch{return fallback;}};
  function publish(value){
    if(status===value)return;
    status=value;safe(()=>onState(value));
  }
  function cancelTimer(){if(timer!==null){clearTimer(timer);timer=null;}}
  function clear(value){
    cancelTimer();generation++;pending=false;running=false;attempts=0;
    if(!stopped)publish(value);
  }
  function schedule(override){
    if(stopped||!pending||running||suspended||timer!==null)return;
    const available=safe(online,false);
    const permitted=available&&safe(canReload,false);
    publish(!available?'offline':!permitted?'deferred':'retrying');
    const delay=!available||!permitted?waitDelay:(override??delays[Math.min(attempts,delays.length-1)]);
    timer=setTimer(()=>{timer=null;void tick();},delay);
    timer?.unref?.();
  }
  async function tick(){
    if(stopped||suspended||!pending||running)return;
    if(!safe(online,false)||!safe(canReload,false)){schedule();return;}
    running=true;attempts++;
    const token=++generation;
    publish('retrying');
    let result;
    try{result=await reload();}catch(error){result={ok:false,error};}
    if(stopped||token!==generation)return;
    running=false;
    if(result?.ok){clear('loaded');return;}
    if(transientFailure(result?.error)){pending=true;if(suspended)publish('paused');else schedule();return;}
    // An unrecognized or security-related failure never gets retried automatically.
    clear('error');
  }
  return {
    fail(error){
      if(stopped||!transientFailure(error))return false;
      pending=true;
      if(suspended)publish('paused');else schedule();
      return true;
    },
    loading(){if(!stopped)clear('loading');},
    success(){if(!stopped)clear('loaded');},
    error(){if(!stopped)clear('error');},
    suspend(){if(stopped)return;suspended=true;cancelTimer();if(pending)publish('paused');},
    resume(){if(stopped)return;suspended=false;if(pending)schedule(resumeDelay);},
    stop(){stopped=true;cancelTimer();generation++;pending=false;running=false;},
    status:()=>status,
    isPending:()=>pending
  };
}
module.exports={transientFailure,recoverableNavigation,desktopSession,canRecoverPage,createRecovery};
