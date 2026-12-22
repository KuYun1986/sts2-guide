"""Compact colour samples from the guide's existing transparent thumbnails."""
from PIL import Image
from pathlib import Path
import json,base64
site=Path(__file__).resolve().parents[1]/'site'
prints={}
for m in json.loads((site/'monsters.json').read_text())['monsters']:
    if '夥伴' in m['region'] or m.get('artNote') or m['hp']=='9999':continue
    im=Image.open(site/'art/monsters'/(m['id'].lower()+'.webp')).convert('RGBA')
    aspect=im.width/im.height
    thumb=im.resize((16,16),Image.Resampling.LANCZOS)
    cells=bytearray()
    cutoff=min(175,sorted(thumb.getpixel((i%16,i//16))[3] for i in range(256))[-32]-1)
    for i in range(256):
        r,g,b,a=thumb.getpixel((i%16,i//16))
        if a>max(80,cutoff):cells.extend([i,r,g,b])
    if len(cells)>=64:
        prints[m['id']]=[round(aspect,4),base64.b64encode(cells).decode()]
(site/'monsterPrints.json').write_text(json.dumps(prints,separators=(',',':')))
print(len(prints),'monster fingerprints')
