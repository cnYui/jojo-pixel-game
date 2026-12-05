# 只重绑已确认的 Q 版像素分片；旧姿势表仅提供肢体意图，不输出旧人物像素。
import argparse
import base64
import io
import json
import math
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw

from cast5_extra import CAST as EXTRA
from cast5_heroes import CAST as HEROES
from cast5_villains import CAST as VILLAINS


ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'tools/dev/_out/p5-art-qa'
SIZE = (80, 64)
SOLE = 58
COLS = 8
CAST = {**HEROES, **VILLAINS, **EXTRA}
LAYERS = ('farArm', 'farLeg', 'nearLeg', 'torso', 'nearArm', 'head')


def read_js(path):
    return json.loads(path.read_text(encoding='utf-8').split('=', 1)[1].strip().removesuffix(';'))


def png_url(image):
    data = io.BytesIO()
    # 直接写索引色，保留透明与每一个原色，不在导出阶段二次量化。
    colors = {(0, 0, 0, 0): 0}
    indices = bytes(colors.setdefault(rgba if rgba[3] else (0, 0, 0, 0), len(colors)) for rgba in image.getdata())
    indexed = Image.frombytes('P', image.size, indices)
    indexed.putpalette([channel for color in colors for channel in color[:3]])
    indexed.save(data, 'PNG', optimize=True, transparency=0)
    return 'data:image/png;base64,' + base64.b64encode(data.getvalue()).decode('ascii')


def lock_palette(frame, still):
    # 道具用角色自己的深、中、亮色近似，不在一帧内额外扩大色板。
    palette = sorted({color for color in still.getdata() if color[3]})
    assert len(palette) <= 18
    lookup = {color: color for color in palette}
    lookup[(0, 0, 0, 0)] = (0, 0, 0, 0)
    for color in set(frame.getdata()) - lookup.keys():
        lookup[color] = min(palette, key=lambda sample: sum((left - right) ** 2 for left, right in zip(sample[:3], color[:3])))
    frame.putdata([lookup[color] for color in frame.getdata()])
    return frame


def canvas():
    return Image.new('RGBA', SIZE)


def segment(still, start, stop, radius, lead=2, trail=2, clip=lambda x, y: True):
    length = math.dist(start, stop)
    axis = ((stop[0] - start[0]) / length, (stop[1] - start[1]) / length)
    result = canvas()
    for y in range(SIZE[1]):
        for x in range(SIZE[0]):
            dx, dy = x - start[0], y - start[1]
            u, v = dx * axis[0] + dy * axis[1], -dx * axis[1] + dy * axis[0]
            if -lead <= u <= length + trail and abs(v) <= radius and clip(x, y):
                result.putpixel((x, y), still.getpixel((x, y)))
    return result


def region(still, polygon):
    mask = Image.new('L', SIZE)
    ImageDraw.Draw(mask).polygon([tuple(point) for point in polygon], fill=255)
    return Image.composite(still, canvas(), mask)


def paste_part(result, part, start, end, original=0, direction=0, stretch=1):
    # 仿射逆变换取最近邻，始终从角色自己的色板取色。
    start_x, start_y = start
    end_x, end_y = end
    co, si = math.cos(original), math.sin(original)
    cd, sd = math.cos(direction), math.sin(direction)
    a, b = co * cd / stretch + si * sd, co * sd / stretch - si * cd
    d, e = si * cd / stretch - co * sd, si * sd / stretch + co * cd
    patch = part.transform(SIZE, Image.Transform.AFFINE,
                           (a, b, start_x - a * end_x - b * end_y,
                            d, e, start_y - d * end_x - e * end_y), Image.Resampling.NEAREST)
    result.alpha_composite(patch)


def angle(start, end):
    return math.atan2(end[1] - start[1], end[0] - start[0])


def limb(result, parts, joints, dest, shoe=False):
    for idx in (0, 1):
        start, stop = joints[idx:idx + 2]
        target, target_stop = dest[idx:idx + 2]
        scale = max(.55, math.dist(target, target_stop) / math.dist(start, stop))
        paste_part(result, parts[idx], start, target, angle(start, stop), angle(target, target_stop), scale)
    if shoe:
        paste_part(result, parts[2], joints[2], dest[2])
    else:
        paste_part(result, parts[2], joints[2], dest[2], angle(*joints[1:]), angle(*dest[1:]))


def default_setup(body):
    # 康一与第四部承太郎借用本地同角色的站姿；分界按当前站姿补标。
    if body == 'koichi':
        return {'neck': 33, 'waist': 45, 'torsoWidth': [33, 46],
                'nearArm': [[36, 36], [33, 40], [32, 45]], 'farArm': [[44, 36], [47, 40], [48, 45]],
                'nearLeg': [[36, 46], [34, 50], [33, 55]], 'farLeg': [[43, 46], [44, 50], [45, 55]]}
    return {'neck': 28, 'waist': 43, 'torsoWidth': [33, 48],
            'nearArm': [[36, 31], [33, 36], [31, 42]], 'farArm': [[45, 31], [48, 37], [50, 42]],
            'nearLeg': [[36, 43], [34, 49], [32, 54]], 'farLeg': [[44, 43], [45, 49], [45, 54]]}


class Rig:
    def __init__(self, still, setup, source_body):
        self.still = still
        self.body = source_body
        self.head = region(still, setup.get('head') or [(0, 0), (79, 0), (79, setup['neck']), (0, setup['neck'])])
        left, right = setup.get('torsoWidth', [32, 47])
        top, end = setup['neck'] - 2, setup['waist'] + 3
        self.torso = region(still, setup.get('torso') or [(left, top), (right, top), (right, end), (left, end)])
        self.pieces = {}
        for name in ('nearArm', 'farArm', 'nearLeg', 'farLeg'):
            joints = setup[name]
            first, mid, last = joints
            leg = name.endswith('Leg')
            far = name.startswith('far')
            widths = setup.get(name + 'Widths', [4.5, 4, 4] if leg else [3.8, 3.5, 3.3])
            other = setup[('near' if far else 'far') + ('Leg' if leg else 'Arm')][2]
            def clip(x, y):
                return y < mid[1] - 1 or abs(x - last[0]) <= abs(x - other[0]) + 1
            upper = segment(still, first, mid, widths[0], clip=clip)
            lower = segment(still, mid, last, widths[1], trail=1, clip=clip)
            extremity = segment(still, mid, last, widths[2] + (.8 if leg else .3), lead=0, trail=6 if leg else 3, clip=clip)
            extremity.paste((0, 0, 0, 0), (0, 0, SIZE[0], max(0, last[1] - 1)))
            self.pieces[name] = (joints, (upper, lower, extremity))

    def arm(self, name, pose, shift):
        joints, _ = self.pieces[name]
        shoulder, elbow, wrist = joints
        near = name == 'nearArm'
        spec = pose.get('aN' if near else 'aF')
        origin = shoulder[0] + shift[0], shoulder[1] + shift[1]
        if spec is None:
            return [origin, (elbow[0] + shift[0], elbow[1] + shift[1]), (wrist[0] + shift[0], wrist[1] + shift[1])]
        factor = (math.dist(shoulder, elbow) + math.dist(elbow, wrist)) / (self.body.arm_len if self.body else 6)
        if isinstance(spec[0], (list, tuple)):
            bend, hand = spec
        else:
            hand = spec
            bend = (hand[0] * .44 - (.9 if near else 0), hand[1] * .44 + (.5 if near else .9))
        return [origin, *((origin[0] + x * factor, origin[1] - y * factor) for x, y in (bend, hand))]

    def leg(self, name, pose, shift):
        joints, _ = self.pieces[name]
        hip, knee, ankle = joints
        spec = pose.get('lN' if name == 'nearLeg' else 'lF')
        factor = (ankle[1] - hip[1]) / max(1, self.body.LH - self.body.shoe_h if self.body else 6)
        bend, foot = (spec if isinstance(spec[0], (tuple, list)) else (None, spec)) if spec else (None, (0, 0))
        new_hip = hip[0] + shift[0], hip[1] + shift[1]
        new_ankle = ankle[0] + shift[0] + foot[0] * factor, ankle[1] - foot[1] * factor
        new_knee = (new_hip[0] + bend[0] * factor, new_hip[1] - bend[1] * factor) if bend else (
            knee[0] + shift[0] + foot[0] * factor * .46, knee[1] + shift[1] * .48 - foot[1] * factor * .55)
        return [new_hip, new_knee, new_ankle]

    def render(self, pose, actor, name, index):
        result = canvas()
        dy = pose.get('drop', 0) - pose.get('dy', 0)
        shift = pose.get('bx', 0) * 1.4, dy * 1.45
        upper = shift[0] + pose.get('lean', 0) * 1.35, shift[1]
        far_front = pose.get('aF_front', False)
        near_back = pose.get('aN_back', False)
        arms = {key: self.arm(key, pose, upper) for key in ('nearArm', 'farArm')}
        for name_part in LAYERS:
            if (name_part == 'farArm' and far_front) or (name_part == 'nearArm' and near_back):
                continue
            if name_part == 'torso':
                if near_back:
                    joints, pixels = self.pieces['nearArm']
                    limb(result, pixels, joints, arms['nearArm'])
                paste_part(result, self.torso, (0, 0), upper)
                if far_front:
                    joints, pixels = self.pieces['farArm']
                    limb(result, pixels, joints, arms['farArm'])
            elif name_part == 'head':
                paste_part(result, self.head, (0, 0), (upper[0] + pose.get('hx', 0) * 1.35,
                                                              upper[1] - pose.get('hy', 0) * 1.35))
            else:
                joints, pixels = self.pieces[name_part]
                is_leg = name_part.endswith('Leg')
                limb(result, pixels, joints, self.leg(name_part, pose, shift) if is_leg else arms[name_part], is_leg)
        self.draw_props(result, arms, actor, name, pose.get('item') or '', index)
        if pose.get('lie'):
            # 旧倒地是完整倒下而非蹲下；围绕身体中段横放，再合回地面线。
            slab = result.crop(result.getbbox()).transpose(Image.Transpose.ROTATE_90 if pose['lie'] == 'back' else Image.Transpose.ROTATE_270)
            result = canvas()
            result.paste(slab, (38 - slab.width // 2, SOLE + 1 - slab.height))
        elif any(foot_lift(pose.get(key)) == 0 for key in ('lN', 'lF')):
            bbox = result.getbbox()
            if bbox:
                result = align_sole(result, SOLE + 1 - bbox[3])
        return result

    def draw_props(self, result, arms, actor, name, item, index):
        # 道具另用固定色，不把枪、刀、电话算进角色肤色与衣发色板。
        draw = ImageDraw.Draw(result)
        x, y = map(round, arms['farArm'][-1])
        ink, steel, shine = '#171923', '#8796a8', '#dce9ed'
        if actor == 'mista' and (name == 'attack' or item.startswith('gun')):
            if item == 'gunup':
                draw.rectangle((x - 1, y - 7, x + 2, y + 1), fill=steel, outline=ink)
                draw.line((x + 1, y - 6, x + 1, y - 2), fill=shine)
            else:
                draw.polygon([(x - 2, y - 2), (x + 9, y - 2), (x + 9, y + 1),
                              (x + 3, y + 1), (x + 1, y + 5), (x - 2, y + 4)], fill=steel, outline=ink)
                draw.line((x + 3, y - 1, x + 8, y - 1), fill=shine)
        elif actor == 'luca' and name == 'attack':
            tip = (x + (7 if index else 5), y - (2 if index else 13))
            draw.line((x - 4, y + 5, *tip), fill='#79593e', width=2)
            tx, ty = tip
            draw.polygon([(tx - 3, ty), (tx - 2, ty - 5), (tx + 2, ty - 6), (tx + 5, ty - 2)], fill=steel, outline=ink)
        elif item in ('knife', 'fork', 'scalpel'):
            draw.polygon([(x - 2, y + 2), (x + 7, y - 3), (x + 3, y + 2), (x - 1, y + 3)], fill=steel, outline=ink)
            draw.point((x + 5, y - 2), fill=shine)
        elif actor == 'doppio' and name == 'call':
            draw.line((x - 1, y - 4, x + 2, y + 4), fill=ink, width=3)
            draw.line((x, y - 3, x + 2, y + 3), fill='#b090a4')


def foot_lift(spec):
    foot = (spec or (0, 0))[-1]
    return foot[1] if isinstance(foot, (list, tuple)) else foot


def align_sole(image, dy):
    result = canvas()
    result.paste(image, (0, dy))
    return result


def anatomy(path):
    command = ['node', '--input-type=module', '-e',
               "import {pathToFileURL} from 'node:url'; console.log(JSON.stringify((await import(pathToFileURL(process.argv[1]))).skins));", str(path)]
    return json.loads(subprocess.check_output(command, encoding='utf-8'))


def p4_jotaro(folder):
    manifest = read_js(folder / 'manifest.js')['actors']['jotaro4']
    with Image.open(folder / 'jotaro4-atlas.png') as source:
        manifest['image'] = png_url(source.convert('RGBA'))
    return manifest


def small_head(rig, still):
    # 没有独立正脸原稿的路人，直接使用新版头发、脸和领口，不从旧头像猜颜色。
    bounds = rig.head.getbbox()
    left, top, right, bottom = bounds
    crop = still.crop((max(0, left - 1), max(0, top - 1), min(80, right + 1), min(59, bottom + 6)))
    crop.thumbnail((30, 30), Image.Resampling.NEAREST)
    result = Image.new('RGBA', (32, 32))
    result.alpha_composite(crop, ((32 - crop.width) // 2, (32 - crop.height) // 2))
    return png_url(result)


def polpo_frame(still, name, index):
    # 巨大衣身保持原轮廓；只分离面部和举食物的近手，不能套细长四肢骨架。
    if name == 'sit':
        return still.copy()
    body = still.copy()
    face = region(still, [(0, 0), (79, 0), (79, 24), (43, 25), (0, 26)])
    if name == 'laugh' or index in (2, 3):
        paste_part(body, face, (0, 0), (0, -1))
    pen = ImageDraw.Draw(body)
    if name == 'pose':
        x, y = ((56, 39), (54, 31), (53, 27), (54, 31))[index]
        pen.line((49, 41, x, y), fill='#936624', width=5)
        pen.line((49, 39, x, y), fill='#f4c819', width=3)
        pen.ellipse((x - 2, y - 1, x + 3, y + 3), fill='#fac397', outline='#382207')
        pen.ellipse((x - 1, y - 4, x + 3, y), fill='#ce9028', outline='#382207')
    if name == 'laugh':
        pen.line((48, 23, 52, 22), fill='#412c0c', width=2)
    return body


def build(ids, skin_path, batch, p4):
    actors = read_js(ROOT / '游戏/engine/body-remaster-data.js')['actors']
    meta = read_js(ROOT / '游戏/data/data_meta.js')['chars']
    setups = anatomy(skin_path)
    OUT.mkdir(parents=True, exist_ok=True)
    entries = {}
    for actor in ids:
        spec = p4_jotaro(p4) if actor == 'jotaro4' else actors[actor]
        original = Image.open(io.BytesIO(base64.b64decode(spec['image'].split(',')[1]))).convert('RGBA')
        still = original.crop((0, 0, *SIZE))
        body, poses, _ = CAST[actor][1]() if actor in CAST and actor != 'polpo' else (None, {}, [])
        rig = Rig(still, setups.get(actor) or default_setup(actor), body)
        moves = {'idle', 'walk', 'run', 'dodge'}
        clips = {name: clip['frames'] for name, clip in meta[actor]['animations'].items() if name not in moves}
        clips.update({name: 1 for name in (('sit',) if actor == 'polpo' else ('sit', 'kneel', 'getup'))})
        cels, names = [], {}
        for name, count in clips.items():
            # 急转、出拳和道具保留原帧序；旧图没有坐姿等动作时用已有姿势表补齐。
            sequence = poses.get(name)
            if sequence:
                sequence = sequence[0]
            else:
                sequence = {
                    'bow': [{'lean': 3, 'hy': -2, 'dy': -1}],
                    'point': [{'aF': (5, 0), 'aN': (-2, -3)}, {'aF': (8, 2), 'aN': (-2, -3)}],
                    'kick': [{'lF': ((3, 1), (6, 4)), 'lean': -1}, {'lF': ((5, 2), (10, 6)), 'lean': -2}],
                    'shock': [{'lean': -3, 'aF': (3, 2), 'aN': (-3, 0)}],
                    'sit': [{'drop': 6, 'lN': (5, 0), 'lF': (9, 0), 'aF': (3, -3), 'aN': (1, -4)}],
                    'kneel': [{'drop': 5, 'lN': (-3, 0), 'lF': (4, 0), 'aF': (2, -4)}],
                    'cmd': [{'aF': (5, 1), 'aN': (-2, -3)}, {'aF': (8, 1), 'lean': 1, 'aN': (-2, -3)}],
                    'guard': [{'aF_front': True, 'aF': (3, 3), 'aN': (3, 0), 'drop': 2}],
                    'hurt': [{'lean': -3, 'bx': -1, 'aF': (3, 1), 'aN': (-3, 0)}],
                    'down': [{'lie': 'back'}],
                    'getup': [{'lean': 2, 'drop': 4, 'aN': (1, -4), 'aF': (3, -3)}],
                }.get(name, [{'lean': -1, 'aF': (3, 2), 'aN': (-3, -3)}, {'lean': 1, 'aF': (4, 1), 'aN': (-3, -3)}])
            names[name] = list(range(len(cels), len(cels) + count))
            for index in range(count):
                frame = polpo_frame(still, name, index) if actor == 'polpo' else rig.render(sequence[min(index, len(sequence) - 1)], actor, name, index)
                assert frame.getbbox() and frame.getchannel('A').getextrema() == (0, 255), (actor, name, index)
                cels.append(lock_palette(frame, still))
        sheet = Image.new('RGBA', (COLS * SIZE[0], math.ceil(len(cels) / COLS) * SIZE[1]))
        for index, frame in enumerate(cels):
            sheet.paste(frame, (index % COLS * SIZE[0], index // COLS * SIZE[1]))
        entries[actor] = {'image': png_url(sheet), 'actions': names}
        if actor in ('police', 'passer_m', 'passer_f'):
            entries[actor]['head'] = small_head(rig, still)
        if actor == 'jotaro4':
            entries[actor]['motion'] = spec
        sheet.resize((sheet.width * 2, sheet.height * 2), Image.Resampling.NEAREST).save(OUT / (actor + '-native.png'))
        print(actor, len(cels), ','.join(names))
    (ROOT / f'游戏/engine/body-actions-{batch}.js').write_text(
        '// 由本体姿势构建器生成；仅在角色出场时解码图集。\n'
        'Object.assign(window.P5_BODY_ACTIONS ||= {}, ' + json.dumps(entries, separators=(',', ':')) + ');\n',
        encoding='utf-8')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='把第五部旧姿势绑定到已确认的 Q 版站姿')
    parser.add_argument('--skins', type=Path, required=True, help='已确认分片来源的 skins.mjs（只读）')
    parser.add_argument('--batch', choices=['crew', 'rivals', 'story'], required=True)
    parser.add_argument('--p4', type=Path, help='第四部同一造型图集的只读目录（包含 manifest.js）')
    parser.add_argument('actors', nargs='+')
    args = parser.parse_args()
    if 'jotaro4' in args.actors and args.p4 is None:
        parser.error('构建承太郎需要 --p4')
    build(args.actors, args.skins.resolve(), args.batch, args.p4)
