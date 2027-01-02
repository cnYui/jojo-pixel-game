"""把一批人缩好并补点后的站立图放大、标上坐标，旁边放原图，画眼睛时照着看。用法：python grid.py 输出.png 角色id ..."""
import sys

from PIL import Image, ImageDraw

from build import patched
from people import P
from p4_shrink import BODY, cell, source

ids, K, X0, Y0, GW, GH = sys.argv[2:], 14, 12, 6, 24, 29
out = Image.new('RGB', (4 * (GW * K + 200), -(-len(ids) // 4) * (GH * K + 24)), (95, 115, 135))
d = ImageDraw.Draw(out)
for n, cid in enumerate(ids):
    P.setdefault(cid, dict(cut=27))
    ox, oy = n % 4 * (GW * K + 200), n // 4 * (GH * K + 24)
    src = cell(cid).crop((16, 4, 62, 64)).resize((46 * 4, 60 * 4), 0) if cid in BODY else source(cid)[0].crop((190, 72, 374, 312))
    out.paste(src, (ox, oy + 20), src)
    ex = ox + 194
    for (x, y), c in patched(cid)[0].items():
        if X0 <= x < X0 + GW and Y0 <= y < Y0 + GH:
            d.rectangle((ex + (x - X0) * K, oy + 18 + (y - Y0) * K, ex + (x - X0) * K + K - 1, oy + 18 + (y - Y0) * K + K - 1), fill=c)
    d.text((ox + 4, oy + 2), cid, fill=(255, 255, 0))
    for g in range(0, GW, 2):
        d.text((ex + g * K, oy + 6), str(g + X0), fill=(220, 230, 240))
    for g in range(0, GH, 2):
        d.text((ex - 14, oy + 18 + g * K), str(g + Y0), fill=(220, 230, 240))
out.save(sys.argv[1])
