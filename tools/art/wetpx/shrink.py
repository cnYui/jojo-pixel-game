"""把 80x64 的站立原图缩到游戏里的实际大小：挑保留哪些行和列，而不是隔一个丢一个，先保住眼睛。

头和身体分开挑。返回字符网格和配色，供人手修脸；每个角色只取一张站立图，走路的头和上身都用它。
"""
import base64
import io
import json
from pathlib import Path

from PIL import Image

KEYS = 'KABCDEFGHIJLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'


def load_js(path, name):
    t = Path(path).read_text(encoding='utf-8')
    i = t.index(name)
    return json.JSONDecoder().raw_decode(t[t.index('{', i):])[0]


def cel(actor, index):
    im = Image.open(io.BytesIO(base64.b64decode(actor['image'].split(',')[1]))).convert('RGBA')
    w, h, n = actor['cell']['width'], actor['cell']['height'], actor['columns']
    x, y = index % n * w, index // n * h
    return im.crop((x, y, x + w, y + h))


def lum(p):
    return (p[0] * 3 + p[1] * 6 + p[2]) / 10


def skin(p):
    return p[3] > 99 and p[0] > 170 and 105 < p[1] < 225 and p[0] - p[2] > 35 and p[2] > 70


def eye_marks(im, head):
    """脸上的眼白和黑眼珠：左右邻近有肤色的亮点、暗点。"""
    px, res = im.load(), []
    for y in range(head[1], head[3]):
        for x in range(head[0] + 1, head[2] - 1):
            p = px[x, y]
            if p[3] < 100 or skin(p):
                continue
            near = sum(skin(px[u, v]) for u in range(max(0, x - 2), min(im.width, x + 3)) for v in range(max(0, y - 1), min(im.height, y + 2)))
            if near >= 5 and (lum(p) > 205 or lum(p) < 90):
                res.append((x, y))
    return res


def choose(n_src, n_dst, gain, slack=1):
    """从 n_src 条里按顺序挑 n_dst 条，每条离等距位置不超过 slack，使 gain 之和最大。"""
    ideal = [(i + 0.5) * n_src / n_dst - 0.5 for i in range(n_dst)]
    best = {-1: (0.0, [])}
    for q in ideal:
        nxt = {}
        for last, (score, path) in best.items():
            for s in range(max(last + 1, round(q) - slack), min(n_src - 1, round(q) + slack) + 1):
                v = score + gain[s] - 0.25 * abs(s - q)
                if s not in nxt or v > nxt[s][0]:
                    nxt[s] = (v, path + [s])
        best = nxt
    return max(best.values())[1]


def shrink(im, pivot, ratio, height, head_ratio=0.34):
    box = im.getbbox()
    a = im.crop(box)
    W, H = a.size
    w = max(3, round(W * ratio))
    hs, hd = round(H * head_ratio), round(height * head_ratio)
    px = a.load()
    marks = eye_marks(a, (0, 0, W, hs))

    def rows(y0, y1, n):
        gain = [0.0] * (y1 - y0)
        for y in range(y0, y1):
            if y > y0:
                gain[y - y0] += 0.02 * sum(px[x, y] != px[x, y - 1] for x in range(W))
            gain[y - y0] += 0.8 * sum(1 for m in marks if m[1] == y)
        return [y0 + k for k in choose(y1 - y0, n, gain)]

    def cols(y0, y1):
        gain = [0.0] * W
        for x in range(W):
            gain[x] = 0.6 * sum(1 for m in marks if m[0] == x and y0 <= m[1] < y1)
            if x:
                gain[x] += 0.02 * sum(px[x, y] != px[x - 1, y] for y in range(y0, y1))
        return choose(W, w, gain)

    out = Image.new('RGBA', (w, height))
    for ys, xs, top in ((rows(0, hs, hd), cols(0, hs), 0), (rows(hs, H, height - hd), cols(hs, H), hd)):
        for j, y in enumerate(ys):
            for i, x in enumerate(xs):
                if px[x, y][3] > 99:
                    out.putpixel((i, top + j), px[x, y][:3] + (255,))
    left = round((box[0] - pivot[0]) * ratio)
    return out, left


def grid(im):
    """图转字符网格，墨线固定用 K，其余按出现次数排。"""
    count = {}
    for p in im.getdata():
        if p[3] > 99:
            count[p[:3]] = count.get(p[:3], 0) + 1
    order = sorted(count, key=lambda c: (lum(c) > 30, -count[c]))
    pal = {KEYS[i]: '#%02x%02x%02x' % c for i, c in enumerate(order)}
    back = {c: KEYS[i] for i, c in enumerate(order)}
    px = im.load()
    return [''.join(back[px[x, y][:3]] if px[x, y][3] > 99 else '.' for x in range(im.width)) for y in range(im.height)], pal
