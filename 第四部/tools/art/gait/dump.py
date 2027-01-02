"""把某人缩好并补点后的站立图打印成字符，改眼睛、拆手臂时对坐标用。用法：python dump.py 角色id [更多]"""
import sys

from build import hexa, patched
from people import P

for cid in sys.argv[1:]:
    P.setdefault(cid, dict(cut=27))
    px, skin = patched(cid)
    names, pal = {}, '.KABCDEFGHIJLMNOPQRTUVXYZabcdefghijklmnopqrstuvwxyz0123456789'
    names[(17, 21, 18)], names[skin], names[(250, 250, 246)] = 'K', 'S', 'W'
    ys = [y for _, y in px]
    print('==', cid, ' ' * 3 + ''.join(str(x % 10) for x in range(14, 36)))
    for y in range(min(ys), max(ys) + 1):
        row = ''
        for x in range(14, 36):
            c = px.get((x, y))
            if c is None:
                row += '.'
            else:
                if c not in names:
                    names[c] = next(k for k in pal[1:] if k not in names.values())
                row += names[c]
        print(f'{y:02d}', ' ' * (len(cid) + 4), row)
    print('  ', ' '.join(f'{k}={hexa(c)}' for c, k in names.items()))
