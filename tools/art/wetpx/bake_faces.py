"""把手绘的脸换进第三部的出招、受击、倒地、闪避图，姿势不动，写成 data/gait-combat.js。

原来这些图是 80x64，游戏里缩到一半左右才画，眼睛常被跳过。这里按游戏同样的取样先缩好：
身体逐像素照旧；头在原图里的位置逐张找出来，抠掉，换上走路图用的那个头；挡在脸前面的手和袖子再盖回去。
倒地的两张原来就是整个人放倒，直接把手绘站立图放倒。

用法（装有 wet-pixels 的环境）：python tools/art/wetpx/bake_faces.py [--sheet 总图.png] [--report 报告.json]
"""
import argparse
import base64
import importlib
import io
import json
import sys
from math import cos, floor, sin
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(HERE))
import gait_rig as R
import shrink

SCALE = 0.76                                  # 第三部人物的统一缩放
# 手绘图里从头顶起有几行算头（到下巴为止）；没写的按身高的 36%
NECK = dict(jotaro=10, joseph=10, avdol=9, kakyoin=8, polnareff=10, polnareff_possessed=10, iggy=5, mannish=7, jotaro_kid=8,
            polnareff_kid=8, dio=10, vanilla=9, alessi=9, mariah=9, holhorse=10, jgeil=10, cameo=9, chaka=9, devo=9, fake_jotaro=12,
            fake_tennille=9, kennyg=10, khan=9, nena=8, nukesaku=10, rubbersoul=9, steelydan=9, telence=11, wilson=10, zz=8, boingo=9,
            enya=8, grayfly=11, ndoul=9, oingo=11, midler_back=8, holly=8, anne=6)
# 这五个人的闪避图是更早的另一种画法，头对不上；这里给出旧图里脖子所在的行，头按旧头的中线放
OLD_DODGE = dict(jotaro=24, joseph=33, avdol=28, kakyoin=29, polnareff=26)
TILTS = {'hurt': (0.0, -0.07, -0.12, -0.2), 'dodge': (0.0, -0.07, -0.12, 0.07, 0.12)}   # 这些图有的整体倾斜过


def decode(uri):
    return np.array(Image.open(io.BytesIO(base64.b64decode(uri.split(',')[1]))).convert('RGBA'))


def cels(sheet, indexes):
    return {i: sheet[i // 8 * 64:i // 8 * 64 + 64, i % 8 * 80:i % 8 * 80 + 80] for i in indexes}


def sample(cel, ratio):
    """和画布缩小时同样的取样：每个屏幕像素取它中心对应的那个原图像素。"""
    out = np.zeros((R.H, R.W, 4), np.uint8)
    xs = np.floor((np.arange(R.W) - R.PX + 0.5) / ratio + 38).astype(int)
    ys = np.floor((np.arange(R.H) - R.PY + 0.5) / ratio + 59).astype(int)
    u, v = np.where((xs >= 0) & (xs < 80))[0], np.where((ys >= 0) & (ys < 64))[0]
    out[np.ix_(v, u)] = cel[np.ix_(ys[v], xs[u])]
    return out


def find(cel, yy, xx, colour, tilts):
    """头的像素在这一张里整体移到了哪里：先用一部分像素粗找，再用全部像素定。"""
    pad = np.zeros((64 + 60, 80 + 60, 4), int)
    pad[30:94, 30:110] = cel
    pick = np.linspace(0, len(yy) - 1, min(70, len(yy))).astype(int)
    dys, dxs = np.mgrid[-10:25, -16:17]
    best = (-1, 0, 0, 0.0)
    for t in tilts:
        rx = 38 + (xx - 38) * cos(t) - (yy - 59) * sin(t)
        ry = 59 + (xx - 38) * sin(t) + (yy - 59) * cos(t)
        rx, ry = np.rint(rx).astype(int), np.rint(ry).astype(int)

        def score(sel, dy, dx):
            q = pad[np.clip(ry[sel][:, None] + dy + 30, 0, 123), np.clip(rx[sel][:, None] + dx + 30, 0, 139)]
            return ((q[..., 3] > 0) & (abs(q[..., :3] - colour[sel][:, None]).max(-1) < 6)).mean(0)
        rough = score(pick, dys.ravel(), dxs.ravel())
        top = np.argsort(rough)[-12:]
        fine = score(np.arange(len(yy)), dys.ravel()[top], dxs.ravel()[top])
        k = int(fine.argmax())
        if fine[k] > best[0] + 1e-9:
            best = (float(fine[k]), int(dxs.ravel()[top][k]), int(dys.ravel()[top][k]), t)
    return best


def blobs(mask):
    """八连通分块。"""
    left, res = {tuple(p) for p in np.argwhere(mask)}, []
    while left:
        stack, group = [left.pop()], []
        while stack:
            y, x = stack.pop()
            group.append((y, x))
            for q in ((y + a, x + b) for a in (-1, 0, 1) for b in (-1, 0, 1)):
                if q in left:
                    left.remove(q)
                    stack.append(q)
        res.append(group)
    return res


def black_coat(cel):
    """承太郎闪避图里的衣服是深蓝的，换回和站立图一样的黑色大衣、红色上衣。"""
    out, c = cel.copy(), cel.astype(int)
    light = (c[..., 0] * 3 + c[..., 1] * 6 + c[..., 2]) / 10
    blue = (cel[..., 3] > 0) & (c[..., 2] - c[..., 0] > 10)
    for low, high, colour in ((0, 38, (27, 37, 34)), (38, 68, (51, 51, 54)), (68, 90, (121, 56, 78)), (90, 256, (160, 81, 100))):
        out[blue & (light >= low) & (light < high), :3] = colour
    return out


def old_dodge(cel, neck, idle_x, head, top, ratio):
    """抠掉旧头，新头的下巴接在旧脖子那一行。"""
    body = cel.copy()
    ys, xs = np.where(cel[:neck, :, 3] > 0)
    body[:neck] = 0
    new = sample(body, ratio)
    px = round((xs.mean() - idle_x) * ratio)
    py = int(np.searchsorted(np.floor((np.arange(R.H) - R.PY + 0.5) / ratio + 59), neck)) - len(head)
    for y, x in np.argwhere(head[..., 3] > 0):
        if 0 <= x + px < R.W and y + py >= 0:
            new[y + py, x + px] = head[y, x]
    return new


def bake(cid, who, actor, combat, poses, tops):
    ratio = SCALE * tops[cid] / actor['heightPx']
    idle = np.array(shrink.cel(actor, 0))
    stand = np.array(R.draw_stand(who).flatten(0))
    rows = np.where(stand[..., 3].any(1))[0]
    hd = NECK.get(cid, round(0.36 * len(rows)))
    head = stand[rows[0]:rows[0] + hd]
    first = rows[0] + hd                      # 身体从画布的这一行开始
    edge = floor((first - R.PY + 0.5) / ratio + 59)            # 对应原图的行
    top = np.where(idle[..., 3].any(1))[0][0]
    yy, xx = np.where(idle[top:edge, :, 3] > 0)
    yy = yy + top
    colour = idle[yy, xx, :3].astype(int)
    solid = np.zeros((64, 80), bool)          # 头的轮廓，含里面的空洞
    for y in range(top, edge):
        cols = np.where(idle[y, :, 3] > 0)[0]
        if len(cols):
            solid[y, cols[0]:cols[-1] + 1] = True
    out, report = [], []
    move = cels(decode(actor['image']), range(12, 18))
    jobs = [(name, k, combat[i]) for name, ids in sorted(poses.items(), key=lambda p: p[1][0]) for k, i in enumerate(ids)]
    jobs += [('dodge', i - 12, move[i]) for i in range(12, 18)]
    for name, k, cel in jobs:
        plain = sample(cel, ratio)
        if name == 'down':
            lying = np.rot90(stand, 1)
            by, bx = np.where(lying[..., 3] > 0)
            oy, ox = np.where(plain[..., 3] > 0)
            x = (ox.min() + ox.max() + 1) // 2 - (bx.max() - bx.min() + 1) // 2
            art = lying[by.min():by.max() + 1, bx.min():bx.max() + 1]
            new = np.zeros_like(plain)
            y = oy.max() + 1 - art.shape[0]
            new[y:y + art.shape[0], x:x + art.shape[1]] = art
            out.append(new)
            report.append((name, k, 1.0, 0, 0, 0))
            continue
        if name == 'dodge' and cid in OLD_DODGE:
            cel = black_coat(cel) if cid == 'jotaro' else cel
            out.append(old_dodge(cel, OLD_DODGE[cid], xx.mean(), head, top, ratio))
            report.append((name, k, 1.0, 0, 0, 0))
            continue
        hit, dx, dy, t = find(cel, yy, xx, colour, TILTS.get(name, (0.0,)))
        report.append((name, k, round(hit, 2), dx, dy, t))
        if hit < 0.3:                         # 找不到头就整张照旧，报告里能看到
            out.append(plain)
            continue
        ry, rx = np.where(solid)
        ty = np.rint(59 + (rx - 38) * sin(t) + (ry - 59) * cos(t)).astype(int) + dy
        tx = np.rint(38 + (rx - 38) * cos(t) - (ry - 59) * sin(t)).astype(int) + dx
        ok = (ty >= 0) & (ty < 64) & (tx >= 0) & (tx < 80)
        area = np.zeros((64, 80), bool)
        area[ty[ok], tx[ok]] = True
        if t:                                 # 旋转取整会漏点，补上被头包住的单个洞
            area[1:-1, 1:-1] |= area[:-2, 1:-1] & area[2:, 1:-1] | area[1:-1, :-2] & area[1:-1, 2:]
        expect = np.zeros((64, 80, 4), int)
        sy, sx = np.where(area)
        bx = np.rint(38 + (sx - dx - 38) * cos(t) + (sy - dy - 59) * sin(t)).astype(int).clip(0, 79)
        by = np.rint(59 - (sx - dx - 38) * sin(t) + (sy - dy - 59) * cos(t)).astype(int).clip(0, 63)
        expect[sy, sx] = idle[by, bx]
        differs = area & (cel[..., 3] > 0) & ((expect[..., 3] == 0) | (abs(cel[..., :3].astype(int) - expect[..., :3]).max(-1) >= 6))
        front = np.zeros((64, 80), bool)      # 挡在脸前的手、袖子：成片的才算，旋转和表情留下的碎点不算
        for group in blobs(differs):
            reach = any(0 < y < 63 and 0 < x < 79 and (cel[y - 1:y + 2, x - 1:x + 2, 3] > 0)[~area[y - 1:y + 2, x - 1:x + 2]].any() for y, x in group)
            if len(group) >= (60 if t else 14) and reach:
                for y, x in group:
                    front[y, x] = True
        body, cover = cel.copy(), cel.copy()
        body[area] = 0
        cover[~front] = 0
        new = sample(body, ratio)
        mid = (np.where(head[..., 3].any(0))[0][[0, -1]].sum() + 1) / 2
        nx = 38 + (-sin(t)) * ((top + edge) / 2 - 59) + dx
        px = round((nx - 38) * ratio)
        # 头的下沿接在身体剩下的第一行上面
        py = int(np.searchsorted(np.floor((np.arange(R.H) - R.PY + 0.5) / ratio + 59), edge + dy + (1 - cos(t)) * 20)) - first
        for y in range(hd):
            for x in range(R.W):
                u, v = x + px, rows[0] + y + py
                if head[y, x, 3] and 0 <= u < R.W and 0 <= v < R.H:
                    new[v, u] = head[y, x]
        lay = sample(cover, ratio)
        new[lay[..., 3] > 0] = lay[lay[..., 3] > 0]
        out.append(new)
    return out, report, [sample(c, ratio) for _, _, c in jobs]


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--sheet', type=Path)
    ap.add_argument('--report', type=Path)
    ap.add_argument('--ids', default='')
    a = ap.parse_args()
    who = {'jotaro': importlib.import_module('jotaro').JOTARO}
    for m in ('p3_party', 'p3_foes', 'p3_story'):
        who.update(importlib.import_module(m).CAST)
    actors = shrink.load_js(ROOT / 'data/body-remaster.js', 'JOJO_BODY_REMASTER')['actors']
    combat = shrink.load_js(ROOT / 'data/body-combat-poses.js', 'JOJO_BODY_COMBAT')
    tops = json.loads((HERE / 'p3_tops.json').read_text(encoding='utf-8'))
    count = sum(map(len, combat['poses'].values()))
    images, reports, views = {}, {}, []
    for cid in (a.ids.split(',') if a.ids else actors):
        new, reports[cid], old = bake(cid, who[cid], actors[cid], cels(decode(combat['images'][cid]), range(count)), combat['poses'], tops)
        sheet = np.zeros((-(-len(new) // 8) * R.H, 8 * R.W, 4), np.uint8)
        for i, c in enumerate(new):
            sheet[i // 8 * R.H:i // 8 * R.H + R.H, i % 8 * R.W:i % 8 * R.W + R.W] = c
        images[cid] = 'data:image/png;base64,' + base64.b64encode(R.png(Image.fromarray(sheet))).decode()
        views.append((cid, old, new))
    if a.report:
        a.report.write_text(json.dumps(reports), encoding='utf-8')
    if a.sheet:
        names = [n + str(k) for n, k, *_ in reports[views[0][0]]]
        show = [names.index(n) for n in ('command1', 'rush1', 'finish1', 'cast1', 'punch2', 'guard0', 'hurt0', 'hurt1', 'throw1', 'cover0', 'kick1',
                                         'down0', 'seated0', 'kneel1', 'shoot1', 'slash1', 'axe1', 'dodge1', 'dodge3')]
        big = Image.new('RGBA', (len(show) * 42, len(views) * 76), (78, 88, 100, 255))
        for r, (cid, old, new) in enumerate(views):
            for c, i in enumerate(show):
                for k, art in enumerate((old, new)):
                    big.alpha_composite(Image.fromarray(art[i]).crop((3, 0, 45, 38)), (c * 42, r * 76 + k * 38))
        big.resize((big.width * 3, big.height * 3), 0).convert('RGB').save(a.sheet)
    if not a.ids:
        out = ROOT / 'data/gait-combat.js'
        out.write_text('// 由 tools/art/wetpx/bake_faces.py 生成，勿手改。\nwindow.JOJO_GAIT_COMBAT=' + json.dumps(
            {'cell': [R.W, R.H], 'pivot': [R.PX, R.PY], 'columns': 8, 'dodge': count, 'images': images}, separators=(',', ':')) + ';\n',
            encoding='utf-8', newline='\n')
        print(out.name, out.stat().st_size, '字节')
    low = {c: [f'{n}{k} {h}' for n, k, h, *_ in r if h < 0.45] for c, r in reports.items()}
    print('头没对上多半的图', {c: v for c, v in low.items() if v})


if __name__ == '__main__':
    main()
