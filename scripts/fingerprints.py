"""Regenerate small recognition features from the same snapshot as data.js."""
import base64
import json
import os
import subprocess
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
from pathlib import Path
from PIL import Image

db = json.loads(Path('site/data.json').read_text())
base = f"https://raw.githubusercontent.com/ptrlrd/spire-codex/{db['revision']}/"
def read(path):
    if 'VISION_DATA' in os.environ:
        return (Path(os.environ['VISION_DATA']) / path.split('images/')[-1].split('zht/')[-1]).read_bytes()
    return subprocess.check_output(['curl','-fsSL','--retry','2',base+path])

def fingerprint(item):
    name, path = item
    with Image.open(BytesIO(read('backend/static/images/'+path+'.png'))) as im:
        # Record coarse cell colour averages and coverage, no full-size art.
        cells = im.convert('RGBA').resize((9,9),Image.Resampling.BOX)
        return name,base64.b64encode(cells.tobytes()).decode()

paths = {r['id']:'relics/'+r['id'].lower() for r in db['relics']
         if r['id'] not in ('NEOWS_SACRIFICE','DOWSING_ROD')}
acts = {boss:act['index']+1 for act in json.loads(read('data/zht/acts.json')) for boss in act['bosses']}
bosses = {boss:'misc/bosses/'+boss.lower() for boss in acts}
characters = {h['id']:'ui/characters/character_icon_'+h['id'] for h in db['heroes']}
with ThreadPoolExecutor(5) as pool:
    def collect(mapping):
        return dict(pool.map(fingerprint,mapping.items()))
    data = dict(acts=acts, bosses=collect(bosses), heroes=collect(characters), relics=collect(paths))
Path('site/vision.json').write_text(json.dumps(data,indent=1)+'\n')
