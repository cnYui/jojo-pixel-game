"""第三部人形替身：把待机图切成部件，按石之自由的近战关键帧（melee-motion.json）烘成图集行。

动作表与第六部石之自由一致：自然站立（垂手浮动）、三段普攻（刺拳、换手直拳、上勾重击）、
大招（起势、前冲、交替连打、终结拳）。关键帧来自 melee-rig 的 melee-motion.js（已导出成 json），
这里只做二维分件的旋转烘焙，所以运行时仍走图集，不改战斗代码的绘制路径。
"""
from pathlib import Path
import json
import math

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

from skins_p3 import SKINS

HERE = Path(__file__).resolve().parent
CELL = (96, 72)
PIVOT = (28, 64)
CHAINS = ('farLeg', 'nearLeg', 'far', 'near')


def midpoint(a, b):
    return tuple((u + v) / 2 for u, v in zip(a, b))


def add(a, b):
    return (a[0] + b[0], a[1] + b[1])


def sub(a, b):
    return (a[0] - b[0], a[1] - b[1])


def multiply(point, scale):
    return (point[0] * scale, point[1] * scale)


def mix(a, b, weight):
    return add(a, multiply(sub(b, a), weight))


def angle(a, b):
    return math.atan2(b[1] - a[1], b[0] - a[0])


def turn(point, radians):
    x, y = point
    c, s = math.cos(radians), math.sin(radians)
    return (c * x - s * y, s * x + c * y)


def point_at(point, length, radians):
    return add(point, (length * math.cos(radians), length * math.sin(radians)))


def load_motion():
    data = json.loads((HERE / 'melee-motion.json').read_text('utf-8'))
    return {action['id']: action['frames'] for action in data['actions']}


def knee_for(hip, ankle, lengths, traced_knee):
    length1, length2 = lengths
    spacing = max(.01, min(math.dist(hip, ankle), length1 + length2 - .05))
    axis = angle(hip, ankle)
    projected = (spacing ** 2 + length1 ** 2 - length2 ** 2) / (2 * spacing)
    bend = math.sqrt(max(0, length1 ** 2 - projected ** 2))
    first = add(hip, turn((projected, bend), axis))
    second = add(hip, turn((projected, -bend), axis))
    return min((first, second), key=lambda candidate: math.dist(candidate, traced_knee))


def fist_pixels(colors, heading):
    rows = (
        '..ooo..',
        '.ohhbo.',
        'ocbhhbo',
        'ocbbbbo',
        '.oddbo.',
        '..ooo..',
    )
    image = Image.new('RGBA', (9, 9))
    pen = ImageDraw.Draw(image)
    palette = dict(zip('odbhc', colors))
    for y, row in enumerate(rows, 2):
        for x, pixel in enumerate(row, 1):
            if pixel != '.':
                pen.point((x, y), fill=palette[pixel])
    return image.rotate(-math.degrees(heading), resample=Image.Resampling.NEAREST)


class StandSkin:
    neck = None          # 自动蒙皮会写入：头部转轴（缺省取肩点上方）
    stance = None        # 自动蒙皮会写入：(远腿踝 x, 近腿踝 x, 踝 y)，缺省沿用白金之星的站距
    follow = 0.0         # 自动蒙皮：踝点跟着躯干前冲的比例（替身悬浮，不必钉在地上）
    keep_hand = False    # True：手部保留原画，不换成统一的拳头

    def __init__(self, subject):
        self.config = SKINS[subject]
        sheet = Image.open(HERE / 'skins' / f'{subject}-spritesheet.png').convert('RGBA')
        self.rest = sheet.crop((0, 0, 64, 64))
        self.original_idle = sheet
        self.bones = self.config['bones']
        self.hips = self.config['hips']
        self.shoulders = self.config['shoulders']
        self.offset = sub(PIVOT, (20, 61))
        self.layers = {}
        for name, value in self.config['parts'].items():
            polygons = value if name in CHAINS else [value]
            self.layers[name] = [self.cut(points) for points in polygons]

    def cut(self, points):
        mask = Image.new('1', self.rest.size)
        ImageDraw.Draw(mask).polygon(points, fill=1)
        part = Image.new('RGBA', self.rest.size)
        part.paste(self.rest, mask=mask)
        return part

    def idle(self):
        frames = []
        for index in range(4):
            image = Image.new('RGBA', CELL)
            image.alpha_composite(self.original_idle.crop((index * 64, 0, (index + 1) * 64, 64)), self.offset)
            frames.append(image)
        return frames

    def draw(self, joints, root, tilt, load, leading=None, uppercut=False, ankles=None):
        canvas = Image.new('RGBA', CELL)
        local_hips = add(add(self.hips, self.offset), root)
        starts = {}
        headings = {}
        for chain in CHAINS:
            source = self.bones[chain]
            start = add(local_hips, turn(sub(source[0], self.hips), tilt))
            if chain == leading:
                start = add(start, (4 if chain == 'near' else 1, -2 if uppercut else -1))
            headings[chain] = [angle(*pair) for pair in zip(joints[chain], joints[chain][1:])]
            lengths = [math.dist(a, b) for a, b in zip(source, source[1:])]
            a, b = headings[chain]
            elbow = point_at(start, lengths[0], a)
            wrist = point_at(elbow, lengths[1], b)
            if chain.endswith('Leg'):
                # 踝点固定在地平线。腿部只复用原骨架的弯膝方向，避免挥拳时后脚被拉离地面。
                if self.stance:
                    x = self.stance[0] + load * 4 if chain == 'farLeg' else self.stance[1] - load * 2
                    ankle = (x + root[0] * self.follow, self.stance[2] + min(0, root[1] - 3.5) * self.follow)
                else:
                    x = PIVOT[0] + ((9 + load * 4) if chain == 'farLeg' else (-9 - load * 2))
                    ankle = (x, PIVOT[1] - 5)
                if ankles and chain in ankles:
                    ankle = ankles[chain]
                elbow = knee_for(start, ankle, lengths, elbow)
                wrist = ankle
                headings[chain] = [angle(start, elbow), angle(elbow, ankle)]
            starts[chain] = [start, elbow, wrist]

        def place(part, source, target, delta=0):
            target_x, target_y = target
            c, s = math.cos(delta), math.sin(delta)
            canvas.alpha_composite(part.transform(CELL, Image.Transform.AFFINE, (
                c, s, source[0] - c * target_x - s * target_y,
                -s, c, source[1] + s * target_x - c * target_y,
            ), Image.Resampling.NEAREST))

        def draw_chain(chain):
            for i, part in enumerate(self.layers[chain]):
                if i == 2 and not chain.endswith('Leg') and self.keep_hand:
                    a, b = self.bones[chain][1:3]
                    place(part, self.bones[chain][2], starts[chain][2], headings[chain][1] - angle(a, b))
                elif i == 2 and not chain.endswith('Leg'):
                    wrist = starts[chain][i]
                    heading = headings[chain][1]
                    center = point_at(wrist, 2.2, heading)
                    hand = fist_pixels(self.config['fist'], heading)
                    canvas.alpha_composite(hand, (round(center[0]) - 4, round(center[1]) - 4))
                else:
                    delta = 0.0
                    if i < 2:
                        a, b = self.bones[chain][i:i + 2]
                        delta = headings[chain][i] - angle(a, b)
                    place(part, self.bones[chain][i], starts[chain][i], delta)

        def draw_pad(chain, name):
            place(self.layers[name][0], self.bones[chain][0], starts[chain][0], tilt)

        draw_chain('farLeg')
        draw_chain('nearLeg')
        draw_chain('far')
        draw_pad('far', 'farPad')
        place(self.layers['torso'][0], self.hips, local_hips, tilt)
        neck = self.neck or add(self.shoulders, (1, -4))
        place(self.layers['head'][0], neck, add(local_hips, turn(sub(neck, self.hips), tilt)), tilt * .36)
        draw_chain('near')
        draw_pad('near', 'nearPad')
        pixels = np.array(canvas)
        labels, _ = ndimage.label(pixels[..., 3], np.ones((3, 3)))
        counts = np.bincount(labels.flatten())
        counts[0] = 0
        pixels[(labels != 0) & (counts[labels] < 3)] = 0
        return Image.fromarray(pixels), {chain: point_at(starts[chain][-1], 4, headings[chain][1]) for chain in ('near', 'far')}


def recover_pose(a, b, weight):
    result = {}
    for name in CHAINS:
        origin = mix(a[name][0], b[name][0], weight)
        result[name] = [origin] + [add(origin, mix(sub(u, a[name][0]), sub(v, b[name][0]), weight))
                                   for u, v in zip(a[name][1:], b[name][1:])]
    return result


def swap_jab(guard, strike, side):
    if side == 'far':
        # 原 j1 收势同时伸近拳，拆成独立三段时改回准备姿势。
        strike = {**strike, 'near': [(0, 0), (-5, 7), (2, 4)]}
        return [guard, strike, recover_pose(strike, guard, .72)]
    result = dict(strike)
    # 原游戏的第二拳由近侧手打出。这一步移植角度，保留当前骨架的肩宽。
    result['near'] = [(0, 0), (8, 1), (17, 3)]
    result['far'] = [(0, 0), (-2, 7), (-4, 0)]
    return [guard, result, recover_pose(result, guard, .72)]


def motion_frame(skin, rig, dx, lean, leading=None, uppercut=False, ankles=None):
    return skin.draw(rig, (dx, 3.5 + abs(lean) * 6), lean, dx / 8, leading, uppercut, ankles)


def spec(subject, reference):
    rigs = {name: [frame['rig'] for frame in frames] for name, frames in reference.items()}
    left = swap_jab(*rigs['j1'][:2], 'far')
    right = swap_jab(*rigs['j2'][:2], 'near')
    upper = rigs['j3'][:]
    if subject == 'the-world':
        # 世界从肩后抡出重直拳，保留原角色的格斗节奏；白金之星用原上勾。
        upper = [upper[0], {**upper[1], 'near': [(0, 0), (10, 0), (20, 1)],
                            'far': [(0, 0), (-7, 4), (-8, 13)]}, upper[2]]
        upper[2] = recover_pose(upper[1], right[0], .73)
    else:
        upper[1] = {**upper[1], 'near': [(0, 0), (6, -5), (10, -13)]}
        upper[2] = {**upper[2], 'near': [(0, 0), (2, -8), (4, -16)]}
    world = subject == 'the-world'
    clips = {
        'left': (left, [100, 66.7, 166.7], [2, 7 if world else 6, 4], [-.06, .12, .03], 1, 'far'),
        'right': (right, [100, 66.7, 166.7], [3, 8 if world else 7, 4], [-.10, .24 if world else .18, .08], 1, 'near'),
        'heavy': (upper, [150, 133.3, 200], [1, 13 if world else 10, 6], [-.25, .38 if world else .07, .04], 1, 'near'),
        'rush': ([{**rigs['rush'][0], 'near': left[1]['near'], 'far': left[1]['far']},
                  {**rigs['rush'][1], 'near': right[1]['near'], 'far': right[1]['far']}],
                 [100, 100], [8, 10], [.14, .22], None, None),
        'finisher': ([right[0], {**rigs['fin'][1], 'near': [(0, 0), (9, 0), (19, 0)],
                                 'far': right[1]['far']}, right[2]],
                     [100, 140, 260], [3, 13, 5], [-.14, .28, .09], 1, 'near'),
        'intro': (rigs['uIntro'], [266.7, 300, 366.7], [-1, 0, 2], [-.09, -.16, .02], None, None),
        'dash': (rigs['uDash'], [66.7, 66.7], [4, 11], [.16, .29], None, None),
    }
    if world:
        spread = {**rigs['uIntro'][2], 'near': [(0, 0), (-10, 0), (-18, -3)],
                  'far': [(0, 0), (10, -1), (18, -5)]}
        ready = {**spread, 'near': [(0, 0), (-8, 3), (-11, -6)], 'far': [(0, 0), (7, 4), (10, -4)]}
        clips['timeStop'] = ([ready, spread, spread], [140, 260, 200], [4, 4, 4], [-.04, -.12, -.12], None, None)
    return clips


def extra_poses(subject, reference):
    """旧图集里有、近战动作表没有的姿势：格挡、受击、探手、指人、揭示、踢腿。用同一骨架手摆。"""
    guard = reference['j1'][0]['rig']
    world = subject == 'the-world'
    arms = lambda near, far: {**guard, 'near': near, 'far': far}
    poses = {
        'block': [(arms([(0, 0), (6, 3), (9, -8)], [(0, 0), (6, 2), (10, -9)]), 1, .06, None)],
        'hurt': [(arms([(0, 0), (-4, 5), (-8, 11)], [(0, 0), (-4, 3), (-8, 5)]), 5, -.3, None)],
        'reach': [(arms([(0, 0), (9, 0), (18, -1)], [(0, 0), (-2, 7), (-3, 13)]), 4, .1, None)],
        'finger': [(arms([(0, 0), (8, -1), (17, -3)], [(0, 0), (-2, 7), (-3, 13)]), 3, .08, None)],
        'pose': [(arms([(0, 0), (4, 6), (9, 2)], [(0, 0), (-1, 7), (6, 5)]), 0, 0, None),
                 (arms([(0, 0), (5, 6), (10, 1)], [(0, 0), (0, 7), (7, 4)]), 0, .02, None)],
        'kick': [(arms([(0, 0), (-3, 7), (-3, 13)], [(0, 0), (-5, 6), (-8, 11)]), -3, -.18,
                  {'farLeg': (PIVOT[0] + 24, PIVOT[1] - 21)}),
                 (arms([(0, 0), (-3, 7), (-3, 13)], [(0, 0), (-5, 6), (-8, 11)]), -1, -.12,
                  {'farLeg': (PIVOT[0] + 26, PIVOT[1] - 12)})],
    }
    return poses


def bake(subject):
    """返回 ({行名: [帧]}, {行名: 接触点信息})。行名为 combo 的原名，由调用方映射到游戏动作名。"""
    return bake_skin(StandSkin(subject), subject)


def bake_skin(skin, subject):
    reference = load_motion()
    reference = {name: frames for name, frames in reference.items()}
    frames = {'idle': skin.idle()}
    meta = {}
    for name, (rigs, timing, offsets, leans, active, side) in spec(subject, reference).items():
        leading = ('far', 'near') if name == 'rush' else [side if i == active else None for i in range(len(rigs))]
        if name == 'heavy' and subject != 'the-world':
            leading = (None, 'near', 'near')
        rendered = [motion_frame(skin, rig, offsets[i], leans[i], leading[i], name == 'heavy' and subject != 'the-world')
                    for i, rig in enumerate(rigs)]
        frames[name] = [image for image, _ in rendered]
        meta[name] = {'durationsMs': [round(v, 1) for v in timing]}
        if active is not None:
            meta[name].update(impactFrame=active, hand=side,
                              impactPoint=[round(v) for v in rendered[active][1][side]])
    for name, items in extra_poses(subject, reference).items():
        frames[name] = [motion_frame(skin, rig, dx, lean, None, False, ankles)[0] for rig, dx, lean, ankles in items]
    frames['fist'] = [fist_cell(skin.config['fist'])]
    return frames, meta


def fist_cell(colors):
    """旧图集的 fist 行：单个朝右的拳头，锚点在拳头中心，特效用它堆连打拳影。"""
    image = Image.new('RGBA', CELL)
    hand = fist_pixels(colors, 0)
    image.alpha_composite(hand, (PIVOT[0] - 4, PIVOT[1] - 4))
    return image
