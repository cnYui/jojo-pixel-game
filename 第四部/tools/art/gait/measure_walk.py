"""量第四部可操控角色原来的走路：头部会变多少像素、脚至少滑多少、步频。只读数据包，不开浏览器。

用法：python -B 第四部/tools/art/gait/measure_walk.py [--sheet 输出.png]
做法：照 engine/shared/atlas.js 的最近邻缩放，把每张走路画到 320x180 画布的实际大小再量。
脚滑取每两张之间最有利的一对落脚点，所以是下限，真实的滑动只会更大。
"""
import argparse
import base64
import io
import json
from pathlib import Path

from PIL import Image

DATA = Path(__file__).resolve().parents[3] / '游戏' / 'data'
PART = 0.75                                   # engine/shared/world.js 的 PART_CHAR_SCALE[4]
W, H, PX, PY = 56, 44, 28, 38
# 速度取各章 G.KITS；川尻没有招式组，用 Actor 的默认值 72
SPEED = dict(josuke=66, okuyasu=62, koichi=68, jotaro4=64, rohan=62, joseph_old=58, yuya=70, kawajiri=72, hayato=56, shigechi=20)


def load(name):
    text = (DATA / name).read_text(encoding='utf-8')
    return json.JSONDecoder().raw_decode(text[text.index('{', text.index('=')):])[0]


BODY, META = load('body-remaster.js')['actors'], load('data_meta.js')['chars']


def cells(cid, action):
    v = BODY[cid]
    sheet = Image.open(io.BytesIO(base64.b64decode(v['image'].split(',', 1)[1]))).convert('RGBA')
    w, h, n = v['cell']['width'], v['cell']['height'], v['columns']
    return [(sheet.crop((f['index'] % n * w, f['index'] // n * h, f['index'] % n * w + w, f['index'] // n * h + h)), f['durationMs'])
            for f in v['actions'][action]]


def shown(cid, cell):
    """游戏里实际看到的像素：{(x, y): 颜色}，脚底中心在 (PX, PY)。"""
    v, src, out = BODY[cid], cell.load(), {}
    s, px, py = PART * META[cid]['top'] / v['heightPx'], v['pivot']['x'], v['pivot']['y']
    for y in range(H):
        for x in range(W):
            u, t = (x + .5 - PX) / s + px, (y + .5 - PY) / s + py
            if 0 <= u < cell.width and 0 <= t < cell.height and src[int(u), int(t)][3] > 127:
                out[x, y] = src[int(u), int(t)]
    return out


def feet(im):
    """最低一行的每段落脚点中心。"""
    low = max(y for _, y in im)
    xs, runs = sorted(x for x, y in im if y == low), []
    for x in xs:
        if runs and runs[-1][-1] == x - 1:
            runs[-1].append(x)
        else:
            runs.append([x])
    return [(r[0] + r[-1]) / 2 for r in runs]


def head(im, rows=9):
    top = min(y for _, y in im)
    return {(x, y - top): c for (x, y), c in im.items() if y < top + rows}


def changed(frames):
    """头部逐张和第一张比（允许整体平移），返回 (会变的像素数, 头部像素数)。"""
    ref, out = head(frames[0]), set()
    for im in frames[1:]:
        q = head(im)
        out |= min(({k for k in set(ref) | {(x + dx, y + dy) for x, y in q} if ref.get(k) != q.get((k[0] - dx, k[1] - dy))}
                    for dx in (-2, -1, 0, 1, 2) for dy in (-1, 0, 1)), key=len)
    return len(out), len(ref)


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--sheet', type=Path)
    a = ap.parse_args()
    rows = []
    for cid, speed in SPEED.items():
        walk = cells(cid, 'walk')
        ims, dur = [shown(cid, c) for c, _ in walk], [ms / 1000 for _, ms in walk]
        idle = [shown(cid, c) for c, _ in cells(cid, 'idle')]
        f = [feet(i) for i in ims]
        slide = sum(min(abs(v + speed * d - u) for u in f[i] for v in f[(i + 1) % len(f)]) for i, d in enumerate(dur))
        (c, n), (ic, _) = changed(ims), changed(idle)
        print(f'{cid:11s} 高 {PY - min(y for _, y in ims[0])} 速度 {speed} 步频 {2 / sum(dur):.2f} 步/秒 一步走 {speed * sum(dur) / 2:.1f} '
              f'两脚最大间距 {max(max(x) - min(x) for x in f):.0f} 脚至少滑 {slide / (speed * sum(dur)):.0%} '
              f'走路头部会变 {c}/{n} 站立说话头部会变 {ic}/{n}')
        rows.append([idle[0]] + ims)
    if a.sheet:
        k = 8
        out = Image.new('RGB', (36 * k * 9, 32 * k * len(rows)), (120, 140, 160))
        for r, row in enumerate(rows):
            for i, im in enumerate(row):
                for (x, y), c in im.items():
                    if 10 <= x < 46 and 8 <= y < 40:
                        out.paste(c[:3], ((x - 10 + i * 36) * k, (y - 8 + r * 32) * k, (x - 9 + i * 36) * k, (y - 7 + r * 32) * k))
        out.save(a.sheet)


if __name__ == '__main__':
    main()
