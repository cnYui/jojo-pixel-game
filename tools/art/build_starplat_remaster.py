"""重绘第三部白金之星图集。关节取自原实机帧，动作索引由游戏数据决定。"""

import argparse
import base64
import io
import json
import re
from pathlib import Path

from PIL import Image, ImageDraw


ROOT = Path(__file__).resolve().parents[2]
CELL = (108, 64)
PIVOT = (31, 57)
COLUMNS = 8
HEIGHT = 52
PALETTE = {
    'n': '#191526', 'k': '#2b2239', 'm': '#473051', 'h': '#74375b', 'H': '#ab587c',
    's': '#584274', 'v': '#845fa6', 'b': '#b384c5', 'w': '#ddace2',
    'l': '#626440', 'o': '#9a7b46', 'g': '#bd9d55', 'G': '#e2c47d', 'i': '#f7e7be',
    'r': '#7e3452', 'R': '#ce516b', 'p': '#393145', 'Q': '#6e7087',
}

# 肩、肘、腕与髋、膝、踝来自 73×43 图集。扩头保留原头/拳各自的运动方向。
IDLE_NEAR = ((12, 18), (9, 24), (11, 28))
IDLE_FAR = ((23, 18), (28, 22), (27, 25))
IDLE_LEGS = (((17, 28), (15, 33), (12, 38)), ((23, 28), (25, 33), (24, 38)))
PUNCH_LEGS = (((17, 28), (13, 31), (10, 34)), ((22, 28), (22, 33), (20, 38)))
RUSH_LEGS = (((17, 28), (13, 32), (9, 35)), ((22, 28), (22, 33), (19, 38)))
REACH = (((14, 18), (26, 18), (43, 18)), ((24, 18), (28, 22), (25, 25)))

# (近臂, 远臂, 双腿, 头部 x/y 偏移, 近/远手型, 发力色)。
POSES = {
    'idle': [(IDLE_NEAR, IDLE_FAR, IDLE_LEGS, (0, bob), 'guard', 'guard', False)
             for bob in (0, -1, 0, 1)],
    'punch': [
        (((12, 17), (9, 22), (11, 20)), ((23, 17), (27, 18), (25, 21)),
         IDLE_LEGS, (-1, 1), 'guard', 'guard', False),
        (((13, 17), (11, 21), (10, 23)), ((24, 17), (31, 17), (37, 17)),
         PUNCH_LEGS, (1, 0), 'guard', 'strike', True),
        (((14, 18), (23, 19), (32, 19)), ((23, 17), (26, 20), (28, 20)),
         PUNCH_LEGS, (2, 0), 'strike', 'guard', True),
    ],
    'rush': [
        (((14, 18), (24, 21), (37, 21)), ((24, 17), (33, 14), (42, 13)),
         RUSH_LEGS, (2, 0), 'strike', 'strike', True),
        (((14, 18), (25, 17), (38, 14)), ((24, 17), (32, 21), (42, 23)),
         RUSH_LEGS, (2, 1), 'strike', 'strike', True),
    ],
    'block': [
        (((12, 18), (19, 24), (26, 17)), ((24, 18), (29, 23), (29, 16)),
         IDLE_LEGS, (0, 1), 'guard', 'guard', False),
    ],
    'pose': [
        (((13, 18), (12, 24), (23, 21)), ((24, 18), (27, 24), (17, 22)),
         IDLE_LEGS, (0, bob), 'guard', 'guard', False) for bob in (0, -1)
    ],
    'hurt': [
        (((12, 18), (8, 18), (5, 20)), ((22, 18), (29, 20), (34, 20)),
         (((17, 28), (14, 33), (11, 38)), ((23, 28), (26, 33), (28, 37))),
         (-3, -1), 'open', 'open', True),
    ],
    'finger': [(*REACH, PUNCH_LEGS, (2, 0), 'finger', 'guard', True)],
    'reach': [(*REACH, PUNCH_LEGS, (2, 0), 'open', 'guard', True)],
    'upper': [
        (((12, 19), (9, 25), (11, 26)), ((23, 18), (28, 20), (26, 22)),
         IDLE_LEGS, (-1, 2), 'guard', 'guard', False),
        (((12, 18), (20, 19), (23, 12)), ((24, 17), (27, 21), (24, 23)),
         PUNCH_LEGS, (0, -1), 'upper', 'guard', True),
        (((12, 18), (21, 18), (26, 8)), ((23, 17), (27, 21), (25, 24)),
         PUNCH_LEGS, (1, -1), 'upper', 'guard', True),
    ],
}

# 单像素五官与发束接头，发带中间的铜徽在所有动作里固定在眉线上方。
HEAD = (
    '.....nn....n........',
    '...nnHHn..nHn..n....',
    '..nmHhmnnnmhn.nHn...',
    '.nmHmkkmHmhmnnmHkn..',
    '.nHhkmHhhmmkmHhmmnn.',
    'nmhmmHhmkhmHhhhkmHn.',
    'nmkmHmmkkHHhmkkmHmn.',
    'nhmHmmkkhmhmkkmHkn..',
    '.nHkmkkhmkkkmHknn...',
    '.nmmknmkkkmmknnnn...',
    '..nmmnlooolgGGgon...',
    '..nmnswbbbGiGGwbn...',
    '...nnvwbbkvnwkn....',
    '...nsvwwbbiiviwbn...',
    '....nvbwwvbbwwvbn...',
    '....nsvbwbbbbvbvn...',
    '.....nsvbbbkkksn....',
    '......nsvbbvbvn.....',
    '.......nssvvnn......',
    '.........nnn........',
)


def absolute(point):
    x, y = point
    return PIVOT[0] + (x - 19) * 1.48, PIVOT[1] + (y - 40) * 1.48


def shifted(points, y):
    return tuple((x, value + y) for x, value in points)


class Canvas:
    def __init__(self):
        self.image = Image.new('RGBA', CELL)
        self.draw = ImageDraw.Draw(self.image)

    def poly(self, points, fill, edge=None):
        self.draw.polygon([(round(x), round(y)) for x, y in points],
                          fill=PALETTE[fill], outline=PALETTE[edge] if edge else None)

    def line(self, points, color, width=1):
        self.draw.line([(round(x), round(y)) for x, y in points], PALETTE[color], width)

    def stamp(self, left, top, rows):
        for y, row in enumerate(rows):
            for x, color in enumerate(row):
                if color != '.':
                    self.draw.point((round(left) + x, round(top) + y), PALETTE[color])

    def part(self, origin, finish, width, tip, lit=True, armor=False):
        x, y = origin
        dx, dy = finish[0] - x, finish[1] - y
        length = (dx * dx + dy * dy) ** .5

        def local(along, across):
            return (x + (dx * along - dy * across) / length,
                    y + (dy * along + dx * across) / length)

        def place(values):
            return [local(*value) for value in values]

        main, shade, rim = ('b', 's', 'w') if lit else ('v', 's', 'b')
        if armor:
            main, shade, rim = ('p', 'k', 'Q') if lit else ('k', 'n', 'p')
        self.poly(place([(-1, 0), (1, -width), (length - 1, -tip), (length + 1, 0),
                         (length - 1, tip), (0, width)]), main, 'n')
        self.poly(place([(1, .7), (length - 1, .3), (length - 2, tip - .6), (2, width - .8)]), shade)
        self.line(place([(2, -width + 1), (max(2, length - 3), -tip + .8)]), rim)
        return local


def draw_leg(canvas, bones, near):
    hip, knee, ankle = map(absolute, bones)
    canvas.part(hip, knee, 4, 3, near)
    canvas.part(knee, ankle, 3.2, 2, near, armor=True)
    x, y = ankle
    edge = 'Q' if near else 'p'
    canvas.stamp(x - 3, y - 2, (
        '..nnn....', f'.n{edge}ppn...', f'n{edge}pp{edge}oon.', 'npppkkkkn', '.nnnnnnn.',
    ))
    x, y = knee
    canvas.stamp(x - 2, y - 1, ('.ogn.', 'ogGn.', '.oon.') if near else ('.lon.', 'loon.', '.nnn.'))


def draw_hand(canvas, wrist, elbow, kind, near):
    x, y = wrist
    main, bright = ('b', 'w') if near else ('v', 'b')
    if kind == 'finger':
        canvas.stamp(x - 2, y - 3, ('.nnon.', f'ng{bright}{main}nnnn', f'no{main}{bright}vwbb', 'nnonnnwwb', '..nn..nnn'))
        end_x, _ = absolute((66, 18))
        canvas.line(((x + 5, y - 2), (end_x, y - 2), (end_x, y + 2), (x + 5, y + 2)), 'n')
        canvas.line(((x + 6, y - 1), (end_x - 1, y - 1)), 'w')
        canvas.line(((x + 6, y + 1), (end_x - 1, y + 1)), 'b')
        return
    if kind == 'open':
        canvas.stamp(x - 3, y - 5, (
            '.....nn..', f'....n{bright}vn.', f'.nnn{main}vnnn', f'ng{main}{bright}{main}v{main}{bright}n',
            f'no{main}v{main}{bright}nnn', f'.n{main}v{main}vn..', '..nvvn...', '...nn....',
        ))
        return
    if kind == 'upper':
        canvas.stamp(x - 4, y - 5, (
            '..nnnn...', f'.ngG{main}{bright}vn.', f'n{main}o{main}G{main}vn.', f'n{main}{bright}{main}{main}vnn.',
            '.nvvoon..', '..nnnn...',
        ))
        return
    if kind == 'strike':
        canvas.stamp(x - 3, y - 4, (
            '...nnnn.', f'.nn{main}{bright}{main}vn', f'n{bright}{main}G{main}Gvn',
            f'n{main}{main}{main}{bright}{main}vn', f'.nv{main}vvsn', '..nnnnn.',
        ))
        return
    rows = ('.nnnn..', f'n{bright}{main}G{main}n.', f'n{main}v{main}ovn.', '.nvvson', '..nnnn.')
    if x < elbow[0] - 1:
        rows = tuple(row[::-1] for row in rows)
    canvas.stamp(x - 3, y - 3, rows)


def draw_arm(canvas, bones, kind, near):
    shoulder, elbow, wrist = map(absolute, bones)
    canvas.part(shoulder, elbow, 4.3, 2.9, near)
    cuff = canvas.part(elbow, wrist, 3.3, 2.3, near)
    wrist_at = ((wrist[0] - elbow[0]) ** 2 + (wrist[1] - elbow[1]) ** 2) ** .5
    canvas.poly([cuff(wrist_at + dx, dy) for dx, dy in ((-3, -2), (0, -2), (0, 2), (-3, 2))], 'g', 'o')
    canvas.line([cuff(wrist_at - 3, -1), cuff(wrist_at - 1, -1)], 'G')
    draw_hand(canvas, wrist, elbow, kind, near)


def draw_shoulder(canvas, position, near):
    x, y = absolute(position)
    at = lambda points: [(x + dx, y + dy) for dx, dy in points]
    canvas.poly(at([(-6, 0), (-5, -3), (-2, -5), (2, -5), (5, -3), (6, 1), (3, 3), (-3, 3)]), 'g', 'n')
    canvas.poly(at([(-4, -1), (-2, -4), (2, -4), (4, -2), (2, 0), (-2, 1)]), 'G' if near else 'g')
    canvas.poly(at([(-4, 1), (0, 0), (4, -1), (4, 1), (2, 2), (-3, 2)]), 'l')
    canvas.line(at([(-2, -3), (1, -3)]), 'i' if near else 'g')


def draw_body(canvas, head, phase):
    offset_x, offset_y = head
    x, y = absolute((19 + offset_x * .6, 18 + offset_y))
    at = lambda points: [(x + dx, y + dy) for dx, dy in points]
    # 飘巾始终在双臂身后。两个连打姿势各有不同的尾端。
    canvas.poly(at([(-2, -2), (-9, -1), (-15, -2), (-20, -5 + phase), (-24, -4 + phase),
                    (-17, 1 + phase), (-11, 3), (-5, 2)]), 'r', 'n')
    canvas.line(at([(-22, -4 + phase), (-16, -1 + phase), (-10, 1)]), 'R')
    canvas.poly(at([(-8, -3), (2, -5), (9, -2), (12, 2), (10, 6), (6, 10), (6, 15),
                    (3, 18), (-5, 17), (-6, 13), (-7, 8), (-11, 5), (-12, 1)]), 'b', 'n')
    canvas.poly(at([(-10, 2), (-6, 4), (-1, 5), (4, 3), (9, 3), (8, 8), (4, 10),
                    (5, 15), (2, 17), (-4, 16), (-5, 8), (-9, 5)]), 's')
    canvas.poly(at([(-8, -1), (-4, -2), (0, 0), (2, 3), (-3, 4), (-7, 2)]), 'w')
    canvas.poly(at([(3, -2), (6, -2), (9, 0), (7, 2), (3, 3), (2, 1)]), 'w')
    canvas.line(at([(-2, 6), (2, 7), (4, 7)]), 'v')
    canvas.line(at([(-3, 10), (1, 11), (3, 10)]), 'v')
    canvas.poly(at([(-6, 12), (0, 14), (6, 12), (8, 14), (4, 20), (1, 18), (-3, 20), (-7, 16)]), 'p', 'n')
    canvas.poly(at([(-6, 13), (0, 15), (6, 13), (5, 15), (0, 17), (-5, 15)]), 'o', 'k')
    canvas.line(at([(-5, 14), (-1, 15), (2, 15), (5, 14)]), 'G')
    canvas.poly(at([(0, 16), (3, 17), (1, 20), (-2, 18)]), 'r', 'm')
    canvas.line(at([(-5, -4), (0, -1), (5, -2)]), 'r', 2)


def draw_head(canvas, head, shout):
    x, y = absolute((19 + head[0], 18 + head[1]))
    left, top = x - 11, y - 18
    canvas.stamp(left, top, HEAD)
    if shout:
        canvas.stamp(left + 10, top + 15, ('.kn..', 'nikn.', 'nrkn.', '.nn..'))


def draw_rush(canvas, phase):
    hands = (((31, 11), (38, 9), (47, 12), (50, 17), (45, 23), (37, 25)),
             ((34, 9), (44, 12), (50, 16), (47, 22), (43, 25), (35, 23)))[phase]
    for i, source in enumerate(hands):
        x, y = absolute(source)
        start_x = x - 10 - (i % 3) * 3
        canvas.poly(((start_x, y + 1), (x - 3, y - 2), (x + 1, y + 1), (x - 2, y + 3)), 's')
        canvas.line(((start_x + 3, y + 1), (x - 1, y)), 'b')
        canvas.stamp(x - 2, y - 3, ('.nsss.', 'nsbbws', 'svbbbs', '.ssvs.', '..ss..'))


def draw_actor(name, frame):
    near, far, legs, head, near_hand, far_hand, shout = POSES[name][frame]
    canvas = Canvas()
    if name == 'rush':
        draw_rush(canvas, frame)
    bob = head[1] if name in ('idle', 'pose') else 0
    draw_leg(canvas, shifted(legs[1], bob), False)
    draw_leg(canvas, shifted(legs[0], bob), True)
    draw_arm(canvas, shifted(far, bob), far_hand, False)
    scarf_phase = (0, -1, 2, 1)[frame] if name == 'idle' else (-1, 2)[frame % 2]
    draw_body(canvas, head, scarf_phase)
    draw_shoulder(canvas, (far[0][0], far[0][1] + bob), False)
    if name == 'pose':
        draw_arm(canvas, shifted(far, bob), far_hand, False)
    draw_head(canvas, head, shout)
    draw_shoulder(canvas, (near[0][0], near[0][1] + bob), True)
    draw_arm(canvas, shifted(near, bob), near_hand, True)
    if name == 'rush' and frame == 1:
        # 连打第二拍的拳线经过眼睛，保持喊话和发带可见。
        draw_head(canvas, head, shout)
    return canvas.image


def draw_fist():
    canvas = Canvas()
    x, y = PIVOT
    canvas.stamp(x - 4, y - 4, ('.nnnnn..', 'nbwbGvn.', 'nbGbwvvn', 'nvbvbsvn', '.nsvssn.', '..nnnn..'))
    return canvas.image


def draw_portrait(frame):
    canvas = Canvas()
    draw_body(canvas, (0, 10), 0)
    draw_shoulder(canvas, (11, 28), True)
    draw_shoulder(canvas, (25, 28), False)
    draw_head(canvas, (0, 10), bool(frame))
    return canvas.image


def build():
    source = (ROOT / 'data/data_meta.js').read_text(encoding='utf-8')
    source = source.split('=', 1)[1].strip().removesuffix(';')
    original = json.loads(source)['chars']['starplat']['animations']
    poses = {}
    count = sum(spec['frames'] for spec in original.values())
    rows = (count + COLUMNS - 1) // COLUMNS
    sheet = Image.new('RGBA', (CELL[0] * COLUMNS, CELL[1] * rows))
    index = 0
    for name, spec in original.items():
        poses[name] = []
        if name in POSES and len(POSES[name]) != spec['frames']:
            raise ValueError(f'{name} 的重绘帧数与实机不同')
        for frame in range(spec['frames']):
            if name == 'fist':
                image = draw_fist()
            elif name == 'portrait':
                image = draw_portrait(frame)
            else:
                image = draw_actor(name, frame)
            if not image.getbbox():
                raise ValueError(f'{name} {frame} 是空帧')
            sheet.paste(image, (index % COLUMNS * CELL[0], index // COLUMNS * CELL[1]))
            poses[name].append(index)
            index += 1
    return sheet, poses


def review(sheet, poses, path):
    area = Image.new('RGB', (1040, 988), '#303045')
    draw = ImageDraw.Draw(area)
    for i, (name, indices) in enumerate(poses.items()):
        x = (i % 2) * 520
        y = (i // 2) * 164
        draw.text((x + 7, y + 5), name, fill='#d5cee8')
        for column, index in enumerate(indices):
            sx, sy = index % COLUMNS * CELL[0], index // COLUMNS * CELL[1]
            frame = sheet.crop((sx, sy, sx + CELL[0], sy + CELL[1]))
            width = min(CELL[0], 64 if len(indices) == 4 else 84 if len(indices) == 3 else CELL[0])
            frame = frame.crop((4, 0, width, CELL[1]))
            enlarged = frame.resize((frame.width * 2, frame.height * 2), Image.Resampling.NEAREST)
            area.paste(enlarged, (x + column * (width * 2), y + 25), enlarged)
    area.save(path)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--review', type=Path)
    args = parser.parse_args()
    sheet, poses = build()
    png = io.BytesIO()
    sheet.save(png, format='PNG', optimize=True)
    data = {
        'image': 'data:image/png;base64,' + base64.b64encode(png.getvalue()).decode('ascii'),
        'cell': dict(zip(('width', 'height'), CELL)), 'pivot': dict(zip(('x', 'y'), PIVOT)),
        'columns': COLUMNS, 'heightPx': HEIGHT, 'poses': poses,
    }
    target = ROOT / 'data/starplat-remaster.js'
    target.write_text('// 第三部白金之星重绘帧。索引顺序与原实机动作一致。\n'
                      'window.JOJO_STARPLAT_REMASTER = ' + json.dumps(data, separators=(',', ':')) + ';\n',
                      encoding='utf-8')
    if args.review:
        review(sheet, poses, args.review)


if __name__ == '__main__':
    main()
