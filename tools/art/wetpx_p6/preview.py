"""出底稿对照图：80x64 原图、站姿、正常走的八张。用法：preview.py 输出.png id [id ...]"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw
import rig
from derive import STILLS

Z = 6
out, ids = sys.argv[1], sys.argv[2:]
im = Image.new('RGB', (200 + 10 * 30 * Z, len(ids) * 34 * Z), (90, 110, 90))
d = ImageDraw.Draw(im)
for j, cid in enumerate(ids):
    who = rig.load(cid)
    art = STILLS / f'{cid}.png'
    if not art.exists():                       # 白蛇没有单独的站姿原图，用图集第一格
        art = STILLS.parents[2] / 'assets/p6/generated/characters/enemy-motion' / f'{cid}.png'
    src = Image.open(art).convert('RGBA').crop((18, 2, 58, 62)).resize((132, 198), 0)
    im.paste(src, (0, j * 34 * Z), src)
    st, wk = rig.stand(who), rig.draw(who, 'walk' if 0 < float(who['opt'].get('速', [0])[0]) <= 46 else 'stride')
    cells = [st.flatten(0)] + [wk.flatten(round(k * wk.count / 9) % wk.count) for k in range(9)]
    for k, c in enumerate(cells):
        c = c.crop((9, 2, 39, 36)).resize((30 * Z, 34 * Z), 0)
        im.paste(c, (140 + k * 30 * Z, j * 34 * Z), c)
    d.text((2, j * 34 * Z + 2), cid, fill='yellow')
im.save(out)
