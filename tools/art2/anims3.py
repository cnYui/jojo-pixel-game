# 第三部：按旧图集的动作名 / 帧数补齐全套动作。castlib.build 建完一个角色后调 apply(cid, sheet, body)。
#   旧元数据里 portrait* 行和 rubbersoul 的 armor_* / slime_*、nena 的 true_form 由接入脚本沿用旧帧，这里不画。
import random

import numpy as np

from px import Cv, OUTLINE, rgba, mix, rows
from rig import Sheet, draw, poses, variants, lie, X, Y, CW, CH, OX, OY
from castlib import raw_frame

WATER_L, WATER_D = '#d8f4f8', '#5ab0c8'
VINE, VINE_L, VINE_D = '#8a3ad8', '#c088f8', '#4a1a7a'


# ------------------------------------------------------------------ 小工具
def put(sh, name, frames, fps=None, kind=None):
    """加一个动作；同名的换掉（帧数不同时按新的来）"""
    for i, (a, frs, f, k) in enumerate(sh.rows):
        if a == name:
            sh.rows[i] = (a, list(frames), fps or f, kind or k)
            return
    sh.rows.append((name, list(frames), fps or 6, kind or 'loop'))


def take(sh, name, idx):
    for a, frs, f, k in sh.rows:
        if a == name:
            put(sh, name, [frs[i] for i in idx])
            return


def D(B, **pose):
    return draw(B, pose)


def with_front(B, fn):
    """返回一个前景部件多画一层的身体（原身体不动）"""
    import copy
    B2 = copy.copy(B)
    old = B.front

    def front(cv, B_, P, ctx):
        if old:
            old(cv, B_, P, ctx)
        fn(cv, B_, P, ctx)
    B2.front = front
    return B2


def recolor_body(B, pal=None, **attrs):
    import copy
    B2 = copy.copy(B)
    B2.pal = dict(B.pal)
    B2.pal.update(pal or {})
    for k, v in attrs.items():
        setattr(B2, k, v)
    return B2


def float_frames(B):
    """游泳：只露出水面上的半个头，下面两道水纹"""
    out = []
    for i in range(2):
        base = D(B, no_legs=True, aN=(0, -1), aF=(0, -1))
        cut = Y(B.hy) - 4
        cv = Cv(CW, CH)
        cv.blit(base, 0, OY - cut + i)
        cv.a[OY:, :] = 0
        bb = cv.bbox()
        x0, x1 = bb[0], bb[2]
        cv.hline(x0 - 3 + i * 2, x1 + 1 + i, OY, WATER_L)
        cv.hline(x0 - 1, x1 + 3 - i * 2, OY + 1, WATER_D)
        cv.hline(x0 + 4 - i * 2, x0 + 8 - i * 2, OY + 1, WATER_L)
        out.append(cv)
    return out


def sit_frames(B, P, n=1):
    return [draw(B, f) for f in P['sit_chair'][0][:n]]


def vine(cv, x0, y0, x1, y1, seed=1, wrap=True):
    """隐者之紫：从 (x0,y0) 到 (x1,y1) 缠一条带刺的紫藤"""
    n = max(abs(x1 - x0), abs(y1 - y0), 1)
    for i in range(n + 1):
        x = x0 + (x1 - x0) * i / n
        y = y0 + (y1 - y0) * i / n
        off = (0, -1, -1, 0, 1, 1)[(i + seed) % 6] if wrap else 0
        cv.put(round(x), round(y + off), VINE)
        if (i + seed) % 3 == 0:
            cv.put(round(x), round(y + off - 1), VINE_L)
        if (i + seed) % 4 == 2:
            cv.put(round(x), round(y - off + 1), VINE_D)


def dim(frame, seed, keep, spread, dust):
    """碎裂成灰：保留 keep 比例的像素，往外散 spread 格，越往后越偏灰土色"""
    rnd = random.Random(seed)
    out = Cv(CW, CH)
    ys, xs = np.nonzero(frame.mask())
    for y, x in zip(ys, xs):
        if rnd.random() > keep:
            continue
        c = tuple(int(v) for v in frame.a[y, x])
        col = mix('#%02x%02x%02x' % c[:3], '#d8c8a0', dust)
        nx = int(x + rnd.randint(-spread, spread)) if spread else int(x)
        ny = int(y + rnd.randint(-spread, spread // 2)) if spread else int(y)
        out.put(nx, min(OY + 1, ny), col)
    return out


def silhouette(frame, eyes_rgb):
    a = frame.a
    m = a[..., 3] > 0
    eye = m & (a[..., 0] == eyes_rgb[0]) & (a[..., 1] == eyes_rgb[1]) & (a[..., 2] == eyes_rgb[2])
    out = Cv(CW, CH)
    out.a[m] = rgba('#140b1e')
    left = m & ~np.roll(m, 1, axis=1)
    top = m & ~np.roll(m, 1, axis=0)
    out.a[left | top] = rgba('#52207a')
    out.a[eye] = rgba('#ff2030')
    return out


# ------------------------------------------------------------------ 主角
def jotaro(sh, B):
    import cast3_villains as V
    P = poses(B)
    put(sh, 'float', float_frames(B), 3, 'loop')
    put(sh, 'sit', sit_frames(B, P, 2), 1.5, 'loop')
    for a in ('shock', 'dodge'):
        put(sh, a, [draw(B, f) for f in P[a][0]])
    put(sh, 'kick', [draw(B, f) for f in P['kick'][0]])
    KB, KP, _ = V.jotaro_kid()
    put(sh, 'kid', [draw(KB, f) for f in KP['sit'][0]])


def joseph(sh, B):
    P = poses(B)
    A = B.arm_len
    stance = dict(lN=(-2, 0), lF=(2, 0))
    put(sh, 'float', float_frames(B))
    put(sh, 'sit', sit_frames(B, P))
    put(sh, 'lie', [draw(B, P['down'][0][0])])
    put(sh, 'dodge', [draw(B, P['dodge'][0][0])])
    take(sh, 'point', [0])

    def cam(cv, B_, Pose, ctx):
        h = ctx.get('handF')
        mode = Pose.get('item')
        if not h or mode not in ('cam', 'broken'):
            return
        x, y = X(h[0]), Y(h[1])
        if mode == 'cam':
            cv.grid(rows('.kk..\nkkkkk\nkgwgk\nkgggk\nkkkkk'), x - 1, y - 4, {'k': '#2a2830', 'g': '#8a8c9c', 'w': '#e8f0ff'})
        else:
            cv.grid(rows('k..k\n.kgk\nkg.k'), x, y - 1, {'k': '#2a2830', 'g': '#8a8c9c'})
            sx, sy = X(ctx['shF'][0]), Y(ctx['shF'][1])
            vine(cv, sx - 2, sy + 2, x + 4, y, 2)
            vine(cv, sx, sy + 4, x + 3, y + 2, 4)
    BC = with_front(B, cam)
    put(sh, 'camera', [draw(BC, dict(stance, aF=((3, 1), (3, 7)), aN=((-3, 1), (-3, 5)), head='t', item='cam')),
                       draw(BC, dict(stance, aF=(A - 2, -1), aN=((-1, -3), (4, -3)), head='s', item='broken'))], 4, 'oneshot')

    def vines(cv, B_, Pose, ctx):
        n = Pose.get('item')
        h = ctx.get('handF')
        if not h or not isinstance(n, int):
            return
        x, y = X(h[0]), Y(h[1])
        sx, sy = X(ctx['shF'][0]), Y(ctx['shF'][1])
        vine(cv, sx, sy, x, y, n)
        if n >= 2:
            vine(cv, x, y, x + n * 2, y - 1, n + 1, False)
    BV = with_front(B, vines)
    ext = lambda **kw: draw(BV, dict(stance, **kw))
    put(sh, 'vine_atk', [ext(aF=((2, -2), (4, -1)), item=0, lean=-1), ext(aF=(A + 1, 0), item=2, lean=1),
                         ext(aF=(A + 3, 0), item=4, lean=1, head='r'), ext(aF=((3, -2), (5, -1)), item=1)], 12, 'oneshot')
    put(sh, 'vine_heavy', [ext(aF=((0, 3), (1, 8)), item=1, lean=-1), ext(aF=(A + 3, 1), item=4, lean=2, head='r'),
                           ext(aF=(A + 3, 0), item=6, lean=2, head='r'), ext(aF=((3, -2), (6, -2)), item=1)], 10, 'oneshot')
    put(sh, 'vine_hold', [ext(aF=(A + 3, 0), item=3, lean=1), ext(aF=(A + 3, -1), item=4, lean=1, dy=-1)], 6, 'loop')
    put(sh, 'whip', [ext(aF=((0, 3), (2, 8)), item=0, lean=-1), ext(aF=(A + 3, -1), item=5, lean=2, head='r')], 10, 'oneshot')


def avdol(sh, B):
    P = poses(B)
    A = B.arm_len
    put(sh, 'float', float_frames(B))
    put(sh, 'sit', sit_frames(B, P))
    wide = dict(lean=3, bx=1, drop=1, lF=((4, -3), (6, 0)), lN=((-3, -4), (-6, 0)), head='r', aF_front=True)
    put(sh, 'push', [D(B, aF=(A + 5, 0), aN=(A + 4, -3), fistF=3, fistN=3, **wide),
                     D(B, aF=(A + 5, -1), aN=(A + 4, -4), fistF=3, fistN=3, dy=-1, **wide)], 6, 'loop')


def kakyoin(sh, B):
    P = poses(B)
    A = B.arm_len
    put(sh, 'float', float_frames(B))
    put(sh, 'sit', sit_frames(B, P))
    put(sh, 'cover_eyes', [D(B, drop=B.LH - 4, lN=((3, -2), (-1, 0)), lF=((4, 0), (4, 0)), lean=2, head='h',
                             aF_front=True, aF=((3, -2), (1, 4)), aN=((1, -2), (5, 4)))])
    for f in next(r[1] for r in sh.rows if r[0] == 'cover_eyes'):
        f.a[OY + 2:, :] = 0          # 跪着的膝盖不插进地里

    def bud(cv, B_, Pose, ctx):
        # 肉芽：额头上一团紫红的触手
        x, y = ctx['hx0'] + 11, ctx['hy0'] + 5 + (Pose.get('item') or 0) % 2
        cv.grid(rows('.p.p.\npPpPp\n.rPr.\n..r..'), x - 2, y - 1, {'p': '#e050b0', 'P': '#ff98d8', 'r': '#8a1860'})
    evil = with_front(recolor_body(B, {'e': '#e01828'}), bud)
    put(sh, 'possessed', [D(evil, aF=((3, 0), (4, 6)), aN=((-1, -3), (0, -A + 1)), head='n', item=0),
                          D(evil, aF=((3, 0), (4, 5)), aN=((-1, -3), (0, -A + 1)), head='r', item=1)], 4, 'loop')
    fake = recolor_body(B, {'e': '#f0c818'})
    FP = poses(fake)
    put(sh, 'fake_idle', [draw(fake, f) for f in FP['idle'][0]], 2, 'loop')
    put(sh, 'fake_walk', [draw(fake, f) for f in FP['walk'][0]], 8, 'loop')
    put(sh, 'fake_cherry', [draw(fake, f) for f in (dict(aF=((3, -3), (4, 3)), aN=((-1, -3), (0, -A + 1))),
                                                    dict(aF=((3, -3), (4, 2)), head='t', aN=((-1, -3), (0, -A + 1))))], 3, 'loop')


def polnareff(sh, B):
    import cast3_villains as V
    P = poses(B)
    put(sh, 'float', float_frames(B))
    put(sh, 'sit', sit_frames(B, P))
    # 四肢着地爬：胯压低、上身前探
    low = dict(drop=B.LH - 4, lean=6, bx=-1, hx=2, hy=-3, head='h')
    put(sh, 'crawl', [D(B, lN=((-3, -2), (-6, 0)), lF=((1, -2), (-3, 0)), aN=((0, -4), (2, -8)), aF=((3, -3), (5, -7)), **low),
                      D(B, lN=((0, -2), (-3, 0)), lF=((-2, -2), (-6, 0)), aN=((2, -3), (5, -7)), aF=((1, -4), (2, -8)), **low)], 4, 'loop')
    for f in next(r[1] for r in sh.rows if r[0] == 'crawl'):
        f.a[OY + 2:, :] = 0

    def tears(cv, B_, Pose, ctx):
        if Pose.get('item') is None:
            return
        for ex in (8, 13):
            x, y = ctx['hx0'] + ex, ctx['hy0'] + 13 + Pose['item'] % 2
            cv.put(x, y, '#8ad8ff')
            cv.put(x, y + 1, '#d8f4ff')
    BT = with_front(B, tears)
    put(sh, 'cry', [draw(BT, dict(f, item=i)) for i, f in enumerate(P['cry'][0])], 3, 'loop')
    put(sh, 'shock', [D(B, head='s', lean=-1, lN=(-2, 0), lF=(2, 0), aN=((-3, -1), (0, 3)), aF=((3, -1), (1, 3))),
                      D(B, head='s', lean=-1, dy=1, lN=(-2, 0), lF=(2, 0), aN=((-3, 0), (0, 4)), aF=((3, 0), (1, 4)))], 6, 'loop')
    PB, PP, _ = V.polnareff_possessed()
    put(sh, 'possessed', [draw(PB, f) for f in PP['idle'][0]], 3, 'loop')
    put(sh, 'dodge', [draw(B, P['dodge'][0][0])])
    put(sh, 'kick', [draw(B, f) for f in P['kick'][0]])
    put(sh, 'kneel', [draw(B, P['kneel'][0][0])])
    KB, KP, _ = V.polnareff_kid()
    put(sh, 'kid', [draw(KB, f) for f in KP['sit'][0]])


def dio(sh, B):
    P = poses(B)
    put(sh, 'jump', [draw(B, P['jump'][0][0])])
    eyes = rgba(B.pal['e'])[:3]
    put(sh, 'coffin_rise', [silhouette(D(B), eyes),
                            silhouette(D(B, aN=((-3, 0), (-5, 4)), aF=((3, 0), (5, 4))), eyes)], 3, 'oneshot')
    base = D(B, **dict(P['hurt'][0][0]))
    put(sh, 'crumble', [dim(base, 3, 1.0, 0, .45), dim(base, 5, .72, 2, .55), dim(base, 7, .3, 5, .7), dim(base, 9, .07, 9, .8)], 6, 'oneshot')
    put(sh, 'sit_back', [D(B, drop=max(0, B.LH - 7), lean=-2, lN=((4, 0), (5, 0)), lF=((4, 0), (6, 0)),
                           aN=((-2, -2), (1, -3)), aF=((1, -3), (5, -3)))])


# ------------------------------------------------------------------ 家人和敌人
def holly(sh, B):
    P = poses(B)
    put(sh, 'faint', [draw(B, dict(head='h', lean=3, dy=-1, aF=(2, -4), aN=(1, -5), lN=(-1, 0), lF=((2, -3), (2, 0)))),
                      draw(B, P['down'][0][0])], 4, 'oneshot')
    put(sh, 'bed', [bed_frame(B, 0), bed_frame(B, 1)], 2, 'loop')


def bed_frame(B, k, vines=True, pale=False):
    """被褥里躺着的荷莉：头在右边枕头上，身上缠着替身的荆棘"""
    cv = Cv(CW, CH)
    x0 = OX - 22
    cv.rect(x0, OY - 2, x0 + 42, OY, '#e8e0d0')
    cv.hline(x0, x0 + 42, OY, '#b8ac98')
    cv.rect(x0 + 31, OY - 5, x0 + 41, OY - 3, '#fff8ec')                    # 枕头
    head = D(B, no_legs=True, aN=(0, -1), aF=(0, -1), head='h')
    hx0, hy0 = X(-B.hax + B.hx), Y(B.hy) - (len(B.heads['n']) - 1)
    h = Cv(24, 16)
    h.a = head.a[hy0 - 1:hy0 + 15, hx0 - 2:hx0 + 22].copy()
    cv.blit(h.rot90(3), x0 + 25, OY - 20)
    cv.a[OY - 2 + 1:, :] = cv.a[OY - 2 + 1:, :]
    for i in range(30):                                                    # 被子鼓起的弧
        top = OY - 6 - int(round(2.2 * np.sin(np.pi * i / 30)))
        cv.vline(x0 + 1 + i, top, OY - 3, '#a8c8ec')
        cv.put(x0 + 1 + i, top, '#d0e4fa')
    cv.hline(x0 + 2, x0 + 29, OY - 3, '#7a9cc8')
    cv.vline(x0 + 29, OY - 6, OY - 3, '#f4f8ff')
    if vines:
        rnd = random.Random(7)
        for i in range(34):
            x = x0 + 5 + rnd.randint(0, 20)
            y = OY - 8 - rnd.randint(0, 6) + (k if i % 3 == 0 else 0)
            cv.put(x, y, '#1c3a22')
            cv.put(x + 1, y + (i % 2), '#3a7a3a' if i % 4 else '#6ab04a')
        for sx, ex in ((x0 + 6, x0 + 18), (x0 + 14, x0 + 28)):
            for i in range(ex - sx):
                cv.put(sx + i, OY - 7 - ((i + k) % 3), '#241a2a')
    return cv.outline(OUTLINE)


def anne(sh, B):
    def mark(cv, B_, Pose, ctx):
        x, y = ctx['hx0'] + 16, ctx['hy0'] + 1
        cv.grid(rows('r.r\n.r.\nr.r'), x, y, {'r': '#f02830'})
    put(sh, 'angry', [draw(with_front(B, mark), dict(head='r', lean=1, aF=((3, -1), (5, 1)), aN=((-2, -2), (-3, -1)), lF=(1, 0)))])


def fake_tennille(sh, B):
    take(sh, 'grab', [1])
    evil = recolor_body(B, {'e': '#e01828', 'w': '#ffe060'})
    put(sh, 'reveal', [draw(evil, dict(head='r', lean=-1, aN=((-3, 0), (-4, 3)), aF=((3, 0), (4, 3))))])


def rubbersoul(sh, B):
    P = poses(B)
    k = dict(P['kneel'][0][0])
    k.update(aF=((2, -1), (3, 3)), aN=((1, -2), (4, 2)), head='s')
    put(sh, 'beg', [draw(B, k)])


def holhorse(sh, B):
    P = poses(B)
    # 逃跑时帽子飞起来：头换成露出头发的版本，帽子单独画在头顶上方
    bare_head = rows('''
.................
.................
......hhhhh......
....hhhhhhhhh....
...hhhhhhhhhhh...
..hhhhhhhhhhhhh..
..hhhhsssssssss..
..hhhsbbbssbbbs..
..hhsswesssweSs..
..hhhdsssssssss..
..hhhddsshhhhs...
..hh..ddsssmm....
..h......ds......
''')
    bare = recolor_body(B)
    bare.heads = variants(bare_head, bare.pal)

    def hat(cv, B_, Pose, ctx):
        x, y = ctx['hx0'], ctx['hy0'] - 5 - (Pose.get('item') or 0)
        art = ['.....cccccc.....', '....cCCCCCCc....', '....kkkkkkkk....', '.ccCCCCCCCCCCcc.', '..cccccccccccc..']
        cv.grid(art, x, y, {'c': '#7a3e20', 'C': '#a05a34', 'k': '#4e2812'})
        cv.put(x + 18, y + 8, '#8ad8ff')
        cv.put(x + 18, y + 9, '#d8f4ff')
    BF = with_front(bare, hat)
    run = P['run'][0]
    put(sh, 'flee', [draw(BF, dict(run[0], head='s', item=1)), draw(BF, dict(run[2], head='s', item=0))], 8, 'loop')


def steelydan(sh, B):
    P = poses(B)
    put(sh, 'fly', [draw(B, P['fall'][0][0])])


def vanilla(sh, B):
    L = B.LH - B.shoe_h
    put(sh, 'stomp', [D(B, lean=-1, head='r', lF=((5, 1), (7, L - 3)), aN=((-2, -2), (-4, 0)), aF=((1, -3), (3, -1))),
                      D(B, lean=1, head='r', lF=((5, -3), (9, 1)), aN=((-2, -2), (-3, -1)), aF=((2, -2), (4, -1)))], 6, 'oneshot')
    take(sh, 'idle', [0, 1])


def kennyg(sh, B):
    A = B.arm_len
    put(sh, 'attack', [D(B, lean=-1, aF=((-1, 1), (-3, 3)), head='r'), D(B, lean=2, bx=1, aF=(A + 3, 0), head='r', lF=(1, 0))], 8, 'oneshot')
    hold = dict(aF=((3, -2), (4, 1)), aN=((0, -3), (4, -2)))
    put(sh, 'talk', [D(B, **hold), D(B, head='t', **hold)], 4, 'loop')


def nukesaku(sh, B):
    # 后脑勺上的第二张脸（长发红唇）
    back = rows('''
.................
......kkkkk......
....kkhhhhhkk....
...khhHHhhhhhk...
..khhhhhhhhhhhk..
..khhhsssssshhk..
..khhsbbssbbshk..
..khsswesssweshk.
..khsseSssseSshk.
..khhdsssssssshk.
..khhhdsrrrsshhk.
..khhh.ddsss.hhk.
..khhk....d..khk.
..kk.........kk..
''')
    B2 = recolor_body(B, {'h': '#6a3c20', 'H': '#9a6438', 'r': '#d82848', 'k': '#3a2012'})
    B2.heads = {'n': back, 't': [r.replace('sdsrrrs', 'sdrMMrs') for r in back]}
    B2.pal['M'] = '#6a1020'
    B2.hy = B.hy - 1
    put(sh, 'reverse', [D(B2), D(B2, head='t', dy=-1)], 4, 'loop')


def police(sh, B):
    P = poses(B)
    A = B.arm_len

    def paper(cv, B_, Pose, ctx):
        h = ctx.get('handF')
        if not h or Pose.get('item') != 'paper':
            return
        x, y = X(h[0]), Y(h[1])
        cv.grid(rows('wwwwwww\nwgggwgw\nwwwwwww\nwggwggw\nwwwwwww\nwgggggw'), x - 1, y - 4 - 0, {'w': '#f0ece0', 'g': '#8a8880'})
    BP = with_front(B, paper)
    d = max(0, B.LH - 7)
    base = dict(drop=d, lN=((4, 0), (4, 0)), lF=((4, 0), (5, 0)), aN=((0, -3), (3, -3)), aF=((1, -3), (5, -2)), item='paper')
    put(sh, 'read', [draw(BP, base), draw(BP, dict(base, dy=-1, head='t'))], 2, 'loop')
    ind = recolor_body(B, {'j': '#c8a870', 'q': '#8e7448', 'J': '#dcc490', 's': '#b87a50', 'S': '#b87a50', 'd': '#8a5434', 't': '#e0d0a8',
                           'y': '#4a2e1e', 'C': '#2a2a3a', 'c': '#1a1a28'},
                       top='#c8a870', sleeve='#c8a870', pants='#9a7a48', skin='#b87a50', hand='#b87a50', cuff='#8e7448')

    def stick(cv, B_, Pose, ctx):
        h = ctx.get('handF')
        if not h or Pose.get('lie'):
            return
        x, y = X(h[0]), Y(h[1])
        for i in range(0, 9):
            if y + i > Y(0):
                break
            cv.put(x + 1 + i // 3, y + i, '#c89050' if i % 4 else '#8a5a28')
    BI = with_front(ind, stick)
    IP = poses(BI)
    for src, name in (('idle', 'india_idle'), ('walk', 'india_walk'), ('run', 'india_run')):
        put(sh, name, [draw(BI, f) for f in IP[src][0]], IP[src][1], IP[src][2])
    put(sh, 'india_shock', [draw(BI, IP['shock'][0][0])])


# ------------------------------------------------------------------ 动物和小东西
def _frames(pal, arts):
    return [raw_frame(a, pal, dx, dy) for a, dx, dy in arts]


def iggy(sh, B):
    import cast3_animals as C
    pal = dict(K='#36313f', H='#5c566e', D='#221e2a', w='#f4f2f8', p='#d8708e', b='#14101a', e='#14101a', n='#14101a', m='#d8708e',
               y='#f2c65a', r='#c02840')
    g = rows(C.IGGY)
    body = g[:14]
    stand = g[14:]
    wide = ['.DKK..DKD...KD..DwD.', 'DKD....KD.....KD.wD.', 'ww......ww....ww..ww']
    close = ['....DKKDKD.KDDwD....', '.....KDKD..KDwD.....', '.....wwww..wwww.....']
    mid = ['...DKKDKD..KDDKwD...', '...KD..KD.KD..wD....', '...ww..wwww...ww....']

    def J(a, b):
        w = max(len(r) for r in a + b)
        return '\n'.join(r.ljust(w, '.') for r in a + b)
    shock = [r.replace('wew', 'bbw').replace('Kew', 'Kbb') for r in body]
    put(sh, 'run', _frames(pal, [(J(body, wide), 0, 1), (J(body, mid), 0, 2), (J(body, close), 0, 1), (J(body, mid), 0, 0)]), 10, 'loop')
    sit = g[:10] + ['.....HKKKKKDyyyy....', '....HKKKKKKKwwD.....', '...KKKKKKKKKwwD.....', '..DKKKKKKKKKwwD.....',
                    'DDKKKKKKKDKDDwD.....', 'DKKKKKKKDw.KD.wD....', '.wwwwwww...ww.ww....']
    put(sh, 'sit', _frames(pal, [('\n'.join(r.ljust(20, '.') for r in sit), 0, 0)]), 1, 'static')
    bite = [('..' + r) if i < 10 else (r + '..') for i, r in enumerate(g)]
    bite_open = [r.replace('mm', 'rr') if i in (8, 9) else r for i, r in enumerate(bite)]
    bite_open[9] = bite_open[9].replace('wwrrw', 'wrrrw')
    put(sh, 'bite', _frames(pal, [('\n'.join(r.ljust(22, '.') for r in bite_open), 0, 1),
                                  ('\n'.join(r.ljust(22, '.') for r in bite), 2, 0)]), 10, 'oneshot')
    put(sh, 'hurt', _frames(pal, [(J(shock, close), -2, 1)]), 1, 'static')
    down = '''
............K..K....
..........HKKKKKK...
.D....HKKKKKwwwbbK..
DKD.HKKKKKKKwwwwwww.
.DKKKKKKKKKKwwwwmmw.
..KKKKKKKKKKKwwwww..
.wwDKKwwDDKKwwDww...
'''
    put(sh, 'down', _frames(pal, [(down, 0, 0)]), 1, 'static')
    put(sh, 'dodge', _frames(pal, [(J(body, close), -1, 0), (J(body, wide), -3, 4), (J(body, close), -5, 5), (J(body, mid), -6, 1)]), 12, 'oneshot')
    lift = [stand[0], stand[1], '..ww...ww..ww.......']
    put(sh, 'limp_walk', _frames(pal, [(J(body, lift), 0, 0), (J(body, mid), 0, 1)]), 4, 'loop')


def petshop(sh, B):
    import cast3_animals as C
    pal = dict(L='#8a9cc8', l='#b8c8ec', G='#56648c', D='#333c5c', W='#e8e4dc', w='#d8dcec', e='#e03020', y='#f8c030', k='#333c5c')
    mid = '''
.............kkk.......
...........kkGGGk......
.LLLl.....kGGGwwGk.....
..LLGGlGGGGGGwwewyy....
...DDGGGGGGGGGwwwyyy...
.DDDDDGGGGGWWWWW.y.....
..DD...GWWWWWW.........
.........yy.yy.........
'''
    down = '''
.............kkk.......
...........kkGGGk......
.........kGGGwwGk......
....GGGGGGGGGwwewyy....
..DDDGGGGGGGGGwwwyyy...
.DDDDDGGGGGWWWW.y......
..DDLGGGWWWWWW.........
...LLLl.yy.yy..........
....LLl................
.....Ll................
'''
    put(sh, 'fly', _frames(pal, [(C.PET, 0, 5), (mid, 0, 6), (down, 0, 5), (mid, 0, 6)]), 10, 'loop')
    perch = '''
.....kkk....
....kGGGk...
...kGwwGkyy.
...kGweGyyyy
...kGGwwWy..
..LGGGWWW...
.LLGGWWWW...
.LDGGWWWW...
LDDGGWWW....
DD.DGWW.....
D...yy......
...yyyy.....
'''
    put(sh, 'perch', _frames(pal, [(perch, 0, 0)]), 1, 'static')
    dive = '''
Ll..........
LLl.........
.LLlDD......
..LGGGDD....
...GGGGGD...
....GGGGWk..
.....GGWWkk.
......GwwGk.
.......wewG.
........wyy.
.........yy.
..........y.
'''
    put(sh, 'dive', _frames(pal, [(dive, 0, 3)]), 1, 'static')


def npc_cat(sh, B):
    import cast3_animals as C
    pal = dict(Y='#e8c478', y='#c09448', e='#2a8a50', p='#e07080', w='#f8f0dc', k='#6a4a20')
    g = rows(C.CAT)
    top = g[:10]
    a = ['....yYYy.YY.wy..', '...ww..w...ww...']
    b = ['....yYYyYy.wwy..', '.....ww.ww.ww...']

    def J(x):
        w = max(len(r) for r in x)
        return '\n'.join(r.ljust(w, '.') for r in x)
    put(sh, 'walk', _frames(pal, [(J(top + a), 0, 0), (J(top + b), 0, 1)]), 6, 'loop')
    closed = [r.replace('e', 'k') for r in g]
    put(sh, 'hurt', _frames(pal, [(J(closed[1:]), -1, 1)]), 1, 'static')
    down = '''
................
.........y...y..
..y.....yYy.yYy.
.yy.yyyyYYYYYYY.
..yYYYYYYYkYYkY.
..yYYYYYYYwwpww.
..wwYYwwYYYwww..
'''
    put(sh, 'down', _frames(pal, [(down, 0, 0)]), 1, 'static')
    head = g[:7]
    cv_frames = []
    for dy in (0, 1):          # 低头吃东西：身子留在原地，头往下压 3–4 格
        cv = raw_frame(J(['................'] * 4 + g[7:]), pal, 0, 0, outline=False)
        h = raw_frame(J(head), pal, 2, 0, outline=False)
        cv.blit(h, 0, -2 + dy)
        cv.a[OY + 1:, :] = 0
        cv_frames.append(cv.outline(OUTLINE))
    put(sh, 'eat', cv_frames, 4, 'loop')


def mannish(sh, B):
    import cast3_animals as C
    pal = dict(s='#f6c49a', S='#f6c49a', d='#d8946c', h='#7a4a24', b='#14101a', e='#14101a', w='#ffffff', m='#a04e44', C='#f4ecd0',
               c='#c8b888', y='#6a90d8', t='#8ad8ff', r='#7a2030')
    g = rows(C.BABY)
    laugh = [r.replace('smms', 'srrs').replace('sbbssbbsss', 'sbbssbbsss').replace('dewssewsss', 'dbbssbbsss') for r in g]
    cry = [r.replace('dewssewsss', 'dbbssbbsss').replace('dsssssssss', 'dtssstssss').replace('smms', 'rrrr') for r in g]
    hurt = [r.replace('dewssewsss', 'dbsbsbsbss').replace('smms', 'ssrs') for r in g]

    def J(x):
        return '\n'.join(x)
    c1 = g[:9] + ['...CCCCCCCCC..', '..sCCCCyCCCCs.', '.ss.CCCCCCC.ss', '.....ccccc....', '..ss.......ss.']
    c2 = g[:9] + ['...CCCCCCCCC..', '..sCCCCyCCCCs.', '..ssCCCCCCCss.', '....cccccccc..', '....ss...ss...']
    put(sh, 'walk', _frames(pal, [(J(c1), 0, 0), (J(c2), 1, 1)]), 4, 'loop')
    put(sh, 'laugh', _frames(pal, [(J(laugh), 0, 0), (J(laugh), 0, 1)]), 6, 'loop')
    put(sh, 'cry', _frames(pal, [(J(cry), 0, 0), (J(cry), 1, 0)]), 6, 'loop')
    put(sh, 'hurt', _frames(pal, [(J(hurt), -2, 1)]), 1, 'static')
    put(sh, 'down', [lie(raw_frame(J(hurt), pal, outline=False), 'back').outline(OUTLINE)], 1, 'static')


def devo_doll(sh, B):
    import cast3_animals as C
    pal = dict(K='#2a1e2c', w='#f4f0f4', r='#c01830', v='#8a2850', l='#d8dcec')
    g = rows(C.DOLL)
    top = g[:11]
    legs = [['....KK.KK.....', '...KKK.KKK....'], ['...KK...KK....', '..KKK....KKK..'], ['.....KKK......', '.....KKKK.....'],
            ['....KK..KK....', '....KKK.KKK...']]

    def J(x):
        return '\n'.join(x)
    put(sh, 'walk', _frames(pal, [(J(top + legs[i]), 0, (i % 2)) for i in (0, 1, 2, 3)]), 8, 'loop')
    put(sh, 'run', _frames(pal, [(J(top + legs[i]), 1, (i % 2) * 2) for i in (1, 2, 3, 0)]), 12, 'loop')
    put(sh, 'jump', _frames(pal, [(J(top + legs[1]), 0, 4), (J(top + legs[2]), 1, 7)]), 8, 'oneshot')
    hurt = [r.replace('wwKKww', 'rKKKKr').replace('wrKKwr', 'KrKKrK') for r in g]
    put(sh, 'hurt', _frames(pal, [(J(hurt), -2, 1)]), 1, 'static')
    put(sh, 'down', [lie(raw_frame(J(hurt), pal, outline=False), 'back').outline(OUTLINE)], 1, 'static')
    peek = []
    for n in (5, 7):
        cv = raw_frame(J(g[:n]), pal, 0, 0)
        peek.append(cv)
    put(sh, 'peek', peek, 2, 'loop')
    up = ['...KKKKKKK..ll', '..KKKKKKKKKll.', '..KKwwKKwwKK..', '..KKwrKKwrKK..'] + g[4:8] + ['..KKKvvvKKK...', '.K..KvvvK.....',
                                                                                          '....KKKKK.....'] + g[11:]
    fwd = g[:9] + ['.K..KvvvKKKKKllll', '....KKKKK..llll..'] + g[11:]

    def pad(x):
        w = max(len(r) for r in x)
        return '\n'.join(r.ljust(w, '.') for r in x)
    put(sh, 'slash', _frames(pal, [(pad(up), 0, 1), (pad(fwd), 2, 0)]), 10, 'oneshot')
    talk = [r.replace('KrrrrKK', 'KrKKrKK') for r in g]
    put(sh, 'talk', _frames(pal, [(J(g), 0, 0), (J(talk), 0, 0)]), 6, 'loop')


def trim_idle(sh, B):
    take(sh, 'idle', [0])


EXTRA = {'jotaro': jotaro, 'joseph': joseph, 'avdol': avdol, 'kakyoin': kakyoin, 'polnareff': polnareff, 'dio': dio, 'holly': holly,
         'anne': anne, 'fake_tennille': fake_tennille, 'rubbersoul': rubbersoul, 'holhorse': holhorse, 'steelydan': steelydan,
         'vanilla': vanilla, 'kennyg': kennyg, 'nukesaku': nukesaku, 'npc_police': police, 'iggy': iggy, 'petshop': petshop,
         'npc_cat': npc_cat, 'mannish': mannish, 'devo_doll': devo_doll, 'mariah': trim_idle, 'alessi': trim_idle,
         'midler_back': trim_idle}


def apply(cid, sh, body):
    fn = EXTRA.get(cid)
    if fn:
        fn(sh, body)
    return sh
