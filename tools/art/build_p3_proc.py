"""第三部非人形替身（或只有一张原画的替身）：原画缩到旧图集的体量，按旧动作表的行名和帧数做程序化帧。

做法：idle / float / fly 等循环行 = 上下浮动；攻击行 = 蓄势后前扑；hurt = 后仰；down = 倒地；portrait = 半身。
没有骨骼，但行名、帧数、帧率与旧图集一致，amap 和招式的 standSeq 不用改。
用法（仓库根）：python -B tools/art/build_p3_proc.py [id ...]
"""
import sys

sys.dont_write_bytecode = True
import math
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import build_p3_stands as B  # noqa: E402
import shrink  # noqa: E402

ANCHOR = (38, 70)
LUNGE = ('attack', 'claw', 'slam', 'swing', 'bite', 'void', 'needle', 'glide', 'wall', 'split')
# 旧图集待机帧的外框（游戏内像素）和动作表（帧数, 帧率, 类型）；写死是因为重跑时 data_meta 已被新图覆盖。
OLD = {
    'horus': ((30, 32), {'idle': (2, 3, 'loop'), 'hurt': (1, 1, 'static'), 'down': (1, 1, 'static'), 'attack': (2, 3, 'oneshot')}),
    'osiris': ((26, 33), {'idle': (2, 3, 'loop'), 'hurt': (1, 1, 'static'), 'down': (1, 1, 'static'), 'attack': (2, 3, 'oneshot')}),
    'geb': ((13, 8), {'claw': (3, 8, 'oneshot')}),
    'cream': ((18, 28), {'idle': (2, 3, 'loop'), 'void': (2, 12, 'loop')}),
    'death13': ((24, 33), {'float': (2, 4, 'loop'), 'hurt': (1, 1, 'static'), 'swing': (2, 8, 'oneshot'), 'portrait': (2, 8, 'loop')}),
    'strength': ((23, 25), {'idle': (2, 2, 'loop'), 'walk': (4, 6, 'loop'), 'hurt': (1, 1, 'static'), 'down': (1, 1, 'static'), 'attack': (2, 8, 'oneshot')}),
    'towergray': ((10, 8), {'fly': (2, 16, 'loop'), 'needle': (1, 1, 'static')}),
    'empress': ((15, 15), {'idle': (2, 3, 'loop'), 'bite': (1, 1, 'static'), 'hurt': (1, 1, 'static'), 'down': (1, 1, 'static'),
                           **{f'l{n}_{k}': (1, 1, 'static') if k == 'bite' else (2, 3, 'loop') for n in range(4) for k in ('bite', 'idle')},
                           'portrait': (2, 8, 'loop')}),
    'fool': ((26, 26), {'idle': (2, 4, 'loop'), 'glide': (1, 1, 'static'), 'claw': (2, 8, 'oneshot'), 'slam': (2, 8, 'oneshot'), 'wall': (1, 1, 'static')}),
    'highpriestess': ((22, 25), {'idle': (2, 3, 'loop'), 'attack': (2, 8, 'oneshot')}),
    'justice': ((49, 49), {'skull': (2, 3, 'loop')}),
}
FIT = 1.4     # 新图略大于旧图，保留细节但不改战斗体量
FLOOR = .3    # 缩得太小就看不清了


def prescale(source, stand_id):
    box = source.getbbox()
    old_w, old_h = OLD[stand_id][0]
    w, h = box[2] - box[0], box[3] - box[1]
    f = min(1.0, FIT * old_w / (B.CK * w), FIT * old_h / (B.CK * h))
    f = max(FLOOR, f)
    if f >= .999:
        return source.crop(box)
    small, _, _ = shrink.shrink_sheet(source.crop(box), source.crop(box).size, (0, source.crop(box).height), f)
    return small


def move(art, cell, pivot, dx=0, dy=0, rotate=0, squash=1.0):
    image = Image.new('RGBA', cell)
    piece = art
    if squash != 1.0:
        piece = piece.resize((max(1, round(piece.width * squash)), piece.height), Image.Resampling.NEAREST)
    x = pivot[0] - art.width // 2 + dx
    y = pivot[1] - art.height + dy
    image.alpha_composite(piece, (x, y))
    if rotate:
        image = image.rotate(rotate, resample=Image.Resampling.NEAREST, center=pivot)
    return image


def row_frames(name, count, art, cell, pivot):
    if name == 'hurt':
        return [move(art, cell, pivot, -3, 0, 0, .94)]
    if name == 'down':
        lying = art.rotate(-90, resample=Image.Resampling.NEAREST, expand=True)
        return [move(lying, cell, pivot, 2, 0)]
    if name == 'portrait':
        top = art.crop((0, 0, art.width, max(4, int(art.height * .5))))
        return [move(top, cell, (pivot[0], pivot[1]), 0, dy) for dy in (0, -1)][:count]
    if name == 'walk':
        return [move(art, cell, pivot, dx, dy) for dx, dy in ((1, 0), (0, -1), (-1, 0), (0, -1))][:count]
    if any(name.endswith(k) or name == k for k in LUNGE):
        if count == 1:
            return [move(art, cell, pivot, 4, 0)]
        steps = [(-2, 1), (7, -1), (4, 0)]
        return [move(art, cell, pivot, *steps[i]) for i in range(count)]
    return [move(art, cell, pivot, 0, (0, -1, -2, -1)[i % 4]) for i in range(count)]


def assemble(stand_id):
    source = Image.open(HERE / 'stand_rig/s3' / stand_id / 'source.png').convert('RGBA')
    art = prescale(source, stand_id)
    margin = 10
    cell = (max(art.width, art.height) + margin * 2 + 10, art.height + 12)
    pivot = (margin + art.width // 2, cell[1] - 3)
    animations = OLD[stand_id][1]
    sheet = Image.new('RGBA', (cell[0] * B.COLUMNS, cell[1] * len(animations)))
    out = {}
    for row, (name, (count, fps, kind)) in enumerate(animations.items()):
        for col, frame in enumerate(row_frames(name, count, art, cell, pivot)):
            sheet.alpha_composite(frame, (col * cell[0], row * cell[1]))
        out[name] = {'row': row, 'frames': count, 'fps': fps, 'kind': kind}
    return sheet, out, list(cell), list(pivot)


def build(stand_id):
    sheet, animations, cell, pivot = assemble(stand_id)
    B.write_source(stand_id, sheet, animations, cell, pivot)
    small, small_cell, small_pivot = shrink.shrink_sheet(sheet, cell, pivot, B.CK)
    small.save(B.ROOT / 'assets/chars' / f'{stand_id}.png')
    B.patch_image(stand_id, small)
    B.patch_meta(stand_id, animations, small_cell, small_pivot, {}, small)
    print('ok', stand_id, small_cell, small_pivot, len(animations), 'rows')


if __name__ == '__main__':
    for sid in sys.argv[1:] or list(OLD):
        build(sid)
