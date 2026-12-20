"""在已确认的第三部 Q 版身体上绑定手臂，生成战斗和过场帧。"""

import base64
import hashlib
import io
import json
import math
from pathlib import Path
import sys
import copy

from PIL import Image, ImageDraw


ROOT = Path(__file__).resolve().parents[2]
SIZE = (80, 64)
PIVOT = (38, 59)
COLS = 8

# 每套姿态依次给本体重心、近手和远手相对对应肩的偏移。
# 近手末端的握姿跟随前臂旋转，远手从身体后面贴入。
READY = (-1, 2, (3, 11), (5, 8))
POINT = (3, 0, (15, 0), (4, 12))
HALT = (0, 1, (5, -6), (6, 9))
BRACE = (2, 2, (7, 6), (9, 8))
RECOIL = (-3, 2, (-4, 11), (8, 3))
POSES = {
    'pose': [(0, 0, (8, 5), (-3, 9)), (0, -1, (8, 6), (-3, 9))],
    'command': [READY, POINT, (2, 1, (12, 2), (4, 12)), BRACE],
    'cross': [(-2, 2, (3, 8), (7, 4)), (0, 2, (7, 4), (9, 5)),
              (4, 2, (13, 3), (6, 8)), BRACE],
    'rise': [(0, 4, (5, 13), (6, 11)), (2, 1, (9, 1), (5, 7)), (3, 0, (9, -7), (6, 9)), BRACE],
    'finish': [READY, (4, 3, (14, 3), (7, 8)), (3, 3, (12, 4), (7, 9)), BRACE],
    'rush': [(2, 3, (8, 5), (6, 7)), (3, 2, (13, 3), (5, 9)), (3, 3, (10, 5), (8, 7)), (2, 2, (12, 4), (6, 8))],
    'cast': [(-1, 2, (4, 7), (6, 4)), (2, 1, (10, -3), (8, 4)), (3, 2, (14, 3), (6, 4)), BRACE],
    'vine': [(-3, 1, (-6, 5), (5, 8)), (1, 1, (7, -4), (8, 7)), (3, 2, (15, 2), (5, 10)), BRACE],
    'vine_hold': [(1, 2, (12, 4), (7, 6)), (3, 2, (15, 1), (6, 10)), (1, 3, (12, 6), (7, 7)), (3, 2, (14, 3), (7, 9))],
    'lunge': [(-2, 2, (5, 6), (4, 8)), (2, 2, (11, 5), (5, 11)), (5, 3, (15, 2), (5, 10)), BRACE],
    'punch': [(-2, 2, (-1, 5), (7, 5)), (2, 1, (10, 3), (9, 5)), (4, 2, (16, 1), (5, 8)), BRACE],
    'guard': [(0, 1, (9, 0), (5, 0)), (-1, 3, (8, -2), (5, 4))],
    'hurt': [RECOIL, (-2, 3, (-3, 11), (8, 7)), (0, 2, (2, 13), (6, 11))],
    'throw': [(-2, 1, (-6, -2), (5, 13)), (1, 0, (3, -8), (5, 10)), (4, 3, (15, 0), (6, 11)), BRACE],
    'point': [READY, POINT, POINT],
    'cover': [(0, 1, (7, -6), (5, 5)), (-1, 3, (8, -8), (6, 4))],
    'wave': [(0, 0, (7, -5), (4, 11)), (0, -1, (4, -9), (4, 11)), (0, 0, (9, -7), (4, 11))],
    'kick': [READY, (-1, 1, (6, 5), (4, 8)), (-3, 0, (4, 6), (4, 9)), BRACE],
    'down': [RECOIL, RECOIL],
    'seated': [(0, 1, (4, 10), (6, 10)), (1, 1, (7, 9), (6, 10))],
    'kneel': [(0, 4, (4, 11), (6, 11)), (1, 6, (5, 12), (8, 9))],
    'rise_ground': [(0, 5, (6, 13), (7, 9)), (0, 3, (7, 11), (7, 9)), READY],
    'cherry': [(0, 1, (6, 5), (6, 11)), (0, -1, (9, -7), (6, 11)), (0, 0, (8, -6), (6, 11))],
    'camera': [READY, (0, 0, (9, -6), (3, -4)), (0, -1, (9, -6), (3, -4))],
    'shoot': [HALT, POINT, (2, -1, (14, -2), (4, 12)), BRACE],
    'slash': [(-2, 1, (-4, -5), (6, 7)), (0, 1, (4, -8), (5, 10)), (3, 3, (15, 4), (6, 10)), BRACE],
    'axe': [(-2, 1, (-3, -5), (5, 7)), (0, 1, (6, -8), (5, 3)), (3, 4, (15, 6), (8, 7)), BRACE],
    'grab': [READY, (2, 0, (12, 0), (5, 4)), (4, 3, (14, 4), (8, 5)), BRACE],
    'book': [(-1, 1, (6, 6), (6, 8)), (0, -1, (8, 2), (7, 5)), (0, 0, (8, 3), (7, 6))],
}

# 近肩、肘、腕是在确认帧上标注的关节点。通用绑法再按每人的实际像素边界校正。
ARMS = {
    'jotaro': ((32, 29), (30, 35), (30, 40)),
    'joseph': ((31, 29), (29, 35), (30, 40)),
    'avdol': ((32, 29), (30, 35), (33, 40)),
    'kakyoin': ((33, 28), (31, 34), (31, 41)),
    'polnareff': ((33, 27), (30, 34), (31, 40)),
    'dio': ((32, 29), (30, 36), (31, 42)),
    'holhorse': ((31, 29), (29, 36), (29, 42)),
    'chaka': ((32, 28), (31, 35), (32, 41)),
    'alessi': ((31, 28), (30, 36), (31, 42)),
}


def translate(image, x, y):
    output = Image.new('RGBA', SIZE)
    output.paste(image, (x, y))
    return output


def region(image, points):
    mask = Image.new('L', SIZE)
    ImageDraw.Draw(mask).polygon(points, fill=255)
    patch = Image.new('RGBA', SIZE)
    patch.paste(image, mask=mask)
    return patch


def segment(image, start, end, start_width, end_width, padding=1):
    dx, dy = end[0] - start[0], end[1] - start[1]
    length = math.hypot(dx, dy)
    dx, dy = dx / length, dy / length
    return region(image, [(x + across * dy + along * dx, y - across * dx + along * dy)
                          for (x, y), across, along in [
                              (start, -start_width, -padding), (start, start_width, -padding),
                              (end, end_width, padding), (end, -end_width, padding),
                          ]])


def place(patch, source, target, angle):
    cosine, sine = math.cos(angle), math.sin(angle)
    x, y = target
    return patch.transform(SIZE, Image.Transform.AFFINE,
                           (cosine, sine, source[0] - cosine * x - sine * y,
                            -sine, cosine, source[1] + sine * x - cosine * y),
                           Image.Resampling.NEAREST)


def direction(a, b):
    return math.atan2(b[1] - a[1], b[0] - a[0])


def hinge(shoulder, target, joints):
    upper, fore = (math.dist(a, b) for a, b in zip(joints, joints[1:]))
    angle = direction(shoulder, target)
    reach = max(abs(upper - fore) + 1, min(upper + fore - .2, math.dist(shoulder, target)))
    along = (reach * reach + upper * upper - fore * fore) / (2 * reach)
    first = angle + math.acos(max(-1, min(1, along / upper)))
    elbow = (shoulder[0] + math.cos(first) * upper, shoulder[1] + math.sin(first) * upper)
    wrist = (shoulder[0] + math.cos(angle) * reach, shoulder[1] + math.sin(angle) * reach)
    return elbow, wrist


class Body:
    def __init__(self, image, spec, actor, rig=None):
        self.image = image
        self.actor = actor
        self.height = spec['heightPx']
        self.low = actor in ('iggy', 'mannish')
        self.q_body = None
        self.movement = spec['actions']
        self.sheet = Image.open(io.BytesIO(base64.b64decode(spec['image'].split(',', 1)[1]))).convert('RGBA')
        self.scale = self.height / 52
        q = self.scale
        left, top, right, bottom = image.getbbox()
        if self.low:
            return
        candidate = ((max(left + 3, 32), 29), (max(left + 2, 30), 35), (max(left + 3, 31), 41))
        self.near = ARMS.get(actor, tuple((x, round(58 - (58 - y) * q)) for x, y in candidate))
        self.far = tuple((min(right - 1, x + round(d * q)), y) for (x, y), d in zip(self.near, (10, 14, 15)))
        if rig:
            self.near = tuple(map(tuple, rig['near']))
            self.far = tuple(map(tuple, rig['far']))
        upper_y = round(58 - 33 * q)
        self.head = region(image, [(0, 0), (79, 0), (79, upper_y), (0, upper_y)])
        self.near_parts = self.parts(self.near, 1)
        self.far_parts = self.parts(self.far, .7)
        self.core = image.copy()
        bx, by = self.near[0]
        fore = self.near[2]
        # 只清掉两侧原来的袖口和握拳，留下背后的外套与肩线。
        mask = Image.new('L', SIZE)
        draw = ImageDraw.Draw(mask)
        draw.polygon([(bx - 5, by + 2), (bx + 1, by + 4), (bx + 2, fore[1] - 2),
                      (fore[0] + 3, fore[1] + 4), (fore[0] - 5, fore[1] + 4)], fill=255)
        fx, fy = self.far[2]
        draw.polygon([(right, fy - 9 * q), (fx + 1, fy - 5 * q), (fx - 1, fy - 1),
                      (fx - 1, fy + 4 * q), (right, fy + 4 * q)], fill=255)
        self.core.paste((0, 0, 0, 0), mask=mask)
        self.bottom = round(58 - 18 * q)
        if rig:
            self.bottom = rig['split']
        self.upper = self.core.crop((0, 0, 80, self.bottom + 1))
        self.lower_y = self.bottom - 2
        self.lower = self.core.crop((0, self.lower_y, 80, 64))
        self.front_leg = region(self.core, [(34, self.bottom), (47, self.bottom),
                                        (54, 58), (40, 58), (35, self.bottom + 6)])
        self.back_leg = region(self.core, [(0, self.bottom), (39, self.bottom),
                                       (38, 58), (0, 58)])
        if rig:
            # 新原画沿用第四部已验收的关节切片，避免旧的宽袖蒙版切入新脸和长发。
            sys.path.insert(0, str(ROOT / '第四部/tools/art2'))
            import build_body_action_remaster as q4
            bound = copy.deepcopy(rig)
            bound['poses'] = {}
            for name, entries in POSES.items():
                bound['poses'][name] = [((round(x * q), round(y * q)),
                    (self.near[0][0] + round(near[0] * q), self.near[0][1] + round(near[1] * q)),
                    (self.far[0][0] + round(far[0] * q), self.far[0][1] + round(far[1] * q)))
                    for x, y, near, far in entries]
            # 共享坐姿的髋点在第 55 行；按本人的腰线下移上身及两臂，避免躯干和腿片断开。
            drop = rig.get('seated_drop', 0)
            bound['poses']['sit'] = [((x, y + drop), (nx, ny + drop), (fx, fy + drop))
                for (x, y), (nx, ny), (fx, fy) in bound['poses']['seated']]
            bound['pose_modes'] = {'down': 'down'}
            self.q_body = q4.Body(spec, bound, image)

    def parts(self, joints, factor):
        shoulder, elbow, wrist = joints
        width = max(2, 3.9 * self.scale * factor)
        return (segment(self.image, shoulder, elbow, width, width * .9),
                segment(self.image, elbow, wrist, width, width * .76),
                segment(self.image, wrist, (wrist[0], wrist[1] + 3 * self.scale), width, width, 1))

    def draw_arm(self, output, joints, pieces, shift, offset):
        shoulder, elbow, wrist = joints
        start = (shoulder[0] + shift[0], shoulder[1] + shift[1])
        target = (start[0] + offset[0] * self.scale, start[1] + offset[1] * self.scale)
        e, w = hinge(start, target, joints)
        turn = direction(e, w) - direction(elbow, wrist)
        output.alpha_composite(place(pieces[0], shoulder, start, direction(start, e) - direction(shoulder, elbow)))
        output.alpha_composite(place(pieces[1], elbow, e, turn))
        output.alpha_composite(place(pieces[2], wrist, w, turn))
        return w

    def move_cel(self, pose, frame):
        clip = self.movement[pose]
        index = clip[frame % len(clip)]['index']
        x, y = index % COLS * SIZE[0], index // COLS * SIZE[1]
        return self.sheet.crop((x, y, x + SIZE[0], y + SIZE[1]))

    def ground_pose(self, output, name, frame):
        if name == 'down':
            rotated = output.rotate(87 - 9 * frame, Image.Resampling.NEAREST, center=(38, 36))
            box = rotated.getbbox()
            return translate(rotated, 38 - (box[0] + box[2]) // 2, 59 - box[3])
        if name in ('seated', 'kneel', 'rise_ground'):
            height = round((8 if name == 'seated' else (8 - frame * 3) if name == 'rise_ground' else 10) * self.scale)
            cut = self.bottom - 3
            output = translate(output, 0, height)
            fold = self.image.crop((0, cut, 80, 59)).resize((80, 59 - cut - height), Image.Resampling.NEAREST)
            output.paste((0, 0, 0, 0), (0, cut + height, 80, 64))
            output.alpha_composite(fold, (1, cut + height))
        return output

    @staticmethod
    def prop(output, hand, name, frame):
        draw = ImageDraw.Draw(output)
        x, y = map(round, hand)
        ink, metal, light = '#211c2a', '#8a8791', '#e4dacf'
        if name == 'shoot':
            draw.polygon([(x - 2, y + 1), (x, y - 4), (x + 10, y - 4), (x + 11, y - 1),
                          (x + 3, y), (x + 1, y + 4), (x - 2, y + 4)], fill=ink)
            draw.line((x + 1, y - 3, x + 9, y - 3), fill=metal)
        elif name in ('axe', 'slash'):
            dx, dy = [(-4, -13), (3, -13), (13, 6), (9, -3)][frame]
            draw.line((x - 2, y + 2, x + dx, y + dy), fill=ink, width=4 if name == 'axe' else 3)
            draw.line((x + 1, y - 1, x + dx, y + dy), fill=metal, width=2)
            if name == 'axe':
                draw.polygon([(x + dx - 4, y + dy - 5), (x + dx + 4, y + dy - 2),
                              (x + dx + 5, y + dy + 4), (x + dx, y + dy + 5),
                              (x + dx - 4, y + dy + 1)], fill=metal, outline=ink)
            else:
                draw.line((x + 3, y, x + dx, y + dy), fill=light)
                draw.line((x - 2, y - 3, x + 2, y + 3), fill='#ad7a4d', width=2)
        elif name in ('book', 'camera', 'cherry') and (name == 'book' or frame > 0):
            if name == 'cherry':
                draw.line((x + 1, y - 4, x + 3, y - 7), fill='#54734a')
                draw.rectangle((x, y - 5, x + 3, y - 2), fill='#b8443f', outline='#51232f')
            else:
                color = '#8c3139' if name == 'book' else metal
                draw.rectangle((x - 1, y - 6, x + 8, y + 1), fill=color, outline=ink)
                draw.rectangle((x + 3, y - 5, x + 7, y - 2), fill=light, outline=metal if name == 'camera' else light)

    def pose(self, name, frame, values):
        x, y, near, far = values
        if self.q_body is not None:
            action = 'sit' if name == 'seated' else 'kneel' if name == 'rise_ground' and frame < 2 else 'pose' if name == 'rise_ground' else name
            index = frame if name != 'rise_ground' or frame < 2 else 0
            output = self.q_body.pose(action, index)
            if name in ('shoot', 'axe', 'slash', 'book', 'camera', 'cherry'):
                hand = (self.near[0][0] + (near[0] + x) * self.scale,
                        self.near[0][1] + (near[1] + y) * self.scale)
                self.prop(output, hand, name, frame)
            return output
        if self.low:
            if name == 'down':
                return self.ground_pose(self.image, name, frame)
            if name in ('seated', 'pose'):
                return self.move_cel('idle', frame)
            if self.actor == 'iggy' and name == 'punch':
                # 咬击只伸头和开合下颌；四爪保留确认稿脚点，不能用走路平移冒充出招。
                output = self.image.copy()
                head = region(self.image, [(37, 34), (52, 34), (52, 50), (40, 50), (37, 45)])
                output.paste((0, 0, 0, 0), mask=head.getchannel('A'))
                head = translate(head, (0, 1, 3, 1)[frame], 0)
                if frame in (1, 2):
                    draw = ImageDraw.Draw(head)
                    dx = (0, 1, 3, 1)[frame]
                    draw.line((45 + dx, 48, 49 + dx, 48), fill=self.image.getpixel((37, 35)))
                    draw.point((47 + dx, 48), fill=self.image.getpixel((46, 43)))
                    if frame == 1:
                        draw.line((45 + dx, 49, 48 + dx, 50), fill=self.image.getpixel((44, 47)))
                output.alpha_composite(head)
                return output
            dx = (-2, 0, 4, 2)[frame]
            if name == 'hurt':
                dx = -abs(dx)
            return translate(self.move_cel('dodge' if name == 'guard' else 'walk', frame * 2), dx, 0)
        shift = (round(x * self.scale), round(y * self.scale))
        output = Image.new('RGBA', SIZE)
        self.draw_arm(output, self.far, self.far_parts, shift, far)
        if name == 'kick' and frame in (1, 2):
            hip = (40, self.bottom + 2)
            output.alpha_composite(self.back_leg)
            output.alpha_composite(place(self.front_leg, hip, (hip[0] + 1, hip[1]), -.8 if frame == 1 else -1.2))
        else:
            output.alpha_composite(self.lower, (0, self.lower_y))
        output.alpha_composite(self.upper, shift)
        hand = self.draw_arm(output, self.near, self.near_parts, shift, near)
        output.alpha_composite(self.head, shift)
        self.prop(output, hand, name, frame)
        return self.ground_pose(output, name, frame)


def load_actors():
    text = (ROOT / 'data/body-remaster.js').read_text(encoding='utf-8')
    return json.loads(text.split('=', 1)[1].strip().removesuffix(';'))['actors']


def indexed(image):
    # 直接写索引色，不做第二次量化，角色自己的颜色不会在不同动作间漂移。
    clear = (0, 0, 0, 0)
    colors = {clear: 0}
    pixels = bytearray()
    for rgba in image.getdata():
        assert rgba[3] in (0, 255)
        pixels.append(colors.setdefault(rgba if rgba[3] else clear, len(colors)))
    result = Image.frombytes('P', image.size, bytes(pixels))
    result.putpalette([value for r, g, b, _ in colors for value in (r, g, b)])
    return result


LEGACY_VARIANT_RIGS = {
    'fake_jotaro': {
        'near': ((31, 32), (31, 38), (30, 44)),
        'far': ((43, 33), (44, 39), (45, 44)),
        'fore': ((40, 48), (41, 53), (41, 57)),
        'rear': ((33, 48), (32, 53), (32, 57)),
        'near_mask': ((27, 30), (33, 30), (34, 46), (27, 46)),
        'far_mask': ((43, 35), (48, 35), (48, 46), (43, 46)),
        'fore_mask': ((38, 48), (46, 48), (47, 59), (38, 59)),
        'rear_mask': ((28, 48), (37, 48), (37, 59), (28, 59)),
        'split': 48,
        'jacket': (152, 198, 197),
        'seam': ((33, 30), (35, 30), (35, 46), (33, 46)),
        'face': {'brow': (40, 22), 'lip': (42, 27)},
        'head_box': (26, 5, 51, 30),
        'auto': True,
    },
    'polnareff_possessed': {
        'near': ((32, 32), (31, 39), (31, 44)),
        'far': ((44, 33), (45, 39), (46, 44)),
        'fore': ((41, 48), (41, 53), (42, 57)),
        'rear': ((34, 48), (34, 53), (33, 57)),
        'near_mask': ((28, 30), (35, 30), (35, 47), (28, 47)),
        'far_mask': ((43, 35), (49, 35), (49, 46), (43, 46)),
        'fore_mask': ((38, 48), (46, 48), (48, 59), (38, 59)),
        'rear_mask': ((29, 48), (37, 48), (37, 59), (29, 59)),
        'split': 48,
        'jacket': (27, 22, 24),
        'seam': ((34, 30), (36, 30), (36, 47), (34, 47)),
        'face': {'brow': (38, 22), 'lip': (40, 27)},
        'head_box': (28, 5, 48, 30),
        'auto': True,
    },
}


# 该批使用交付包校准帧自身的色板，不强塞旧版描边色，按源文件摘要防止串图。
REDESIGN = frozenset("""
    alessi cameo chaka devo dio fake_tennille holhorse holly jgeil kennyg khan
    mariah midler_back ndoul nena nukesaku polnareff_possessed rubbersoul steelydan telence vanilla
""".split())


def load_p3_overrides(q4):
    folder = ROOT / 'tools/art/q_chars'

    class OriginalFolders:
        # 其余角色仍交回原加载器，第四部的合同与文件完全不变。
        def exists(self):
            return folder.exists()

        def iterdir(self):
            return (path for path in folder.iterdir() if path.name not in REDESIGN)

    result = q4.load_overrides(OriginalFolders())
    records = json.loads(folder.with_name('q34_sources.json').read_text('utf-8'))
    hashes = {entry['target']: entry['sha256'] for entry in records if entry['part'] == 3}
    for actor in sorted(REDESIGN):
        path = folder / actor
        file = path / 'source.png'
        raw = file.read_bytes()
        if hashlib.sha256(raw).hexdigest() != hashes[file.relative_to(ROOT).as_posix()]:
            raise ValueError(f'{actor} 与第三部交付源帧不符')
        image = Image.open(io.BytesIO(raw)).convert('RGBA')
        box = image.getbbox()
        rig = json.loads((path / 'rig.json').read_text('utf-8'))
        if (image.size != SIZE or not box or box[3] != PIVOT[1] or
                box[3] - box[1] not in rig.get('native_heights', (52, 53, 54)) or
                len({p for p in image.getdata() if p[3]}) > 18 or
                not set(image.getchannel('A').getdata()) <= {0, 255}):
            raise ValueError(f'{actor} 格子、脚点、身高、色板或透明度不符')
        for part in ('near', 'far', 'fore', 'rear'):
            if len(rig[part]) != 3 or len(rig[part + '_mask']) < 3:
                raise ValueError(f'{actor} 的 {part} 缺关节或蒙版')
        for key in ('near', 'far', 'fore', 'rear', 'near_mask', 'far_mask', 'fore_mask', 'rear_mask', 'seam'):
            rig[key] = [tuple(point) for point in rig[key]]
            if any(not (0 <= x < SIZE[0] and 0 <= y < SIZE[1]) for x, y in rig[key]):
                raise ValueError(f'{actor} 的 {key} 坐标越界')
        result[actor] = rig, image
    return result


def compile_poses(selected=None):
    sys.path.insert(0, str(ROOT / '第四部/tools/art2'))
    import build_body_action_remaster as q4
    overrides = load_p3_overrides(q4)
    # 所有人共用帧号，运行时只要读角色的 PNG 和动作映射。
    index = 0
    poses = {}
    for name, frames in POSES.items():
        poses[name] = list(range(index, index + len(frames)))
        index += len(frames)
    images = {}
    if selected is not None:
        current = q4.read_js(ROOT / 'data/body-combat-poses.js')
        if poses != current['poses'] or not selected <= current['images'].keys():
            raise ValueError('局部烘焙不能改变动作表或角色集合')
        images = current['images']
    for actor, spec in load_actors().items():
        if selected is not None and actor not in selected:
            continue
        raw = base64.b64decode(spec['image'].split(',', 1)[1])
        source = Image.open(io.BytesIO(raw)).convert('RGBA').crop((0, 0, *SIZE))
        rig = overrides[actor][0] if actor in overrides else LEGACY_VARIANT_RIGS.get(actor)
        cell = Body(source, spec, actor, rig)
        atlas = Image.new('RGBA', (COLS * SIZE[0], math.ceil(index / COLS) * SIZE[1]))
        for name, indices in poses.items():
            for frame, slot in enumerate(indices):
                sprite = cell.pose(name, frame, POSES[name][frame])
                assert sprite.getbbox() is not None, (actor, name, frame)
                x, y = slot % COLS * SIZE[0], slot // COLS * SIZE[1]
                atlas.paste(sprite, (x, y))
        buffer = io.BytesIO()
        indexed(atlas).save(buffer, format='PNG', optimize=True, transparency=0)
        images[actor] = 'data:image/png;base64,' + base64.b64encode(buffer.getvalue()).decode('ascii')
    data = {'poses': poses, 'images': images}
    (ROOT / 'data/body-combat-poses.js').write_text(
        '// 由 tools/art/build_p3_body_poses.py 从已确认的 Q 版身体生成。\n'
        'window.JOJO_BODY_COMBAT = ' + json.dumps(data, separators=(',', ':')) + ';\n', encoding='utf-8', newline='\n')


if __name__ == '__main__':
    compile_poses()
