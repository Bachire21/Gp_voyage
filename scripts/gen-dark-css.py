#!/usr/bin/env python3
"""Génère le bloc « thème sombre » de app/globals.css à partir des couleurs claires codées en dur.
Usage : python3 scripts/gen-dark-css.py   (idempotent : remplace le bloc entre les deux marqueurs)"""
import re, colorsys
P='app/globals.css'
BEGIN='/* === THEME SOMBRE (généré par scripts/gen-dark-css.py, ne pas modifier à la main) === */'
END='/* === FIN THEME SOMBRE === */'
src=open(P).read()
if BEGIN in src: src=src[:src.index(BEGIN)].rstrip()+'\n'
KEEP=('.qr','.switch-knob','.hero-cta','.hero-dot','.btn.google','.gp-avatar')
def hex2rgb(h):
    h=h.lstrip('#')
    if len(h)==3: h=''.join(c*2 for c in h)
    return tuple(int(h[i:i+2],16)/255 for i in (0,2,4))
def lum(h):
    r,g,b=hex2rgb(h); return colorsys.rgb_to_hls(r,g,b)[1]
def dark(h):
    if h.lstrip('#').lower() in ('fff','ffffff'): return '#17211c'
    r,g,b=hex2rgb(h); hh,l,s=colorsys.rgb_to_hls(r,g,b)
    nl=0.11+(1-l)*1.2; ns=s*0.55
    r,g,b=colorsys.hls_to_rgb(hh,min(nl,0.6),ns); return '#%02x%02x%02x'%(round(r*255),round(g*255),round(b*255))
def lighten(h):
    r,g,b=hex2rgb(h); hh,l,s=colorsys.rgb_to_hls(r,g,b)
    nl=0.62+ (0.4-l)*0.5; r,g,b=colorsys.hls_to_rgb(hh,min(max(nl,0.6),0.8),min(s,0.7)); return '#%02x%02x%02x'%(round(r*255),round(g*255),round(b*255))
HEX=re.compile(r'#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b')
out=[]
# on retire les commentaires et les at-rules pour une analyse simple règle par règle
flat=re.sub(r'/\*.*?\*/','',src,flags=re.S)
for m in re.finditer(r'([^{}@]+)\{([^{}]*)\}',flat):
    sel,body=m.group(1).strip(),m.group(2)
    if sel.startswith(':root') or not sel: continue
    sels=[s.strip() for s in sel.split(',')]
    if all(any(s.startswith(k) for k in KEEP) for s in sels): continue
    decls=[d.strip() for d in body.split(';') if d.strip()]
    new=[];bgflip=False
    for d in decls:
        if ':' not in d: continue
        prop,val=d.split(':',1);prop=prop.strip();val=val.strip()
        if prop.startswith('background') or prop.startswith('border') or prop=='outline':
            hexes=[h for h in HEX.findall(val) if lum(h)>0.78]
            if hexes:
                v2=val
                for h in set(hexes): v2=v2.replace(h,dark(h))
                new.append(f'{prop}: {v2}')
                if prop.startswith('background'): bgflip=True
    if bgflip:
        for d in decls:
            if ':' not in d: continue
            prop,val=d.split(':',1)
            if prop.strip()=='color':
                hs=[h for h in HEX.findall(val) if lum(h)<0.45]
                if hs:
                    v2=val
                    for h in set(hs): v2=v2.replace(h,lighten(h))
                    new.append(f'color: {v2}')
    if new:
        keep=[s for s in sels if not any(s.startswith(k) for k in KEEP)]
        out.append(', '.join('[data-theme="dark"] '+s for s in keep)+' { '+'; '.join(new)+'; }')
VARS='''[data-theme="dark"] {
  color-scheme: dark;
  --bg: #0e1511; --card: #17211c; --ink: #e8f0eb; --muted: #9fb2a7; --line: #2a3a31;
  --shadow: 0 1px 2px rgba(0,0,0,.4), 0 4px 14px rgba(0,0,0,.35);
  --green: #1d9a65; --green-soft: #1d3a2c; --alert: #ff8a65; --alert-soft: #3b231b;
}
[data-theme="dark"] input, [data-theme="dark"] textarea, [data-theme="dark"] select { background: #111a15; color: var(--ink); border-color: #34463b; }
[data-theme="dark"] input::placeholder, [data-theme="dark"] textarea::placeholder { color: #7d9086; }
[data-theme="dark"] .btn.secondary { background: transparent; color: #5fd3a0; border-color: #3a6b55; }
[data-theme="dark"] a.inline-link, [data-theme="dark"] .text-link { color: #5fd3a0; }
'''
open(P,'w').write(src+'\n'+BEGIN+'\n'+VARS+'\n'.join(out)+'\n'+END+'\n')
print(len(out),'règles sombres')
