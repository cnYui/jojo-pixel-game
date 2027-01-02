"""第六部人物的走路：读 people/<id>.txt（手改过的站姿和部位），按承太郎样板的落脚规则出 stand / walk / stride / jog。

和 tools/art/wetpx/gait_rig.py 的分工：落脚点、收脚曲线、鞋的姿势全用它的；这里只多了三件事——
腿按从髋到脚踝的一条颜色带上色（花裤子、靴子、护膝不丢），手臂整条斜着摆（不另画三张），长袍和衣摆跟着腿张合。
"""
import re
import sys
from math import hypot, pi, sin
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'wetpx'))
import gait_rig as R  # noqa: E402
from wet_pixels import Drawing  # noqa: E402
from wet_pixels.limb import joint  # noqa: E402

W, H, PX, PY, SOLE = R.W, R.H, R.PX, R.PY, R.SOLE
# 第六部的人腿露在外面、没有大衣挡着，着地段比样板短 2 像素，蹬地时腿才不会被拉得过长
STANCE = {'walk': 13, 'stride': 13, 'jog': 13}


SMALL = {                                     # 小脚（绿色婴儿）
    'flat': ['KhhK', 'KKKK'], 'swing': ['KhhK', 'KKKK'], 'heel': ['KhhK', 'KKKK'],
    'push1': ['KhK.', 'KKhK', '..KK'], 'push2': ['KK.', 'KhK', '.KK'], 'trail': ['KhK', 'KhK', '.KK'],
}


def spread(row, mark):
    """部位可以简写：h = 整行都是头；a4b6f3 = 从第一个有色的格子起，近手 4 格、身体 6 格、远手 3 格。"""
    first = len(row) - len(row.lstrip('.'))
    if len(mark) == 1:
        return mark * len(row)
    runs = re.findall(r'([a-z])(\d+)', mark)
    if not runs:
        return mark
    full = '.' * first + ''.join(c * int(n) for c, n in runs)
    return (full + runs[-1][0] * len(row))[:len(row)]


def load(cid):
    who = {'id': cid, 'opt': {}}
    lines = (HERE / 'people' / f'{cid}.txt').read_text(encoding='utf-8').splitlines()
    cut = lines.index('图')
    for line in lines[:cut]:
        key, _, val = line.partition(' ')
        if key == '色':
            who['pal'] = dict(v.split('=') for v in val.split())
        elif key and not key.startswith('#'):
            who['opt'][key] = val.split()
    x0, y0 = map(int, who['opt']['原点'])
    px, part = {}, {}
    for j, line in enumerate(lines[cut + 1:]):
        cells = line.split()
        if len(cells) < 2:
            continue
        cells[1] = spread(cells[0], cells[1])
        for i, c in enumerate(cells[0]):
            if c != '.':
                px[x0 + i, y0 + j] = c
                mark = cells[1][i]                                     # 部位漏写的像素跟左边一格
                part[x0 + i, y0 + j] = mark if mark != '.' else part.get((x0 + i - 1, y0 + j), 'b')
    who['px'], who['part'] = px, part
    o = who['opt']
    legs = [p for p in px if part[p] in 'nlr']
    who['hip'] = tuple(map(float, o.get('髋', [23.5, min(y for _, y in legs) - 1])))
    length = SOLE - 1.6 - who['hip'][1]
    who['bones'] = tuple(map(float, o.get('骨', [length * 0.53, length * 0.54])))
    t = list(map(float, o.get('粗', [2.4, 1.9, 1.4, 0.9])))
    who['thick'] = ((t[0], t[1]), (t[2], t[3]))
    for side, ch in (('近', 'n'), ('远', 'l')):
        who[side] = o.get(side) or strip(px, part, ch)
        who['鞋' + side] = o.get('鞋' + side) or [who[side][-1][-1]] * 2
    who['gaits'] = {g: dict(R.GAITS[g], stance=STANCE[g]) for g in R.GAITS}
    if '速' in o:                                                     # 一步像素 = 移动速度 ÷ 3.2
        speed = float(o['速'][0])
        who['gaits']['walk' if speed <= 46 else 'stride']['travel'] = max(24, 2 * round(speed / 3.2))
    for g in ('walk', 'stride', 'jog'):
        for item in o.get(g, []):
            k, v = item.split('=')
            who['gaits'][g][k] = float(v) if '.' in v else int(v)
    return who


def strip(px, part, ch):
    """从站姿里读出一条腿从上到下每行的颜色（后半、前半）。"""
    rows = {}
    for (x, y), c in px.items():
        if part[x, y] == ch and y < SOLE - 1:
            rows.setdefault(y, []).append((x, c))
    out = []
    for y in sorted(rows):
        line = [c for _, c in sorted(rows[y]) if c != 'K']
        out.append((line[0] + line[-1]) if line else 'KK')
    return out


def limb(layer, pal, pts, bands, r_out, r_in):
    """粗细渐变的腿：外圈墨线，里面按“离髋多远、在腿前侧还是后侧”取颜色带。"""
    total = sum(hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(pts, pts[1:]))
    x0, x1 = int(min(p[0] for p in pts) - 4), int(max(p[0] for p in pts) + 5)
    y0, y1 = int(min(p[1] for p in pts) - 4), int(max(p[1] for p in pts) + 5)
    dots = {}
    for y in range(max(0, y0), min(H, y1)):
        for x in range(max(0, x0), min(W, x1)):
            run, best = 0.0, None
            for a, b in zip(pts, pts[1:]):
                dx, dy = b[0] - a[0], b[1] - a[1]
                L = hypot(dx, dy) or 1e-6
                t = max(0, min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L / L))
                q = hypot(x - a[0] - dx * t, y - a[1] - dy * t)
                k = (run + L * t) / total
                side = (dy * (x - a[0]) - dx * (y - a[1])) / L        # 正 = 前侧
                if best is None or q < best[0]:
                    best = (q, k, side)
                run += L
            q, k, side = best
            if q <= r_in[0] + (r_in[1] - r_in[0]) * k:
                band = bands[min(len(bands) - 1, int(k * len(bands)))]
                dots.setdefault(band[-1] if side > 0 else band[0], []).append((x, y))
            elif q <= r_out[0] + (r_out[1] - r_out[0]) * k:
                dots.setdefault('K', []).append((x, y))
    for c, pts_ in sorted(dots.items(), key=lambda v: v[0] != 'K'):
        layer.dot(pal[c], *pts_)
    return dots


def leg(layer, who, gait, d, hip, near):
    G = who['gaits'][gait]
    fx, up, pose, planted = R.foot(G, d)
    side = '近' if near else '远'
    hx = hip[0] + max(-1.2, min(1.2, fx * 0.14))                       # 胯随迈腿的方向转一点
    hy = hip[1]
    ax, ay = hip[0] + fx, SOLE - 1.6 - up
    span, (upper, lower) = hypot(ax - hx, ay - hy), who['bones']
    if span > upper + lower:
        upper, lower = upper * span / (upper + lower) + 0.01, lower * span / (upper + lower) + 0.01
    k = joint((hx, hy), (ax, ay), upper, lower, sign=-1)
    limb(layer, who['pal'], [(hx, hy), k.joint, k.tip], who[side], *who['thick'])
    rows = (SMALL if who['opt'].get('鞋形') else R.SHOES)[pose]
    if planted is not None:
        heel = round(hip[0] + planted)                                # 着地期间每走 1 像素正好后退 1 像素
        left = {'heel': heel - 1, 'flat': heel - 1, 'push1': heel - 1, 'push2': heel}[pose]
        top = SOLE - len(rows) + 1
    elif gait != 'jog' and pose.startswith('push'):
        left, top = round(ax) - 1, SOLE - 1 - len(rows) + 1
    else:
        left = round(ax) - 1
        top = round(SOLE - up) - len(rows) + (2 if pose in ('trail', 'push1') else 1)
    shoe = who['鞋' + side]
    pal = who['pal']
    layer.rows(left, top, rows, key={'K': pal['K'], 'h': pal[shoe[0]], 'g': pal[shoe[-1]]})
    return fx, (left, top + len(rows) - 1), planted is not None


def put(layer, who, kinds, dx=0, dy=0, sway=0.0, grow=0):
    """把站姿里某几类部位贴上去。sway：越往下横移越多（手臂、衣摆摆动）；grow：往里侧补几像素，免得摆开后露缝。"""
    pts = [p for p in who['px'] if who['part'][p] in kinds]
    if not pts:
        return
    lo, hi = min(y for _, y in pts), max(y for _, y in pts)
    dots = {}
    for x, y in pts:
        s = round(sway * (y - lo) / max(1, hi - lo))
        dots.setdefault(who['px'][x, y], []).append((x + dx + s, y + dy))
    for c, v in sorted(dots.items(), key=lambda v: v[0] != 'K'):
        layer.dot(who['pal'][c], *v)


def far_arm(layer, who, drop, sway):
    """远侧手臂在站姿里只露出一条边，往身体里补满三像素再摆。"""
    rows = {}
    for (x, y), c in who['px'].items():
        if who['part'][x, y] == 'f':
            rows.setdefault(y, []).append((x, c))
    if not rows:
        return
    lo, hi = min(rows), max(rows)
    last = None
    for y in sorted(rows):
        line = sorted(rows[y])
        inner = [c for _, c in line if c != 'K']
        last = inner[0] if inner else last
        s = round(sway * (y - lo) / max(1, hi - lo))
        x0 = line[0][0]
        if last:
            layer.dot(who['pal'][last], *[(x0 - i + s, y + drop) for i in (1, 2)])
            layer.dot(who['pal']['K'], (x0 - 3 + s, y + drop))
        for x, c in line:
            layer.dot(who['pal'][c], (x + s, y + drop))


def robe(layer, who, fxs, drop):
    """长袍：从腰到下摆逐行张开，前缘跟前腿、后缘跟后腿。袍 = 下摆行, 颜色带（后缘到前缘）。"""
    spec = who['opt'].get('袍')
    if not spec:
        return
    hem, band = int(spec[0]), spec[1]
    top = int(spec[2]) if len(spec) > 2 else int(who['hip'][1])
    xs = [x for x, y in who['px'] if y == top and who['part'][x, y] in 'bnlr']
    a0, b0 = min(xs), max(xs)
    back, front = min(fxs), max(fxs)
    for y in range(top, hem + 1):
        k = (y - top) / max(1, SOLE - 2 - top)
        a = min(a0 + 0.0, a0 + (back + 2.5) * k) if back < -1 else a0
        b = max(b0 + 0.0, b0 + (front - 1.5) * k) if front > 1 else b0
        a, b = round(a), round(b)
        n = b - a + 1
        for i in range(n):
            c = 'K' if i in (0, n - 1) or y == hem else band[min(len(band) - 1, int((i - 1) * len(band) / max(1, n - 2)))]
            layer.dot(who['pal'][c], (a + i, y + drop))


def draw(who, gait):
    if '飘' in who['opt']:
        return drift(who, gait)
    G = who['gaits'][gait]
    T = G['travel']
    doc = Drawing(W, H, count=T, ms=16, pivot=(PX, PY), clip=gait)
    order = ['farm', 'far', 'near', 'tail', 'robe', 'body', 'arm']
    for name in order:
        doc.add_layer(name)
    doc.layers.sort(key=lambda a: (['ink'] + order).index(a.name))
    arm = float(who['opt'].get('摆', [3])[0])
    tail = float(who['opt'].get('尾', [3])[0])
    for i in range(T):
        half, mid = i % (T / 2), G['stance'] * 0.42
        if gait != 'jog':
            drop = 1 if half < 4 or half >= T / 2 - 3 else 0
        else:
            drop = 1 if abs(half - mid) < 5 else 0
        hip = (who['hip'][0], who['hip'][1] + drop)
        ffx, far, fdown = leg(doc.cel('far', i), who, gait, i + T / 2, (hip[0] + 0.6, hip[1]), False)
        nfx, near, ndown = leg(doc.cel('near', i), who, gait, i, (hip[0] - 0.6, hip[1]), True)
        swing = sin(2 * pi * (i - mid) / T)
        far_arm(doc.cel('farm', i), who, drop, -arm * swing)
        back = min(nfx, ffx)
        put(doc.cel('tail', i), who, 't', 0, drop, -tail * max(0, min(1, (-back - 1.5) / 6)))
        robe(doc.cel('robe', i), who, (nfx, ffx), drop)
        put(doc.cel('body', i), who, 'hb', 0, drop)
        put(doc.cel('arm', i), who, 'a', 0, drop, arm * swing)
        f = doc.frames[i]
        f.sockets = {'neck': (24, 17 + drop), 'near_foot': near, 'far_foot': far}
        f.contacts = {k: v for k, v, on in (('near', near, ndown), ('far', far, fdown)) if on}
    doc.validate()
    return doc


def drift(who, gait):
    """会飘的（白蛇）：不迈步，上身前倾、两腿拖在身后，离地一点慢慢起伏。飘 = 离地像素, 腿往后拖多少。"""
    lift, trail = map(int, who['opt']['飘'])
    T, hip = 40, who['hip'][1]
    doc = Drawing(W, H, count=T, ms=16, pivot=(PX, PY), clip=gait)
    top = min(y for _, y in who['px'])
    for i in range(T):
        up = lift + (1 if sin(2 * pi * i / T) > 0 else 0)
        dots = {}
        for (x, y), c in who['px'].items():
            if y > hip:
                s = -round(trail * (y - hip) / (SOLE - hip))
            else:
                s = round(1.6 * (hip - y) / (hip - top - 8)) if y > top + 8 else 2
            if who['part'][x, y] in 'af':                              # 手臂落在身后
                s -= round(2 * (y - top - 8) / 8)
            dots.setdefault(c, []).append((x + s, y - up))
        for c, v in sorted(dots.items(), key=lambda v: v[0] != 'K'):
            doc.cel('ink', i).dot(who['pal'][c], *v)
    doc.validate()
    return doc


def stand(who):
    doc = Drawing(W, H, count=1, ms=200, pivot=(PX, PY), clip='stand')
    put(doc.cel('ink', 0), who, 'hbaftnlr')
    doc.validate()
    return doc
