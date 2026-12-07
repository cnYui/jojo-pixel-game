"""将第四部已确认侧向像素帧拆成关节贴图，导出身体动作和同源头像。"""

import argparse
import base64
import io
import json
import math
import hashlib
from pathlib import Path

from PIL import Image, ImageDraw
import accepted_p4


ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / '游戏/data'
SIZE = (80, 64)
PIVOT = (38, 59)
NEAREST = Image.Resampling.NEAREST
Q_CHARS = Path(__file__).with_name('q_chars')

# 保留第四部旧图的深蓝发、蓝紫皮肤、红腰布与黄色甲，避免切入时变成第三部配色。
STARPLAT_PALETTE = {
    (25, 21, 38): (17, 21, 24), (43, 34, 57): (26, 27, 47),
    (57, 49, 69): (41, 45, 83), (71, 48, 81): (31, 35, 80),
    (88, 66, 116): (68, 67, 130), (98, 100, 64): (111, 78, 32),
    (110, 112, 135): (120, 127, 176), (116, 55, 91): (94, 35, 51),
    (126, 52, 82): (125, 43, 53), (132, 95, 166): (108, 104, 191),
    (154, 123, 70): (182, 131, 54), (171, 88, 124): (58, 58, 114),
    (179, 132, 197): (146, 141, 217), (189, 157, 85): (225, 175, 59),
    (206, 81, 107): (214, 65, 68), (221, 172, 226): (185, 179, 238),
    (226, 196, 125): (248, 211, 104), (247, 231, 190): (255, 237, 179),
}

# 多边形边界是逐点对照确认帧标注的，避免把金色领口误切进袖子。
RIGS = {
    'josuke': {
        'near': ((33, 28), (31, 34), (31, 39)),
        'far': ((41, 28), (43, 34), (45, 39)),
        'fore': ((39, 44), (41, 50), (42, 55)),
        'rear': ((35, 44), (33, 50), (31, 55)),
        'near_mask': [(31, 26), (35, 27), (35, 35), (34, 45), (26, 45), (25, 33)],
        'far_mask': [(43, 34), (50, 33), (50, 45), (44, 44)],
        'fore_mask': [(39, 44), (46, 43), (50, 59), (38, 59), (38, 52)],
        'rear_mask': [(27, 44), (40, 43), (38, 51), (36, 59), (24, 59)],
        'split': 43, 'jacket': (19, 21, 18),
        'seam': [(34, 28), (38, 30), (39, 41), (43, 44), (33, 45), (32, 36)],
        'face': {'lip': (42, 17), 'brow': (41, 12)}, 'head_box': (23, 4, 55, 36),
    },
    'jotaro4': {
        'near': ((33, 24), (30, 30), (30, 37)),
        'far': ((40, 24), (42, 30), (43, 37)),
        'fore': ((39, 43), (39, 49), (39, 55)),
        'rear': ((33, 43), (31, 49), (30, 55)),
        'near_mask': [(31, 22), (36, 24), (34, 28), (33, 34), (35, 41), (28, 41), (27, 33), (28, 27)],
        'far_mask': [(42, 31), (47, 33), (47, 42), (43, 42)],
        'fore_mask': [(37, 42), (42, 42), (45, 58), (35, 59), (35, 48)],
        'rear_mask': [(28, 42), (36, 42), (36, 48), (32, 55), (35, 59), (24, 59), (24, 49)],
        'split': 42, 'jacket': (213, 216, 226),
        'seam': [(34, 25), (38, 24), (36, 32), (37, 40), (35, 44), (32, 44), (32, 35)],
        'face': {'lip': (41, 15), 'brow': (41, 12)}, 'head_box': (23, 4, 55, 36),
    },
    'okuyasu': {
        'near': ((32, 28), (30, 35), (31, 41)),
        'far': ((41, 28), (43, 35), (46, 41)),
        'fore': ((40, 44), (40, 50), (42, 55)),
        'rear': ((35, 44), (33, 50), (31, 55)),
        'near_mask': [(30, 25), (35, 26), (35, 33), (36, 45), (28, 45), (26, 35)],
        'far_mask': [(45, 33), (50, 34), (50, 45), (45, 44)],
        'fore_mask': [(38, 43), (45, 43), (51, 59), (38, 59)],
        'rear_mask': [(26, 43), (38, 43), (37, 52), (37, 59), (26, 59)],
        'split': 43, 'jacket': (24, 42, 58),
        'seam': [(34, 27), (39, 29), (40, 42), (44, 45), (32, 45), (32, 36)],
        'face': {'lip': (41, 18), 'brow': (42, 13)}, 'head_box': (24, 4, 56, 36),
        'variants': ('ph11_okuyasu', 'ph7_okuyasu', 'fin_okuyasu'),
    },
    'koichi': {
        'near': ((33, 32), (30, 37), (31, 43)),
        'far': ((41, 32), (43, 37), (45, 43)),
        'fore': ((39, 46), (39, 50), (43, 55)),
        'rear': ((34, 46), (33, 50), (31, 55)),
        'near_mask': [(30, 31), (35, 33), (33, 39), (35, 47), (28, 47), (27, 39)],
        'far_mask': [(44, 36), (49, 37), (49, 46), (43, 46)],
        'fore_mask': [(38, 46), (43, 45), (51, 59), (37, 59)],
        'rear_mask': [(28, 46), (39, 46), (36, 52), (35, 59), (25, 59)],
        'split': 45, 'jacket': (24, 39, 31),
        'seam': [(33, 32), (37, 34), (39, 46), (42, 47), (32, 47), (31, 40)],
        'face': {'lip': (41, 24), 'brow': (41, 19)}, 'head_box': (23, 9, 55, 41),
        'short': True,
    },
    'rohan': {
        'near': ((33, 26), (31, 33), (32, 40)), 'far': ((39, 26), (42, 33), (45, 40)),
        'fore': ((39, 42), (40, 49), (42, 55)), 'rear': ((34, 42), (32, 49), (31, 55)),
        'near_mask': [(31, 24), (35, 26), (34, 35), (37, 42), (34, 46), (29, 45), (27, 37), (28, 30)],
        'far_mask': [(44, 35), (48, 38), (48, 44), (44, 44)],
        'fore_mask': [(37, 41), (44, 41), (49, 58), (38, 58), (38, 49)],
        'rear_mask': [(30, 42), (38, 42), (36, 51), (37, 58), (27, 58), (27, 49)],
        'split': 42, 'jacket': (117, 71, 128),
        'seam': [(33, 36), (35, 33), (38, 35), (40, 41), (33, 43)],
        'face': {'lip': (42, 18), 'brow': (41, 15)}, 'head_box': (21, 4, 53, 36),
        'variants': ('ph8_rohan', 'ph11_rohan', 'fin_rohan'),
    },
    'keicho': {
        'near': ((32, 23), (31, 30), (32, 36)), 'far': ((39, 23), (41, 30), (43, 36)),
        'fore': ((38, 41), (39, 48), (40, 55)), 'rear': ((33, 41), (32, 48), (33, 55)),
        'near_mask': [(30, 21), (34, 21), (34, 29), (34, 33), (35, 38), (34, 40), (29, 39), (28, 32), (28, 28)],
        'far_mask': [(42, 34), (45, 34), (45, 39), (42, 39)],
        'fore_mask': [(36, 40), (42, 40), (45, 58), (36, 58)],
        'rear_mask': [(29, 40), (36, 40), (35, 51), (38, 58), (29, 58)],
        'split': 40, 'jacket': (36, 42, 36),
        'seam': [(33, 26), (35, 26), (35, 31), (34, 38), (32, 38)],
        'face': {'lip': (41, 15), 'brow': (40, 12)}, 'head_box': (22, 3, 54, 35),
        'aim_y': -4, 'variants': ('fin_keicho',),
    },
    'kira': {
        'near': ((33, 26), (31, 32), (33, 38)), 'far': ((39, 26), (41, 32), (44, 38)),
        'fore': ((37, 42), (37, 48), (40, 55)), 'rear': ((33, 42), (32, 48), (33, 55)),
        'near_mask': [(31, 24), (34, 25), (34, 30), (34, 35), (37, 39), (35, 42), (29, 41), (28, 33), (29, 28)],
        'far_mask': [(43, 35), (46, 35), (47, 41), (42, 42)],
        'fore_mask': [(36, 41), (40, 41), (46, 58), (36, 58), (35, 49)],
        'rear_mask': [(29, 41), (36, 41), (36, 48), (34, 51), (37, 58), (28, 58)],
        'split': 41, 'jacket': (97, 75, 139), 'seam': [(33, 29), (35, 29), (37, 41), (33, 42)],
        'face': {'lip': (43, 18), 'brow': (43, 14)}, 'head_box': (22, 4, 54, 36),
        'variants': ('ph7_kira',),
    },
    'kawajiri': {
        'near': ((32, 24), (30, 32), (32, 37)), 'far': ((39, 24), (42, 32), (44, 37)),
        'fore': ((38, 42), (38, 49), (41, 55)), 'rear': ((33, 42), (32, 49), (31, 55)),
        'near_mask': [(30, 22), (34, 23), (34, 29), (33, 35), (36, 36), (36, 40), (31, 42), (28, 38), (27, 32), (28, 27)],
        'far_mask': [(43, 35), (46, 35), (47, 40), (42, 41)],
        'fore_mask': [(36, 41), (41, 41), (46, 58), (36, 58), (35, 49)],
        'rear_mask': [(30, 41), (36, 41), (35, 50), (36, 58), (28, 58)],
        'split': 41, 'jacket': (181, 201, 209),
        'seam': [(33, 25), (35, 25), (35, 36), (37, 41), (33, 42), (32, 39)],
        'face': {'lip': (42, 18), 'brow': (42, 14)}, 'head_box': (22, 4, 54, 36),
        'aim_y': -2, 'variants': ('ph8_kosaku', 'ph11_kosaku', 'fin_kira'),
    },
}

# 每帧定义重心位移、近手与远手的腕点；非运动逻辑不依赖这些坐标。
POSES = {
    'point': [((0, 0), (43, 38), (54, 27)), ((1, 0), (42, 38), (56, 26))],
    'pose': [((0, 0), (39, 35), (45, 40)), ((0, -1), (41, 34), (46, 39))],
    'shock': [((-1, -1), (25, 26), (49, 24))],
    'hurt': [((-4, 2), (25, 33), (47, 28))],
    'guard': [((-1, 2), (41, 27), (43, 33))],
    'kick': [((-3, 0), (27, 33), (46, 31)), ((-4, 0), (25, 34), (43, 30))],
    'sit': [((0, 14), (38, 50), (47, 52)), ((0, 14), (39, 50), (48, 52))],
    'down': [((-4, 2), (24, 32), (44, 33))],
    'dizzy': [((-1, 0), (31, 24), (50, 31)), ((1, 0), (37, 26), (46, 23))],
    'sit_chair': [((1, 6), (38, 46), (48, 46)), ((1, 6), (39, 46), (48, 46))],
    'bow': [((2, 2), (34, 43), (46, 44))],
    'kneel': [((1, 7), (40, 46), (45, 47))],
    'write': [((0, 0), (41, 36), (44, 36)), ((0, 0), (43, 35), (44, 37)), ((1, 0), (43, 37), (45, 36))],
    'laugh': [((0, -1), (37, 35), (43, 37)), ((-1, 0), (39, 32), (44, 36))],
    'throw': [((-2, 0), (23, 24), (48, 29)), ((3, 0), (53, 25), (45, 36))],
    'punch': [((-2, 0), (33, 31), (48, 32)), ((4, 0), (54, 27), (44, 33))],
}
ROHAN_SHOCK = [POSES['shock'][0], ((1, 1), (26, 29), (46, 25))]


def read_js(path):
    return json.loads(path.read_text(encoding='utf-8-sig').split('=', 1)[1].strip().removesuffix(';'))


def load_overrides(directory=Q_CHARS):
    """角色目录是唯一扩展入口，缺输入时立即报错，避免悄悄退回旧图。"""
    def coordinates(value):
        # JSON 坐标读成列表，Pillow 的多边形与线段接口需要点元组。
        if isinstance(value, list):
            return tuple(coordinates(item) for item in value)
        if isinstance(value, dict):
            return {key: coordinates(item) for key, item in value.items()}
        return value

    result = {}
    for folder in sorted(directory.iterdir()) if directory.exists() else ():
        if not folder.is_dir() or folder.name.startswith(('.', '_')):
            continue
        source, config = folder / 'source.png', folder / 'rig.json'
        if not source.is_file() or not config.is_file():
            raise ValueError(f'{folder.name} 必须同时提供 source.png 和 rig.json')
        rig = {**RIGS.get(folder.name, {}), **coordinates(json.loads(config.read_text(encoding='utf-8-sig')))}
        if rig.get('preserve_legacy'):
            # 素材尚未达到 Q 版标准时，明确保留游戏原图，不把临时稿写入运行包。
            continue
        for name in ('near', 'far', 'fore', 'rear'):
            points = rig.get(name, [])
            polygon = rig.get(name + '_mask', [])
            if len(points) != 3 or len(polygon) < 3:
                raise ValueError(f'{folder.name}/{name} 缺少三关节或蒙版')
            for point in [*points, *polygon]:
                if len(point) != 2 or not (0 <= point[0] < 80 and 0 <= point[1] < 64):
                    raise ValueError(f'{folder.name}/{name} 的坐标超出 80×64')
        for key in ('split', 'seam', 'jacket', 'face', 'head_box'):
            if key not in rig:
                raise ValueError(f'{folder.name} 缺少 {key}')
        image = Image.open(source).convert('RGBA')
        colors = {p for p in image.getdata() if p[3]}
        box = image.getbbox()
        accepted = (accepted_p4.ACCEPTED / folder.name / 'body-action-remaster.fragment.json').is_file()
        if accepted and hashlib.sha256(source.read_bytes()).hexdigest() != rig.get('source_sha256'):
            raise ValueError(f'{folder.name} 的已验收源帧发生变化')
        if (image.size != SIZE or not box or box[3] != 59 or box[3] - box[1] not in rig.get('native_heights', (52, 53, 54))
                or len(colors) > 18 or not accepted and (17, 21, 18, 255) not in colors
                or not set(image.getchannel('A').getdata()) <= {0, 255}):
            raise ValueError(f'{folder.name} 不符合 Q 版格子、脚点、身高、色板或透明度合同')
        result[folder.name] = (rig, image)
    return result


def png_uri(image):
    stream = io.BytesIO()
    image.save(stream, format='PNG', optimize=True)
    return 'data:image/png;base64,' + base64.b64encode(stream.getvalue()).decode('ascii')


def decode_uri(uri):
    return Image.open(io.BytesIO(base64.b64decode(uri.split(',', 1)[1]))).convert('RGBA')


def offset(a, b):
    return a[0] + b[0], a[1] + b[1]


def masked(image, polygon):
    mask = Image.new('L', SIZE)
    ImageDraw.Draw(mask).polygon(polygon, fill=255)
    output = Image.new('RGBA', SIZE)
    output.paste(image, mask=mask)
    return output


def region(image, box):
    output = Image.new('RGBA', SIZE)
    output.paste(image.crop(box), box[:2])
    return output


def pixel_color(value):
    """把配置里的 #RRGGBB 转为 RGB；仅用于给已有像素换色。"""
    value = value.removeprefix('#')
    return tuple(int(value[index:index + 2], 16) for index in (0, 2, 4))


def apply_style(image, style):
    """从角色确认帧派生配色状态，不生成新的形状或像素。"""
    result = image.copy()
    if style.get('mode') == 'silhouette':
        color = pixel_color(style.get('color', '#111518'))
        result.putdata([(*color, pixel[3]) if pixel[3] else (0, 0, 0, 0)
                        for pixel in result.getdata()])
        return result
    mask = Image.new('L', image.size)
    ImageDraw.Draw(mask).polygon(style['mask'], fill=255)
    selected = mask.getdata()
    replacements = {pixel_color(source): pixel_color(target)
                    for source, target in style['replace'].items()}
    result.putdata([((*replacements.get(pixel[:3], pixel[:3]), pixel[3])
                     if covered and pixel[3] else pixel)
                    for pixel, covered in zip(image.getdata(), selected)])
    return result


def preserved_legacy_ids(directory=Q_CHARS):
    """读取明确要求继续使用原图的角色及其剧情副本编号。"""
    result = set()
    for folder in sorted(directory.iterdir()) if directory.exists() else ():
        config = folder / 'rig.json'
        if not folder.is_dir() or folder.name.startswith(('.', '_')) or not config.is_file():
            continue
        rig = json.loads(config.read_text(encoding='utf-8-sig'))
        if rig.get('preserve_legacy'):
            result.add(folder.name)
            result.update(rig.get('variants', ()))
    return result


def rotate_grounded(image, angle, center):
    """先留足旋转空间再落地，防止原格边界先裁掉头发、手脚。"""
    padded = Image.new('RGBA', (SIZE[0] * 3, SIZE[1] * 3))
    padded.alpha_composite(image, SIZE)
    rotated = padded.rotate(angle, NEAREST, center=offset(center, SIZE))
    box = rotated.getbbox()
    tile = rotated.crop(box)
    position = (PIVOT[0] - tile.width // 2, PIVOT[1] - tile.height)
    if position[0] <= 0 or position[0] + tile.width >= SIZE[0] or position[1] <= 0:
        raise ValueError(f'旋转后姿态无法完整放入动作格：{tile.size}')
    output = Image.new('RGBA', SIZE)
    output.alpha_composite(tile, position)
    return output


def transform(image, old, new, angle=0):
    cosine, sine = math.cos(angle), math.sin(angle)
    return image.transform(SIZE, Image.Transform.AFFINE,
                           (cosine, sine, old[0] - cosine * new[0] - sine * new[1],
                            -sine, cosine, old[1] + sine * new[0] - cosine * new[1]), NEAREST)


def bearing(a, b):
    return math.atan2(b[1] - a[1], b[0] - a[0])


def bend(start, target, upper, lower, bend_sign):
    angle = bearing(start, target)
    distance = max(abs(upper - lower) + .01, min(upper + lower - .01, math.dist(start, target)))
    elbow_angle = angle + bend_sign * math.acos(max(-1, min(1, (upper**2 + distance**2 - lower**2) / (2 * upper * distance))))
    return offset(start, (math.cos(elbow_angle) * upper, math.sin(elbow_angle) * upper)), offset(start, (math.cos(angle) * distance, math.sin(angle) * distance))


def despeckle(image, minimum=6):
    # 切片旋转后会甩出几个像素的碎屑，八邻域连通块太小的直接擦掉。
    pixels = image.load()
    todo = {(x, y) for x in range(image.width) for y in range(image.height) if pixels[x, y][3]}
    while todo:
        stack = [todo.pop()]
        blob = list(stack)
        while stack:
            x, y = stack.pop()
            for point in [(x + i, y + j) for i in (-1, 0, 1) for j in (-1, 0, 1)]:
                if point in todo:
                    todo.remove(point)
                    stack.append(point)
                    blob.append(point)
        if len(blob) < minimum:
            for point in blob:
                pixels[point] = (0, 0, 0, 0)
    return image


class Body:
    def __init__(self, specs, rig, source=None):
        self.rig = rig
        self.specs = specs
        self.q_source = source
        self.source_frames = {}
        for action, files in rig.get('source_frames', {}).items():
            frames = [Image.open(ROOT / file).convert('RGBA') for file in files]
            for image in frames:
                if image.size != SIZE or not image.getbbox() or image.getbbox()[3] != PIVOT[1]:
                    raise ValueError(f'{action} 的独立原画不符合格子和脚点合同')
                if not set(image.getchannel('A').getdata()) <= {0, 255}:
                    raise ValueError(f'{action} 的独立原画透明度不是二值')
            self.source_frames[action] = frames
        self.sheet = Image.open(io.BytesIO(base64.b64decode(specs['image'].split(',', 1)[1]))).convert('RGBA')
        self.idle = source.copy() if source is not None else self.clip('idle')[0]
        self.height = self.idle.getbbox()[3] - self.idle.getbbox()[1]
        self.palette = sorted({pixel for pixel in (self.idle if source is not None else self.sheet).getdata() if pixel[3] == 255})
        self.palette = sorted(set(self.palette) | {pixel for frames in self.source_frames.values()
            for image in frames for pixel in image.getdata() if pixel[3]})
        self.ink = min(self.palette, key=lambda rgb: sum(rgb[:3]))
        split = rig['split']
        self.torso = region(self.idle, (0, 0, 80, split + 3))
        self.legs = region(self.idle, (0, split, 80, 64))
        self.parts = {part: masked(self.idle, rig[f'{part}_mask']) for part in ('near', 'far', 'fore', 'rear')}
        if source is not None:
            # 长外套属于躯干；只拿蒙版内的裤腿做摆步，衣摆不会被当作小腿旋转。
            self.torso = self.idle.copy()
            self.legs = Image.new('RGBA', SIZE)
            for name in ('rear', 'fore'):
                self.torso.paste((0, 0, 0, 0), mask=self.parts[name].getchannel('A'))
                self.legs.alpha_composite(self.parts[name])
        # 只擦旧臂所在区域；袖子原先盖住的外套边用本角色原色补一条，避免关节转开露透明洞。
        for name in ('near', 'far'):
            self.torso.paste((0, 0, 0, 0), mask=self.parts[name].getchannel('A'))
            self.legs.paste((0, 0, 0, 0), mask=self.parts[name].getchannel('A'))
        outline = ImageDraw.Draw(self.torso)
        outline.polygon(rig['seam'],
                        fill=min(self.palette, key=lambda rgb: sum((a - b)**2 for a, b in zip(rgb, rig['jacket']))),
                        outline=self.ink)
        if rig.get('auto'):
            # 自动标定的手臂蒙版不贴合衣服：身体轮廓内部不挖洞，用衣服色补住，外缘的手臂才擦掉。
            arms = Image.new('L', SIZE)
            for name in ('near', 'far'):
                ImageDraw.Draw(arms).polygon(rig[f'{name}_mask'], fill=255)
            fill = min(self.palette, key=lambda rgb: sum((a - b)**2 for a, b in zip(rgb, rig['jacket'])))
            self.torso = self.idle.copy()
            for name in ('rear', 'fore'):
                self.torso.paste((0, 0, 0, 0), mask=self.parts[name].getchannel('A'))
            for y in range(rig['near'][0][1], split + 1):
                body = [x for x in range(80) if self.idle.getpixel((x, y))[3] and not arms.getpixel((x, y))]
                if not body:
                    continue
                for x in range(80):
                    if arms.getpixel((x, y)) and self.idle.getpixel((x, y))[3]:
                        inside = any(0 < x - other <= 4 for other in body) and any(0 < other - x <= 4 for other in body)
                        edge = x - 1 in body or x + 1 in body
                        self.torso.putpixel((x, y), fill if inside else self.ink if edge else (0, 0, 0, 0))
        # 腰带一圈按原位垫底，上身起伏时不会露出横缝。
        self.hips = region(self.idle, (0, split - 3, 80, split + 3))
        for name in ('near', 'far'):
            self.hips.paste((0, 0, 0, 0), mask=self.parts[name].getchannel('A'))
        self.accessories = {}
        for action, accessory in rig.get('accessories', {}).items():
            source_path = ROOT / accessory['source']
            source = Image.open(source_path).convert('RGBA')
            width, height = accessory['cell']
            frames = accessory.get('frames', [accessory.get('frame', 0)])
            images = []
            for frame_index in frames:
                image = source.crop((frame_index * width, accessory['row'] * height,
                                     (frame_index + 1) * width, (accessory['row'] + 1) * height))
                mask = Image.new('L', image.size)
                ImageDraw.Draw(mask).polygon(accessory['mask'], fill=255)
                item = Image.new('RGBA', image.size)
                item.paste(image, mask=mask)
                palette = self.palette
                item.putdata([min(palette, key=lambda color: sum((a - b) ** 2
                    for a, b in zip(pixel[:3], color[:3]))) if pixel[3] else pixel
                    for pixel in item.getdata()])
                images.append(item.crop(item.getbbox()) if item.getbbox() else item)
            self.accessories[action] = (images, accessory)

    def clip(self, action):
        if self.q_source is not None:
            count = len(self.specs['actions'][action])
            return [self.movement(action, i, count) for i in range(count)]
        frames = []
        for entry in self.specs['actions'][action]:
            index = entry['index']
            x, y = index % self.specs['columns'] * SIZE[0], index // self.specs['columns'] * SIZE[1]
            frames.append(self.sheet.crop((x, y, x + 80, y + 64)))
        return frames

    def movement(self, action, frame, count):
        if action == 'idle':
            # 保留已确认待机原帧，呼吸沿用它的像素，不重新绘制面部。
            return self.idle.copy()
        if self.rig.get('cycle'):
            # 车轮和车架保持完整，只有源帧中的腿片围绕膝点踩踏。
            output = self.idle.copy()
            config = self.rig['cycle']
            patch = masked(self.idle, config['mask'])
            output.paste((0, 0, 0, 0), mask=patch.getchannel('A'))
            angle = math.sin(2 * math.pi * frame / count) * .18
            output.alpha_composite(transform(patch, config['knee'], config['knee'], angle))
            return output
        if action == 'dodge':
            output = self.pose('guard', 0)
            if frame in (1, 2, 3):
                output = transform(output, (38, 42), (38, 42), -.13)
            box = output.getbbox()
            return transform(output, (38, box[3]), PIVOT)
        phase = 2 * math.pi * frame / count
        stride = math.sin(phase)
        output = Image.new('RGBA', SIZE)
        bob = (0, -int(abs(stride) > .6))
        if self.rig.get('auto'):
            output.alpha_composite(self.hips)
        for name, direction in (('rear', -1), ('fore', 1)):
            hip, _, foot = self.rig[name]
            ankle = (foot[0] + round(4 * stride * direction),
                     foot[1] - round(2 * max(0, stride * direction)))
            self.leg(output, name, offset(hip, bob), ankle, direction)
        if self.rig.get('auto'):
            # 走路只动腿，上身用完整原画，脸和手保持干净。
            upper = self.idle.copy()
            for name in ('rear', 'fore'):
                upper.paste((0, 0, 0, 0), mask=self.parts[name].getchannel('A'))
            output.alpha_composite(upper, bob)
            despeckle(output)
        else:
            self.arm(output, 'far', bob, offset(self.rig['far'][2], (-round(3 * stride), bob[1])))
            output.alpha_composite(self.torso, bob)
            self.arm(output, 'near', bob, offset(self.rig['near'][2], (round(3 * stride), bob[1])))
        box = output.getbbox()
        return transform(output, (38, box[3]), PIVOT)

    def movement_spec(self):
        # 保留原动作索引及每帧时间，运行时不需要新增角色分支。
        sheet = Image.new('RGBA', self.sheet.size)
        for action, entries in self.specs['actions'].items():
            for entry, image in zip(entries, self.clip(action)):
                validate(image, self.palette)
                index = entry['index']
                sheet.paste(image, (index % self.specs['columns'] * 80, index // self.specs['columns'] * 64))
        return {**self.specs, 'image': png_uri(sheet), 'heightPx': self.height}

    def leg(self, output, name, start, ankle, sign, boot_angle=0):
        hip, knee, foot = self.rig[name]
        upper, lower = bend(start, ankle, math.dist(hip, knee), math.dist(knee, foot), sign)
        source = self.parts[name]
        shoe = region(source, (0, foot[1] + 1, 80, 64))
        thigh = region(source, (0, hip[1] - 1, 80, knee[1] + 2))
        calf = region(source, (0, knee[1] - 1, 80, foot[1] + 2))
        output.alpha_composite(transform(thigh, hip, start, bearing(start, upper) - bearing(hip, knee)))
        output.alpha_composite(transform(calf, knee, upper, bearing(upper, lower) - bearing(knee, foot)))
        output.alpha_composite(transform(shoe, foot, lower, boot_angle))

    def arm(self, output, name, shift, target):
        shoulder, elbow, wrist = self.rig[name]
        origin = offset(shoulder, shift)
        middle, end = bend(origin, target, math.dist(shoulder, elbow), math.dist(elbow, wrist), 1)
        sleeve, hand = self.parts[name], self.parts[name]
        if name == 'far':
            # 远肩被躯干挡住，源帧只露手；复用本人的袖片，不借用其它角色的颜色。
            n_shoulder, n_elbow, _ = self.rig['near']
            sleeve = transform(self.parts['near'], n_shoulder, shoulder, bearing(shoulder, elbow) - bearing(n_shoulder, n_elbow))
        upper = region(sleeve, (0, shoulder[1] - 2, 80, elbow[1] + 2))
        lower = region(sleeve, (0, elbow[1] - 1, 80, wrist[1] + 1))
        palm = region(hand, (0, wrist[1] - 1, 80, wrist[1] + 5))
        turn = bearing(middle, end) - bearing(elbow, wrist)
        output.alpha_composite(transform(upper, shoulder, origin, bearing(origin, middle) - bearing(shoulder, elbow)))
        output.alpha_composite(transform(lower, elbow, middle, turn))
        output.alpha_composite(transform(palm, wrist, end, turn))

    def pose_mode(self, action, frame):
        modes = self.rig.get('pose_modes', {}).get(action)
        if isinstance(modes, (list, tuple)):
            if not modes:
                raise ValueError(f'{action} 的 pose_modes 不可为空')
            return modes[frame % len(modes)]
        return modes

    def crawl(self, frame):
        # 头保持原朝向，躯干横置；手脚沿用本人的关节切片，避免横放站姿冒充爬行。
        center = (38, self.rig['split'])
        waist = self.rig.get('crawl_waist', (28, 44))

        def rotated(point):
            return waist[0] - (point[1] - center[1]), waist[1] + point[0] - center[0]

        output = Image.new('RGBA', SIZE)
        phase = frame % 2
        old = self.rig['far'][0]
        shoulder = rotated(old)
        self.arm(output, 'far', (shoulder[0] - old[0], shoulder[1] - old[1]),
                 (shoulder[0] + (5 if phase else -2), 57))
        for name, sign in (('rear', -1), ('fore', 1)):
            hip = rotated(self.rig[name][0])
            ankle = (hip[0] - 8 + (phase * 4 if name == 'fore' else -phase * 4),
                     56 if name == 'fore' else 52)
            self.leg(output, name, hip, ankle, sign)
        neck = self.rig['near'][0][1]
        output.alpha_composite(transform(region(self.torso, (0, neck - 2, 80, self.rig['split'] + 3)),
                                         center, waist, math.pi / 2))
        output.alpha_composite(transform(region(self.idle, (0, 0, 80, neck)),
                                         (38, neck - 1), self.rig.get('crawl_head', (45, 43))))
        old = self.rig['near'][0]
        shoulder = rotated(old)
        self.arm(output, 'near', (shoulder[0] - old[0], shoulder[1] - old[1]),
                 (shoulder[0] + (-2 if phase else 5), 55))
        box = output.getbbox()
        return transform(output, (38, box[3]), PIVOT)

    def pose(self, action, frame):
        if action in self.source_frames:
            return self.source_frames[action][frame].copy()
        if action == 'ride' and self.rig.get('cycle'):
            return self.movement('walk', frame, 4)
        mode = self.pose_mode(action, frame)
        if self.rig.get('auto') and mode is None and action in ('hurt', 'down'):
            # 受击和倒地用整张原画后仰或放倒，拆手臂会碎成片。
            if action == 'down':
                return rotate_grounded(self.idle, 88, (38, 36))
            output = transform(self.idle, PIVOT, (PIVOT[0] - 1, PIVOT[1]), (-.12, -.2, -.07)[frame % 3])
            output = despeckle(output)
            return transform(output, (38, output.getbbox()[3]), PIVOT)
        if mode == 'crawl':
            return self.crawl(frame)
        if mode == 'down':
            # 倒地直接旋转完整源帧，保证手脚与躯干连续。
            angle = self.rig.get('pose_angles', {}).get(action, 88)
            if isinstance(angle, (list, tuple)):
                angle = angle[frame % len(angle)]
            center = self.rig.get('pose_pivots', {}).get(action, (38, self.rig['split']))
            return rotate_grounded(self.idle, angle, center)
        if mode == 'airborne':
            # 浮空按最近邻轻微缩放原帧后抬离地面，给发顶留出空间并保住全身像素。
            scale = self.rig.get('airborne_scale', 1)
            if isinstance(scale, (list, tuple)):
                scale = scale[frame % len(scale)]
            if scale == 1:
                output = self.idle.copy()
            else:
                width, height = (max(1, round(size * scale)) for size in SIZE)
                reduced = self.idle.resize((width, height), NEAREST)
                output = Image.new('RGBA', SIZE)
                output.alpha_composite(reduced, ((SIZE[0] - width) // 2, SIZE[1] - height))
            box = output.getbbox()
            gap = self.rig.get('airborne_gap', 3)
            if isinstance(gap, (list, tuple)):
                gap = gap[frame % len(gap)]
            return transform(output, (38, box[3]), (PIVOT[0], box[3] - gap))
        shift, near, far = self.action_poses(action)[frame]
        if self.rig is RIGS['jotaro4'] and self.q_source is None:
            # 白大衣肩线比校服高，目标腕点跟着肩线向上移，踢腿时保留原裤脚片。
            near, far = offset(near, (0, -4)), offset(far, (0, -4))
        if self.rig.get('short'):
            near, far = offset(near, (0, 4)), offset(far, (0, 4))
        if self.rig.get('aim_y') and action not in ('sit', 'sit_chair', 'kneel'):
            # 肩线高的角色沿用自己肘腕的相对高度，出拳不落到腰间。
            near, far = (offset(point, (0, self.rig['aim_y'])) for point in (near, far))
        output = Image.new('RGBA', SIZE)
        self.arm(output, 'far', shift, far)
        if self.rig.get('auto') and action not in ('sit', 'sit_chair', 'kneel'):
            output.alpha_composite(self.hips)
        leg_poses = self.rig.get('leg_poses', {}).get(action)
        if leg_poses:
            frame_legs = leg_poses[frame % len(leg_poses)]
            for name, direction in (('rear', -1), ('fore', 1)):
                hip, ankle = frame_legs[name]
                self.leg(output, name, offset(hip, shift), offset(ankle, shift), direction)
        elif action == 'sit':
            self.leg(output, 'rear', (35, 55), (46, 56), -1)
            self.leg(output, 'fore', (39, 55), (51, 56), -1)
        elif action == 'sit_chair':
            # 椅面上的大腿向前伸、脚仍落地；不复用盘坐的身高。
            self.leg(output, 'rear', (36, 48), (45, 55), -1)
            self.leg(output, 'fore', (40, 49), (49, 55), -1)
        elif action == 'kneel':
            # 承重腿前屈，另一膝着地，便于剧情接倒地动作。
            self.leg(output, 'rear', (35, 49), (29, 55), 1)
            self.leg(output, 'fore', (40, 49), (46, 54), -1)
        elif action == 'kick':
            if self.q_source is not None:
                # 关节跟随本人的髋踝，不让新比例仍绕旧人物的膝点踢腿。
                for name, sign in (('rear', 1), ('fore', -1)):
                    hip, _, foot = self.rig[name]
                    ankle = foot if name == 'rear' else offset(foot, (5, -7) if frame == 0 else (11, -12))
                    self.leg(output, name, offset(hip, shift), ankle, sign,
                             -math.pi / 6 if name == 'fore' and frame else 0)
            else:
                self.leg(output, 'rear', (34, 44), (32, 55), 1)
                self.leg(output, 'fore', (37, 44), (43, 48) if frame == 0 else (49, 43), -1, 0 if frame == 0 else -math.pi / 6)
        else:
            output.alpha_composite(self.legs)
        if action not in ('sit', 'sit_chair', 'kneel', 'kick') and shift != (0, 0):
            # 肩线倾斜、脚不动时，在腰下渐收位移，免得躯干横移后脱离裤腿。
            for y in range(self.rig['split'] - 5, self.rig['split'] + 3):
                ratio = (self.rig['split'] + 2 - y) / 7
                row = self.torso.crop((0, y, 80, y + 1))
                output.alpha_composite(row, (round(shift[0] * ratio), y + round(shift[1] * ratio)))
            upper = region(self.torso, (0, 0, 80, self.rig['split'] - 5))
        else:
            upper = self.torso
        if self.q_source is not None and action in ('sit', 'sit_chair', 'kneel'):
            upper = region(upper, (0, 0, 80, self.rig['split'] + 3))
        output.alpha_composite(upper, shift)
        self.arm(output, 'near', shift, near)
        if action == 'bow':
            # 康一鞠躬时只绕腰转上身，腿继续压住地线。
            line = self.rig['split']
            fold = region(output, (0, 0, 80, line))
            output.paste((0, 0, 0, 0), (0, 0, 80, line))
            output.alpha_composite(transform(fold, (37, line), (37, line + 1), .63))
        if action in ('shock', 'hurt', 'laugh'):
            lip = offset(self.rig['face']['lip'], shift)
            ImageDraw.Draw(output).line((lip, offset(lip, (1, 1))), fill=self.ink)
        accessory = self.accessories.get(action)
        if accessory:
            images, config = accessory
            item = images[frame % len(images)].resize(config['size'], NEAREST)
            output.alpha_composite(item, config['position'])
        if action == 'down':
            # 保留未声明整帧姿态的既有倒地行为，避免扩展管线让其他人物站着倒地。
            return rotate_grounded(output, 88, (38, 36))
        # 逐帧验收确认的游离像素用局部擦除处理，不改相连的身体与道具。
        for rect in self.rig.get('clear_rects', {}).get(action, []):
            output.paste((0, 0, 0, 0), tuple(rect))
        if self.rig.get('auto'):
            despeckle(output)
        lowest = output.getbbox()[3]
        if lowest != PIVOT[1]:
            output = transform(output, (38, lowest), PIVOT)
        return output

    def action_poses(self, action):
        if action in self.rig.get('poses', {}):
            return self.rig['poses'][action]
        # 只有露伴的吃惊是循环两帧，保留其它人原来的一帧停格。
        if action == 'shock' and self.rig is RIGS['rohan']:
            return ROHAN_SHOCK
        return POSES['point' if action == 'cmd' else action]

    def head(self, emotion, talking):
        # 头像直接取发顶、脸和胸针原像素，表情只在角色现有暖色与轮廓色间切换。
        crop = self.rig['head_box']
        output = self.idle.copy()
        draw = ImageDraw.Draw(output)
        brow, lip = (self.rig['face'][k] for k in ('brow', 'lip'))
        if emotion == 'rage':
            draw.line((offset(brow, (-2, -1)), offset(brow, (1, 1))), fill=self.ink)
        if emotion == 'smile':
            draw.line((offset(lip, (-2, 1)), lip), fill=self.ink)
        if emotion == 'shock' or talking:
            draw.rectangle((lip, offset(lip, (1, 1))), fill=self.ink)
        return output.crop(crop)


def validate(image, palette):
    assert image.getbbox(), '空帧不能冒充动作'
    assert not {pixel for pixel in image.getdata() if pixel[3]} - set(palette), '出现角色色板外的像素'
    assert set(image.getchannel('A').getdata()) <= {0, 255}, '透明边不是二值'


def build_starplat(source, meta):
    spec = read_js(source)
    sheet = Image.open(io.BytesIO(base64.b64decode(spec['image'].split(',', 1)[1]))).convert('RGBA')
    recolored = Image.new('RGBA', sheet.size)
    recolored.putdata([(*STARPLAT_PALETTE[pixel[:3]], 255) if pixel[3] else (0, 0, 0, 0) for pixel in sheet.getdata()])
    cell_w, cell_h = (spec['cell'][key] for key in ('width', 'height'))
    columns = max(entry['frames'] for entry in meta['animations'].values())
    result = Image.new('RGBA', (80 * columns, 64 * len(meta['animations'])))
    portrait_frames = []
    counts = {}
    for action, animation in meta['animations'].items():
        indices = spec['poses'][action]
        if len(indices) != animation['frames']:
            raise ValueError(f'白金之星的 {action} 序列数与第四部不一致')
        counts[action] = len(indices)
        for column, index in enumerate(indices):
            x, y = index % spec['columns'] * cell_w, index // spec['columns'] * cell_h
            frame = recolored.crop((x, y, x + cell_w, y + cell_h))
            box = frame.getbbox()
            dx = PIVOT[0] - spec['pivot']['x']
            if box[2] + dx > 80:
                # 只压伸出的拳迹和手指，不压演员头身；两类延长帧不能越到下一格。
                splice = 51
                part = frame.crop((splice, 0, box[2], cell_h)).resize((80 - splice - dx, cell_h), NEAREST)
                frame.paste((0, 0, 0, 0), (splice, 0, cell_w, cell_h))
                frame.paste(part, (splice, 0))
            cel = Image.new('RGBA', SIZE)
            if action == 'fist':
                # 独立拳头是特效贴图；保留其中心锚点，不能按人物鞋底对齐。
                dy = PIVOT[1] - spec['pivot']['y']
            else:
                dy = PIVOT[1] - box[3]
                if action == 'idle' and box[3] - box[1] < 52:
                    frame = frame.crop((0, box[1], cell_w, box[3])).resize((cell_w, 52), NEAREST)
                    dy = PIVOT[1] - 52
            cel.paste(frame, (dx, dy))
            validate(cel, [(*color, 255) for color in STARPLAT_PALETTE.values()])
            result.paste(cel, (column * 80, animation['row'] * 64))
            if action == 'portrait':
                tile = Image.new('RGBA', (32, 32))
                head = cel.crop((24, 20, 55, 54))
                head.thumbnail((32, 32), NEAREST)
                tile.paste(head, ((32 - head.width) // 2, 32 - head.height))
                portrait_frames.append(tile)
    return {'image': png_uri(result), 'cell': SIZE, 'pivot': PIVOT, 'heightPx': 52, 'poses': counts,
            'heads': {'normal': [png_uri(tile) for tile in portrait_frames]}}


def build_sheet(body, animations, action_bodies=None):
    action_bodies = action_bodies or {}
    columns = max(entry['frames'] for entry in animations.values())
    sheet = Image.new('RGBA', (80 * columns, 64 * (1 + max(entry['row'] for entry in animations.values()))))
    for action, animation in animations.items():
        source_action, action_body = action, body
        for prefix, state in body.rig.get('action_variants', {}).items():
            if action.startswith(prefix):
                source_action = action[len(prefix):]
                action_body = action_bodies[state]
                break
        count, row = animation['frames'], animation['row']
        if source_action in action_body.source_frames:
            frames = action_body.source_frames[source_action]
            if len(frames) != count:
                raise ValueError(f'{action} 的独立原画帧数应为 {count}')
        elif source_action == 'ride' and action_body.rig.get('cycle'):
            frames = [action_body.pose(source_action, i) for i in range(count)]
        elif source_action in ('idle', 'walk', 'run', 'dodge') or (source_action == 'talk' and source_action not in action_body.rig.get('poses', {})):
            source = action_body.clip('walk' if source_action == 'run' else 'idle' if source_action == 'talk' else source_action)
            indices = [2] if source_action == 'dodge' else [len(source) * i // count for i in range(count)]
            frames = [source[index] for index in indices]
        else:
            mode_spec = action_body.rig.get('pose_modes', {}).get(source_action)
            if isinstance(mode_spec, (list, tuple)) and len(mode_spec) != count:
                raise ValueError(f'{action} 的 pose_modes 帧数应为 {count}，实际为 {len(mode_spec)}')
            modes = [action_body.pose_mode(source_action, frame) for frame in range(count)]
            if not all(mode in ('down', 'crawl', 'airborne') for mode in modes):
                assert len(action_body.action_poses(source_action)) == count, action
            frames = [action_body.pose(source_action, i) for i in range(count)]
        for index, frame in enumerate(frames):
            validate(frame, action_body.palette)
            sheet.paste(frame, (index * 80, row * 64))
    return {'image': png_uri(sheet), 'cell': SIZE, 'pivot': PIVOT, 'heightPx': body.height,
            'poses': {action: row['frames'] for action, row in animations.items()}}


def build(overrides=None, movement=None):
    meta = read_js(DATA / 'data_meta.js')['chars']
    if movement is None:
        movement = read_js(DATA / 'body-remaster.js')['actors']
    if overrides is None:
        overrides = load_overrides()
    legacy = preserved_legacy_ids()
    rigs = {**{actor: rig for actor, rig in RIGS.items() if actor not in legacy},
            **{actor: values[0] for actor, values in overrides.items()}}
    # 这些图集已经过逐人量骨与独立原画验收，复用完整烘焙结果而非重新套用默认姿势。
    accepted_bodies, _ = accepted_p4.inputs()
    rigs = {actor: rig for actor, rig in rigs.items() if actor not in accepted_bodies}
    result = {}
    for actor, rig in rigs.items():
        if actor not in meta:
            raise ValueError(f'{actor} 尚未登记角色元数据')
        if actor not in movement:
            if actor not in overrides:
                raise ValueError(f'{actor} 尚未登记移动包')
            # 曾整人回退或只用旧图的角色复用标准移动时序，不修改原动画元数据。
            movement[actor] = dict(movement['josuke'])
        body = Body(movement[actor], rig, overrides[actor][1] if actor in overrides else None)
        assert len({p for p in body.idle.getdata() if p[3]}) <= 18
        assert body.idle.getbbox()[3] == PIVOT[1]
        height = body.idle.getbbox()[3] - body.idle.getbbox()[1]
        # 康一沿用已确认的较矮少年尺度，不拉长到承太郎同高。
        assert height in rig.get('native_heights', ((45, 46) if rig.get('short') and actor not in overrides else (52, 53, 54)))
        if actor in overrides:
            movement[actor] = body.movement_spec()
        animations = meta[actor]['animations']
        legacy_poses = set(rig.get('legacy_poses', ()))
        if not legacy_poses <= animations.keys():
            raise ValueError(f'{actor} 的旧图动作名称无效：{legacy_poses - animations.keys()}')
        # 未完成的特殊动作留在原图集，由绘制入口按原行号读取。
        animations = {action: row for action, row in animations.items() if action not in legacy_poses}
        action_bodies = {}
        for state, style in rig.get('styles', {}).items():
            source = apply_style(body.idle, style)
            action_bodies[state] = Body(movement[actor], rig, source)
        heads = {}
        cutins = {}
        for emotion in meta[actor]['heads']:
            head_body, expression = body, emotion
            if emotion in rig.get('head_variants', {}):
                state, expression = rig['head_variants'][emotion]
                head_body = action_bodies[state]
            frames = [head_body.head(expression, i) for i in range(2)]
            for frame in frames:
                validate(frame, head_body.palette)
            heads[emotion] = [png_uri(image) for image in frames]
            for size in (120, 128):
                if size == 120:
                    # 32px 小图以三倍最近邻展开；预留透明边避免演出斜切时裁掉发梢。
                    large = Image.new('RGBA', (120, 120))
                    large.paste(frames[0].resize((96, 96), NEAREST), (12, 12))
                else:
                    large = frames[0].resize((128, 128), NEAREST)
                cutins[f'{emotion}/{size}'] = png_uri(large)
        result[actor] = {**build_sheet(body, animations, action_bodies), 'heads': heads, 'portraits': cutins}
        for variant in rig.get('variants', ()):
            if variant in legacy:
                continue
            # 有单独目录时采用该变体自己的源帧与关节标定。
            if variant in overrides:
                continue
            if variant in rig.get('variant_styles', {}):
                variant_meta = meta.get(variant)
                if variant_meta is None:
                    raise ValueError(f'{variant} 尚未登记角色元数据')
                source = apply_style(body.idle, rig['styles'][rig['variant_styles'][variant]])
                variant_specs = movement.get(variant, movement[actor])
                variant_body = Body(variant_specs, rig, source)
                declared = variant_meta['animations']
                variant_heads = {emotion: [png_uri(variant_body.head(emotion, talking))
                                           for talking in (False, True)]
                                  for emotion in variant_meta['heads']}
                variant_cutins = {}
                for emotion, frames in variant_heads.items():
                    for size in (120, 128):
                        if size == 120:
                            large = Image.new('RGBA', (120, 120))
                            large.paste(decode_uri(frames[0]).resize((96, 96), NEAREST), (12, 12))
                        else:
                            large = decode_uri(frames[0]).resize((128, 128), NEAREST)
                        variant_cutins[f'{emotion}/{size}'] = png_uri(large)
                result[variant] = {**build_sheet(variant_body, declared),
                                   'heads': variant_heads, 'portraits': variant_cutins}
                if variant in movement:
                    movement[variant] = variant_body.movement_spec()
                continue
            declared = {action: row for action, row in meta[variant]['animations'].items()
                        if action not in legacy_poses}
            if actor in overrides and variant in movement:
                movement[variant] = Body(movement[variant], rig, overrides[actor][1]).movement_spec()
            if all(action in animations and row['row'] == animations[action]['row']
                   and row['frames'] <= animations[action]['frames']
                   for action, row in declared.items()):
                result[variant] = {'source': actor}
            else:
                # 终章吉良的行顺序不同，重新排同源帧而非改运行时的行号。
                result[variant] = {**build_sheet(body, declared), 'heads': heads, 'portraits': cutins}
    # 白金之星的历史新稿仅保留备查，运行包只导出人物本体。
    return accepted_p4.merge(result, movement)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='核对已提交图集与可重复生成结果')
    args = parser.parse_args()
    overrides = load_overrides()
    movement_path = DATA / 'body-remaster.js'
    movement_text = movement_path.read_text(encoding='utf-8')
    movement = read_js(movement_path)
    for actor in preserved_legacy_ids():
        movement['actors'].pop(actor, None)
    content = '// 身体动作与头像从同一套第四部确认画稿生成，保持原图集行号。\n'
    content += 'window.JOJO_P4_ACTION_ART = ' + json.dumps(build(overrides, movement['actors']), separators=(',', ':')) + ';\n'
    target = DATA / 'body-action-remaster.js'
    if args.check:
        if read_js(target) != json.loads(content.split('=', 1)[1].strip().removesuffix(';')):
            raise SystemExit('动作图集未与生成器同步')
    else:
        target.write_text(content, encoding='utf-8')
    if overrides:
        # 复用原文件前言，保持未覆盖角色的对象内容与原运行时契约。
        expected = movement_text.split('=', 1)[0] + '= ' + json.dumps(movement, separators=(',', ':')) + ';\n'
        if args.check:
            if read_js(movement_path) != movement:
                raise SystemExit('移动图集未与角色覆盖同步')
        else:
            movement_path.write_text(expected, encoding='utf-8')


if __name__ == '__main__':
    main()
