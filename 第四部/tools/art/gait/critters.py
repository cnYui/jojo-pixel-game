"""不是人形的：狗、老鼠、坏公司的小兵和坦克、枯萎穿心攻击、丰收、蹲在照片里的吉良父亲。

同样按走过的像素出图，但各走各的：四条腿对角着地，履带的链节贴着地面不动，小兵和丰收迈小碎步。
每个返回 {'stand': [帧], 'walk': [帧], 'stride': [帧], 'jog': [帧]}，帧是 {(x, y): 颜色}，脚底在 33 行。
"""
from shrink import INK, shrink

REPEAT = 64                                   # 引擎按「一圈的像素数」限制步频；小东西步子碎，几圈拼成一长条才不会被当成飞奔压慢


def up(px, n=1):
    return {(x, y - n): c for (x, y), c in px.items() if y - n <= 33}


def line(a, b):
    n = max(abs(b[0] - a[0]), abs(b[1] - a[1]), 1)
    return {(round(a[0] + (b[0] - a[0]) * i / n), round(a[1] + (b[1] - a[1]) * i / n)) for i in range(int(n) + 1)}


def paw(d, travel, stance, lift):
    """d = 落地后走过的像素。返回 (相对髋的 x, 离地高度)。着地时每像素正好后退 1 像素。"""
    d %= travel
    front = stance // 2
    if d < stance:
        return front - d, 0
    u = (d - stance) / (travel - stance)
    return round(front - stance + (stance * u * u * (3 - 2 * u))), lift if 0.1 < u < 0.9 else 1


def legged(body, legs, travel, stance, lift=1, bob=True, width=1, sole=33, bone=True):
    """legs = [(髋 x, 髋 y, 相位 0-1, 腿颜色, 脚颜色)]，先写的画在后面；bone=False 只画爪子。"""
    out = []
    n = travel * -(-REPEAT // travel)
    for i in range(n):
        up1 = 1 if bob and (i % (travel // 2)) >= travel // 4 else 0
        fr = {}
        for hx, hy, ph, c, foot in legs:
            dx, h = paw(i + round(ph * travel), travel, stance, lift)
            for x, y in line((hx, hy - up1), (hx + dx, sole - h)) if bone else ():
                for w in range(width):
                    fr[x + w, y] = c
            for w in range(width):
                fr[hx + dx + w, sole - h] = foot
        fr.update({(x, y - up1): c for (x, y), c in body.items()})
        out.append(fr)
    return out


def same(stand, frames, jog=None):
    return {'stand': [stand], 'walk': frames, 'stride': frames, 'jog': jog or frames}


def arnold():
    px = up(shrink('arnold'))
    body = {k: c for k, c in px.items() if k[1] <= 29}
    near, far, paw_c = (176, 126, 88), (110, 74, 58), (52, 40, 42)
    legs = [(20, 28, .5, far, paw_c), (26, 28, 0, far, paw_c), (18, 28, 0, near, paw_c), (24, 28, .5, near, paw_c)]
    return same(px, legged(body, legs, 20, 9, 2, width=2), legged(body, legs, 28, 9, 3, width=2))


def rat(cid, feet, travel, stance, c):
    px = up(shrink(cid))
    body = {k: v for k, v in px.items() if k[1] <= 32}
    legs = [(x, 32, ph, c, c) for x, ph in feet]
    return same(px, legged(body, legs, travel, stance, 1, bob=False, bone=False))


def treads(cid, x0, x1, period, link, gap, lifted=0):
    px = up(shrink(cid), lifted)
    low = {(x, 33) for x in range(x0, x1 + 1)}
    frames = []
    for i in range(period * -(-REPEAT // period)):
        fr = dict(px)
        for x, y in low:                      # 链节贴着地面：车往前走 1 像素，花纹就后退 1 像素
            fr[x, y] = link if (x + i) % period < period - 1 else gap
        frames.append(fr)
    return same(px, frames)


def soldier():
    px = shrink('badco_soldier')
    body = {k: c for k, c in px.items() if k[1] <= 30}
    return same(px, legged(body, [(24, 30, .5, (38, 42, 30), INK), (23, 30, 0, (70, 76, 48), INK)], 10, 4, 1))


def harvest():
    px = shrink('harvest')
    body = {k: c for k, c in px.items() if k[1] <= 31}
    gold, dark = (250, 205, 98), (196, 140, 50)
    return same(px, legged(body, [(25, 31, .5, dark, INK), (22, 31, 0, gold, INK)], 14, 5, 1))


def yoshihiro():
    px = shrink('yoshihiro')
    px.update({(24, 20): (250, 250, 246), (25, 20): INK, (26, 20): (255, 204, 155), (24, 19): (120, 90, 70), (25, 19): (120, 90, 70)})
    body = {k: c for k, c in px.items() if k[1] <= 32 and not (k[1] == 32 and 22 <= k[0] <= 27)}
    shoe = (58, 58, 76)
    return same(px, legged(body, [(25, 32, .5, INK, shoe), (22, 32, 0, INK, shoe)], 12, 5, 1, width=2))


# head：自检时拿最上面几行当头部比对，0 表示太小不比；link：履带，按链节量
CRITTERS = {
    'arnold': dict(name='阿诺德', speed=60, draw=arnold, alias=['fin_arnold']),
    'rat_a': dict(head=0, name='老鼠', speed=120, draw=lambda: rat('rat_a', [(22, 0), (25, .5)], 8, 4, (196, 140, 124))),
    'mushikui': dict(head=0, name='虫食', speed=120, draw=lambda: rat('mushikui', [(23, .5), (26, 0), (21, 0), (25, .5)], 10, 5, (150, 92, 90))),
    'sha': dict(head=0, link=True, name='枯萎穿心攻击', speed=36, draw=lambda: treads('sha', 19, 28, 4, INK, (160, 133, 100))),
    'badco_soldier': dict(head=0, name='坏公司步兵', speed=34, draw=soldier),
    'badco_tank': dict(head=0, link=True, name='坏公司坦克', speed=22, draw=lambda: treads('badco_tank', 21, 26, 3, (36, 32, 28), (112, 94, 78), 1)),
    'harvest': dict(head=0, name='丰收', speed=52, draw=harvest),
    'yoshihiro': dict(name='吉良父亲', speed=40, draw=yoshihiro),
}
