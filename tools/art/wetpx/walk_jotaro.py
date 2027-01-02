"""用 Wet Pixels（MIT）给承太郎重画走路：上半身取游戏内实际显示的一张，逐张只平移；腿按落脚点重画。

思路：走路按“走过的距离”换图，而不是按时间换图。一个循环走 TRAVEL 像素，支撑脚每张正好后退同样的像素，
所以脚在地面上不动。运行需要装有 wet-pixels 的独立环境：
  python tools/art/wetpx/walk_jotaro.py 上半身.png 输出目录
"""
import sys
from math import cos, pi, sin
from pathlib import Path

from PIL import Image
from wet_pixels import Drawing
from wet_pixels.limb import joint

W, H, PX, PY = 48, 40, 24, 34
TRAVEL = 24          # 一个循环（左右各一步）在 320x180 画布上走多少像素
CELS = 24            # 张数；每张对应 TRAVEL / CELS 像素
DUTY = 0.5           # 一只脚着地的比例
HIP = (23.6, 25.0)
UPPER = LOWER = 4.5
INK, NAVY, DARK, SHADE = '#111512', '#2c344f', '#1c2338', '#161b2b'


def ease(u):
    return u * u * (3 - 2 * u)


def foot(phase):
    """返回 (脚掌中心 x 相对髋、离地高度、脚尖朝下的程度、是否着地)。"""
    reach = DUTY * TRAVEL / 2
    phase %= 1
    if phase < DUTY:
        return reach - phase * TRAVEL, 0.0, 0.0, True
    u = (phase - DUTY) / (1 - DUTY)
    lift = 3.4 * sin(pi * u) ** 0.8 * (1 - 0.35 * u)
    tip = cos(pi * u / 1.25) if u < 0.6 else -0.5 * sin(pi * (u - 0.6) / 0.4)
    return -reach + 2 * reach * ease(u), lift, tip, False


def leg(b, phase, drop, near):
    fx, lift, tip, down = foot(phase)
    fill, top = (NAVY, NAVY) if near else (DARK, SHADE)
    hx, hy = HIP[0] + (0.4 if near else -0.4), HIP[1] + drop
    cx = round(HIP[0] + fx)                       # 支撑期是整数步进，落脚点不漂
    sole = 33 - round(lift)
    ankle = (cx - 0.8, sole - 2)
    k = joint((hx, hy), ankle, UPPER, LOWER, sign=-1)
    pts = [(hx, hy), k.joint, k.tip]
    for y in range(26, sole - 1):
        xs = []
        for (ax, ay), (bx, by) in zip(pts, pts[1:]):
            lo, hi = sorted((ay, by))
            if lo - 0.5 <= y <= hi + 0.5:
                t = 0.5 if by == ay else max(0, min(1, (y - ay) / (by - ay)))
                xs.append(ax + (bx - ax) * t)
        if not xs:
            continue
        a, z = round(min(xs) - 1.5), round(max(xs) + 1.5)
        b.rect(INK, a, y, z, y)
        if z - a >= 2:
            b.rect(fill, a + 1, y, z - 1, y)
    # 鞋：平放 5 像素宽；离地时按脚尖方向错一行
    if tip > 0.35:                                # 蹬地：脚跟先起
        b.rows(cx - 2, sole - 2, ['KK...', 'KNKK.', '.KKKK'], key={'K': INK, 'N': top})
    elif tip < -0.2:                              # 落地前：脚尖微翘
        b.rows(cx - 2, sole - 2, ['...KK', 'KNNNK', 'KKKK.'], key={'K': INK, 'N': top})
    else:
        b.rows(cx - 2, sole - 1, ['KNNNK', 'KKKKK'], key={'K': INK, 'N': top})
    return cx, sole, down


def close_pinholes(doc, i, limit=3):
    """腿和下摆之间露出的 1-3 像素小洞会随走路闪烁，用墨线色补上；大的空隙保留。"""
    alpha = doc.flatten(i).getchannel('A').load()
    seen = set()
    for y in range(H):
        for x in range(W):
            if alpha[x, y] or (x, y) in seen:
                continue
            group, stack, open_air = [], [(x, y)], False
            seen.add((x, y))
            while stack:
                u, v = stack.pop()
                group.append((u, v))
                for q in ((u + 1, v), (u - 1, v), (u, v + 1), (u, v - 1)):
                    if not (0 <= q[0] < W and 0 <= q[1] < H):
                        open_air = True
                    elif not alpha[q] and q not in seen:
                        seen.add(q)
                        stack.append(q)
            if not open_air and len(group) <= limit:
                doc.cel('ink', i).dot(INK, *group)


def build(body_png):
    body = Image.open(body_png).convert('RGBA')
    doc = Drawing(W, H, count=CELS, ms=16, pivot=(PX, PY), clip='walk')
    for name in ('tail', 'body', 'near'):
        doc.add_layer(name)
    doc.layers.sort(key=lambda a: ['ink', 'near', 'tail', 'body'].index(a.name))
    for i in range(CELS):
        p = i / CELS
        half = (p * 2) % 1
        drop = 1 if half < 0.25 or half >= 0.9 else 0      # 双脚着地时身体低 1 像素
        far = leg(doc.cel('ink', i), p + 0.5, drop, False)
        near = leg(doc.cel('near', i), p, drop, True)
        torso = body.crop((0, 0, W, 27))
        doc.layer('body').images[i].alpha_composite(torso, (0, drop))
        # 大衣下摆：后摆比身体慢半拍，前襟白边跟着前腿
        sway = -1 if 0.1 <= half < 0.55 else 0
        back = body.crop((16, 27, 22, 30))
        doc.layer('tail').images[i].alpha_composite(back, (16 + sway, 27 + drop))
        front = body.crop((26, 27, 29, 30))
        ahead = 1 if max(far[0], near[0]) - HIP[0] > 3.5 else 0
        doc.layer('tail').images[i].alpha_composite(front, (26 + ahead, 27 + drop))
        close_pinholes(doc, i)
        f = doc.frames[i]
        f.sockets = {'neck': (24, 17 + drop), 'near_foot': near[:2], 'far_foot': far[:2]}
        f.contacts = {k: v[:2] for k, v in (('near', near), ('far', far)) if v[2]}
    doc.validate()
    return doc


if __name__ == '__main__':
    out = Path(sys.argv[2])
    doc = build(sys.argv[1])
    doc.save(out)
    print(doc.count, '张', doc.size, '每张', TRAVEL / CELS, '像素')
