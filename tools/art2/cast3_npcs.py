# 第三部重画：各地路人。头用几种发型模板换颜色，帽子单独盖上去；衣服用 kit3 的躯干花样。
from px import shade
from castlib import P_, make_build, main
from kit3 import body, std

# ---- 发型模板（13 行，第 13 行是下巴；h 主色、H 亮、k 暗）
SHORT = '''
.................
.......kkkk......
.....kkHHHHkk....
....khHHhhhhhk...
...khhhhhhhhhhk..
..khhhhhkkkhhhk..
..khhhksssssskk..
..khhsbbbssbbbs..
..khsswesssweSs..
...kddwesssweS...
...kddsssssssss..
....dsssssmmss...
.....ddsssss.....
.......ds........
'''
LONG = '''
......kkkkk......
....kkhHHHhkk....
...khHHhhhhhhk...
..khhhhhhhhhhhk..
..khhhhhhhhkhhk..
..khhhksssssshk..
..khhksbbssbbsk..
..khhsswesssweSk.
..khhssesssseS...
..khh.dsssssss...
..khhh.dssmmss...
..khhhk.ddsss....
..khhhk...ds.....
...kkk...........
'''
BOB = '''
.................
......kkkkk......
....kkhHHHhkk....
...khHHhhhhhhk...
..khhhhhhhhhhhk..
..khhhhkkkkkhhk..
..khhhksssssshk..
..khhsbbssbbshk..
..khssweSssweSk..
..khsseSsssseS...
..khh.dsssssss...
..khhk.dssmmss...
...kk...ddsss....
..........ds.....
'''
PONY = '''
......kkkkk......
....kkhHHHhkk....
...khHHhhhhhhk...
kkkhhhhhhhhhhhk..
khkhhhhkkkkkhhk..
khhkhhksssssshk..
.khhhsbbssbbshk..
..khssweSssweSk..
..khsseSsssseS...
...hh.dsssssss...
....k..dssmmss...
........ddsss....
..........ds.....
'''
BUN = '''
.................
..kkk............
.khHhk.kkkkkk....
.khhhkkkHHHHhkk..
..kkkhHHhhhhhhk..
..khhhhhhhhhhhhk.
..khhhhkkkkkhhk..
..khhhksssssshk..
..khhsbbssbbshk..
..khssweSssweSk..
..khsseSsssseS...
...kk.dsssssss...
.......dssmmss...
........ddsss....
..........ds.....
'''
BALD_OLD = '''
.................
.................
......sssssss....
....sssssssssss..
...hssssssssssd..
..hhsssssssssss..
..hhksssssssss...
..khksbbbssbbbs..
..kksswesssweSs..
...kddsssssssss..
....dshhhhhhhs...
....ddsshmmhs....
......ddsss......
........ds.......
'''


def hat(head, rows_, at=0):
    """把帽子几行盖到发型模板的第 at 行起（帽子里 '.' 不盖）"""
    g = [list(r) for r in head.strip('\n').split('\n')]
    for j, r in enumerate(rows_.strip('\n').split('\n')):
        y = at + j
        while y >= len(g):
            g.append(['.'] * len(g[0]))
        for i, ch in enumerate(r.ljust(len(g[y]), '.')[:len(g[y])]):
            if ch != '.':
                g[y][i] = ch
    return '\n'.join(''.join(r) for r in g)


CAP = '''
.................
.....kkkkkkk.....
...kkCCCCCCCkk...
..kCCCCCCCCgCCk..
..kcccccccccccck.
..kkkkkkkkkkkkkkk
'''
FEDORA = '''
.................
......kkkkkk.....
.....kCCCCCCk....
.....kcccccck....
..kkkCCCCCCCCkkk.
.kCCCCCCCCCCCCCCk
..kkkkkkkkkkkkkk.
'''
TURBAN = '''
.....kkkkkk......
...kkCCCCCCkk....
..kCCcccCCCCCk...
..kCcCCCccCCCCk..
..kcCCCCCCcccck..
..kkkkkkkkkkkkk..
'''
PILL = '''
.......kkkk......
.....kkCCCCk.....
.....kccgccck....
.....kkkkkkkk....
'''
STRAW = '''
.................
......kkkkkk.....
.....kCCCCCCk....
.....kccccccck...
.kkkkkCCCCCCkkkk.
kCCCCCCCCCCCCCCCk
.kkkkkkkkkkkkkkk.
'''

BROWN = dict(h='#5a3a22', H='#7e5632', k='#382414')
BLACK = dict(h='#2a2430', H='#4a4252', k='#16121c')
GREY = dict(h='#cfd0d8', H='#f0f0f6', k='#8a8c9c')
TAN = dict(s='#c88a60', d='#9a5e3c')


def npc(height, head, pal_extra, kind='plain', names=None, extra=None, **kw):
    pal = P_(e='#2a1a10', **pal_extra)
    B = body(height, head, pal, kind, **kw)
    return std(B, names or ['idle', 'walk', 'hurt', 'down', 'talk'], extra)


def bellhop():
    return npc(175, hat(SHORT, PILL, 0), dict(BLACK, C='#d8323a', c='#a0202a', g='#ffd040', j='#c82832', **TAN), 'buttons',
               pants='#242030', shoe='#14101a', cuff='#ffd040')


def dealer():
    return npc(175, SHORT, dict(BROWN, j='#f0ecdc', t='#2a5a48', g='#ffd040', **TAN), 'vest', ['idle', 'walk', 'deal', 'hurt', 'down', 'talk'],
               lambda B, P: {'deal': P['cmd']}, pants='#264a3c', shoe='#14101a')


def fortune():
    return npc(170, hat(BALD_OLD, PILL, 1), dict(GREY, C='#2e2a38', c='#1c1a26', g='#c8a040', j='#52688a', t='#2a2a3a'), 'open', ['idle'],
               pants='#34465e', shoe='#7a4a24', coat=dict(len=5, col='#52688a', flare=1, trim='#34465e'))


def hk_granny():
    return npc(155, BUN, dict(GREY, j='#30466a', t='#d8c8a8', s='#e8b890', d='#b8825c'), 'collar', ['idle', 'walk'], pants='#201a24', shoe='#14101a')


def hk_owner():
    return npc(170, SHORT, dict(BLACK, j='#f0f0f4', t='#9a9aa8'), 'apron', ['idle', 'walk'], pants='#2c2c38', shoe='#7a4a24', sleeve_len=4)


def hk_passer_a():
    return npc(175, SHORT, dict(BLACK, j='#70a8d8', t='#e8f0f8'), 'collar_belt', ['idle', 'walk'], pants='#3a3424', shoe='#7a4a24', sleeve_len=4)


def hk_passer_b():
    return npc(165, BOB, dict(BROWN, j='#d8645a', t='#f0c8a0', m='#c04050'), 'collar', ['idle', 'walk'], pants='#f6c49a', shoe='#4a2a20',
               skirt=dict(len=4, col='#443a52', flare=2), hy=13, leg_w=2, tw=7)


def islander():
    return npc(165, hat(BALD_OLD, STRAW, 0), dict(GREY, C='#e0c070', c='#a8883c', j='#b8945a', t='#e8dcc0', y='#5a3a1e', **TAN),
               'open_belt', pants='#5a4a3a', shoe='#2a1c14')


def kid():
    return npc(125, SHORT, dict(BLACK, j='#e89430', t='#f8d070', **TAN), 'collar', ['idle', 'walk', 'run', 'hurt', 'down', 'talk'],
               pants='#52607a', shoe='#8a5a2a', tw=7)


def merchant():
    return npc(175, hat(SHORT, TURBAN, 0), dict(BLACK, C='#f6e8c0', c='#c8ac70', j='#e0b472', p='#8a5a30', **TAN), 'sash',
               pants='#5a7058', shoe='#5a3a1e', coat=dict(len=5, col='#e0b472', flare=1, trim='#a8823e'))


def nurse():
    return npc(165, hat(PONY, PILL, 0), dict(BROWN, C='#ffc8dc', c='#f098b8', g='#e03050', j='#b0d0f0', t='#f8f8ff', m='#d05060'), 'apron',
               ['idle', 'walk', 'possessed', 'faint', 'stab'],
               lambda B, P: {'possessed': P['cmd'], 'faint': P['kneel'], 'stab': P['punch']}, pants='#f6c49a', shoe='#e8e8f4',
               skirt=dict(len=4, col='#e4ecf8', flare=1), hy=13, leg_w=2, tw=7)


def police():
    return npc(180, hat(SHORT, CAP, 0), dict(BLACK, C='#2e3c68', c='#1e2848', g='#ffd040', j='#30406e', t='#a8c8f0', y='#14101a'),
               'collar_belt', ['idle', 'walk', 'shock'], pants='#222e52', shoe='#14101a', cuff='#1e2848')


def sailor():
    return npc(175, hat(SHORT, CAP, 0), dict(BROWN, C='#2c3a68', c='#e8ecf4', g='#ffd040', j='#eef0f4', t='#2c4a8a', **TAN), 'stripes',
               pants='#a8884e', shoe='#4a2e1a', sleeve_len=4)


def spw():
    B, P, n = npc(180, hat(SHORT, FEDORA, 0), dict(BROWN, C='#ecdcb4', c='#4a4a50', j='#c8b484', t='#f4f0e4', k_='#000000', s='#e0a880', d='#a87050'),
                  'suit', pants='#786448', shoe='#3a2414')
    B.pal['k'] = '#382414'
    return B, P, n


def stewardess():
    return npc(165, hat(BUN, PILL, 3), dict(BLACK, C='#2e3c68', c='#1e2848', g='#ffa030', j='#2e3c68', t='#f4f4fc', k='#16121c', m='#d05060'),
               'collar', ['idle', 'walk'], pants='#f6c49a', shoe='#2a1a24', skirt=dict(len=4, col='#2e3c68', flare=1), hy=12, leg_w=2, tw=7)


def student_f_a():
    B, P, n = npc(160, BOB, dict(BLACK, j='#2c3866', t='#f0f0f8', m='#d05060'), 'sailor', ['idle', 'walk', 'down', 'cheer'],
                  pants='#f6c49a', shoe='#5a3220', skirt=dict(len=4, col='#2c3866', flare=2, pleat=3), hy=11, leg_w=2, tw=7)
    B.pal['k'] = '#16121c'
    B.torso[1] = B.torso[1][:3] + 'x' + B.torso[1][4:]
    B.torso[2] = B.torso[2][:3] + 'x' + B.torso[2][4:]
    B.pal['x'] = '#e03040'
    return B, P, n


def student_f_b():
    B, P, n = student_f_a()
    from rig import Body  # noqa: F401
    pal = P_(e='#2a1a10', **dict(BROWN, j='#2c3866', t='#f0f0f8', m='#d05060'))
    B = body(160, PONY, pal, 'sailor', pants='#f6c49a', shoe='#5a3220', skirt=dict(len=4, col='#2c3866', flare=2, pleat=3), hy=11, leg_w=2, tw=7)
    B.torso[1] = B.torso[1][:3] + 'x' + B.torso[1][4:]
    B.torso[2] = B.torso[2][:3] + 'x' + B.torso[2][4:]
    B.pal['x'] = '#2e9a58'
    return std(B, ['idle', 'walk', 'down', 'cheer'])


def student_m():
    return npc(175, SHORT, dict(BLACK, j='#2a2834', g='#e0c060'), 'buttons', ['idle', 'walk', 'bow'], pants='#201e28', shoe='#6a4424')


def townsfolk():
    return npc(170, hat(SHORT, CAP, 0), dict(BROWN, C='#7a5a3a', c='#52391e', g='#52391e', j='#9a8a5a', t='#d8ccaa', **TAN), 'collar_belt',
               pants='#4e6458', shoe='#2a1c14')


def villager_f():
    return npc(165, LONG, dict(BROWN, j='#d8a05a', t='#ecd0a0', p='#9a6a30', m='#c03040', **TAN), 'sash', pants='#7a4a38', shoe='#3a2018',
               skirt=dict(len=5, col='#d8a05a', flare=2, trim='#9a6a30'), hy=11, leg_w=2, tw=7)


def _bust(head, pal_extra, kind='collar', tw=8):
    """飞机座位上只露头和肩膀的乘客"""
    pal = P_(e='#2a1a10', **pal_extra)
    B = body(170, head, pal, kind, TH=3, LH=1, tw=tw, pants='#303040')
    base = dict(no_legs=True, aN=(0, -1), aF=(0, -1), dy=-3)
    return B, {'seated': ([dict(base)], 1, 'static'), 'slump': ([dict(base, head='h', lean=2, hx=2, hy=-2)], 1, 'static')}, ['seated', 'slump']


def passenger_a():
    return _bust(SHORT, dict(BLACK, j='#42548a', t='#e8ecf4'), 'suit')


def passenger_b():
    return _bust(BOB, dict(BROWN, j='#ecd0a8', t='#fff0d8', m='#c05060'))


def passenger_c():
    return _bust(BALD_OLD, dict(BROWN, j='#9a7a4a', t='#d8c8a0', s='#e8b088', d='#b07852'), tw=9)


def passenger_d():
    return _bust(BUN, dict(GREY, j='#a890c0', t='#f0e8f8', s='#e8bc98', d='#b88460'), tw=7)


_L = [('bellhop', '酒店门童', bellhop), ('dealer', '发牌员', dealer), ('fortune', '算命先生', fortune), ('hk_granny', '卖粥阿婆', hk_granny),
      ('hk_owner', '大排档老板', hk_owner), ('hk_passer_a', '香港路人', hk_passer_a), ('hk_passer_b', '香港妇人', hk_passer_b),
      ('islander', '岛上老人', islander), ('kid', '印度少年', kid), ('merchant', '水果商人', merchant), ('nurse', '校医', nurse),
      ('police', '狱警', police), ('sailor', '水手', sailor), ('spw', 'SPW 职员', spw), ('stewardess', '空姐', stewardess),
      ('student_f_a', '女生 A', student_f_a), ('student_f_b', '女生 B', student_f_b), ('student_m', '男生', student_m),
      ('townsfolk', '小镇居民', townsfolk), ('villager_f', '村民', villager_f), ('passenger_a', '乘客上班族', passenger_a),
      ('passenger_b', '乘客妈妈', passenger_b), ('passenger_c', '乘客大叔', passenger_c), ('passenger_d', '乘客奶奶', passenger_d)]
CAST = {'npc_' + c: (n, f) for c, n, f in _L}
build = make_build(CAST)

if __name__ == '__main__':
    import sys
    main(CAST, build, sys.argv)
