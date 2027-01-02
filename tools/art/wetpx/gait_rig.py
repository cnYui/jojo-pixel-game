"""走路重画用的公共骨架：按走过的像素出图，支撑脚在地面上一像素都不动。

每个角色只提供按游戏实际大小手绘的部件（头、上身、手臂、下摆、鞋）和配色，腿的动作、出图和自检都在这里。
两套步态：walk 慢走（始终有脚着地），jog 是正常移动速度用的大步（步子长、步频低，两步之间短暂腾空）。
需要装有 wet-pixels 的独立环境。
"""
from math import floor, hypot, pi, sin

from wet_pixels import Drawing
from wet_pixels.limb import joint

W, H, PX, PY = 48, 40, 24, 34
SOLE = 33                                     # 鞋底所在行

# travel：一个循环（左右各一步）走多少像素；stance：一只脚着地期间身体前移多少像素；front：落地时脚踝在髋前多远
GAITS = {
    'walk': dict(travel=28, stance=14, front=5, roll=4, kick=0),
    'stride': dict(travel=40, stance=15, front=5, roll=5, kick=0),
    'jog': dict(travel=44, stance=15, front=4, roll=5, lift=3.0, kick=6.0),
}


def spline(keys, u):
    """过给定关键点的平滑曲线（Catmull-Rom），keys = [(u, x, y), ...]。"""
    for i in range(len(keys) - 1):
        if u <= keys[i + 1][0] or i == len(keys) - 2:
            break
    p0, p1 = keys[max(0, i - 1)], keys[i]
    p2, p3 = keys[i + 1], keys[min(len(keys) - 1, i + 2)]
    t = (u - p1[0]) / (p2[0] - p1[0])
    return [0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t
                   + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t ** 3) for k in (1, 2)]


def foot(G, d):
    """d = 这只脚落地以后身体走过的像素。返回 (脚踝相对髋 x, 脚踝离地高度, 鞋的姿势, 着地时鞋跟锚点相对髋 x 或 None)。"""
    T, S, a0 = G['travel'], G['stance'], G['front']
    d %= T
    if d < S:
        x, left = a0 - d, S - d
        if d < 2:
            return x, 0.0, 'heel', x
        if left <= G['roll']:                 # 蹬地：脚跟先离地，脚尖留在原处
            k = 1 - (left - 1) / G['roll']
            return x + 1.4 * k, 0.8 + 2.0 * k, 'push1' if k < 0.55 else 'push2', x
        return x, 0.0, 'flat', x
    u = (d - S) / (T - S)
    end = a0 - S + 1.6
    if G['kick']:                             # 跑：小腿甩到身后再提膝
        keys = [(0, end, 3.0), (0.25, end + 0.6, 3.0 + G['kick'] * 0.45), (0.5, -1.0, 2.6 + G['kick'] * 0.35),
                (0.75, a0 + 1.0, G['lift'] * 0.8), (1, a0, 0.4)]
        pose = 'trail' if u < 0.34 else 'push1' if u < 0.55 else 'swing' if u < 0.82 else 'heel'
    else:                                     # 走：脚尖离地后贴着地面收回来，只抬一两像素
        keys = [(0, end, 2.8), (0.3, end + 3.4, 2.6), (0.62, a0 - 3.2, 1.3), (0.86, a0 + 0.6, 1.0), (1, a0, 0.2)]
        pose = 'push2' if u < 0.16 else 'push1' if u < 0.45 else 'swing' if u < 0.8 else 'heel'
    x, up = spline(keys, u)
    return x, max(1.0, up), pose, None        # 收回来的脚始终离地至少 1 像素，不蹭地


SHOES = {                                     # 锚点：(离地前) 鞋跟在第 1 列；push / trail 以鞋尖定位
    'flat': ['KghhK.', 'KKKKKK'],
    'swing': ['KghhK.', 'KKKKKK'],
    'heel': ['.ghhKK', 'KhhKK.', 'KKK...'],
    'push1': ['KK....', 'KghK..', '.KhhKK', '..KKKK'],
    'push2': ['.KK..', 'KghK.', 'KKhhK', '..KhK', '...KK'],
    'trail': ['KKg.', 'KhhK', 'KKhK', '.KKK'],
}


SMALL = {                                     # 孩子和四条腿的动物：鞋（爪）只有 4 像素
    'flat': ['KhgK', 'KKKK'],
    'swing': ['KhgK', 'KKKK'],
    'heel': ['.hgK', 'KhKK', 'KK..'],
    'push1': ['KK..', 'KhgK', '.KKK'],
    'push2': ['KK.', 'KhK', '.KK'],
    'trail': ['KK.', 'KhK', '.KK'],
}


def capsule(layer, pts, ink, fill, r_out, r_in, floor_y=H):
    """折线加粗：先一圈墨线，再填色。r_out / r_in 按大腿到小腿线性变细。"""
    x0, x1 = int(min(p[0] for p in pts) - 4), int(max(p[0] for p in pts) + 5)
    y0, y1 = int(min(p[1] for p in pts) - 4), int(max(p[1] for p in pts) + 5)
    total = sum(hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(pts, pts[1:]))
    dark, core = [], []
    for y in range(max(0, y0), min(H, y1, floor_y)):
        for x in range(max(0, x0), min(W, x1)):
            best, run = None, 0.0
            for a, b in zip(pts, pts[1:]):
                L = hypot(b[0] - a[0], b[1] - a[1]) or 1e-6
                t = max(0, min(1, ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / L / L))
                q = hypot(x - a[0] - (b[0] - a[0]) * t, y - a[1] - (b[1] - a[1]) * t)
                k = (run + L * t) / total
                best = min(best, (q - (r_out[0] + (r_out[1] - r_out[0]) * k), q - (r_in[0] + (r_in[1] - r_in[0]) * k))) \
                    if best else (q - (r_out[0] + (r_out[1] - r_out[0]) * k), q - (r_in[0] + (r_in[1] - r_in[0]) * k))
                run += L
            if best[0] <= 0:
                dark.append((x, y))
            if best[1] <= 0:
                core.append((x, y))
    if dark:
        layer.dot(ink, *dark)
    if core:
        layer.dot(fill, *core)


def leg(layer, who, G, d, hip, near):
    fx, up, pose, planted = foot(G, d)
    c = who['legs']
    fill, shoe, buckle = (c['near'], c['shoe'], c['buckle']) if near else (c['far'], c['far_shoe'], c['far_shoe'])
    hx, hy = hip
    ax, ay = hx + fx, SOLE - 1.6 - up
    span = hypot(ax - hx, ay - hy)
    upper, lower = who['bones']
    if span > upper + lower:                  # 伸直仍够不着时按比例放长，鞋的位置不能动
        upper, lower = upper * span / (upper + lower) + 0.01, lower * span / (upper + lower) + 0.01
    k = joint((hx, hy), (ax, ay), upper, lower, sign=-1)
    rows = (SMALL if who.get('small') else SHOES)[pose]
    if not G['kick'] and planted is None and pose.startswith('push'):
        left, top = round(ax) - 1, SOLE - 1 - len(rows) + 1
    elif planted is not None:
        heel = floor(hx + planted + 0.5)      # 着地期间每走 1 像素正好后退 1 像素（round 遇到 .5 会左右跳）
        left = {'heel': heel - 1, 'flat': heel - 1, 'push1': heel - 1, 'push2': heel}[pose]
        top = SOLE - len(rows) + 1
    else:
        left = round(ax) - 1
        top = round(SOLE - up) - len(rows) + (2 if pose in ('trail', 'push1') else 1)
    capsule(layer, [(hx, hy), k.joint, k.tip], c['ink'], fill, who['thick'][0], who['thick'][1],
            top + len(rows) - 1)              # 裤腿不画到鞋底那一行，免得收回来的脚蹭地
    if c.get('knee'):                         # 护膝、裤脚花纹这类跟着膝盖走的颜色
        jx, jy = round(k.joint[0]), round(k.joint[1])
        layer.dot(c['knee'], (jx, jy), (jx - 1, jy))
    layer.rows(left, top, rows, key={'K': c['ink'], 'h': shoe, 'g': buckle})
    return (left, top + len(rows) - 1), planted is not None


def stamp(layer, grid, pal, dx=0, dy=0):
    for (x, y), rows in grid:
        layer.rows(x + dx, y + dy, rows, key=pal)


def gaits(who):
    return {name: {**g, **who.get('gaits', {}).get(name, {})} for name, g in GAITS.items()}


def rig(spec):
    """从一张手绘站立图得到走路要的部件。spec：
    art   站立图，一行一个字符串，最后一行是鞋底；left 第 0 列在画布上的 x
    hem   从第几行起是腿（这一行以上原样当上身）
    hand  近侧手的范围 (x0, y0, x1, y1)，含两端，走路时前后移 1 像素；没有就不写
    skirt 大衣、裙子 (起始行, 后片右边界列, 前片左边界列)，后片跟着后脚往后飘，前片跟着前脚往前
    """
    art, hem = spec['art'], spec['hem']
    n = len(art)                              # 没写髋、腿长、粗细的按身高推算
    spec = {'hip': (24.2, SOLE - 0.355 * n), 'bones': (0.187 * n, 0.194 * n), 'thick': ((2.3, 1.9), (1.4, 1.0)), **spec}
    if 'gaits' not in spec:                   # 矮的人步子按身高缩；长裙迈不开，用 stepping 再缩
        f = n / 27 * spec.get('stepping', 1)
        spec['gaits'] = {name: dict(travel=2 * round(g['travel'] * f / 2), stance=round(g['stance'] * f), front=round(g['front'] * f),
                                   roll=max(2, min(g['roll'], round(g['stance'] * f) // 3)))
                         for name, g in GAITS.items()}
    wide = max(len(r) for r in art)
    art = [r.ljust(wide, '.') for r in art]
    at = (spec['left'], SOLE + 1 - len(art))
    upper = [list(r) for r in art[:hem]]
    hand, skirt = spec.get('hand'), spec.get('skirt')
    arms = None
    if hand:
        x0, y0, x1, y1 = hand
        part = [upper[y][x0:x1 + 1] for y in range(y0, y1 + 1)]
        arms = []
        for dx in (-1, 0, 1):
            rows = []
            for y, seg in zip(range(y0, y1 + 1), part):
                fill = upper[y][x1 + 1] if x1 + 1 < wide else '.'
                rows.append(''.join(seg + [fill]) if dx < 0 else ''.join(seg) if dx == 0 else ''.join(seg))
            arms.append([((at[0] + x0 + dx, at[1] + y0), rows)])
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                upper[y][x] = '.'
    low = None
    if skirt:
        low = [''.join(r) for r in upper[skirt[0]:]]
        upper = upper[:skirt[0]]
    return {**spec, 'body': [(at, [''.join(r) for r in upper])], 'arm': arms or [[], [], []], 'low': low, 'at': at,
            'stand': [(at, art)], 'tail': [[], [], []], 'top': len(art)}


def sway(who, back, front):
    rows, (row0, c0, c1) = [], who['skirt']
    n = len(who['low'])
    for j, r in enumerate(who['low']):
        k = (j + 1) / n
        b, f = round(back * k), round(front * k)
        rows.append('.' * (2 - b) + r[:c0 + 1] + r[c0] * b + r[c0 + 1:c1] + r[c1] * f + r[c1:])
    return ((who['at'][0] - 2, who['at'][1] + row0), rows)


def draw_gait(who, gait):
    if who.get('hips'):
        return draw_quad(who, gait)
    G = gaits(who)[gait]
    T = G['travel']
    doc = Drawing(W, H, count=T, ms=16, pivot=(PX, PY), clip=gait)
    order = ['far', 'near', 'tail', 'body', 'arm']     # 大衣后摆盖住大腿，和原图一样
    for name in order:
        doc.add_layer(name)
    doc.layers.sort(key=lambda a: (['ink'] + order).index(a.name))
    for i in range(T):
        half = i % (T / 2)
        mid = G['stance'] * 0.42              # 支撑中段
        if not G['kick']:                     # 走：两腿拉开时低，单脚撑过去时高
            drop = 1 if half < 4 or half >= T / 2 - 3 else 0
        else:                                 # 大步：压腿时低，腾空时高
            drop = 1 if abs(half - mid) < 5 else 0
        hip = (who['hip'][0], who['hip'][1] + drop)
        far, fdown = leg(doc.cel('far', i), who, G, i + T / 2, (hip[0] + 0.6, hip[1]), False)
        near, ndown = leg(doc.cel('near', i), who, G, i, (hip[0] - 0.6, hip[1]), True)
        swing = sin(2 * pi * (i - mid) / T)   # 近侧手臂和近侧腿反着摆
        back = min(foot(G, i)[0], foot(G, i + T / 2)[0])     # 下摆被落在身后的那条腿带起来
        stamp(doc.cel('tail', i), who['tail'][(back < -2.5) + (back < -6.5)], who['pal'], 0, drop)
        if who.get('low'):
            ahead = max(foot(G, i)[0], foot(G, i + T / 2)[0])
            stamp(doc.cel('tail', i), [sway(who, (back < -2.5) + (back < -6.5), (ahead > 2.5) + (ahead > 5.5))], who['pal'], 0, drop)
        stamp(doc.cel('body', i), who['body'], who['pal'], 0, drop)
        stamp(doc.cel('arm', i), who['arm'][1 + (swing > 0.45) - (swing < -0.45)], who['pal'], 0, drop)
        f = doc.frames[i]
        f.sockets = {'neck': (24, 17 + drop), 'near_foot': near, 'far_foot': far}
        f.contacts = {k: v for k, v, on in (('near', near, ndown), ('far', far, fdown)) if on}
    doc.validate()
    return doc


def draw_quad(who, gait):
    """四条腿：对角的两只脚同时落地。who['hips'] = 后腿根、前腿根的 (x, y)。"""
    G = gaits(who)[gait]
    T = G['travel']
    doc = Drawing(W, H, count=T, ms=16, pivot=(PX, PY), clip=gait)
    for name in ('far', 'near', 'body'):
        doc.add_layer(name)
    doc.layers.sort(key=lambda a: ['ink', 'far', 'near', 'body'].index(a.name))
    (rx, ry), (fx, fy) = who['hips']
    for i in range(T):
        half = i % (T / 2)
        drop = 1 if half < 3 or half >= T / 2 - 2 else 0
        down = {}
        for key, x, y, off, near in (('far_hind', rx, ry, T / 2, False), ('far_fore', fx, fy, 0, False),
                                     ('near_hind', rx, ry, 0, True), ('near_fore', fx, fy, T / 2, True)):
            at, on = leg(doc.cel('near' if near else 'far', i), who, G, i + off, (x + (-0.5 if near else 0.5), y + drop), near)
            if on:
                down[key] = at
        stamp(doc.cel('body', i), who['body'], who['pal'], 0, drop)
        f = doc.frames[i]
        f.sockets = {'neck': (24, 20 + drop)}
        f.contacts = down
    doc.validate()
    return doc


def png(image):
    """存成索引色 PNG，颜色一个不变（Pillow 的 quantize 会把相近的颜色并掉）。"""
    import io

    from PIL import Image
    buf, table, data = io.BytesIO(), {(0, 0, 0, 0): 0}, bytearray()
    for p in image.convert('RGBA').getdata():
        data.append(min(255, table.setdefault(p if p[3] else (0, 0, 0, 0), len(table))))
    if len(table) > 256:
        image.save(buf, 'PNG', optimize=True)
        return buf.getvalue()
    out = Image.frombytes('P', image.size, bytes(data))
    out.putpalette([v for c in table for v in c[:3]])
    out.save(buf, 'PNG', optimize=True, transparency=0)
    return buf.getvalue()


def draw_float(who):
    """漂着、游着移动的：不迈步，who['float'] = {'fps': 6, 'art': [每张的字符行列表]}，站着和移动都循环放这几张。"""
    cels = who['float']['art']
    doc = Drawing(W, H, count=len(cels), ms=round(1000 / who['float'].get('fps', 6)), pivot=(PX, PY), clip='float')
    for i, art in enumerate(cels):
        stamp(doc.cel('ink', i), [((who['left'], SOLE + 1 - len(art)), art)], who['pal'])
    doc.validate()
    return doc


def draw_stand(who):
    doc = Drawing(W, H, count=1, ms=200, pivot=(PX, PY), clip='stand')
    stamp(doc.cel('ink', 0), who['stand'], who['pal'])
    doc.validate()
    return doc
