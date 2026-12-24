#!/usr/bin/env python3
# ALÓ! · scripts/emojis_letra.py — python3 scripts/emojis_letra.py noto-color-emoji-emoji-400-normal.woff2   (pip install fonttools brotli)
# el Noto Color Emoji completo (COLRv1) → un pedazo por grupo, con los mismos cortes que usa Google
import re,sys,os
from multiprocessing import Pool
from fontTools.ttLib import TTFont
from fontTools import subset
R=''; F=sys.argv[1]
css=open(R+'css/emojis.css',encoding='utf-8').read(); L=re.findall(r'emojis-(\w+)\.woff2\)[^;]*;unicode-range:([^}]+)\}',css)
def uno(x):
    n,r=x; u=set()
    for q in r.split(','):
        a,_,z=q.strip()[2:].partition('-'); u|=set(range(int(a,16),int(z or a,16)+1))
    o=subset.Options(); o.drop_tables+=['SVG ']; o.layout_features=['*']; o.flavor='woff2'; o.hinting=False; o.notdef_outline=False; o.glyph_names=False; o.legacy_kern=False; o.name_IDs=['*']
    f=subset.load_font(F,o); del f['SVG ']; s=subset.Subsetter(o); s.populate(unicodes=u); s.subset(f); d=R+f'fuentes/emojis-{n}.woff2'; subset.save_font(f,d,o); return n,os.path.getsize(d)//1024,f['COLR'].table.BaseGlyphList.BaseGlyphCount
if __name__=='__main__':
    t=0
    for n,k,g in Pool(4).imap(uno,L): print(n,k,'KB',g,'dibujos',flush=True); t+=k
    print(t,'KB en total')
