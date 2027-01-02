"""给一个第六部人物出底稿：80x64 站姿原图缩到游戏实际大小，连同部位划分写成可手改的文本 people/<id>.txt。

用法：python tools/art/wetpx_p6/derive.py jolyne gwess ... [--phase x,y]   （已有的文件不会覆盖，除非加 --force）
部位字母：h 头  b 身体  a 近侧手臂  f 远侧手臂  t 衣摆  n 近侧腿  l 远侧腿
"""
import argparse
import importlib.util
import sys
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
GAME = HERE.parents[2] / '第六部' / '游戏'
STILLS = GAME / 'art' / 'p6-redesign' / 'stills'
RATIO, SOLE, PIVOT = 29 / 53, 58, 38
W, H, PX, PY = 48, 40, 24, 34
LETTERS = 'ABCDEFGHIJLMNOPQRSTUVWXYZabcdefghijlmnopqrstuvwxyz0123456789'


def baker():
    spec = importlib.util.spec_from_file_location('bake_p6_bodies', GAME / 'tools' / 'bake_p6_bodies.py')
    mod = importlib.util.module_from_spec(spec)
    sys.dont_write_bytecode = True
    spec.loader.exec_module(mod)
    return mod


def labels(still):
    """每个原图像素属于哪个部位。"""
    B = baker()
    skel = B.auto_skeleton(still)
    parts = B.segment_parts(still, skel)
    lab = np.full((64, 80), '.', dtype='<U1')
    for name, ch in (('torso', 'b'), ('farLeg0', 'l'), ('farLeg1', 'l'), ('nearLeg0', 'n'), ('nearLeg1', 'n'),
                     ('farArm0', 'f'), ('farArm1', 'f'), ('nearArm0', 'a'), ('nearArm1', 'a'), ('head', 'h')):
        lab[np.array(parts[name])[..., 3] > 0] = ch
    return lab, skel


def cells(phase):
    step = 1 / RATIO
    for y in range(H):
        for x in range(W):
            x0 = PIVOT + (x - PX + phase[0]) * step
            y0 = SOLE + 1 + (y - PY + phase[1]) * step
            yield x, y, [(i, j, max(0, min(j + 1, y0 + step) - max(j, y0)) * max(0, min(i + 1, x0 + step) - max(i, x0)))
                         for j in range(int(np.floor(y0)), int(np.ceil(y0 + step)))
                         for i in range(int(np.floor(x0)), int(np.ceil(x0 + step))) if 0 <= i < 80 and 0 <= j < 64]


def shrink(still, phase):
    a = np.array(still.convert('RGBA')).astype(int)
    lab, skel = labels(still)
    col, part = {}, {}
    for x, y, src in cells(phase):
        votes, who = {}, {}
        for i, j, w in src:
            c = tuple(a[j, i, :3]) if a[j, i, 3] > 127 else None
            votes[c] = votes.get(c, 0) + w * (1.15 if c and sum(c) < 110 else 1)
        if not votes:
            continue
        best = max(votes, key=votes.get)
        if best is None:
            continue
        for i, j, w in src:
            if a[j, i, 3] > 127 and tuple(a[j, i, :3]) == best:
                who[lab[j, i]] = who.get(lab[j, i], 0) + w
        col[x, y], part[x, y] = best, max(who, key=who.get)
    return col, part, skel


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('ids', nargs='+')
    ap.add_argument('--phase', default='0,0')
    ap.add_argument('--force', action='store_true')
    a = ap.parse_args()
    out = HERE / 'people'
    out.mkdir(exist_ok=True)
    for cid in a.ids:
        f = out / f'{cid}.txt'
        if f.exists() and not a.force:
            print('已存在，跳过', f.name)
            continue
        col, part, _ = shrink(Image.open(STILLS / f'{cid}.png'), tuple(map(float, a.phase.split(','))))
        count = {}
        for c in col.values():
            count[c] = count.get(c, 0) + 1
        order = sorted(count, key=lambda c: -count[c])
        dark = min(order, key=sum)
        name = {dark: 'K', **dict(zip([c for c in order if c != dark], LETTERS))}
        x0, x1 = min(x for x, _ in col) - 2, max(x for x, _ in col) + 2
        y0, y1 = min(y for _, y in col) - 1, max(y for _, y in col)
        rows = [f'原点 {x0} {y0}', '色 ' + ' '.join(f'{name[c]}=#{c[0]:02x}{c[1]:02x}{c[2]:02x}' for c in sorted(order, key=lambda c: name[c] != 'K')), '图']
        for y in range(y0, y1 + 1):
            rows.append(''.join(name[col[x, y]] if (x, y) in col else '.' for x in range(x0, x1 + 1)) + '   '
                        + ''.join(part.get((x, y), '.') for x in range(x0, x1 + 1)) + f'   {y}')
        f.write_text('\n'.join(rows) + '\n', encoding='utf-8', newline='\n')
        print(f.name, len(col), '像素', len(count), '色')


if __name__ == '__main__':
    main()
