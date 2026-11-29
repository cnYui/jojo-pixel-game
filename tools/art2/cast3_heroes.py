# 第三部重画：主角团和 DIO。比例、描边、朝向照第四部《比例标准》：站着 1 px ≈ 6 cm，头 13 行左右，身高差放在躯干和腿上。
#   发色、衣色沿用第三部旧图集的主色（同一款游戏里背景、特效、图标都按这套颜色画的）。
#   动作清单先出对照用的几个；全套动作在确认造型后按旧图集的动作名 / 帧数补齐。
from px import shade
from rig import Body, Sheet, draw, poses, variants, grid_part, chain, X, Y
from castlib import P_, make_build, main


def done(B, names, extra=None):
    P = poses(B)
    if extra:
        P.update(extra(B, P))
    return B, P, names


# ---------------------------------------------------------------- 空条承太郎（第三部，195 cm）：破帽连着黑发、藏青长校服、紫内衬、金链、双腰带
def jotaro():
    pal = P_(J='#343c74', j='#232850', H='#5462a8', K='#2a2438', k='#14121e', g='#ffd83c', G='#c89420', e='#1f8f7e',
             c='#181a38', n='#5a4a7a', y='#8a5a34', Y='#ffd83c', q='#1c1c34', o='#2b3160')
    head = '''
......HHHHHHHH....
....HHJJJJJJJJHH..
...kJJJJJJJJJgGJ..
..kkJJJJJJJJJggJJ.
.kkjjjjjjjjjjjjjjj
kkkkkkjjjjjjjjjjjj
.kkKkkbbbbssbbbb..
kkKkksswesssweS...
.kkkkdswesssweS...
k.kkddsssssssss...
...kddssssmmmss...
.....dddsssssd....
.......ddddsd.....
'''
    torso = '''
ccJnnnJJJ
cJJnnnJgJ
cJJnnnJJg
cJJnnnJgJ
cJJnnnJJJ
cJJnnnJJJ
cJJyYyJJJ
cJJyyyJJJ
cJJqqqJJJ
cJJqqqJJJ
'''
    B = Body(variants(head, pal), TH=10, LH=11, tw=9, arm_w=3, leg_w=3, pal=pal, torso=torso, top='#343c74', pants='#26264a',
             shoe='#8a5a34', hax=9, coat=dict(len=6, col='#343c74', open=(-1, 0), trim='#232850'))

    def extra(B, P):
        A = B.arm_len
        # 招牌动作：压帽檐
        return {'pose': ([dict(aN=((-2, -2), (-1, -A + 2)), aF=((3, 3), (4, 8))),
                          dict(aN=((-2, -2), (-1, -A + 2)), aF=((3, 3), (4, 7)), hy=-1)], 3, 'oneshot')}
    return done(B, ['idle', 'walk', 'point', 'pose', 'run', 'hurt', 'guard', 'down'], extra)


# ---------------------------------------------------------------- 乔瑟夫·乔斯达（69 岁，195 cm）：探险帽、白胡子、卡其猎装、橄榄裤
def joseph():
    pal = P_(t='#f2dca0', T='#dcbc78', u='#a07c44', B='#4e3018', G='#e2e6ee', g='#8e96a8', e='#2e6cc0',
             c='#857444', C='#b9a66a', L='#d6c488', p='#a89458', y='#4e3018', Y='#ffd83c', q='#6e6a3c', s='#eeb48a', d='#c47e58')
    head = '''
......uuuuuu......
....utttttTTTu....
....uTTTTTTTTu....
....BBBBBBBBBB....
.uutttttttttttttu.
..uuuuuuuuuuuuuu..
...GgssbbssbbbS...
..GGgsswesssweS...
..Ggddswesssweds..
..GGgdsssssssdss..
..gGGGGGGmmGGGG...
...gGGGGGGGGGg....
....ggGGGGGgg.....
'''
    torso = '''
cCCCcLCCC
cCCCcLCCC
cppCcLppC
cpcCcLpcC
cCCCcLCCC
cCCCcLCCC
cCCCcLCCC
cyyyyYyyy
cqqqqqqqq
cqqqqqqqq
'''
    B = Body(variants(head, pal), TH=10, LH=11, tw=9, arm_w=3, leg_w=3, pal=pal, torso=torso, top='#b9a66a', pants='#6e6a3c',
             shoe='#6a3e20', hax=9, skin='#eeb48a', sleeve_len=5, cuff=None)

    def extra(B, P):
        A = B.arm_len
        # “OH MY GOD”：双手抱头
        return {'shock': ([dict(head='s', lean=-1, aN=((-3, 1), (0, 6)), aF=((3, 1), (1, 6)), lN=(-2, 0), lF=(2, 0)),
                           dict(head='s', lean=-1, dy=1, aN=((-3, 2), (0, 6)), aF=((3, 2), (1, 6)), lN=(-2, 0), lF=(2, 0))], 4, 'loop')}
    return done(B, ['idle', 'walk', 'point', 'shock', 'run', 'hurt', 'guard', 'down'], extra)


# ---------------------------------------------------------------- 穆罕默德·阿布德尔（188 cm）：束起的发辫、白发带、金耳环、红长袍
def avdol():
    pal = P_(K='#5e5270', k='#2a2232', W='#ece2c8', V='#b8a888', s='#9a5e3a', d='#6e3e24', S='#9a5e3a', m='#4e1a14',
             e='#14121e', g='#ffd83c', b='#14121e', R='#cc3228', r='#86182a', c='#ece2c8', C='#b8a888', O='#f06a3a', M='#4e1a14')
    head = '''
....kkKKkKKkkk....
..kKkkkKkkkKkkk...
.kkkKkkkkkkkkkkk..
kKkkWWWWWWWWWWWW..
kkKkVVVVVVVVVVVV..
Kkkkksssssssssss..
kkKkksbbbssbbbs...
.kKkdsswesssweS...
kKkkdgswesssweSs..
.kKkgddssssssss...
kk.kk.dsssmmmss...
.k..k..ddssssd....
.k......ddddd.....
'''
    torso = '''
rRRcggcRR
rRRccgcRR
rRRRccRRR
rRRRccRRR
rRRRccRRR
rRRRccRRR
rOOOccOOO
rRRRccRRR
rRRRccRRR
rRRRccRRR
'''
    B = Body(variants(head, pal), TH=10, LH=10, tw=9, arm_w=3, leg_w=3, pal=pal, torso=torso, top='#cc3228', pants='#dacaaa',
             shoe='#8a5a34', hax=9, skin='#9a5e3a', coat=dict(len=7, col='#cc3228', open=(0, 1), flare=2, trim='#86182a'),
             cuff='#ece2c8')

    def extra(B, P):
        A = B.arm_len
        # “Yes, I am!”：竖食指
        return {'yes': ([dict(aF=((3, 0), (5, 5)), aN=((-1, -3), (0, -A + 2)), head='t'),
                         dict(aF=((3, 0), (5, 4)), aN=((-1, -3), (0, -A + 2)))], 4, 'loop'),
                'cast': ([dict(aF=(A + 2, 1), aN=((-1, -2), (3, -3))), dict(aF=(A + 2, 2), head='r', lean=1, aN=((-1, -2), (3, -3)))], 6, 'loop')}
    return done(B, ['idle', 'walk', 'cast', 'yes', 'hurt', 'dodge', 'guard', 'down'], extra)


# ---------------------------------------------------------------- 花京院典明（178 cm）：红发长刘海、樱桃耳坠、绿色长校服
def kakyoin():
    pal = P_(H='#f08a5c', R='#c8482e', r='#86261e', e='#8a3ad8', x='#ec3040', X='#ff7a6a', g='#ffd83c', G='#c89a20',
             J='#2f9e56', j='#1a6038', L='#62c874', q='#0f4028')
    head = '''
.......rRRRRr.....
.....rRHHHHHRRr...
....rHHRRRRHHHRr..
...rRRRRRRRRRRHRr.
..rRRRRRRRRRRRRRr.
..rRRRRrrrrrrRRRr.
..rRRrssssssssrRr.
...rRsbbbssbbbsRRr
...rrsswesssweSsRr
...r.dswesssweS.Rr
....xdsssssssss.Rr
....Xddsssmmss.rR.
......ddssss..rRr.
........dds...Rr..
..............rRr.
...............r..
'''
    torso = '''
qjjgggJJ
qjJJgJJJ
qjJJJJgJ
qjJJJJJJ
qjJJJJgJ
qjJJJJJJ
qjJJJJgJ
qjJJJJJJ
qggggggg
'''
    B = Body(variants(head, pal), TH=9, LH=8, tw=8, arm_w=3, leg_w=3, pal=pal, torso=torso, top='#2f9e56', pants='#1f7a44',
             shoe='#8a5a34', hax=9, hy=13, coat=dict(len=5, col='#2f9e56', flare=1, open=(1, 1), trim='#1a6038'), cuff='#ffd83c')

    def extra(B, P):
        A = B.arm_len
        # 招牌动作：把樱桃拿到嘴边
        return {'cherry': ([dict(aF=((3, -3), (4, 3)), aN=((-1, -3), (0, -A + 1))),
                            dict(aF=((3, -3), (4, 2)), head='t', aN=((-1, -3), (0, -A + 1)))], 3, 'loop'),
                'cast': ([dict(aF=(A + 2, 0), aN=((-1, -2), (3, -2))), dict(aF=(A + 2, 1), head='r', lean=1, aN=((-1, -2), (3, -2)))], 6, 'loop')}
    return done(B, ['idle', 'walk', 'cast', 'cherry', 'hurt', 'dodge', 'guard', 'down'], extra)


# ---------------------------------------------------------------- J·P·波鲁纳雷夫（185 cm）：银色直立高发、蓝眼、黑背心、白长裤
def polnareff():
    pal = P_(F='#f6f8ff', V='#d6dcec', v='#9098b6', l='#60688a', e='#2e6cc0', p='#f07888', g='#ffd83c',
             K='#342e3e', k='#1c1826', y='#5a361e', Y='#ffd83c', q='#d6dcec')
    head = '''
......lllllll.....
.....lFFFFFFVl....
....lFFVVVVVVvl...
....lFVvVVVvVvl...
....lFVvVVVvVvl...
....lFVvVVVvVvl...
....lFVVVVVVVvl...
....lVVVVVVVVvl...
....lvssssssssl...
...dsssssssssss...
...dsbbbsssbbbs...
...dsswesssweS....
..dsdswesssweS....
..pgddsssssssss...
...p.dssssmmss....
......ddsssss.....
........ddss......
'''
    torso = '''
ssKKKKKss
sdKKKKKds
sdKKKKKKs
kKKKKKKKK
kKKKKKKKK
kKKKKKKKK
kKKKKKKKK
yyyyYyyyy
qqqqqqqqq
qqqqqqqqq
'''
    B = Body(variants(head, pal), TH=10, LH=10, tw=9, arm_w=3, leg_w=3, pal=pal, torso=torso, top='#342e3e', pants='#d6dcec',
             shoe='#6a3e20', hax=9, hy=19, sleeve='#f6c49a', cuff='#5a361e', shoulder=0)

    def extra(B, P):
        A = B.arm_len
        # 挥剑指挥战车的架势
        return {'fight': ([dict(aF=(A + 2, 1), aN=((-3, 0), (-3, 5)), lF=((2, -4), (3, 0)), lN=(-3, 0), drop=1),
                           dict(aF=(A + 2, 2), aN=((-3, 0), (-3, 4)), lF=((2, -4), (3, 0)), lN=(-3, 0), drop=1, head='r')], 4, 'loop')}
    return done(B, ['idle', 'walk', 'fight', 'wave', 'shock', 'hurt', 'guard', 'down'], extra)


# ---------------------------------------------------------------- DIO（195 cm）：金发、绿心发带、红瞳、黄色上衣、墨绿内衫、黑裤黄护膝
def dio():
    pal = P_(F='#fff6c8', L='#fff07a', y='#e8c040', Y='#b4801c', h='#2e9a58', H='#8cf0a0', e='#e0202c', s='#fbd6b4', d='#dca184',
             m='#4a7a50', M='#2c4a36', J='#f8b418', j='#b4640c', G='#2c4a36', g='#1e3426', k='#2e2840', q='#17121f', b='#7a5a14')
    head = '''
.....YYYFFFLLYY...
...YYLFLLLLLLLLY..
..YLLLLLLLLLHLHLY.
.YLLhhhhhhhhHHHhh.
YLLLyyLLLLLLLHyy..
YLLyLLssssssssy...
LLyLLsbbbsssbbbs..
yLLyLsswesssweS...
LLyYydswesssweS...
.LLyYdsssssssdss..
LLyY.dssssmmmss...
.Yy...ddssssss....
.Y......ddss......
'''
    torso = '''
jJJGGGGJJ
jJJJGGJJJ
jJJJGGJJJ
jJJJGGJJJ
jjJGGGGJJ
jjjGGGGjj
gGGGGGGGG
jJJJhhJJJ
qkkkkkkkk
qkkkkkkkk
'''
    B = Body(variants(head, pal), TH=10, LH=11, tw=9, arm_w=3, leg_w=3, pal=pal, torso=torso, top='#f8b418', pants='#2e2840',
             shoe='#f8b418', hax=9, skin='#fbd6b4', cuff='#2c4a36', shoulder=1)

    def knee(cv, B, P, ctx):
        # 黄护膝：贴在两条腿的中段
        for f in ('footN', 'footF'):
            p = ctx.get(f)
            if not p or P.get('lie'):
                continue
            x, y = ctx['X'](p[0]), ctx['Y'](p[1] + 4)
            col, dk = ('#f8b418', '#b4640c') if f == 'footN' else ('#d89414', '#8a4a0a')
            cv.hline(x - 1, x + 1, y, col)
            cv.put(x, y + 1, dk)
    B.mid = knee

    def extra(B, P):
        A = B.arm_len
        return {'pose': ([dict(aN=((-3, 0), (-5, 4)), aF=((3, 0), (5, 4)), lean=-1, head='r'),
                          dict(aN=((-3, 1), (-5, 5)), aF=((3, 1), (5, 5)), lean=-1, head='t')], 3, 'loop'),
                'cross': ([dict(aN=((-1, -3), (4, -2)), aF=((1, -4), (-4, -2)), aF_front=True)], 1, 'static')}
    return done(B, ['idle', 'walk', 'pose', 'cross', 'punch', 'throw', 'laugh', 'hurt'], extra)


CAST = {
    'jotaro': ('空条承太郎', jotaro),
    'joseph': ('乔瑟夫', joseph),
    'avdol': ('阿布德尔', avdol),
    'kakyoin': ('花京院', kakyoin),
    'polnareff': ('波鲁纳雷夫', polnareff),
    'dio': ('DIO', dio),
}
build = make_build(CAST)

if __name__ == '__main__':
    import sys
    main(CAST, build, sys.argv)
