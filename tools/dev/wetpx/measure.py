"""量走路：脚滑、步频、头和上身有没有变样、人物在屏幕上有没有来回跳。

先抓图：python tools/dev/wetpx/capture.py --out 目录 --every 1 --frames 200
再量：  python tools/dev/wetpx/measure.py 目录 [角色id] [data/gait.js]
直接看画面：把图集里的那张和截图逐像素对一遍，确认画出来的就是它；脚滑按鞋底那一行在地面上的落点算。
"""
import base64
import io
import json
import sys
from pathlib import Path

from PIL import Image

out, cid = Path(sys.argv[1]), sys.argv[2] if len(sys.argv) > 2 else 'jotaro'
text = Path(sys.argv[3] if len(sys.argv) > 3 else 'data/gait.js').read_text(encoding='utf-8')
spec = json.loads(text[text.index('{'):text.rindex('}') + 1])[cid]
sheet = Image.open(io.BytesIO(base64.b64decode(spec['image'].split(',')[1]))).convert('RGBA')
w, h = spec['cell']
px, py = spec['pivot']
log = json.loads((out / 'log.json').read_text())['log']


def cel(s):
    c = spec['clips'][s['gear']]
    i = int(s['cel'] // 1) % c['frames']
    return sheet.crop((i * w, c['row'] * h, i * w + w, c['row'] * h + h)), i, c['frames']


def runs(im):
    """鞋底那一行的连续墨点段，坐标相对人物。"""
    a = im.getchannel('A').load()
    xs = [x for x in range(w) if a[x, py - 1]]
    res = []
    for x in xs:
        if res and x == res[-1][1] + 1:
            res[-1][1] = x
        else:
            res.append([x, x])
    return [(p - px, q - px) for p, q in res]


steps = [s for s in log if s['gear']]
dist = slide = turns = hops = 0
heads = set()
for a, b in zip(steps, steps[1:]):
    (ia, na, n), (ib, nb, _) = cel(a), cel(b)
    xa, xb = a['sx'] + a['camR'], b['sx'] + b['camR']
    dist += abs(xb - xa)
    turns += nb < na
    hops += a['camR'] != b['camR'] and a['sx'] != b['sx']      # 只算镜头跟着走的时候
    # 同一只脚：前后两张的落点段有重叠时，两端同时往一个方向移就是滑
    worst = 0
    for p, q in runs(ia):
        for r, s in runs(ib):
            d0, d1 = r + xb - p - xa, s + xb - q - xa
            if abs(d0) < 6 and abs(d1) < 6 and d0 * d1 > 0:
                worst = max(worst, min(abs(d0), abs(d1)))
    slide += worst
for name, c in spec['clips'].items():
    for i in range(c['frames']):
        im = sheet.crop((i * w, c['row'] * h, i * w + w, c['row'] * h + h))
        top = im.getbbox()[1]
        heads.add(im.crop((0, top, w, top + 10)).tobytes())
bad = total = 0
for i, s in enumerate(log):
    f = out / f'{i:04d}.png'
    if not s['gear'] or i % 7 or not f.exists():
        continue
    shot, im = Image.open(f).convert('RGB'), cel(s)[0]
    for y in range(h):
        for x in range(w):
            r, g, b, al = im.getpixel((x, y))
            u, v = s['sx'] + x - px, round(s['y']) + y - py
            if al and 0 <= u < 320 and 0 <= v < 180:
                total += 1
                bad += max(abs(p - q) for p, q in zip(shot.getpixel((u, v)), (r, g, b))) > 3
sec = len(steps) / 60
print(json.dumps({'步态': sorted({s['gear'] for s in steps}), '走过像素': dist, '脚滑像素': slide, '脚滑占比': f'{slide / max(1, dist):.0%}',
                  '每秒步数': round(2 * dist / sec / spec['clips'][steps[-1]['gear']]['frames'], 2), '一步像素': spec['clips'][steps[-1]['gear']]['frames'] / 2,
                  '头部不同样子的张数': len(heads), '镜头跟随时左右跳': hops, '截图与图集不符的像素': f'{bad}/{total}'}, ensure_ascii=False))
