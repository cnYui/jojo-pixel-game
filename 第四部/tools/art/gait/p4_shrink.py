"""把第四部确认过的站立原图（80x64）缩到画面实际大小（约 24 像素高），给走路重画当头和上身。

引擎原来是最近邻缩小，人物一动眼睛、眉毛就时有时无。这里按面积投票取色、补外轮廓，再由 people.py 手工点上眼睛。
"""
import base64
import io
import json
from pathlib import Path

from PIL import Image

DATA = Path(__file__).resolve().parents[3] / '游戏' / 'data'
PART = 0.75                                   # engine/shared/world.js 的 PART_CHAR_SCALE[4]
W, H, PX, PY = 48, 40, 24, 34                 # 和 tools/art/wetpx/gait_rig.py 的画布一致
INK = (17, 21, 18)
SUB = [(i + .5) / 6 for i in range(6)]


def load(name):
    text = (DATA / name).read_text(encoding='utf-8')
    return json.JSONDecoder().raw_decode(text[text.index('{', text.index('=')):])[0]


BODY, META, ACTION = load('body-remaster.js')['actors'], load('data_meta.js')['chars'], load('body-action-remaster.js')


def lum(c):
    return .3 * c[0] + .59 * c[1] + .11 * c[2]


def decode(uri):
    return Image.open(io.BytesIO(base64.b64decode(uri.split(',', 1)[1]))).convert('RGBA')


def cell(cid, action='idle', i=0):
    v = BODY[cid]
    k, w, h, n = v['actions'][action][i]['index'], v['cell']['width'], v['cell']['height'], v['columns']
    return decode(v['image']).crop((k % n * w, k // n * h, k % n * w + w, k // n * h + h))


def nearest(cid, im):
    """引擎原来的画法，作对比用：{(x, y): 颜色}。"""
    v, a, out = BODY[cid], im.load(), {}
    s = PART * META[cid]['top'] / v['heightPx']
    for y in range(H):
        for x in range(W):
            u, t = (x + .5 - PX) / s + v['pivot']['x'], (y + .5 - PY) / s + v['pivot']['y']
            if 0 <= u < im.width and 0 <= t < im.height and a[int(u), int(t)][3] > 127:
                out[x, y] = a[int(u), int(t)][:3]
    return out


def source(cid):
    """(原图, 原图里 1 像素等于画面多少像素, 脚底中心)。没有 80x64 画稿的用 base/ 里按 6 倍拍下来的游戏画面。"""
    if '@' in cid:                            # 角色@服装：取动作图集里那套的站立第一张
        base, skin = cid.split('@')
        v, row = ACTION[base], META[base]['animations'][skin + '_idle']['row']
        w, h = v['cell']
        return decode(v['image']).crop((0, row * h, w, row * h + h)), PART * META[base]['top'] / v['heightPx'], v['pivot']
    if cid in BODY:
        v = BODY[cid]
        return cell(cid), PART * META[cid]['top'] / v['heightPx'], (v['pivot']['x'], v['pivot']['y'])
    return Image.open(Path(__file__).parent / 'base' / f'{cid}.png').convert('RGBA'), 1 / 6, (48 * 6, 52 * 6)


def shrink(cid):
    """{(x, y): (r, g, b)}"""
    im, s, (ox, oy) = source(cid)
    a, out, cover = im.load(), {}, {}
    for y in range(H):
        for x in range(W):
            us = [int((x + o - PX) / s + ox) for o in SUB]
            ts = [int((y + o - PY) / s + oy) for o in SUB]
            hit = [a[u, t][:3] for t in ts for u in us if 0 <= u < im.width and 0 <= t < im.height and a[u, t][3] > 127]
            cover[x, y] = len(hit) / 36
            if len(hit) < 18:
                continue
            groups = []                       # 相近的颜色合成一类再投票；墨线打折，免得脸和衣服被线条吃掉
            for c in hit:
                for g in groups:
                    if sum(abs(i - j) for i, j in zip(c, g[0])) < 48:
                        g.append(c)
                        break
                else:
                    groups.append([c])
            g = max(groups, key=lambda g: len(g) * (.5 if lum(g[0]) < 32 else 1))
            out[x, y] = max(sorted(set(g)), key=g.count)
    solid = dict(out)
    for (x, y), c in cover.items():           # 只盖住一部分的外圈像素，挨着亮色就补成墨线
        if (x, y) in solid or c < .12 or y >= PY:
            continue
        if any(lum(solid[q]) >= 40 for q in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)) if q in solid):
            out[x, y] = INK
    return out


def asis(cid):
    """base/ 里的小东西本来就没有描边，照画面上每个像素的中心取色，个头和样子都不变。"""
    im, s, (ox, oy) = source(cid)
    a = im.load()
    return {(x, y): a[int((x + .5 - PX) / s + ox), int((y + .5 - PY) / s + oy)][:3] for y in range(H) for x in range(W)
            if 0 <= (x + .5 - PX) / s + ox < im.width and 0 <= (y + .5 - PY) / s + oy < im.height
            and a[int((x + .5 - PX) / s + ox), int((y + .5 - PY) / s + oy)][3] > 127}
