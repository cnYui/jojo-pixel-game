"""把一张朝右的替身站姿原画按关节拆成可转动的部件，输出 melee-rig 能直接读的透明部件图集和图层表。

输入：source.png（单格，带二值透明）和 rig.json 里的 torso / head / joints。
做法：每个不透明像素按“到各骨段的距离 / 该骨段半径”归给最近的骨段；离相邻骨段也很近的像素同时给两边，
关节处互相盖住一两个像素，转动时不露缝。大腿、小腿、脚掌、护膝因此各自独立成件。
"""
import math

import numpy as np
from PIL import Image, ImageDraw

CHAINS = ('farLeg', 'nearLeg', 'far', 'near')
# 图层从背后到身前：远腿、近腿、远臂、躯干、头、近臂（与第六部石之自由的绑定同序）
ORDER = [('farLeg', 0), ('farLeg', 1), ('farLeg', 2), ('nearLeg', 0), ('nearLeg', 1), ('nearLeg', 2),
         ('far', 0), ('far', 1), ('far', 2), ('torso', 0), ('head', 0), ('near', 0), ('near', 1), ('near', 2)]
DEFAULT_RADIUS = {'torso': 7.0, 'head': 6.0, 'arm': 3.2, 'leg': 3.8}


def seg_distance(px, py, a, b):
    ax, ay = a
    bx, by = b
    dx, dy = bx - ax, by - ay
    length2 = dx * dx + dy * dy
    t = np.clip(((px - ax) * dx + (py - ay) * dy) / length2, 0, 1) if length2 else np.zeros_like(px, dtype=float)
    return np.hypot(px - (ax + t * dx), py - (ay + t * dy))


def segments(rig):
    """返回 [(chain, bone, 起点, 终点, 半径)]；半径可在 rig.json 的 radius 里按 chain 覆盖。"""
    radius = {**DEFAULT_RADIUS, **rig.get('radius', {})}
    out = []
    for chain in CHAINS:
        pts = rig['joints'][chain]
        base = radius.get(chain, radius['leg'] if chain.endswith('Leg') else radius['arm'])
        for bone in range(3):
            out.append((chain, bone, pts[bone], pts[bone + 1], base * (1.15 if bone == 2 else 1.0)))
    out.append(('torso', 0, rig['torso'][0], rig['torso'][1], radius['torso']))
    out.append(('head', 0, rig['head'][0], rig['head'][1], radius['head']))
    return out


def split(source, rig, columns=8):
    """返回 (parts 图集, 图层表, 每层像素数)。"""
    source = source.convert('RGBA')
    w, h = source.size
    alpha = np.array(source.getchannel('A')) > 127
    ys, xs = np.nonzero(alpha)
    segs = [s for s in segments(rig) if s[0] not in rig.get('hiddenChains', [])]
    cost = np.stack([seg_distance(xs, ys, a, b) / r for _, _, a, b, r in segs])      # (段数, 像素数)
    best = cost.argmin(0)
    assign = np.zeros((len(segs), len(xs)), bool)
    assign[best, np.arange(len(xs))] = True
    # 同一条肢体相邻两段：差不多近的像素两边都给（关节重叠）
    margin = rig.get('overlap', 0.35)
    for i, (chain, bone, *_rest) in enumerate(segs):
        if chain in ('torso', 'head'):
            continue
        for j in (i - 1, i + 1):
            if 0 <= j < len(segs) and segs[j][0] == chain:
                assign[j] |= (best == i) & (cost[j] <= cost[i] + margin)
    index = {(c, b): i for i, (c, b, *_r) in enumerate(segs)}
    # 尾巴、衣摆等按本只轮廓手动指定归属，避免最近骨段误把附属物分到腿上。
    for region in rig.get('maskPolygons', []):
        polygon = Image.new('L',(w,h))
        ImageDraw.Draw(polygon).polygon([tuple(p) for p in region['polygon']],fill=255)
        covered = np.asarray(polygon)[ys,xs]>0
        if region.get('select')=='warm-flame':
            from scipy import ndimage
            rgb=np.asarray(source)[:,:,:3].astype(np.int16)
            warm=(rgb[:,:,0]>135)&(rgb[:,:,1]>150)&(rgb[:,:,0]>rgb[:,:,2]+20)&(rgb[:,:,1]>rgb[:,:,2]+20)
            warm=ndimage.binary_dilation(warm,np.ones((3,3)))
            covered&=warm[ys,xs]
        assign[:,covered]=False
        assign[index[(region['chain'],region.get('bone',0))],covered]=True
    pixels = np.array(source)
    rows = (len(ORDER) + columns - 1) // columns
    atlas = np.zeros((rows * h, columns * w, 4), np.uint8)
    layers, counts = [], []
    for n, (chain, bone) in enumerate(ORDER):
        if chain in rig.get('hiddenChains', []):
            continue
        mask = assign[index[(chain, bone)]]
        col, row = n % columns, n // columns
        px, py = xs[mask], ys[mask]
        atlas[row * h + py, col * w + px] = pixels[py, px]
        layer = {'chain': chain, 'frame': [col, row]}
        if chain not in ('torso', 'head'):
            layer['bone'] = bone
        layers.append(layer)
        counts.append(int(mask.sum()))
    # 保留垂手原稿；攻击单独换成握拳贴图，不让张开的机械手掌贯穿整个连击。
    result = Image.fromarray(atlas, 'RGBA')
    # 侧身图的远臂被躯干挡住时，从本只已生成像素图的近臂分件补全遮挡部分。
    # 仅变换自己的分件贴图；不改原画、不从侧面设定稿制造像素。
    for target, donor in rig.get('completeChainsFrom', {}).items():
        for bone in range(3):
            if bone not in rig.get('completeChainBones',{}).get(target,[0,1,2]):continue
            if bone==2 and donor in rig.get('weaponChains',[]) and target not in rig.get('weaponChains',[]):
                continue
            target_layer = next(l for l in layers if l['chain'] == target and l.get('bone') == bone)
            donor_layer = next(l for l in layers if l['chain'] == donor and l.get('bone') == bone)
            dc, dr = donor_layer['frame']; tc, tr = target_layer['frame']
            donor_tile = result.crop((dc*w, dr*h, (dc+1)*w, (dr+1)*h))
            da, db = rig['joints'][donor][bone:bone+2]
            ta, tb = rig['joints'][target][bone:bone+2]
            donor_angle = math.atan2(db[1]-da[1], db[0]-da[0])
            target_angle = math.atan2(tb[1]-ta[1], tb[0]-ta[0])
            angle = donor_angle-target_angle
            ratio = math.dist(da, db)/math.dist(ta, tb)
            ca, sa = math.cos(angle)*ratio, math.sin(angle)*ratio
            inverse = (ca, -sa, da[0]-ca*ta[0]+sa*ta[1],
                       sa, ca, da[1]-sa*ta[0]-ca*ta[1])
            complete = donor_tile.transform((w,h), Image.Transform.AFFINE, inverse, Image.Resampling.NEAREST)
            complete.alpha_composite(result.crop((tc*w,tr*h,(tc+1)*w,(tr+1)*h)))
            result.paste(complete,(tc*w,tr*h))
            counts[layers.index(target_layer)] = sum(a>127 for a in complete.getchannel('A').getdata())
    extra = []
    palette = [c[:3] for n, c in source.getcolors(w * h) if c[3] > 127]
    dark = min(palette, key=lambda c: sum(c))
    light = min(palette, key=lambda c: sum((c[i] - (215, 229, 235)[i]) ** 2 for i in range(3)))
    mid = min(palette, key=lambda c: sum((c[i] - (124, 152, 190)[i]) ** 2 for i in range(3)))
    for layer in layers:
        if layer['chain'] in ('near', 'far') and layer.get('bone') == 2:
            if layer['chain'] in rig.get('weaponChains', []):
                # 武器与原握持手始终随腕点转动，不能在攻击时换成通用拳头。
                layer['pixelSplat']=True
                continue
            layer['fist'] = 'open'
            tile = Image.new('RGBA', (w, h))
            wrist, tip = rig['joints'][layer['chain']][2:4]
            x, y = round(wrist[0]), round(wrist[1])
            pen = ImageDraw.Draw(tile)
            pen.rectangle((x-1, y, x+2, y+3), fill=dark+(255,))
            pen.rectangle((x, y, x+1, y+2), fill=light+(255,))
            pen.point((x+1,y+2),fill=mid+(255,))
            extra.append((dict(layer, fist='closed'), tile))
    # 护膝单独盖住大腿与小腿接缝，并随夹角转动。
    for chain in ('nearLeg', 'farLeg'):
        if chain in rig.get('hiddenChains', []):
            continue
        x,y=map(round,rig['joints'][chain][1]); tile=Image.new('RGBA',(w,h))
        tile.paste(source.crop((x-1,y-1,x+2,y+2)),(x-1,y-1))
        extra.append(({'chain':chain,'bone':1,'joint':True},tile))
    expanded=Image.new('RGBA',(columns*w,3*h)); expanded.paste(result,(0,0))
    for n,(layer,tile) in enumerate(extra,start=len(ORDER)):
        col,row=n%columns,n//columns
        expanded.paste(tile,(col*w,row*h)); layer['frame']=[col,row]
        layers.append(layer); counts.append(sum(a>127 for a in tile.getchannel('A').getdata()))
    return expanded, layers, counts
