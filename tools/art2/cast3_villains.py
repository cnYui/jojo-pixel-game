# 第三部重画：敌方替身使者、家人和剧情人物（发色衣色沿用旧图集）。
from px import Cv, shade, rows
from rig import grid_part, chain, X, Y
from castlib import P_, make_build, main
from kit3 import body, std, torso, STD


def alessi():
    pal = P_(h='#5a3c24', H='#7a5434', k='#3a2416', e='#2a1a10', j='#4a9a58', q='#2e6a3c')
    head = '''
......kkkkkk.....
....kkhHHHhhkk...
...khHHhhhhhhhk..
..khhhhhhhhhhhhk.
..khhhhhhhhkhhhk.
.khhhhkksssskhhk.
.khhhksbbbssbbbk.
.khhhsswwsswwShk.
.khhhdswesswweh..
.khhkdssssssssk..
.khhk.dsskkkkss..
..khhk.ddssssd...
..khk....dds.....
...k.............
'''
    B = body(180, head, pal, 'collar', pants='#6a4424', shoe='#3a2414', hy=14)

    def front(cv, B_, P, ctx):
        h = ctx.get('handF')
        if not h or P.get('lie'):
            return
        x, y = X(h[0]), Y(h[1])
        fwd = P.get('item') == 'fwd'
        art = ['hhhhwwww.', '....wwwww', '....wwwww', '.....www.'] if fwd else ['..www.', '.wwwww', 'wwwwwv', '.hwwv.', '.h....', 'h.....', 'h.....']
        cv.grid(art, x, y - (1 if fwd else 6), {'h': '#8a5a30', 'w': '#eef0f8', 'v': '#9098b6'})
    B.front = front

    def extra(B_, P):
        hold = dict(aF=((4, -2), (7, 1)))
        A = B_.arm_len
        return {'idle': ([dict(hold), dict(hold, dy=-1)], 2, 'loop'),
                'walk': ([dict(f, **hold) for f in P['walk'][0]], 8, 'loop'),
                'axe': ([dict(hold, lean=-1, aF=((0, 2), (-1, 5))), dict(lean=2, aF=(A + 2, -1), item='fwd', head='r')], 8, 'oneshot'),
                'beg': ([dict(P['kneel'][0][0])], 1, 'static')}
    return std(B, ['idle', 'walk', 'axe', 'beg', 'hurt', 'down'], extra)


def anne():
    pal = P_(h='#8a4a22', H='#b0682e', c='#e0923a', C='#f8b458', k='#a05e1e', e='#4a2a14', j='#e0923a', q='#a86020', t='#5a6890')
    head = '''
.....kkkkkk......
...kkCCCCCcck....
..kCCcccccccck...
..kccccccccccck..
..kkkkkkkkkkkkkkk
..hhhsssssssssh..
..hhssbbssbbbsh..
..hhsswesssweSh..
..hhdswesssweS...
..hhpdssssssss...
..hhh.dssmmss....
...h...ddsss.....
.........ds......
'''
    B = body(140, head, pal, 'open', pants='#4a5478', shoe='#6a4424', tw=7)
    return std(B, ['idle', 'walk', 'run', 'wave', 'shock', 'hurt', 'down', 'talk'])


def boingo():
    pal = P_(T='#3ab0a8', t='#1e7a78', H='#8a4e28', h='#5a3218', e='#2a1a10', j='#ffd83c', q='#c89a20')
    head = '''
.....TTTTTT......
....TTTTTTTTt....
...tTTTTTTTTTt...
...tttttttttttt..
...HHHHHHHHHHHH..
..hHHHHHHHHHHHHh.
..hHHssssssssHHh.
..hhswwwsswwwsh..
...dswesssweSs...
...ddssssssss....
....dssssmss.....
......ddsss......
.......ds........
'''
    B = body(125, head, pal, 'buttons', pants='#5a3a22', shoe='#3a2414', tw=7)
    book = '''
wwwww
wouow
wuouw
wwwww
'''
    B.pal.update(o='#ff9a2a', w='#ffffff', u='#3a6ac8')
    B.front = grid_part(book, -1, -3, 'handF')

    def extra(B_, P):
        A = B_.arm_len
        hold = dict(aF=((2, -2), (4, 0)), aN=((0, -2), (3, -1)))
        return {'idle': ([dict(hold), dict(hold, dy=-1)], 2, 'loop'),
                'scared': ([dict(hold, head='s', lean=-1, aF=((2, -1), (4, 2)))], 1, 'static')}
    return std(B, ['idle', 'scared'], extra)


def cameo():
    pal = P_(c='#f2dca0', C='#fff2c8', k='#a07c44', h='#2a1a12', e='#14100c', s='#d89a72', d='#a86a48', j='#b05a3e', q='#7a3826', p='#d8b070')
    head = '''
.....kkkkkk......
...kkCCCCCcck....
..kCCccccccccck..
..kkkkkkkkkkkkk..
..kccccccccccck..
..kkhhhsssssshk..
..khhsbbbssbbbs..
..khsswesssweSs..
..khhdwesssweS...
..khhddsssssss...
..kh.dhhhmmhh....
.....hhhhhhhh....
.......hhhh......
'''
    B = body(175, head, pal, 'sash', pants='#7a3030', shoe='#3a2020', coat=dict(len=5, col='#b05a3e', flare=1, trim='#7a3826'))
    return std(B)


def chaka():
    pal = P_(h='#2a2018', H='#4a3828', e='#14100c', s='#c88a60', d='#9a5e3c', j='#dcb878', q='#a88a54', y='#6a4424')
    head = '''
......hhhhhh.....
....hhHHHHHhhh...
...hHHhhhhhhhhh..
..hhhhhhhhhhhhhh.
..hhhhhhhssshhhh.
..hhhhsssssssshh.
..hhhsbbbssbbbsh.
..hhsswesssweSs..
..hhddwesssweS...
..hhhddsssssss...
...hh.dsssmmss...
....h..ddssss....
.........ds......
'''
    B = body(180, head, pal, 'collar_belt', pants='#6a544a', shoe='#2a1c14', cuff='#a88a54')
    return std(B, ['idle', 'walk', 'slash', 'hurt', 'down', 'talk'], _slash)


def _slash(B, P):
    A = B.arm_len
    blade = lambda it: it
    return {'slash': ([dict(lean=-1, aF=((-1, 2), (-3, 5)), aN=((-1, -2), (1, -A + 2)), item='up'),
                       dict(lean=2, bx=1, head='r', aF=(A + 3, -1), aN=((-2, -2), (-3, -1)), lF=(2, 0), item='fwd')], 8, 'oneshot')}


def _sword(B, long=11):
    """手里的刀：idle 时垂着，slash 时按动作朝向画"""
    def fn(cv, B_, P, ctx):
        h = ctx.get('handF')
        if not h or P.get('lie'):
            return
        x, y = X(h[0]), Y(h[1])
        it = P.get('item')
        dx, dy = {'up': (-0.45, -0.9), 'fwd': (1, 0.18)}.get(it, (0.45, 0.9))
        for i in range(1, long):
            px_, py_ = int(round(x + dx * i)), int(round(y + dy * i))
            if py_ > Y(0):          # 刀尖不插进地里
                break
            cv.put(px_, py_, '#e8ecf8' if i > 2 else '#c89a20')
            if i > 3:
                cv.put(px_ - (1 if dy < 0 else 0), py_ + (0 if dy < 0 else -1) if it == 'fwd' else py_, '#9098b6' if it != 'fwd' else '#ffffff')
    B.front = fn


def chaka_sw():
    B, P, n = chaka()
    _sword(B)
    return B, P, n


def darby():
    pal = P_(W='#e8e8f0', w='#ffffff', k='#9a9ab4', e='#2a1a10', j='#8a1a30', q='#5a0e20', t='#e8e4dc', s='#eeb894', d='#c4845e',
             G='#2e9a58', g='#1a6a38', B='#7a4a24', r='#c02030', u='#3a6ad8')
    head = '''
......kkkkk......
....kkWWWWWkk....
...kWWWWWWWWWk...
..kWWWkkkkWWWWk..
..kWWksssssssk...
..kWksssssssss...
..kWksbbbssbbbs..
..kWsswesssweSs..
...kddsssssssss..
....dssWWWWWWs...
....ddsssmmss....
......ddsssW.....
........WW.......
'''
    B = body(175, head, pal, 'suit', pants='#3a2030', shoe='#2a1414')
    table = '''
..rr.uu..........wwww..
GGGGGGGGGGGGGGGGGGGGGGG
ggggggggggggggggggggggg
BBBBBBBBBBBBBBBBBBBBBBB
.BB.................BB.
.BB.................BB.
.BB.................BB.
'''

    def front(cv, B_, P, ctx):
        cv.grid(rows(table), X(-9), Y(8), pal)
    B.front = front

    def extra(B_, P):
        d = max(0, B_.LH - 7)
        base = dict(drop=d + 1, lN=((4, 0), (4, 0)), lF=((4, 0), (5, 0)), aN=((0, -3), (4, -3)), aF=((1, -3), (6, -3)))
        return {'sit': ([dict(base), dict(base, dy=-1)], 1.5, 'loop')}
    return std(B, ['sit'], extra)


def devo():
    pal = P_(h='#38242c', H='#5a3a44', e='#14100c', s='#c88a62', d='#96583a', j='#4a7a68', q='#2e5446', y='#3a2420', c='#e8a888')
    head = '''
.....h.hh.h......
....hhhhhhhhh....
...hHhhHhhHhhh...
..hhhhhhhhhhhhh..
..hhhhhhsshhhhh..
.hhhhssssssssshh.
.hhhsbbbssbbbsh..
..hsswesssweSsh..
..hsdwecssweSs...
..hhddsscsssss...
...h.dssmmmmc....
......ddssss.....
........ds.......
'''
    B = body(180, head, pal, 'collar_belt', pants='#4a3040', shoe='#2a1c14')
    return std(B, ['idle', 'walk', 'slash', 'hurt', 'down', 'talk'], _slash)


def enya():
    pal = P_(W='#e8e8f4', w='#ffffff', k='#a0a0bc', e='#3a1a1a', s='#e0b090', d='#b07a5c', j='#9a2a38', q='#6a1a28', p='#c8a040', n='#5a2a5c')
    head = '''
.......kk........
......kwWk.......
.....kwWWWk......
....kkWWWWWkk....
...kWWWWWWWWWk...
..kWWkkWWWWWWWk..
..kWksssssssssk..
..kWsbbbssbbbs...
..kWdswesssweSs..
..kkddsssssssssd.
...kdsdsmmmmsd...
.....ddssssd.....
.......ds........
'''
    B = body(155, head, pal, 'sash', pants='#5a2a5c', shoe='#3a2020', coat=dict(len=5, col='#5a2a5c', flare=2, trim='#3a1a3c'))

    def front(cv, B_, P, ctx):
        h = ctx.get('handF')
        if h and not P.get('lie'):
            x = X(h[0]) + 1
            cv.vline(x, Y(h[1]) - 1, Y(0), '#6a4020')
            cv.put(x - 1, Y(h[1]) - 1, '#8a5a30')
    B.front = front

    def extra(B_, P):
        stoop = dict(lean=2, hx=1, aF=((2, -2), (4, -3)))
        return {'idle': ([dict(stoop), dict(stoop, dy=-1)], 2, 'loop'),
                'cast': ([dict(stoop, head='r', aF=((3, 1), (6, 4)))], 4, 'static')}
    return std(B, ['idle', 'cast', 'hurt', 'down'], extra)


def grayfly():
    pal = P_(W='#d4d8e0', k='#8e96a8', e='#2a1a10', s='#e8b894', d='#b8805c', j='#7a8cae', q='#52627e', y='#2a2a34', m='#7a2030')
    head = '''
.................
......ssssss.....
....sssssssssd...
...dssssssssssd..
..WWdsssssssssd..
..WWkssssssssss..
..WWksbbbssbbbs..
..kWsswesssweSs..
..kkdswesssweSsd.
...kddsssssssssd.
....dsdsmmmms....
.....dddssss.....
........ds.......
'''
    B = body(170, head, pal, 'collar', pants='#46404e', shoe='#5a3220')

    def extra(B_, P):
        stoop = dict(lean=2, hx=1)
        d = max(0, B_.LH - 7)
        return {'idle': ([dict(stoop), dict(stoop, dy=-1)], 2, 'loop'),
                'seated': ([dict(drop=d, lN=((4, 0), (4, 0)), lF=((4, 0), (5, 0)), aN=((0, -3), (3, -3)), aF=((0, -3), (3, -3)))], 1, 'static')}
    return std(B, ['idle', 'seated', 'hurt', 'down'], extra)


def holhorse():
    pal = P_(C='#a05a34', c='#7a3e20', k='#4e2812', h='#6a4026', e='#2a4a80', j='#f0e4c4', q='#b8a884', t='#7a2a44', y='#4a2e1e', g='#ffd040')
    head = '''
......cccccc.....
.....cCCCCCCc....
.....cCCCCCCc....
.....kkkkkkkk....
.ccCCCCCCCCCCCCcc
..cccccccccccccc.
..hhhhsssssssss..
..hhhsbbbssbbbs..
..hhsswesssweSs..
..hhhdsssssssss..
..hhhddsshhhhs...
..hh..ddsssmm....
..h......ds......
'''
    B = body(185, head, pal, 'open_belt', pants='#3a4e86', shoe='#8a4a26', coat=dict(len=5, col='#f0e4c4', open=(-1, 1), trim='#b8a884'))

    def front(cv, B_, P, ctx):
        h = ctx.get('handF')
        if h and P.get('item') == 'gun':
            x, y = X(h[0]), Y(h[1])
            cv.rect(x + 1, y - 1, x + 5, y - 1, '#c8ccd8')
            cv.rect(x + 1, y, x + 2, y + 1, '#6a6e80')
    B.front = front

    def extra(B_, P):
        A = B_.arm_len
        return {'shoot': ([dict(aF=(A + 2, 1), item='gun', aN=((-1, -2), (1, -A + 2))),
                           dict(aF=(A + 2, 2), item='gun', head='t', lean=-1, aN=((-1, -2), (1, -A + 2)))], 6, 'loop')}
    return std(B, ['idle', 'shoot', 'run', 'hurt', 'down'], extra)


def holly():
    pal = P_(Y='#fff2b0', y='#f8d866', k='#c8a030', e='#2e8a78', j='#f890b4', q='#c86088', t='#a8c0e8', p='#e05878', m='#d05060')
    head = '''
......kkkkk......
....kkYYYYYkk....
...kYYYyyyyyyk...
..kYYyyyyyyyyyk..
..kYyyyyyyykyyyk.
..kyyykssssskyyk.
..kyyksbbssbbsyk.
..kyysswesssweSk.
..kyyssswsssswS..
..kyypdsssssss...
..kyyy.dssmmss...
..kyyyy.ddsss....
..kyyyk...ds.....
...kyk...........
...kk............
'''
    pal['e'] = '#2e6ac0'
    head = head.replace('..kyyssswsssswS..', '..kyydsewsssewS..')
    B = body(165, head, pal, 'apron', pants='#f6c49a', shoe='#c02848', skirt=dict(len=4, col='#f890b4', flare=2, pleat=3),
             sleeve='#a8c0e8', hy=12, leg_w=2, torso_rows=None)
    B.pal['t'] = '#fbc4d8'
    return std(B, ['idle', 'walk', 'wave', 'faint', 'talk'], lambda B_, P: {'faint': P['kneel']})


def jgeil():
    pal = P_(h='#4a3c5c', H='#6a5880', k='#2c2238', e='#e8d040', j='#6c7a42', q='#46502a', s='#e8c0a0', d='#b08866', y='#3a2a1e', m='#8a3040', w='#fff8d8')
    head = '''
.....kkkkkk......
...kkhHHHHhkk....
..khHHhhhhhhhk...
..khhhhhhhhhhhk..
.khhhhhkkkkhhhk..
.khhhhkssssskhk..
.khhhksbbbssbbbk.
.khhhsswesssweSk.
.khhhkdsssssssds.
.khhhkddssssssss.
.khhhh.dmmmmmmd..
.khhhhk.dwwwwd...
..khhk....ddd....
'''
    B = body(185, head, pal, 'open_belt', pants='#2c2a3c', shoe='#6a4424', coat=dict(len=5, col='#6c7a42', flare=1, trim='#46502a'))
    return std(B, ['idle', 'walk', 'throw', 'kick', 'hurt', 'down'])


def kennyg():
    pal = P_(h='#42243c', H='#6a3a60', G='#6ab0d8', K='#14121e', j='#9a5aa8', q='#6a3a78', t='#e8e4dc', k='#2a1a30', s='#e0a880', d='#a87050')
    head = '''
....h.hhhh.h.....
....hhhHHHhhhh...
...hhHHhhhhhhhh..
..hhhhhhhhhhhhhh.
..hhhhhhhhhhhhh..
..hhhhsssssssh...
..hhhKKKKKKKKKK..
..hhsKGGGKKGGGK..
..hhddsssssssss..
...hddsssssssss..
....ddssssmmss...
......ddsssss....
........ds.......
'''
    B = body(185, head, pal, 'suit', pants='#5a2a74', shoe='#1c1424')

    def front(cv, B_, P, ctx):
        h = ctx.get('handF')
        if h and not P.get('lie'):
            x, y = X(h[0]), Y(h[1])
            sax = ['.y..', 'yy..', '.Yy.', '.Yy.', '.Yy.', '.Yy.', '.Yyy', '..Yy', '..yy']
            cv.grid(rows('\n'.join(sax)), x - 1, y - 4, {'Y': '#ffe070', 'y': '#c89a20'})
    B.front = front

    def extra(B_, P):
        hold = dict(aF=((3, -2), (4, 1)), aN=((0, -3), (4, -2)))
        return {'idle': ([dict(hold), dict(hold, dy=-1)], 2, 'loop'),
                'sax': ([dict(hold, head='h', lean=-1), dict(hold, head='h', lean=-2, dy=1)], 4, 'loop')}
    return std(B, ['idle', 'walk', 'sax', 'hurt', 'down'], extra)


def khan():
    pal = P_(c='#ece2c8', C='#fffaf0', k='#a89878', h='#2a1e16', e='#14100c', s='#c88a60', d='#9a5e3c', j='#e8d8b0', q='#b0a07c', y='#7a5230')
    head = '''
.................
.....kkkkkkk.....
...kkCCCCCCCkk...
..kCCcccccccccck.
..kkkkkkkkkkkkkk.
..khhsssssssss...
..hhsbbbssbbbs...
..hhsswesssweSs..
..hhddsssssssss..
...hhsshhhhhhs...
....dhhhmmhhh....
......hhsssh.....
........hh.......
'''
    B = body(180, head, pal, 'collar_belt', pants='#6a584a', shoe='#2a1c14')
    _sword(B)
    return std(B, ['idle', 'walk', 'slash', 'hurt', 'down'], _slash)


def mariah():
    pal = P_(h='#42223a', H='#6e3a60', k='#26121e', e='#7a2a60', j='#2c2234', q='#1a1422', s='#b87a58', d='#8a5238', m='#e04070', g='#ffd040', t='#e04070')
    head = '''
......kkkkk......
....kkhHHHhkk....
...khHHhhhhhhk...
..khhhhhhhhhhhk..
..khhhhhhhhkhhk..
..khhhhsssssshhk.
..khhhsbbssbbbhk.
..khhsswesssweSk.
..khhssesssseS...
..khhgdsssssss...
..khhh.dssmmss...
..khhhk.ddsss....
..khhhk...ds.....
..khhhk..........
...kkk...........
'''
    B = body(175, head, pal, 'collar', pants='#c8906c', shoe='#1a1422', skirt=dict(len=4, col='#2c2234', flare=1), hy=14, leg_w=2, tw=7,
             sleeve='#2c2234')
    return std(B, ['idle', 'walk', 'kick', 'hurt', 'down'])


def midler_back():
    # 只露背影的黑影（真身没露面）
    pal = P_(h='#241a34', H='#3e2c56', k='#140e20', j='#241a34', q='#181026')
    head = '''
......kkkkkk.....
....kkhhhhhhkk...
...khhHhhhhhhhk..
..kHHhhhhhhhhhhk.
..kHhhhhhhhhhhhk.
..kHhhhhkhhhhhhk.
..kHhhhhkhhhkhhk.
..kHhhhkhhhhkhhk.
..khhhhkhhhhkhhk.
..kHhhhkhhhkhhk..
..khhhkhhhhkhhk..
...khk.khhk.kk...
....k...kk.......
'''
    B = body(175, head, pal, 'plain', pants='#1c142a', shoe='#140e20', skin='#241a34', hand='#241a34')
    return std(B, ['idle'])


def ndoul():
    pal = P_(c='#9ab4d8', C='#c4d8f0', k='#5a749c', h='#14100c', e='#e8ecf4', s='#8a5434', d='#62361e', j='#8aa6cc', q='#5a749c', y='#e8ecf4')
    head = '''
......kkkkk......
....kkCCCCCkk....
...kCCccccccck...
..kCcccccccccck..
..kcckkkkkkkkck..
..kcksssssssskck.
..kcksbbbssbbbck.
..kcksdddssdddk..
..kcksssssssssk..
..kcckdsssssssk..
..kccckdssmmsk...
...kcccckdddk....
....kkkkkkk......
'''
    B = body(185, head, pal, 'plain', pants='#7a94bc', shoe='#3a3048', coat=dict(len=4, col='#8aa6cc', flare=2, trim='#5a749c'))

    def front(cv, B_, P, ctx):
        h = ctx.get('handF')
        if h and not P.get('lie'):
            x = X(h[0]) + 1
            cv.vline(x, Y(h[1]) - 3, Y(0), '#3a2418')
            cv.hline(x - 1, x, Y(h[1]) - 3, '#3a2418')
    B.front = front

    def extra(B_, P):
        d = max(0, B_.LH - 5)
        hold = dict(aF=((2, -3), (4, -2)), drop=d, lN=((3, -2), (-1, 0)), lF=((4, 0), (4, 0)))
        return {'idle': ([dict(hold), dict(hold, dy=-1)], 2, 'loop')}
    return std(B, ['idle', 'hurt', 'down'], extra)


def nena():
    pal = P_(h='#4a2044', H='#6e3466', k='#2a1026', e='#3a1a10', j='#e0487a', q='#a82c58', t='#ffd040', p='#ffd040', s='#d89a70', d='#a86a48', r='#c01030', g='#ffd040')
    head = '''
......kkkkk......
....kkhHHHhkk....
...khHHhhhhhhk...
..khhhhhhhhhhhk..
..khhhhhhkhhhhk..
..khhhksssrsshk..
..khhksbbssbbsk..
..khhsswesssweSk.
..khhssesssseS...
..khhgdsssssss...
..khhh.dssmmss...
..khhhk.ddsss....
..khhhk...ds.....
..khhk...........
...kk............
'''
    B = body(160, head, pal, 'sash', pants='#a82c58', shoe='#6a1a34', coat=dict(len=5, col='#e0487a', flare=2, trim='#ffd040'), hy=11, tw=7)
    return std(B)


def oingo():
    pal = P_(T='#3ab0a8', t='#1e7a78', w='#ffffff', h='#2a1a12', e='#2a1a10', j='#ffd83c', q='#c89a20', p='#8a3ab0', o='#ff9a2a', O='#ffc060', r='#c05010', g='#8a3ab0')
    head = '''
.......www.......
......TTTTTt.....
....tTTTTTTTTt...
...tTTTTTTTTTTt..
...tttttttttttt..
...hhsssssssss...
..wssssssssssss..
...dsbbbssbbbs...
...dswesssweSs...
...ddssssssssss..
....dsssmmmmss...
......ddssss.....
........ds.......
'''
    B = body(185, head, pal, 'buttons', pants='#6a4424', shoe='#4a2a18')

    def front(cv, B_, P, ctx):
        h = ctx.get('handF')
        if h and not P.get('lie'):
            cv.grid(rows('.OOo.\nOOooo\nooooo\noooor\n.orr.'), X(h[0]) - 1, Y(h[1]) - 4, pal)
    B.front = front

    def extra(B_, P):
        hold = dict(aF=((3, -3), (6, 0)))
        return {'idle': ([dict(hold), dict(hold, dy=-1)], 2, 'loop'), 'boom': ([dict(hold, head='s', lean=-2)], 1, 'static')}
    return std(B, ['idle', 'boom'], extra)


def rubbersoul():
    pal = P_(Y='#fff09a', y='#e8c040', k='#a8841c', e='#2a4a80', j='#ecdcb0', q='#b8a478', t='#c8a040', s='#d89a72', d='#a86a48')
    head = '''
......kk.kk......
....kkYYkYYkk....
...kYYYYYYYYyk...
..kYYyyyyyyyyyk..
..kkkkkkkkkkkkk..
..kyyssssssssk...
..kysbbbssbbbs...
..kysswesssweSs..
..kyhdsssssssss..
..kkkddsssssss...
....hdsssmmss....
......ddssss.....
........ds.......
'''
    pal['h'] = '#6a4030'
    B = body(180, head, pal, 'collar_belt', pants='#a88434', shoe='#5a4018')
    return std(B)


def steelydan():
    pal = P_(h='#33224a', H='#5a3e80', k='#1c1230', e='#4a1a60', j='#8a4ab8', q='#5a2e84', t='#f488b8', k_='#ffd040', s='#f6c49a', d='#d8946c')
    head = '''
.....hhhhhhh.....
...hhHHHHHhhhh...
..hHHhhhhhhhhhh..
..hhhhhhhhhhkhhh.
..hhhhhkkssssshh.
..hhhhsssssssskh.
..hhhsbbbssbbbs..
..hhsswesssweSs..
..hhhdsssssssss..
..hh.ddsssssss...
..h...dsssssmm...
.......ddssss....
.........ds......
'''
    B = body(180, head, pal, 'suit', pants='#7a3ea4', shoe='#e8e8f0')
    B.pal['k'] = '#ffd040'
    return std(B, ['idle', 'walk', 'command', 'hurt', 'down'],
               lambda B_, P: {'command': P['cmd']})


def telence():
    pal = P_(h='#4a2c5c', H='#6a4480', k='#2a1838', e='#5a1a80', j='#2a2434', q='#18141e', t='#e8e4dc', s='#f0bc96', d='#c4885e')
    head = '''
.................
.....hhhhhhh.....
...hhHHHHHHhhh...
..hHhhhhhhhhhhh..
..hhhkkkkkkkhhhh.
..hhkssssssssskh.
..hhsbbbssbbbsh..
..hksswesssweSs..
..hhgdsssssssss..
..hh.ddsssssss...
......dssssmm....
.......ddssss....
.........ds......
'''
    pal['g'] = '#d02840'
    B = body(185, head, pal, 'suit', pants='#201a28', shoe='#14101a')
    return std(B, ['idle', 'walk', 'punch', 'hurt', 'down'])


def vanilla():
    pal = P_(W='#f4ecff', V='#d8c8f4', v='#a890d0', k='#6a5494', e='#c02848', j='#251a34', q='#160e22', t='#4a2c6a', p='#f060a8', s='#f4d4c8', d='#c89c98', r='#f060a8', y='#4a2c6a', Y='#f060a8')
    head = '''
......kkkkkk.....
....kkWWWWWVkk...
...kWWVVVVVVVVk..
..kWVVVVVVVVVVVk.
..kVVvVVVrrVVVVk.
.kVVvkkssssssVVk.
.kVvVsbbbssbbbVk.
.kVvVswesssweSvk.
.kVvvdsssssssss..
.kVvvkdssssssss..
.kvvk..dsssmmd...
..kvk...ddsss....
...k......ds.....
'''
    B = body(190, head, pal, 'open_belt', pants='#251a34', shoe='#4a2c6a', tw=9, shoulder=1, sleeve='#f4d4c8', cuff='#4a2c6a', hax=8)

    def mid(cv, B_, P, ctx):
        for f in ('footN', 'footF'):
            p = ctx.get(f)
            if p and not P.get('lie'):
                x, y = X(p[0]), Y(p[1] + 3)
                cv.hline(x - 1, x + 1, y, '#f060a8')
    B.mid = mid
    return std(B, ['idle', 'walk', 'kick', 'kneel', 'hurt'])


def wilson():
    pal = P_(W='#b4b8c4', k='#7a8090', e='#2a1a10', j='#626e88', q='#424a60', t='#ece8e0', s='#e8ac88', d='#b87a5a')
    head = '''
.................
......ssssss.....
....ssssssssss...
...Wssssssssssd..
..WWssssssssssd..
..WWksbbbssbbbs..
..kWkwwwwswwwws..
..kWswwewswwewSs.
...kddsssssssss..
....dssssssssss..
....ddssssmmss...
......ddssss.....
........ds.......
'''
    pal['w'] = '#cfe0f0'
    B = body(175, head, pal, 'suit', pants='#2c344a', shoe='#1c1420')
    return std(B)


def nukesaku():
    pal = P_(C='#9a6a3c', c='#6e4624', k='#442a14', h='#3a2418', e='#14100c', j='#4a8a78', q='#2e5e50', t='#e8e4dc', r='#e04038', s='#e0a880', d='#a87050', y='#3a2a1e')
    head = '''
.......cc........
.....cCCCCc......
...ccCCCCCCCcc...
..cCCCCCCCCCCCc..
..kkkkkkkkkkkkkk.
..khhsssssssrrr..
..hhsssssssssss..
...ssbbsssbbbs...
...swwesswweSs...
...ddsssssssssd..
....dsmmmmmmss...
......ddwwss.....
........ds.......
'''
    B = body(180, head, pal, 'collar_belt', pants='#1e3a4a', shoe='#2a1c14')
    return std(B, ['idle', 'walk', 'attack', 'hurt', 'down', 'talk'])


def fake_tennille():
    pal = P_(W='#f4f4ec', V='#c8ccd0', g='#ffd040', k='#1c1826', h='#6a4a30', e='#14100c', j='#eeece4', q='#b8bcc4', t='#d8dce4', s='#d89a72', d='#a86a48')
    head = '''
.......WWWW......
....WWWWggWWW....
...WWWWWggWWWW...
...VVVVVVVVVVV...
..kkkkkkkkkkkkkk.
..hhhsssssssss...
..hhsbbbssbbbs...
..hhsswesssweSs..
..hhddsssssssss..
..hhhsshhhhhhs...
...hhhhhmmhhh....
.....hhhhhhh.....
........hh.......
'''
    B = body(185, head, pal, 'buttons', pants='#2c4468', shoe='#14101a', cuff='#ffd040')
    return std(B, ['idle', 'walk', 'grab', 'hurt', 'down', 'talk'], lambda B_, P: {'grab': P['cmd']})


def zombie():
    pal = P_(h='#4a4030', H='#6a5a44', e='#f0f060', s='#9ab488', d='#6a8460', j='#8a6444', q='#5c3e28', t='#4a5a68', m='#3a1a20', w='#dce8c0')
    head = '''
.....h..h.h......
....hhHhhhhh.....
...hHhhhhhHhhh...
..hhhsshhhsshh...
..hhsssssssssh...
..hhsdsssssdss...
..hsddddssddddk..
..hsdewdssdewds..
...sddssssssss...
...ddsssdsssss...
....dsmmmmmms....
.....ddwmwmd.....
........ds.......
'''
    B = body(175, head, pal, 'open', pants='#2c3c5c', shoe='#4a2e1c', hand='#9ab488', skin='#9ab488', sleeve_len=3)

    def extra(B_, P):
        A = B_.arm_len
        w = P['walk']
        arms = dict(aF=(A + 1, -2), aN=(A, -3), lean=3, hx=2, hy=-2, drop=1)
        return {'walk': ([dict(f, **dict(arms, dy=f.get('dy', 0))) for f in w[0][::2]], 3, 'loop'),
                'idle': ([dict(arms), dict(arms, dy=-1)], 2, 'loop'),
                'attack': ([dict(arms, head='r', aF=(A + 3, 1), lean=3)], 4, 'static')}
    return std(B, ['idle', 'walk', 'attack'], extra)


def zz():
    # 上身极壮、腿短的小个子（开车的那位）
    pal = P_(h='#5a3418', H='#8a5428', k='#341c0c', e='#2a1a10', j='#7a4e2c', q='#523018', t='#c89058', s='#d89864', d='#a86a40')
    head = '''
.....h.h.h.......
....hhhhhhhh.....
...hHHhHhHhhh....
..hhhhhhhhhhhh...
..hhhhssssssh....
..hhsssssssss....
..hsbbbbssbbbb...
..hsswesssweSs...
...dsssssssssss..
...ddssssssssss..
....dsmmwwwms....
.....ddsssss.....
........dd.......
'''
    B = body(140, head, pal, 'open', pants='#3a2a2a', shoe='#241818', tw=9, TH=9, LH=4, arm_w=4, sleeve='#d89864', shoulder=1, leg_w=3, hax=8)

    def extra(B_, P):
        arms = dict(aN=((-5, -2), (-4, -7)), aF=((5, -2), (5, -7)), fistN=5, fistF=5, lN=(-2, 0), lF=(2, 0))
        return {'idle': ([dict(arms), dict(arms, dy=-1)], 2, 'loop'), 'talk': ([dict(arms), dict(arms, head='t')], 4, 'loop'),
                'walk': ([dict(f, **arms) if i % 2 == 0 else dict(f, **dict(arms, aN=(-5, -1), aF=(5, -1))) for i, f in enumerate([
                    dict(lN=(2, 0), lF=(-2, 0)), dict(dy=1, lF=(0, 1)), dict(lN=(-2, 0), lF=(2, 0)), dict(dy=1, lN=(0, 1))])], 8, 'loop')}
    return std(B, None, extra)


def jotaro_kid():
    pal = P_(J='#262836', j='#2b2e44', H='#46506a', k='#14121e', g='#ffd83c', e='#1f8f7e', q='#1a1c2a', t='#42525c')
    head = '''
.................
.....HHHHHHH.....
...HHJJJJJJJHH...
..kJJJJJJJJggJJ..
.kkJJJJJJJJggJJ..
.kkqqqqqqqqqqqqqq
kkkkksssssssssq..
.kkkssbbssbbss...
.kkksswwsswwsS...
..kkdswesssweS...
..k.ddsssssss....
.....ddssmmss....
.......dddss.....
'''
    B = body(125, head, pal, 'open', pants='#2a2c40', shoe='#5a361e', tw=7)
    return std(B, ['idle', 'walk', 'run', 'punch', 'hurt', 'down', 'talk'])


def polnareff_kid():
    pal = P_(F='#fffaf0', V='#ece6d0', v='#b8b098', l='#8a8470', e='#2e6cc0', j='#dcdcd4', q='#a8a8a4', t='#8aa0b4')
    head = '''
.................
.......llll......
.....llFFFFll....
....lFFVVVVVVl...
...lFVvVVvVVvVl..
...lVvVVvVVvVVl..
...lvssssssssvl..
...dsbbbssbbbs...
...dswwesswweS...
...dswwesswweS...
....ddssssssss...
.....ddssmmss....
.......dddss.....
'''
    B = body(125, head, pal, 'collar', pants='#46586c', shoe='#14121e', tw=7)
    return std(B, ['idle', 'walk', 'run', 'hide', 'hurt', 'down', 'talk'], lambda B_, P: {'hide': P['kneel']})


def _hero(name):
    import cast3_heroes
    return cast3_heroes.CAST[name][1]()


def polnareff_possessed():
    B, P, _ = _hero('polnareff')
    B.pal.update(e='#e01828', w='#ffd0d0')
    _sword(B, 13)
    P.update(_slash(B, P))
    P['attack'] = P['slash']
    return B, P, ['idle', 'walk', 'attack', 'hurt', 'down', 'talk']


def fake_jotaro():
    B, P, _ = _hero('jotaro')
    B.pal.update(e='#c02828', J='#2e3462', j='#1e2244')
    B.pal['m'] = '#7a2030'
    hd = {k: v[:] for k, v in B.heads.items()}
    n = hd['n']
    n[11] = n[11][:9] + 'mmmmm' + n[11][14:]
    B.heads = hd
    P['sit'] = P['sit_chair']
    return B, P, ['idle', 'walk', 'sit', 'hurt']


def clay_gold():
    from kit3 import clay
    return clay(lambda: (lambda B, P, n: (B, P, ['idle', 'walk', 'attack', 'hurt', 'down', 'talk']))(*_hero('avdol')),
                {'k': 0, 'K': 1, 'W': 2, 'V': 1, 's': 2, 'S': 2, 'd': 1, 'c': 2})()


def clay_pol():
    from kit3 import clay
    return clay(lambda: (lambda B, P, n: (B, P, ['idle', 'walk', 'attack', 'hurt', 'down', 'talk']))(*_hero('polnareff')),
                {'F': 2, 'V': 1, 'v': 0, 'l': 0})()


def clay_sherry():
    from kit3 import clay

    def sherry():
        pal = P_(h='#8a5a38', H='#b47c50', k='#52341e', e='#2a1a10', j='#c89058', q='#8a5e34', t='#e0b880')
        head = '''
......kkkkk......
....kkhHHHhkk....
...khHHhhhhhhk...
..khhhhhhhhhhhk..
..khhhhkkkkkhhk..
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
        B = body(165, head, pal, 'collar', pants='#c89a70', shoe='#52341e', skirt=dict(len=5, col='#c89058', flare=2, pleat=3), hy=13, tw=7, leg_w=2)
        return std(B, ['idle', 'walk', 'attack', 'hurt', 'down', 'talk'])
    return clay(sherry, {'h': 1, 'H': 2, 'k': 0})()


CAST = {
    'holly': ('荷莉', holly), 'anne': ('安', anne), 'jotaro_kid': ('幼年承太郎', jotaro_kid), 'polnareff_kid': ('幼年波鲁纳雷夫', polnareff_kid),
    'polnareff_possessed': ('被阿努比斯控制的波鲁纳雷夫', polnareff_possessed), 'fake_jotaro': ('承太郎？', fake_jotaro),
    'clay_gold': ('泥偶阿布德尔', clay_gold), 'clay_pol': ('泥偶波鲁纳雷夫', clay_pol), 'clay_sherry': ('泥偶雪莉', clay_sherry),
    'grayfly': ('格雷·弗莱', grayfly), 'fake_tennille': ('伪提尼尔船长', fake_tennille), 'devo': ('迪波', devo),
    'rubbersoul': ('拉巴索', rubbersoul), 'holhorse': ('荷尔·荷斯', holhorse), 'jgeil': ('J·凯尔', jgeil), 'nena': ('妮娜', nena),
    'enya': ('恩雅婆婆', enya), 'zz': ('ZZ', zz), 'steelydan': ('斯蒂利·丹', steelydan), 'cameo': ('卡蜜欧', cameo),
    'ndoul': ('恩多尔', ndoul), 'oingo': ('奥因哥', oingo), 'boingo': ('波因哥', boingo), 'chaka': ('恰卡', chaka_sw),
    'khan': ('可汗', khan), 'mariah': ('玛丽亚', mariah), 'alessi': ('阿莱西', alessi), 'darby': ('达比', darby),
    'telence': ('泰伦斯', telence), 'kennyg': ('肯尼 G', kennyg), 'vanilla': ('瓦尼拉·艾斯', vanilla), 'nukesaku': ('努凯萨克', nukesaku),
    'wilson': ('威尔逊议员', wilson), 'zombie': ('雾之僵尸', zombie), 'midler_back': ('蜜朵拉背影', midler_back),
}
build = make_build(CAST)

if __name__ == '__main__':
    import sys
    main(CAST, build, sys.argv)
