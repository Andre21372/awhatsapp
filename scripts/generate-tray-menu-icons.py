#!/usr/bin/env python3
"""Generate original monochrome menu glyphs for AWhatsapp (development only)."""
import base64
import io
import json
import math
from pathlib import Path
from PIL import Image, ImageDraw

SIZE = 64
SCALE = 4
def xy(point):
    return tuple(round(v*SCALE) for v in point)

def make_icon(action, dark):
    im = Image.new("RGBA", (SIZE*SCALE, SIZE*SCALE))
    draw = ImageDraw.Draw(im)
    fg = (255,255,255,255) if dark else (0,0,0,255)
    def line(points, width=5, color=fg):
        draw.line([xy(p) for p in points], fill=color, width=round(width*SCALE), joint="curve")
    def circle(x,y,r,width=5,fill=None):
        box=xy((x-r,y-r,x+r,y+r))
        draw.ellipse(box, fill=fill, outline=fg if fill is None else None, width=round(width*SCALE))
    if action in ("show","hide"):
        # Smooth almond-shaped eye, pupil and optional diagonal slash.
        top=[(6+52*t/64,32-17*math.sin(math.pi*t/64)) for t in range(65)]
        bottom=[(6+52*t/64,32+17*math.sin(math.pi*t/64)) for t in reversed(range(65))]
        line(top+bottom+[top[0]],5)
        circle(32,32,8,fill=fg)
        if action=="hide":
            line([(11,9),(53,55)],10,(0,0,0,0))
            line([(11,9),(53,55)],5)
    elif action=="settings":
        # Eight teeth and a clear central cutout.
        pts=[]
        for i in range(64):
            a=2*math.pi*i/64
            r=27 if i%8 in (2,3,4,5) else 21
            pts.append(xy((32+r*math.cos(a),32+r*math.sin(a))))
        draw.polygon(pts, fill=fg)
        draw.ellipse(xy((23,23,41,41)),fill=(0,0,0,0))
    elif action=="about":
        circle(32,32,25)
        circle(32,20,3.8,fill=fg)
        line([(32,30),(32,46)],5)
    elif action=="quit":
        # Conventional power symbol, no dependency on AMusic assets.
        draw.arc(xy((9,9,55,55)), start=310, end=230, fill=fg, width=5*SCALE)
        line([(32,5),(32,31)],5)
    else:
        raise ValueError(action)
    result=io.BytesIO()
    im.resize((SIZE,SIZE),Image.Resampling.LANCZOS).save(result,format="PNG",optimize=True)
    return base64.b64encode(result.getvalue()).decode("ascii")

data={theme:{action:make_icon(action,theme=="dark") for action in ("show","hide","settings","about","quit")} for theme in ("light","dark")}
path=Path(__file__).resolve().parents[1]/"tray-menu-icons.cjs"
path.write_text("""'use strict';
// Generated from original vector-like drawing primitives in scripts/generate-tray-menu-icons.py.
// No external assets or runtime dependencies.
const pngs = """+json.dumps(data,indent=2)+""";

function menuIconData(action, dark) {
  const icons=pngs[dark?'dark':'light'];
  return Object.hasOwn(icons,action)?Buffer.from(icons[action],'base64'):null;
}

// Cache native images by theme and command; an unsupported icon is optional.
function createMenuIconProvider(nativeImage) {
  const cache=new Map();
  return (action,dark)=>{
    const key=(dark?'dark:':'light:')+action;
    if(cache.has(key))return cache.get(key);
    const png=menuIconData(action,dark);
    if(!png)return undefined;
    try {
      const icon=nativeImage.createFromBuffer(png);
      if(!icon.isEmpty()){cache.set(key,icon);return icon;}
    } catch { /* the desktop may not support native menu icons */ }
    return undefined;
  };
}
module.exports={menuIconData,createMenuIconProvider};
""",encoding="utf-8")
