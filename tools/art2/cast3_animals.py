# 第三部重画：伊奇、佩特夏普、猫、圣牛、猩猩、婴儿、恶魔娃娃（整帧手画，描边自动加）。
from rig import Sheet
from castlib import make_build, main, raw_frame


def _sheet(pal, frames, face=None):
    sh = Sheet('', '', kind='char')
    for anim, arts, fps in frames:
        sh.add(anim, [raw_frame(a, pal, 0, dy) for a, dy in arts], fps, 'loop' if len(arts) > 1 else 'static')
    sh.face = face
    return sh


IGGY = '''
..........K...K....
.........KpK.KpK...
.........KppKppK...
........HKKKwKKKK..
.......HKKKKwwKKKK.
.......KKKbbwwKbbK.
.......KKKwewwwKewK
.......DKKwwwwwwwww
........DKwwwwnnww.
.D....HHHDDKwwmmw..
DKD..HKKKKKDyyyy...
.DKHHKKKKKKKwwD....
..KKKKKKKKKKwwD....
..KKKKKKKKKKwwD....
..DKK.DKD..KDDwD...
..KD...KD..KD.wD...
..ww...ww..ww.ww...
'''


def iggy():
    pal = dict(K='#36313f', H='#5c566e', D='#221e2a', w='#f4f2f8', p='#d8708e', b='#14101a', e='#14101a', n='#14101a', m='#d8708e', y='#f2c65a')
    return _sheet(pal, [('idle', [(IGGY, 0), (IGGY, 0)], 2)])


PET = '''
..Ll...................
..LLl..................
...LLl.......kkk.......
...LGLl....kkGGGk......
....LGGl..kGGGwwGk.....
....LGGGlkGGGwwewyy....
.....GGGGGGGGGwwwyyy...
..DDDGGGGGGGGWWWW.y....
.DDDDDGGGGGWWWWW.......
..DD...GWWWWWW.........
.........yy.yy.........
'''


def petshop():
    pal = dict(L='#8a9cc8', l='#b8c8ec', G='#56648c', D='#333c5c', W='#e8e4dc', w='#d8dcec', e='#e03020', y='#f8c030', k='#333c5c')
    return _sheet(pal, [('fly', [(PET, 6), (PET, 5)], 8)])


CAT = '''
..........y...y.
.........yYy.yYy
.........yYYyYYy
.........YYYYYYY
..y......YYeYYeY
.yy......YYYwpww
.y........YYwww.
.yy....YYYYYww..
..yy.YYYYYYYww..
...yyYYYYYYYww..
....yYYy.Yy.wy..
....ww.w.ww.ww..
'''


def npc_cat():
    pal = dict(Y='#e8c478', y='#c09448', e='#2a8a50', p='#e07080', w='#f8f0dc')
    return _sheet(pal, [('idle', [(CAT, 0), (CAT, 0)], 2)])


# 圣牛和猩猩沿用旧图：旧图本身细节更足，重画试过不如它。


BABY = '''
.......hh.....
.....ssssss...
....ssssssss..
...sssssssssS.
...sbbssbbsss.
...dewssewsss.
...dsssssssss.
....dssmmsss..
.....ddsssd...
...CCCCCCCCC..
..sCCCCyCCCCs.
..ssCCCCCCCss.
...CCCCCCCCC..
..ss.ccccc.ss.
'''


def mannish():
    pal = dict(s='#f6c49a', S='#f6c49a', d='#d8946c', h='#7a4a24', b='#14101a', e='#14101a', w='#ffffff', m='#a04e44', C='#f4ecd0', c='#c8b888', y='#6a90d8')
    return _sheet(pal, [('idle', [(BABY, 0), (BABY, 0)], 2)])


DOLL = '''
...KKKKKKK....
..KKKKKKKKK...
..KKwwKKwwK...
..KKwrKKwrK...
..KKKKKKKKK...
..KrwwwwwwrK..
...KKrrrrKK...
....KKKKKK....
..KKKvvvKKKK..
.K..KvvvK..Kll
....KKKKK...ll
....KK.KK.....
...KKK.KKK....
'''


def devo_doll():
    pal = dict(K='#2a1e2c', w='#f4f0f4', r='#c01830', v='#8a2850', l='#d8dcec')
    return _sheet(pal, [('idle', [(DOLL, 0), (DOLL, 0)], 2)])


_L = [('iggy', '伊奇', iggy), ('petshop', '佩特夏普', petshop), ('npc_cat', '猫', npc_cat),
      ('mannish', '玛尼修男孩', mannish), ('devo_doll', '恶魔娃娃', devo_doll)]
CAST = {c: (n, f) for c, n, f in _L}
build = make_build(CAST)

if __name__ == '__main__':
    import sys
    main(CAST, build, sys.argv)
