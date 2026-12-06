"""人形替身原画 -> 关节初稿 rig.json（人工再对着叠图校正）。

只靠轮廓比例估：头 / 颈 / 肩 / 髋 / 膝 / 踝 / 脚尖的高度占比，加上手臂、双腿在对应行上的左右位置。
near = 画面左侧（近镜头），far = 画面右侧；与 art/s5/<id>/rig-notes.json 一致。
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw


def runs(row):
    xs = np.nonzero(row)[0]
    if not len(xs):
        return []
    out, start, prev = [], xs[0], xs[0]
    for x in xs[1:]:
        if x - prev > 1:
            out.append((start, prev)); start = x
        prev = x
    out.append((start, prev))
    return out


def guess(img, scale=None):
    a = np.array(img.getchannel('A')) > 127
    ys, xs = np.nonzero(a)
    y0, y1 = ys.min(), ys.max()
    H = y1 - y0 + 1
    Y = lambda f: int(round(y0 + f * H))
    spans = {y: runs(a[y]) for y in range(y0, y1 + 1)}

    def left(y): return spans[y][0][0] if spans[y] else None
    def right(y): return spans[y][-1][1] if spans[y] else None
    def centre(y):
        r = spans[y]
        return (r[0][0] + r[-1][1]) / 2 if r else None

    t = a[Y(.30):Y(.50)]
    torso_x = float(np.median([centre(y) for y in range(Y(.30), Y(.50)) if centre(y)]))
    head_x = float(np.mean([centre(y) for y in range(y0, Y(.14)) if centre(y)]))
    sy, hy, ky, ay = Y(.24), Y(.53), Y(.74), Y(.91)
    arm_w = .035 * H
    ln, rf = left(Y(.42)), right(Y(.42))
    j = {
        'near': [[torso_x - .09 * H, sy], [ln + arm_w, Y(.38)], [left(Y(.50)) + arm_w, Y(.50)], [left(Y(.55)) + arm_w, Y(.56)]],
        'far': [[torso_x + .08 * H, sy], [rf - arm_w, Y(.38)], [right(Y(.50)) - arm_w, Y(.50)], [right(Y(.55)) - arm_w, Y(.56)]],
    }
    # 腿：踝行上左右两团
    r = spans[ay] or spans[ay - 1]
    lx = (r[0][0] + r[0][1]) / 2; rx = (r[-1][0] + r[-1][1]) / 2
    kr = spans[ky]
    kl = (kr[0][0] + kr[0][1]) / 2; kx = (kr[-1][0] + kr[-1][1]) / 2
    if len(kr) == 1:       # 两腿并拢：膝处按左右各半
        w = kr[0][1] - kr[0][0]; kl, kx = kr[0][0] + w * .3, kr[0][0] + w * .7
    j['nearLeg'] = [[torso_x - .03 * H, hy], [kl, ky], [lx, ay], [lx - .02 * H, y1]]
    j['farLeg'] = [[torso_x + .03 * H, hy], [kx, ky], [rx, ay], [rx + .02 * H, y1]]
    j = {k: [[round(float(x), 1), int(y)] for x, y in v] for k, v in j.items()}
    return {
        'torso': [[round(torso_x, 1), hy], [round(torso_x, 1), sy]],
        'head': [[round(head_x, 1), Y(.17)], [round(head_x, 1), Y(.09)]],
        'joints': j, 'humanoid': True,
        'cell': {'width': img.width, 'height': img.height},
        'anchor': {'x': int(round(torso_x)), 'y': int(y1) + 1}, 'facing': 'right',
        'scale': round(H / 56, 3),
    }


def overlay(img, rig, path, k=6):
    """把关节叠在放大图上（裁到主体包围盒），刻度是原画坐标，方便人工校正 rig.json。"""
    bb = img.getbbox()
    x0, y0 = max(0, bb[0] - 12), max(0, bb[1] - 8)
    x1, y1 = min(img.width, bb[2] + 12), min(img.height, bb[3] + 8)
    bg = Image.new('RGBA', img.size, '#dcdde2'); bg.alpha_composite(img)
    big = bg.crop((x0, y0, x1, y1)).resize(((x1 - x0) * k, (y1 - y0) * k), Image.NEAREST)
    d = ImageDraw.Draw(big)
    T = lambda x, y: ((x - x0 + .5) * k, (y - y0 + .5) * k)
    col = {'near': '#e03030', 'far': '#3050e0', 'nearLeg': '#c07000', 'farLeg': '#00a050'}
    for c, pts in rig['joints'].items():
        p = [T(x, y) for x, y in pts]
        d.line(p, fill=col[c], width=2)
        for q in p: d.ellipse((q[0] - 4, q[1] - 4, q[0] + 4, q[1] + 4), outline=col[c], width=2)
    for key, colr in (('torso', '#000000'), ('head', '#a000a0')):
        d.line([T(x, y) for x, y in rig[key]], fill=colr, width=2)
    for line in rig.get('extra', []):
        d.line([T(x, y) for x, y in line], fill='#800080', width=2)
    for x in range((x0 // 10 + 1) * 10, x1, 10):
        d.line([T(x, y0)[0], 0, T(x, y0)[0], big.height], fill='#00000030', width=1); d.text((T(x, y0)[0] + 2, 2), str(x), fill='#000')
    for y in range((y0 // 10 + 1) * 10, y1, 10):
        d.line([0, T(x0, y)[1], big.width, T(x0, y)[1]], fill='#00000030', width=1); d.text((2, T(x0, y)[1] + 1), str(y), fill='#000')
    big.convert('RGB').save(path)


if __name__ == '__main__':
    d = Path(sys.argv[1])
    img = Image.open(d / 'source.png').convert('RGBA')
    rig = guess(img)
    if not (d / 'rig.json').exists() or '--force' in sys.argv:
        (d / 'rig.json').write_text(json.dumps(rig, indent=1) + '\n')
    else:
        rig = json.loads((d / 'rig.json').read_text())
    overlay(img, rig, sys.argv[2] if len(sys.argv) > 2 and not sys.argv[2].startswith('--') else d / 'overlay.png')
