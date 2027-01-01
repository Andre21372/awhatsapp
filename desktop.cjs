'use strict';

const path = require('node:path');
const crypto = require('node:crypto');

const DEFAULT_ZOOM = 1;
const MIN_ZOOM = 0.6;
const MAX_ZOOM = 2;
const PIN_PARAMS = { N: 16384, r: 8, p: 1 };

function zoomValue(value) {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round(value * 100) / 100)) : DEFAULT_ZOOM;
}

function readBounds(value) {
  if (!value || !['x','y','width','height'].every(k => Number.isInteger(value[k]))) return null;
  if (value.width < 420 || value.height < 450 || value.width > 16000 || value.height > 16000) return null;
  return { x: value.x, y: value.y, width: value.width, height: value.height };
}

function visibleBounds(saved, displays) {
  const b = readBounds(saved);
  if (!b) return {};
  const overlap = d => Math.max(0, Math.min(b.x+b.width, d.x+d.width)-Math.max(b.x,d.x)) *
    Math.max(0, Math.min(b.y+b.height,d.y+d.height)-Math.max(b.y,d.y));
  const display = [...displays].sort((a,b) => overlap(b)-overlap(a))[0];
  if (!display || overlap(display) < 120*80) return {};
  const width = Math.min(b.width, Math.max(420, display.width));
  const height = Math.min(b.height, Math.max(450, display.height));
  return { width, height,
    x: Math.max(display.x, Math.min(b.x, display.x+display.width-width)),
    y: Math.max(display.y, Math.min(b.y, display.y+display.height-height)) };
}

function validPinRecord(record) {
  return record && /^[a-f0-9]{32}$/.test(record.salt) && /^[a-f0-9]{64}$/.test(record.hash);
}
function validPin(pin) { return typeof pin === 'string' && /^\d{4,12}$/.test(pin); }
function makePin(pin) {
  if (!validPin(pin)) throw Error('PIN must contain 4–12 digits.');
  const salt = crypto.randomBytes(16).toString('hex');
  return { salt, hash: crypto.scryptSync(pin, Buffer.from(salt,'hex'), 32, PIN_PARAMS).toString('hex') };
}
function verifyPin(pin, record) {
  if (!validPin(pin) || !validPinRecord(record)) return false;
  const actual = crypto.scryptSync(pin, Buffer.from(record.salt,'hex'), 32, PIN_PARAMS);
  return crypto.timingSafeEqual(actual, Buffer.from(record.hash,'hex'));
}
function pinGate(now = Date.now) {
  let failures = 0, blockedUntil = 0;
  return {
    attempt(pin, record) {
      if (now() < blockedUntil) return { ok:false, wait: Math.ceil((blockedUntil-now())/1000) };
      if (verifyPin(pin, record)) { failures=0; blockedUntil=0; return {ok:true}; }
      failures++;
      if (failures >= 5) { blockedUntil=now()+30000; failures=0; }
      return {ok:false, wait:Math.max(0, Math.ceil((blockedUntil-now())/1000))};
    }
  };
}

function preferences(raw = {}) {
  return {
    startMinimized: raw.startMinimized === true, closeToTray: raw.closeToTray === true,
    dnd: raw.dnd === true, privacy: raw.privacy === true, quickReply: raw.quickReply === true,
    spellcheck: raw.spellcheck !== false, zoom: zoomValue(raw.zoom),
    downloadDir: typeof raw.downloadDir==='string' && path.isAbsolute(raw.downloadDir) ? raw.downloadDir : '',
    bounds: readBounds(raw.bounds), maximized: raw.maximized === true,
    pin: validPinRecord(raw.pin) ? {salt:raw.pin.salt,hash:raw.pin.hash} : null,
    checkUpdates: raw.checkUpdates === true
  };
}

function spellLanguages(preferred, available) {
  const normalized = s => String(s).replace(/_/g,'-').split(/[.@]/)[0].toLowerCase();
  const result = [];
  for (const locale of preferred) {
    const n=normalized(locale);
    const match=available.find(s=>normalized(s)===n) || available.find(s=>normalized(s).split('-')[0]===n.split('-')[0]);
    if (match && !result.includes(match)) result.push(match);
  }
  return result.length ? result : available.filter(s=>normalized(s)==='en-us').slice(0,1);
}

function safeFilename(filename) {
  const name=String(filename||'').split(/[\\/]/).pop().replace(/[\x00-\x1f\x7f]/g,'').trim().slice(0,200);
  return !name || name==='.' || name==='..' ? 'download' : name;
}

function compareVersions(a,b) {
  const parse=v=>/^v?(\d+)\.(\d+)\.(\d+)$/.exec(String(v));
  const x=parse(a),y=parse(b);
  if (!x || !y) return null;
  for(let i=1;i<=3;i++) if(Number(x[i])!==Number(y[i])) return Math.sign(Number(x[i])-Number(y[i]));
  return 0;
}
function releaseResult(data,current) {
  if (!data || data.draft || data.prerelease) return { status:'unavailable' };
  const comparison=compareVersions(data.tag_name,current);
  if (comparison===null) return {status:'unavailable'};
  return {status:comparison>0?'available':'current', version:data.tag_name.replace(/^v/,'')};
}

const glyphs = {
  '0':['111','101','101','101','111'], '1':['010','110','010','010','111'],
  '2':['111','001','111','100','111'], '3':['111','001','111','001','111'],
  '4':['101','101','111','001','001'], '5':['111','100','111','001','111'],
  '6':['111','100','111','101','111'], '7':['111','001','010','010','010'],
  '8':['111','101','111','101','111'], '9':['111','101','111','001','111'],
  '+':['000','010','111','010','000']
};
function badgeBitmap(bitmap, count) {
  const out=Buffer.from(bitmap);
  if (out.length!==64*64*4 || !(count>0)) return out;
  const label=count>9?'9+':String(count);
  const pixel=(x,y,b,g,r,a=255)=>{ if(x>=0&&y>=0&&x<64&&y<64){const p=(y*64+x)*4;out[p]=b;out[p+1]=g;out[p+2]=r;out[p+3]=a;} };
  const cx=47,cy=16;
  for(let y=0;y<35;y++) for(let x=28;x<64;x++){
    const d=(x-cx)**2+(y-cy)**2;
    if(d<=16**2) pixel(x,y,38,38,190);
    else if(d<=17**2) pixel(x,y,255,255,255);
  }
  const scale=3, width=(label.length*4-1)*scale, startX=Math.round(cx-width/2),startY=Math.round(cy-15/2);
  [...label].forEach((ch,i)=>glyphs[ch].forEach((row,y)=>[...row].forEach((v,x)=>{
    if(v==='1')for(let dy=0;dy<scale;dy++)for(let dx=0;dx<scale;dx++)pixel(startX+i*12+x*scale+dx,startY+y*scale+dy,255,255,255);
  })));
  return out;
}
module.exports={zoomValue,readBounds,visibleBounds,validPin,makePin,verifyPin,pinGate,preferences,spellLanguages,safeFilename,compareVersions,releaseResult,badgeBitmap};
