"""把 stand_chars/<id>/{source.png,rig.json} 拆件、绑骨、烘成逐帧图集，写成 游戏/data/stand-remaster.js。

用法（仓库根目录）：
  python -B 第四部/tools/art2/stand_rig/build_stand_remaster.py            生成数据包
  python -B 第四部/tools/art2/stand_rig/build_stand_remaster.py --preview D:/某目录   另存逐行对比图和三套动作动图
  python -B 第四部/tools/art2/stand_rig/build_stand_remaster.py --check     只核对数据包与源画稿一致

rig.json：{"ids":["运行时替身编号…"],"cell":[96,80],"anchor":[38,70],"torso":…,"head":…,"joints":{…},
          "radius":{…可选…},"humanoid":true}。非人形（humanoid:false）不拆件，按 frames 给的几帧逐帧排列。
"""
import argparse
import base64
import io
import json
import math
import hashlib
import sys
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import bake  # noqa: E402
import split_parts  # noqa: E402

ROOT = HERE.parents[3]
SOURCES = HERE.parent / 'stand_chars'
DATA = ROOT / '第四部' / '游戏' / 'data'
TARGET = DATA / 'stand-remaster.js'
OUT_W, OUT_H, PAD = 192, 144, (48, 40)
COLUMNS = 8


def idle(n, hover_step):
    # 待机：垂手、轻微浮动；y 偏移取第六部 melee-player 的浮动公式
    frames = []
    for i in range(n):
        t = i * 1400 / n
        frames.append(dict(clip='idle', readiness=0, hover=t, dy=-(2 + 2.5 * (1 - math.cos(t * 2 * math.pi / 1400)))))
    return frames


def pick(clip, *keys):
    return [dict(clip=clip, key=k) for k in keys]


GUARD = [dict(clip='idle', readiness=1)]
HURT = [dict(clip='idle', readiness=1, rot=-12)]
# 旧图集动作名 → 骨骼帧。旧名字全部保留（游戏里的招式按旧名取帧），数量不够时循环取。
LEGACY = {
    'idle': lambda n: idle(n, 0), 'talk': lambda n: idle(n, 0), 'look': lambda n: idle(n, 0), 'portrait': lambda n: idle(n, 0),
    'punch': lambda n: pick('j1', 0, 1, 2), 'rush': lambda n: pick('rush', 0, 1), 'block': lambda n: GUARD,
    'pose': lambda n: pick('uIntro', 1, 2), 'hurt': lambda n: HURT, 'finger': lambda n: pick('j2', 1),
    'fist': lambda n: pick('j1', 1), 'reach': lambda n: pick('fin', 1), 'upper': lambda n: pick('j3', 0, 1, 2),
    'erase': lambda n: pick('j2', 0, 1, 2), 'pull': lambda n: pick('uIntro', 0, 1), 'write': lambda n: pick('uIntro', 1, 2),
    'kick': lambda n: pick('j3', 1, 2), 'crack': lambda n: pick('j1', 1, 2), 'shoot': lambda n: pick('j1', 0, 1, 2),
    'cast': lambda n: pick('uIntro', 0, 1), 'lunge': lambda n: pick('uDash', 0, 1), 'dash': lambda n: pick('uDash', 0, 1),
    'hand': lambda n: pick('j2', 1, 2), 'rust': lambda n: pick('j1', 1), 'hatch': lambda n: pick('uIntro', 0, 1, 2),
    'boom': lambda n: pick('j1', 1, 2), 'stuck': lambda n: HURT * 2, 'walk': lambda n: idle(n, 0), 'carry': lambda n: idle(n, 0),
}
# 新增动作：三段普攻各 4 帧（蓄力、出拳、收拳、回守势，沿用 G.boxing 的帧序）、连打 6 帧、大招四段
NEW = {
    'box_jab': (pick('j1', 0, 1, 2) + GUARD, 12, 'oneshot'),
    'box_cross': (pick('j2', 0, 1, 2) + GUARD, 12, 'oneshot'),
    'box_upper': (pick('j3', 0, 1, 2) + GUARD, 12, 'oneshot'),
    'box_finish': (pick('fin', 0, 1, 2) + GUARD, 12, 'oneshot'),
    'box_rush': (GUARD + pick('rush', 0) + pick('j1', 2) + GUARD + pick('rush', 1) + pick('j2', 2), 24, 'loop'),
    'u_intro': (pick('uIntro', 0, 1, 2), 8, 'oneshot'),
    'u_dash': (pick('uDash', 0, 1), 15, 'oneshot'),
    'u_rush': (pick('uRush', 0, 1), 16, 'loop'),
    'u_fin': (pick('uFin', 0, 1), 12, 'oneshot'),
}


def legacy_tables():
    text = (DATA / 'data_meta.js').read_text('utf-8')
    meta = json.loads(text[text.index('=') + 1:text.rindex(';')])
    return meta['chars']


def plan(ids, chars):
    """合并共用同一画稿的所有运行时编号的旧动作，再加上新动作；返回 [(动作名, 帧规格, fps, kind)]。"""
    rows = {}
    rows['idle'] = (idle(4,0),6,'loop')
    for cid in ids:
        for name, anim in chars[cid]['animations'].items():
            n = anim['frames']
            specs = LEGACY.get(name, lambda k: pick('j1', 0, 1, 2))(n)
            specs = [specs[i % len(specs)] for i in range(max(n, 1))]
            old = rows.get(name)
            if old is None or len(specs) > len(old[0]):
                rows[name] = (specs, anim.get('fps', 6), anim.get('kind', 'loop'))
    for name, value in NEW.items():
        rows[name] = value
    return [(name, *value) for name, value in rows.items()]


def rotate(frame, degrees, pivot):
    return frame.rotate(degrees, resample=Image.NEAREST, center=pivot)


def build_one(cid, rig, source, chars):
    rig.setdefault('cell', [96, 80])
    rig.setdefault('anchor', [38, 70])
    parts, layers, counts = split_parts.split(source, rig)
    skin = bake.skin_from(rig, layers)
    ids = rig['ids']
    rows = plan(ids, chars)
    flat = [spec for _, specs, _, _ in rows for spec in specs]
    images = bake.bake(skin, parts, [{k: v for k, v in s.items() if k != 'rot'} for s in flat], (OUT_W, OUT_H), PAD)
    pivot = (rig['anchor'][0] + PAD[0], rig['anchor'][1] + PAD[1])
    for index, spec in enumerate(flat):
        if spec.get('rot'):
            images[index] = rotate(images[index], spec['rot'], pivot)
    atlas = Image.new('RGBA', (OUT_W * COLUMNS, OUT_H * len(rows)))
    animations, at = {}, 0
    for row, (name, specs, fps, kind) in enumerate(rows):
        animations[name] = {'row': row, 'frames': len(specs), 'fps': fps, 'kind': kind}
        for i in range(len(specs)):
            atlas.alpha_composite(images[at], (i * OUT_W, row * OUT_H))
            at += 1
    idle_frame = images[sum(len(specs) for name, specs, *_ in rows[:[n for n, *_ in rows].index('idle')])]
    box = idle_frame.getbbox()
    height = pivot[1] - box[1]
    return atlas, dict(cell=[OUT_W, OUT_H], pivot=list(pivot), heightPx=height, animations=animations, ids=ids), images, rows


def sources():
    for folder in sorted(SOURCES.iterdir() if SOURCES.exists() else []):
        if (folder / 'source.png').exists() and (folder / 'rig.json').exists():
            yield folder.name, folder


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--preview')
    ap.add_argument('--check', action='store_true')
    args = ap.parse_args()
    chars = legacy_tables()
    # 这里只接入本地有源稿的替身，PR #63 已有成员必须逐字段保留。
    current = json.loads(TARGET.read_text('utf-8').split('=', 1)[1].strip().removesuffix(';'))
    stands, aliases = current['stands'], current['aliases']
    for cid, folder in sources():
        rig = json.loads((folder / 'rig.json').read_text('utf-8'))
        assert hashlib.sha256((folder / 'source.png').read_bytes()).hexdigest() == rig['source_sha256']
        source = Image.open(folder / 'source.png')
        atlas, meta, images, rows = build_one(cid, rig, source, chars)
        buf = io.BytesIO()
        atlas.save(buf, 'PNG', optimize=True)
        meta['image'] = 'data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode()
        meta['sourceCell'], meta['sourceAnchor'], meta['sourceHeight'] = [96, 80], [38, 70], 57
        if 'fixedRatio' in rig:
            meta['fixedRatio'] = rig['fixedRatio']
        stands[cid] = meta
        for other in meta['ids']:
            aliases[other] = cid
        if args.preview:
            preview(Path(args.preview), cid, atlas, meta, rows)
    text = 'window.JOJO_STAND_REMASTER=' + json.dumps({'stands': stands, 'aliases': aliases}, ensure_ascii=False, separators=(',', ':')) + ';\n'
    if args.check:
        same = TARGET.exists() and TARGET.read_text('utf-8') == text
        print('一致' if same else '不一致：需要重新构建')
        sys.exit(0 if same else 1)
    TARGET.write_text(text, 'utf-8', newline='\n')
    print('写入', TARGET, '替身', list(stands), '运行时编号', len(aliases))


def preview(folder, cid, atlas, meta, rows):
    """逐行对比图：每个动作一行，整数倍最近邻放大，旁边标动作名；另存三套动作动图。"""
    from PIL import ImageDraw, ImageFont
    folder.mkdir(parents=True, exist_ok=True)
    font = ImageFont.truetype('C:/Windows/Fonts/msyh.ttc', 14)
    k = 2
    sheet = Image.new('RGBA', (OUT_W * COLUMNS * k + 120, OUT_H * len(rows) * k), (222, 223, 228, 255))
    pen = ImageDraw.Draw(sheet)
    for row, (name, specs, *_rest) in enumerate(rows):
        pen.text((4, row * OUT_H * k + 4), name, font=font, fill=(0, 0, 0))
        strip = atlas.crop((0, row * OUT_H, OUT_W * COLUMNS, (row + 1) * OUT_H)).resize((OUT_W * COLUMNS * k, OUT_H * k), Image.NEAREST)
        sheet.alpha_composite(strip, (120, row * OUT_H * k))
    sheet.save(folder / f'{cid}-frames.png')

    def row_frames(name):
        r = meta['animations'][name]
        return [atlas.crop((i * OUT_W, r['row'] * OUT_H, (i + 1) * OUT_W, (r['row'] + 1) * OUT_H)) for i in range(r['frames'])]

    def gif(path, seq):
        frames = []
        for image, ms in seq:
            bg = Image.new('RGBA', image.size, (222, 223, 228, 255))
            bg.alpha_composite(image)
            frames.append((bg.resize((image.width * 4, image.height * 4), Image.NEAREST).convert('P', palette=Image.ADAPTIVE), ms))
        frames[0][0].save(path, save_all=True, append_images=[f for f, _ in frames[1:]], duration=[m for _, m in frames], loop=0, disposal=2)

    idle_f = row_frames('idle')
    gif(folder / f'{cid}-idle.gif', [(f, 350) for f in idle_f * 2])
    seq = [(idle_f[0], 300)]
    for name in ('box_jab', 'box_cross', 'box_upper'):
        seq += [(f, 90) for f in row_frames(name)]
    seq.append((idle_f[0], 300))
    gif(folder / f'{cid}-combo.gif', seq)
    seq = [(idle_f[0], 200)] + [(f, 167) for f in row_frames('u_intro')] + [(f, 67) for f in row_frames('u_dash')]
    seq += [(f, 100) for f in row_frames('u_rush') * 5] + [(f, ms) for f,ms in zip(row_frames('u_fin'),[433,17])] + [(idle_f[0], 300)]
    gif(folder / f'{cid}-ultimate.gif', seq)


if __name__ == '__main__':
    main()
