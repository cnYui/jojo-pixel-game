"""把一张手绘站立图拆成走路骨架要的部件：头和上身、手臂三个摆位、衣摆三个摆位、站立的腿。"""
X0, SOLE, INK = 17, 33, '#111512'


def sway(row, n):
    """衣摆被后腿带起：后沿往外多铺 n 像素，前沿不动。"""
    i = len(row) - len(row.lstrip('.'))
    if not n or i >= len(row):
        return X0, row
    return X0 - n, '.' * i + row[i] + row[i + 1] * n + row[i + 1:]


def step(tall):
    """步长由移动速度定；人矮腿短时只缩短脚着地的那一段，免得劈叉。"""
    if tall >= 25:
        return {}
    cut = 1 if tall >= 23 else 3 if tall >= 21 else 5
    front = 5 if tall >= 23 else 4
    return dict(walk=dict(stance=14 - cut, front=front), stride=dict(stance=15 - cut, front=front), jog=dict(stance=15 - cut, front=4))


def pace(who, travel):
    """正常走那一档改成一个循环走 travel 像素，脚着地的距离跟着缩短；步子小了，每秒步数的封顶稍微放宽。"""
    g = who['gaits'].get('stride', dict(stance=15, front=5))
    return {**who, 'steps': 4.4, 'gaits': {**who['gaits'], 'stride': dict(g, travel=travel, stance=min(g['stance'], travel // 2 - 2))}}


def person(pal, rows, cut, arm, legs, hip, tail=None, boot=None, thick=None):
    """legs = (近腿, 远腿, 近鞋, 远鞋, 鞋面亮点) 的配色字母；boot = (从第几行起是靴筒, 近, 远)。"""
    grid = rows.strip('\n').split('\n')
    y0 = SOLE + 1 - len(grid)
    pal = {'K': INK, 'W': '#f7f3ea', **pal}
    for y, r in enumerate(grid):
        assert len(r) == 14, (y0 + y, r, len(r))
        assert all(c == '.' or c in pal for c in r), (y0 + y, r)
    at = lambda a, b: [((X0, y), [grid[y - y0]]) for y in range(a, b)]
    end = tail or cut
    ax, ay, art = arm
    art = art.split()
    n = len(art)
    arms = [[((ax + round(d * i / (n - 2)), ay + i), [r]) for i, r in enumerate(art)] for d in (-2, 0, 2)]
    tails = []
    for lift in (0, 1, 2):
        t = []
        for y in range(end, cut):
            x, r = sway(grid[y - y0], round(lift * (y - end + 1) / max(1, cut - end)))
            t.append(((x, y), [r]))
        tails.append(t)
    near, far, shoe, far_shoe, buckle = legs
    c = dict(ink=INK, near=pal[near], far=pal[far], shoe=pal[shoe], far_shoe=pal[far_shoe], buckle=pal[buckle])
    if boot:
        c['boot'] = (boot[0], pal[boot[1]], pal[boot[2]])
    leg = (SOLE - 1.6 - hip[1]) / 2 + 0.5
    return dict(pal=pal, hip=hip, bones=(leg, leg), thick=thick or ((2.1, 1.6), (1.15, 0.7)), legs=c, gaits=step(len(grid)), scale=0.78, top=len(grid),
                body=at(y0, end), arm=arms, tail=tails, stand=[*at(y0, SOLE + 1), *arms[1]])
