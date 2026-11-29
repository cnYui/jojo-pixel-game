# 第三部过场小图（props.json 的 scene 部分）按新人物重画。SCENE = {键: 无参函数 → [Cv 帧…]}，
#   帧是 rig 的工作画布，脚底锚点 (OX, OY + 2)；帧数和旧图一致。大小是游戏里的最终像素（剧情里再按 scale 放大）。
from px import Cv, OUTLINE, rgba, rows, shade
from rig import draw, poses, X, Y, CW, CH, OX, OY
import cast3_heroes as H
import cast3_villains as V
import anims3
from castlib import raw_frame


def _hero(fn):
    B, P, _ = fn()
    return B, poses(B)


def _shift(cv, dx, dy=0):
    out = Cv(CW, CH)
    out.blit(cv, dx, dy)
    return out


# ---------------------------------------------------------------- 承太郎背影特写（36 × 32，剧情放大 3 倍；胎记在后颈）
BACK_CLOSE = '''
............HHHHHHHHHHHH............
.........HHHJJJJJJJJJJJJHHH.........
.......HHJJJJJJJJJJJJJJJJJJHH.......
......HJJJJJJJJJJJJJJJJJJJJJJH......
......JJJJJJJJJJJJJJJJJJJJJJJJ......
......JJJJJJJJJJJJJJJJJJJJJJJJ......
......jjjjjjjjjjjjjjjjjjjjjjjj......
.....kkkkkkkkkkkkkkkkkkkkkkkkkk.....
....kkkkKkkkkkkKkkkkkkKkkkkkkkk.....
.....kkkkKkkkkkkKkkkkkkKkkkkkk......
....kkkkkKkkkkkKKkkkkkKKkkkkkkk.....
.....kk.kkkkkkkkkkkkkkkkkkk.kk......
..........kkkkkkkkkkkkkkkk..........
...........k.kkkkkkkkkk.k...........
...........dsskkkkkkkksd............
...........dssskkkkksssd............
........cc.dsssssrssssdc.cc.........
.......cJJcdsssrrrrrssdcJJc.........
......cJJJJcdsssrrrssdcJJJJc........
.....cJJHJJJcdssrsrsdcJJJHJJc.......
....cJJHJJJJJcddddddcJJJJJHJJc......
...cJJHJJJJJJJccccccJJJJJJJHJJc.....
..cJJHJJJJJJJJJJccJJJJJJJJJJHJJc....
.cJJHJJJJJJJJJJJccJJJJJJJJJJJHJJc...
cJJHJJJJJJJJJJJJccJJJJJJJJJJJJHJJc..
cJHJJJJJJJJJJJJJccJJJJJJJJJJJJJHJJc.
cJJJJJJJcJJJJJJJccJJJJJJJcJJJJJJJJc.
cJJJJJJJcJJJJJJJccJJJJJJJcJJJJJJJJc.
cJJJJJJJcJJJJJJJccJJJJJJJcJJJJJJJJc.
cJJJJJJJcJJJJJJJccJJJJJJJcJJJJJJJJc.
cJJJJJJJcJJJJJJJccJJJJJJJcJJJJJJJJc.
cJJJJJJJcJJJJJJJccJJJJJJJcJJJJJJJJc.
'''
BACK_PAL = dict(H='#5462a8', J='#343c74', j='#232850', k='#14121e', K='#2a2438', s='#f6c49a', d='#d8946c', r='#a8302a', c='#181a38',
                w='#ffffff', e='#1f8f7e', b='#14121e', m='#a04e44')
# 回头时露出的侧脸：（行, 起始列, 内容）
TURN1 = ((9, 27, 'ss'), (10, 27, 'sss'), (11, 27, 'sd'), (12, 26, 'd'))
TURN2 = ((7, 24, 'kkkkk'), (8, 24, 'bbbbs'), (9, 23, 'swwess'), (10, 23, 'sswessss'), (11, 24, 'sssssd'), (12, 24, 'smmsd'),
         (13, 23, 'ddd'))


def jotaro_back_close():
    base = rows(BACK_CLOSE)
    out = []
    for turn in ((), TURN1, TURN2):
        g = [list(r.ljust(36, '.')) for r in base]
        for y, x0, seg in turn:
            for i, ch in enumerate(seg):
                g[y][x0 + i] = ch
        cv = Cv(CW, CH)
        cv.grid([''.join(r) for r in g], OX - 18, OY - len(g) + 1, BACK_PAL)
        out.append(cv.outline(OUTLINE))
    return out


# ---------------------------------------------------------------- 终章：承太郎全身背影（剧情放大 2 倍）
BACK_FULL = '''
.....HHHHHHH....
...HHJJJJJJJHH..
..HJJJJJJJJJJJH.
..JJJJJJJJJJJJJ.
..jjjjjjjjjjjjj.
.kkkkkjjjjjkkkk.
kkkkkkkkkkkkkkk.
.kkKkkkkKkkkkk..
.k.kkkkkkkkKkk..
...kkkkkkkkkk...
....dkkkkkkd....
.....dsssd......
..ccJJdddJJcc...
.cJJJJcccJJJJc..
.cJHJJJcJJJHJc..
cJJHJJJcJJJHJJc.
cJJcJJJcJJJcJJc.
cJJcJJJcJJJcJJc.
cJJcJJJcJJJcJJc.
cssccJJcJJccssc.
.cc.cJJcJJc.cc..
....cJJcJJc.....
...cJJJcJJJc....
...cJJJcJJJc....
...cJJJcJJJc....
...cJJJcJJJc....
...cJJccccJc....
....qqq..qqq....
....qqq..qqq....
....qqq..qqq....
....qqq..qqq....
...yyyy..yyyy...
...yyyy..yyyy...
'''


def jotaro_back_full():
    pal = dict(BACK_PAL, q='#26264a', y='#8a5a34')
    base = rows(BACK_FULL)
    out = []
    for i in range(4):
        g = [list(r.ljust(16, '.')) for r in base]
        if i >= 2:
            g[6][14], g[7][14], g[8][14] = 's', 's', 'd'
        cv = Cv(CW, CH)
        txt = [''.join(r) for r in g]
        cv.grid(txt, OX - 8, OY - len(txt) + 1, pal)
        if i % 2:                                  # 风吹衣角
            for y in range(OY - 8, OY - 5):
                cv.put(OX - 6, y, '#343c74')
                cv.put(OX + 5 + 0, y, None)
        out.append(cv.outline(OUTLINE))
    return out


# ---------------------------------------------------------------- 序章
def kak_sit():
    B, P = _hero(H.kakyoin)
    return [_shift(draw(B, P['sit'][0][0]), 0, -2)]


def _kneel(B, reach=None, dy=0, head='n'):
    d = B.LH - 4
    arm = reach or (3, -B.arm_len + 3)
    return draw(B, dict(drop=d, dy=dy, head=head, lN=((4, -1), (-1, 0)), lF=((4, -1), (0, 0)), aN=((0, -4), (3, -B.arm_len + 2)), aF=arm))


def _clip_ground(frames):
    for f in frames:
        f.a[OY + 2:, :] = 0
    return frames


def avdol_kneel():
    B, _ = _hero(H.avdol)
    return _clip_ground([_kneel(B), _kneel(B, dy=-1, head='t')])


def joseph_kneel():
    B, _ = _hero(H.joseph)
    return _clip_ground([_kneel(B), _kneel(B, dy=-1, head='t')])


def joseph_reach():
    B, _ = _hero(H.joseph)
    A = B.arm_len
    return _clip_ground([_kneel(B, reach=(A, 0)), _kneel(B, reach=(A + 3, 0), head='s')])


def holly_down():
    B, P = _hero(V.holly)
    f = draw(B, P['down'][0][0])
    bb = f.bbox()
    # 旧图的锚点在身体右端往左 8 格处（人倒向左边）
    return [_shift(f, (OX + 7) - bb[2])]


def pilot_ko():
    from kit3 import body
    import cast3_npcs as N
    pal = dict(s='#f6c49a', S='#f6c49a', d='#d8946c', w='#ffffff', m='#a04e44', b='#1a1438', e='#2a1a10', h='#5a3a22', H='#7e5632',
               k='#382414', j='#222e5a', q='#161e40', g='#ffd040', y='#14101a')
    B = body(175, N.SHORT, pal, 'buttons', pants='#1c2648', shoe='#14101a', cuff='#ffd040')
    P = poses(B)
    return [draw(B, dict(P['down'][0][0]))]


# ---------------------------------------------------------------- 第1章
def pol_char():
    B, _ = _hero(H.polnareff)
    ramp = ((60, '#1c181c'), (120, '#34303a'), (185, '#56505a'), (999, '#8a848c'))
    out = []
    for k, head in enumerate(('s', 'h')):
        f = draw(B, dict(head=head, aN=((-2, -3), (-2, -B.arm_len + 1)), aF=((2, -3), (3, -B.arm_len + 1)), dy=-k))
        a = f.a
        m = a[..., 3] > 0
        lum = a[..., 0] * 0.3 + a[..., 1] * 0.59 + a[..., 2] * 0.11
        mouth = m & (a[..., 0] > 90) & (a[..., 1] < 60)
        lo = -1
        res = f.copy()
        for hi, col in ramp:
            sel = m & (lum > lo) & (lum <= hi)
            res.a[sel] = rgba(col)
            lo = hi
        res.a[mouth] = rgba('#9a1830')
        out.append(res)
    return out


def pol_kneel():
    B, _ = _hero(H.polnareff)
    L = B.LH - 2
    base = dict(drop=L - 3, lN=((1, -4), (-5, 0)), lF=((5, 0), (5, 0)), aN=((-1, -3), (1, -B.arm_len + 2)), aF=((3, -3), (5, -B.arm_len + 3)))
    return _clip_ground([draw(B, base), draw(B, dict(base, dy=-1, head='t'))])


# ---------------------------------------------------------------- 第6章：太阳的替身使者（缩在冰箱车里的小胖子）
SUN = '''
....wwwwww....
...wwwwwwww...
...ssssssss...
..ssbbsssbbs..
..ssswsssswS..
..sssssmmsss..
...ssssssss...
..uuuuuuuuuu..
.uusuuuuuusuu.
.uusuuuuuusuu.
.uuuuuUUuuuuu.
..UUU....UUU..
'''


def sunguy():
    pal = dict(w='#f0ecdc', s='#e8b08a', S='#e8b08a', b='#241418', m='#8a3030', u='#3a66d8', U='#24408a')
    a = raw_frame(SUN, pal)
    b = raw_frame(SUN.replace('sssssmmsss', 'ssssmmmmss'), pal, 1, 0)
    return [a, b]


# ---------------------------------------------------------------- 终章 / 尾声
def medic():
    from kit3 import body
    import cast3_npcs as N
    pal = dict(s='#f6c49a', S='#f6c49a', d='#d8946c', w='#ffffff', m='#a04e44', b='#1a1438', e='#2a1a10', h='#5a3a22', H='#7e5632',
               k='#382414', j='#f4f6fa', q='#c4c8d8', t='#dce4f0', g='#e02838', C='#ffffff', c='#e4e8f0', x='#e02838')
    cap = N.CAP.replace('g', 'x')
    B = body(180, N.hat(N.SHORT, cap, 0), pal, 'collar', pants='#24306a', shoe='#14101a', top='#f4f6fa')
    B.pal['x'] = '#e02838'

    def syringe(cv, B_, P, ctx):
        h = ctx.get('handF')
        if not h:
            return
        x, y = X(h[0]), Y(h[1])
        cv.vline(x + 1, y - 7, y - 2, '#dce8f8')
        cv.vline(x + 2, y - 7, y - 2, '#98a8c8')
        cv.put(x + 1, y - 8, '#8a8c9c')
        cv.put(x + 1, y - 9, '#c8ccd8')
        cv.put(x + 1, y - 5, '#e02838')
    B.front = syringe

    def cross(cv, B_, P, ctx):
        x, y = X(1 + ctx['bx']), Y(B_.LH + B_.TH - 4)
        cv.hline(x - 1, x + 1, y, '#e02838')
        cv.vline(x, y - 1, y + 1, '#e02838')
    B.mid = cross
    return [draw(B, dict(aF=((3, 0), (4, 5))))]


def joseph_wave():
    B, _ = _hero(H.joseph)
    hands = ((3, 11), (6, 11), (8, 10), (6, 11))
    return [draw(B, dict(aF=((3, 2), h), aN=((-1, -4), (0, -B.arm_len + 1)), head='t' if i % 2 else 'n', lN=(-1, 0), lF=(1, 0)))
            for i, h in enumerate(hands)]


SCENE = {
    's03_jotaro_back': jotaro_back_close, 's04_kaksit': kak_sit, 's05_avdol_kneel': avdol_kneel, 's05_holly_down': holly_down,
    's05_joseph_kneel': joseph_kneel, 's05_joseph_reach': joseph_reach, 's06_pilot_ko': pilot_ko, 's07_pol_char': pol_char,
    's07_pol_kneel': pol_kneel, 's10_sunguy': sunguy, 's18_final2_jotaro_back': jotaro_back_full, 's19_medic': medic,
    's20_joseph_wave': joseph_wave,
}
