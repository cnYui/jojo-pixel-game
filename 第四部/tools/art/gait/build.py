"""给第四部的人出走路图，写成 第四部/游戏/data/gait.js。骨架、步态、打包都用共用的 tools/art/wetpx。

在装有 wet-pixels 的环境里跑：python 第四部/tools/art/gait/build.py [--only id,id] [--sheet 预览.png]
"""
import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[4]
sys.path[:0] = [str(Path(__file__).parent), str(ROOT / 'tools' / 'art' / 'wetpx')]
import gait_rig as R  # noqa: E402
import pack_gait  # noqa: E402
from critters import CRITTERS  # noqa: E402
from people import P  # noqa: E402
from p4_shrink import INK, PART, H, W, lum, shrink  # noqa: E402

# 第四部人物比样板矮，鞋窄一格
SHOES = {
    'flat': ['KghK.', 'KKKKK'], 'swing': ['KghK.', 'KKKKK'], 'heel': ['.ghKK', 'KhKK.', 'KK...'],
    'push1': ['KK...', 'KghK.', '.KhKK', '..KKK'], 'push2': ['.KK.', 'KghK', '.KhK', '..KK'], 'trail': ['KK.', 'KhhK', '.KKK'],
}
CHARS = 'KABCDEFGHIJLMNOPQRSTUVWXYZabcdefghijlmnopqrstuvwxyz0123456789'


def hexa(c):
    return '#%02x%02x%02x' % tuple(c)


def rgb(s):
    return tuple(int(s[i:i + 2], 16) for i in (1, 3, 5))


def skin_of(px):
    """脸上最多的那种肤色。"""
    top = min(y for _, y in px)
    face = [c for (x, y), c in px.items() if x >= 23 and top + 3 <= y <= top + 9 and c[0] > 150 and c[0] - c[2] > 40 and c[0] > c[1] > c[2]]
    return max(sorted(set(face)), key=face.count) if face else (255, 208, 157)


def patched(cid):
    p, px = P[cid], shrink(cid)
    skin = skin_of(px)
    for tok in p.get('eye', '').split():
        pos, _, rest = tok.partition(',')
        n = len(rest) - len(rest.lstrip('0123456789'))
        key = rest[n:]
        if key == '-':                        # 擦掉
            px.pop((int(pos), int(rest[:n])), None)
            continue
        px[int(pos), int(rest[:n])] = {'K': INK, 'W': (250, 250, 246), 'S': skin}.get(key) or rgb(key)
    keys = {'K': INK, 'W': (250, 250, 246), 'S': skin, **{k: rgb(v) for k, v in p.get('pal', {}).items()}}
    for y, (x0, line) in p.get('rows', {}).items():
        for k in [k for k in px if k[1] == y]:
            del px[k]
        px.update({(x0 + i, y): keys[ch] for i, ch in enumerate(line) if ch != '.'})
    return px, skin


def near_colour(a, b, d=60):
    return sum(abs(i - j) for i, j in zip(a, b)) < d


def split(cid):
    """站立图拆成：身体、左右手臂、下摆。手臂只认露在两侧的手，往上带两行袖子。"""
    p = P[cid]
    px, skin = patched(cid)
    cut = p['cut']
    body = {k: c for k, c in px.items() if k[1] <= cut}
    hand = [k for k, c in px.items() if near_colour(c, skin, 90) and cut - 5 <= k[1] <= cut + 2]
    arms = []
    for side in (-1, 1):
        box = p.get('arm_l' if side < 0 else 'arm_r')
        if box is None:
            xs = [(x, y) for x, y in hand if (x <= 21 if side < 0 else x >= 26)]
            if not xs:
                arms.append({})
                continue
            x0, x1 = min(x for x, _ in xs), max(x for x, _ in xs)
            box = (x0 - 1, x1, min(y for _, y in xs) - 2, max(y for _, y in xs) + 1) if side < 0 else (x0, x1 + 1, min(y for _, y in xs) - 2, max(y for _, y in xs) + 1)
        if not box:
            arms.append({})
            continue
        x0, x1, y0, y1 = box
        piece = {(x, y): px[x, y] for x in range(x0, x1 + 1) for y in range(y0, y1 + 1) if (x, y) in px and (y <= cut or near_colour(px[x, y], skin, 90) or lum(px[x, y]) < 32)}
        for k in piece:
            body.pop(k, None)
        edge = x1 if side < 0 else x0
        for y in range(y0, min(y1, cut) + 1):  # 手臂移开后露出来的那一列，用衣服的颜色补
            inner = body.get((edge - side, y))
            if inner and (edge, y) in piece:
                body[edge, y] = inner
        arms.append(piece)
    tails = [{}, {}, {}]
    if 'coat' in p:
        for k in (1, 2):
            for y in range(p['coat'], cut + 1):
                row = sorted(x for x, yy in px if yy == y)
                if not row:
                    continue
                d = max(1, round(k * (y - p['coat'] + 1) / (cut - p['coat'] + 1)))
                for x in row[:5]:
                    tails[k][x - d, y] = px[x, y]
    return px, skin, body, arms, tails


def grid(px, pal):
    """{(x, y): 颜色} 转成骨架要的 [((x, y), [行])]。"""
    if not px:
        return []
    x0, x1 = min(x for x, _ in px), max(x for x, _ in px)
    y0, y1 = min(y for _, y in px), max(y for _, y in px)
    rows = []
    for y in range(y0, y1 + 1):
        row = ''
        for x in range(x0, x1 + 1):
            c = px.get((x, y))
            if c is None:
                row += '.'
                continue
            if c not in pal:
                pal[c] = CHARS[len(pal)]
            row += pal[c]
        rows.append(row)
    return [((x0, y0), rows)]


def moved(px, d):
    return {(x + d, y): c for (x, y), c in px.items()}


def common(px, rows, skip=()):
    cs = [c for (x, y), c in px.items() if y in rows and lum(c) >= 26 and c not in skip]
    return max(sorted(set(cs)), key=cs.count) if cs else (40, 40, 44)


def darker(c, k=.68):
    return tuple(round(v * k) for v in c)


def even(v):
    return 2 * round(v / 2)


def make(cid):
    p = P[cid]
    px, skin, body, (left, right), tails = split(cid)
    pal = {INK: 'K'}
    legs = p.get('legs', {})
    near = rgb(legs['near']) if 'near' in legs else common(px, range(p['cut'] + 1, 32))
    shoe = rgb(legs['shoe']) if 'shoe' in legs else common(px, (32, 33))
    far = rgb(legs['far']) if 'far' in legs else darker(near)
    far_shoe = rgb(legs['far_shoe']) if 'far_shoe' in legs else darker(shoe)
    reach = 31.4 - p['hip']                   # 髋到脚踝；步幅按腿长从样板折算
    k = reach / 8
    stance, front = max(8, round(15 * k)), max(2, round(5 * k))
    roll = max(3, round(5 * k))
    who = dict(
        hip=(p.get('hx', 23.5), p['hip']), bones=(reach / 2 - .05, reach / 2 + .15), thick=p.get('thick', ((2.0, 1.55), (1.1, .65))),
        legs=dict(ink=legs.get('ink', hexa(INK)), near=hexa(near), far=hexa(far), shoe=hexa(shoe), far_shoe=hexa(far_shoe), buckle=legs.get('buckle', hexa(shoe))),
        body=grid(body, pal), stand=grid(px, pal), tail=[grid(t, pal) for t in tails],
        arm=[grid(moved(left, d), pal) + grid(moved(right, -d), pal) for d in (-1, 0, 1)],
        top=34 - min(y for _, y in px), scale=PART, skins=p.get('skins', ['']),
        # speed 是他自己走的速度；剧情里叫人走路默认每秒 64，自己走得慢的人大步也要按 64 画，不然会赶不上
        gaits={'walk': dict(travel=even((p['speed'] if 36 <= p['speed'] <= 48 else 42) / 1.6), stance=max(8, round(14 * k)), front=front, roll=max(3, round(4 * k))),
               'stride': dict(travel=even(p.get('stride', p['speed'] if p['speed'] >= 50 else 64) / 1.6), stance=stance, front=front, roll=roll),
               'jog': dict(travel=44, stance=stance, front=front - 1, roll=roll, lift=3 * k, kick=6 * k)})
    who['pal'] = {v: hexa(c) for c, v in pal.items()}
    return who


def critter(cid):
    """非人形的直接把帧贴成图集，格式和 pack_gait.pack 一样。"""
    import base64
    import io

    from PIL import Image
    clips, meta = CRITTERS[cid]['draw'](), {}
    sheet = Image.new('RGBA', (W * max(len(f) for f in clips.values()), H * len(clips)))
    for row, (name, frames) in enumerate(clips.items()):
        for i, fr in enumerate(frames):
            for (x, y), c in fr.items():
                sheet.putpixel((i * W + x, row * H + y), (*c, 255))
        meta[name] = {'row': row, 'frames': len(frames), **({} if name == 'stand' else {'stance': 0})}
    buf = io.BytesIO()
    sheet.save(buf, 'PNG', optimize=True)
    top = 34 - min(y for _, y in clips['stand'][0])
    return {'image': 'data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode(), 'cell': [W, H], 'pivot': [R.PX, R.PY],
            'top': top, 'scale': PART, 'clips': meta, 'skins': ['']}


def build(ids):
    R.SHOES = SHOES
    data, alias = {}, {}
    for cid in ids:
        if cid in CRITTERS:
            data[cid] = critter(cid)
            for a in CRITTERS[cid].get('alias', []):
                alias[a] = cid
            continue
        who = make(cid)
        data[cid] = pack_gait.pack(who)
        data[cid]['skins'] = who['skins']
        for a in P[cid].get('alias', []):
            alias[a] = cid
    return data, alias


def sheet(ids, path, K=6, n=12):
    """每人一行：站立 + 正常走一圈里均匀抽 n 张，放大 K 倍。"""
    from PIL import Image
    R.SHOES = SHOES
    CW, CH = 32, 30
    out = Image.new('RGB', ((n + 1) * CW * K, len(ids) * CH * K), (95, 115, 135))
    for r, cid in enumerate(ids):
        if cid in CRITTERS:
            clips = CRITTERS[cid]['draw']()
            ims = []
            for fr in clips['stand'] + clips['stride'][:n]:
                im = Image.new('RGBA', (W, H))
                for k, c in fr.items():
                    im.putpixel(k, (*c, 255))
                ims.append(im)
        else:
            who = make(cid)
            walk = R.draw_gait(who, 'stride')
            ims = [R.draw_stand(who).flatten(0)] + [walk.flatten(round(i * walk.count / n) % walk.count) for i in range(n)]
        for i, im in enumerate(ims):
            im = im.crop((8, 6, 8 + CW, 6 + CH)).resize((CW * K, CH * K), 0)
            out.paste(im, (i * CW * K, r * CH * K), im)
    out.save(path)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--only', default='')
    ap.add_argument('--sheet', type=Path)
    ap.add_argument('--zoom', type=int, default=6)
    ap.add_argument('--count', type=int, default=12)
    ap.add_argument('--out', type=Path, default=ROOT / '第四部' / '游戏' / 'data' / 'gait.js')
    a = ap.parse_args()
    ids = a.only.split(',') if a.only else list(P) + list(CRITTERS)
    if a.sheet:
        sheet(ids, a.sheet, a.zoom, a.count)
        return
    data, alias = build(ids)
    js = '// 由 第四部/tools/art/gait/build.py 生成，勿手改。\nwindow.JOJO_GAIT=' + json.dumps(data, separators=(',', ':')) + ';\n'
    js += ''.join(f'JOJO_GAIT[{k!r}]=JOJO_GAIT[{v!r}];' for k, v in alias.items()) + '\n'
    a.out.write_text(js, encoding='utf-8', newline='\n')
    print(a.out.name, len(js), '字节', len(data), '人', len(alias), '个同图副本')


if __name__ == '__main__':
    main()
