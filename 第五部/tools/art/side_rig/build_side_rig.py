"""按右侧站姿骨点生成第五部本体移动与战斗图集，并保留原动作映射。"""
import argparse
import base64
import io
import json
import math
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[4]
P5 = ROOT / '第五部'
ART = P5 / 'tools/art'
SIZE = (80, 64)
SOLE = 58
COLS = 8
def load_setups():
    """合并 rigs.json 和 rigs-*.json（各批次工人各写自己的文件，避免互相冲突）。"""
    merged = {}
    for path in sorted(Path(__file__).parent.glob('rigs*.json')):
        for key, value in json.loads(path.read_text(encoding='utf-8')).items():
            if key != '说明':
                merged[key] = value
    return merged


IDS = tuple(load_setups())
sys.path.insert(0, str(ART))
import build_p5_body_actions as legacy


def json_object_after(source, marker):
    """从 JS 赋值语句提取一个完整 JSON 对象，避免把结尾分号算入数据。"""
    start = source.index(marker) + len(marker)
    end = json_value_end(source, start)
    return json.loads(source[start:end])


def json_value_end(source, start):
    opening = source[start]
    if opening == '"':
        escaped = False
        for index in range(start + 1, len(source)):
            if escaped:
                escaped = False
            elif source[index] == '\\':
                escaped = True
            elif source[index] == '"':
                return index + 1
        raise ValueError('JSON 字符串未闭合')
    if opening not in '{[':
        raise ValueError(f'JSON 值不是对象、数组或字符串：{source[start:start + 20]!r}')
    stack, quoted, escaped = [], False, False
    pairs = {'}': '{', ']': '['}
    for index in range(start, len(source)):
        char = source[index]
        if quoted:
            if escaped:
                escaped = False
            elif char == '\\':
                escaped = True
            elif char == '"':
                quoted = False
        elif char == '"':
            quoted = True
        elif char in '{[':
            stack.append(char)
        elif char in '}]':
            if not stack or stack.pop() != pairs[char]:
                raise ValueError('JS 数据对象括号不配对')
            if not stack:
                return index + 1
    raise ValueError('JS 数据对象未闭合')


def object_entries(source, start, end):
    """返回对象每个直接子字段的键和值范围，替换时不触碰邻接人物字节。"""
    cursor = start + 1
    while cursor < end - 1:
        while cursor < end and source[cursor] in ' \t\r\n,':
            cursor += 1
        if cursor >= end - 1:
            break
        if source[cursor] != '"':
            raise ValueError('对象字段名必须是 JSON 字符串')
        key_end = json_value_end(source, cursor)
        key = json.loads(source[cursor:key_end])
        cursor = key_end
        while source[cursor].isspace():
            cursor += 1
        if source[cursor] != ':':
            raise ValueError(f'字段 {key} 缺少冒号')
        value_start = cursor + 1
        while source[value_start].isspace():
            value_start += 1
        value_end = json_value_end(source, value_start) if source[value_start] in '{[' else scalar_end(source, value_start, end)
        yield key, value_start, value_end
        cursor = value_end


def scalar_end(source, start, end):
    cursor = start
    quoted, escaped = False, False
    while cursor < end:
        char = source[cursor]
        if quoted:
            if escaped:
                escaped = False
            elif char == '\\':
                escaped = True
            elif char == '"':
                return cursor + 1
        elif char == '"':
            quoted = True
        elif char in ',}]':
            return cursor
        cursor += 1
    return cursor


def js_data(path, marker):
    source = path.read_text(encoding='utf-8')
    return source, json_object_after(source, marker)


def action_data(path):
    marker = 'Object.assign(window.P5_BODY_ACTIONS ||= {}, '
    return js_data(path, marker)


def decode_url(value):
    return Image.open(io.BytesIO(base64.b64decode(value.split(',', 1)[1]))).convert('RGBA')


def png_url(image):
    """写索引色 PNG，原图颜色与透明值保持逐色一致。"""
    palette = [(0, 0, 0, 0)]
    lookup = {palette[0]: 0}
    indices = bytearray()
    for pixel in image.getdata():
        color = pixel if pixel[3] else (0, 0, 0, 0)
        if color not in lookup:
            lookup[color] = len(palette)
            palette.append(color)
        indices.append(lookup[color])
    indexed = Image.frombytes('P', image.size, bytes(indices))
    indexed.putpalette([channel for rgba in palette for channel in rgba[:3]])
    stream = io.BytesIO()
    indexed.save(stream, 'PNG', optimize=True, transparency=0)
    return 'data:image/png;base64,' + base64.b64encode(stream.getvalue()).decode('ascii')


def masked_rig(still, setup, body):
    """用逐人多边形遮罩拆分重叠肢体，复用第五部动作映射的变形器。"""
    rig = legacy.Rig.__new__(legacy.Rig)
    rig.still = still
    rig.body = body
    rig.head = legacy.region(still, setup['head'])
    rig.torso = legacy.region(still, setup['torso'])
    rig.pieces = {}
    for name in ('nearArm', 'farArm', 'nearLeg', 'farLeg'):
        joints = setup[name]
        first, middle, last = joints
        leg = name.endswith('Leg')
        source = legacy.region(still, setup[name + 'Mask'])
        widths = setup[name + 'Widths']
        upper = legacy.segment(source, first, middle, widths[0])
        lower = legacy.segment(source, middle, last, widths[1], trail=1)
        end = legacy.segment(source, middle, last, widths[2] + (.8 if leg else .3), lead=0,
                             trail=6 if leg else 3)
        end.paste((0, 0, 0, 0), (0, 0, SIZE[0], max(0, last[1] - 1)))
        rig.pieces[name] = (joints, (upper, lower, end))
    return rig


def retarget(raw, reference, setup, height_scale, motion_scale):
    output = {}
    for name in ('nearArm', 'farArm', 'nearLeg', 'farLeg'):
        # 先把模板逐关节位移叠到本站姿实测骨点，避免用徐伦的绝对肢长拉伸第五部角色。
        output[name] = [[rest[0] + (point[0] - source[0]) * height_scale * motion_scale,
                         rest[1] + (point[1] - source[1]) * height_scale * motion_scale]
                        for point, source, rest in zip(raw[name], reference[name], setup[name])]
    return output


def template_data(motion_path):
    """读取徐伦模板求解后的骨点；模板文件保持仓库外只读。"""
    script = ("const vm=require('node:vm'),fs=require('node:fs');"
              "const scope={window:{}};vm.runInNewContext(fs.readFileSync(process.argv[1],'utf8'),scope);"
              "process.stdout.write(JSON.stringify(scope.window.JOLYNE_MOTION.bodyTemplate));")
    raw = subprocess.check_output(['node', '-e', script, str(motion_path)], text=True, encoding='utf-8')
    return json.loads(raw)


def movement_pose(rig, body, setup, targets, frame_pose):
    """把徐伦解算目标转成现有第五部四肢偏移接口。"""
    pose = {key: frame_pose.get(key, 0) for key in ('lean', 'drop', 'dy', 'bx')}
    shift_y = pose['drop'] - pose['dy']
    shift = pose['bx'] * 1.4, shift_y * 1.45
    upper = shift[0] + pose['lean'] * 1.35, shift[1]
    for name in ('nearArm', 'farArm'):
        joints, _ = rig.pieces[name]
        shoulder, elbow, wrist = targets[name]
        origin = joints[0][0] + upper[0], joints[0][1] + upper[1]
        factor = (math.dist(joints[0], joints[1]) + math.dist(joints[1], joints[2])) / body.arm_len
        pose['aN' if name == 'nearArm' else 'aF'] = [
            ((elbow[0] - origin[0]) / factor, (origin[1] - elbow[1]) / factor),
            ((wrist[0] - origin[0]) / factor, (origin[1] - wrist[1]) / factor),
        ]
    for name in ('nearLeg', 'farLeg'):
        joints, _ = rig.pieces[name]
        hip, knee, ankle = targets[name]
        factor = (joints[2][1] - joints[0][1]) / (body.LH - body.shoe_h)
        origin = joints[0][0] + shift[0], joints[0][1] + shift[1]
        bend = ((knee[0] - origin[0]) / factor, (origin[1] - knee[1]) / factor)
        foot = ((ankle[0] - origin[0]) / factor, (origin[1] - ankle[1]) / factor)
        pose['lN' if name == 'nearLeg' else 'lF'] = bend, foot
    return pose


def align_sole(image):
    bounds = image.getbbox()
    if not bounds:
        raise AssertionError('生成了空帧')
    offset_y = SOLE - (bounds[3] - 1)
    if not offset_y:
        return image
    result = Image.new('RGBA', SIZE)
    result.paste(image, (0, offset_y))
    return result


def validate_frame(image, actor, action, index, palette):
    assert image.size == SIZE, (actor, action, index, image.size)
    assert image.getchannel('A').getextrema() == (0, 255), (actor, action, index, 'alpha')
    bounds = image.getbbox()
    assert bounds and bounds[3] - 1 == SOLE, (actor, action, index, bounds)
    colors = {color for color in image.getdata() if color[3]}
    assert colors <= palette, (actor, action, index, colors - palette)


def fallback_pose(name):
    return {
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
    }.get(name, [{'lean': -1, 'aF': (3, 2), 'aN': (-3, -3)},
                 {'lean': 1, 'aF': (4, 1), 'aN': (-3, -3)}])


def make_sheet(frames, max_index):
    sheet = Image.new('RGBA', (COLS * SIZE[0], math.ceil((max_index + 1) / COLS) * SIZE[1]))
    for index, frame in frames.items():
        sheet.paste(frame, (index % COLS * SIZE[0], index // COLS * SIZE[1]))
    return sheet


def bones_preview(still, setup, path):
    canvas = Image.new('RGBA', SIZE, (44, 48, 60, 255))
    canvas.alpha_composite(still)
    canvas = canvas.resize((800, 640), Image.Resampling.NEAREST)
    draw = ImageDraw.Draw(canvas)
    font = ImageFont.truetype('C:/Windows/Fonts/msyh.ttc', 15)
    colors = {'nearArm': '#40e0d0', 'farArm': '#ff9566', 'nearLeg': '#e9dd54', 'farLeg': '#c68cff'}
    for name, color in colors.items():
        points = setup[name]
        scaled = [(round(x * 10), round(y * 10)) for x, y in points]
        draw.line(scaled, fill=color, width=3, joint='curve')
        for label, (x, y) in zip(('肩/髋', '肘/膝', '腕/踝'), scaled):
            draw.ellipse((x - 4, y - 4, x + 4, y + 4), fill=color, outline='#111111', width=1)
            draw.text((x + 5, y - 10), label, font=font, fill=color, stroke_width=1, stroke_fill='#111111')
        draw.text((scaled[0][0] + 2, scaled[0][1] - 24), name, font=font, fill=color,
                  stroke_width=2, stroke_fill='#111111')
    for x in range(0, 81, 5):
        draw.line((x * 10, 0, x * 10, 640), fill=(180, 190, 205, 70), width=1)
        if x < 80:
            draw.text((x * 10 + 1, 1), str(x), font=font, fill='white')
    for y in range(0, 65, 5):
        draw.line((0, y * 10, 800, y * 10), fill=(180, 190, 205, 70), width=1)
        draw.text((1, y * 10 + 1), str(y), font=font, fill='white')
    canvas.convert('RGB').save(path)


def action_preview(actor, movement, move_actions, combat, combat_actions, out):
    order = [('idle', movement), ('walk', movement), ('dodge', movement)]
    order.extend((name, combat) for name in combat_actions)
    labels = {'idle': '待机', 'walk': '行走', 'dodge': '闪避', 'pose': '姿势', 'dream': '觉醒',
              'attack': '攻击', 'hurt': '受伤', 'guard': '防御', 'down': '倒地', 'sit': '坐下',
              'kneel': '跪姿', 'getup': '起身'}
    font = ImageFont.truetype('C:/Windows/Fonts/msyh.ttc', 18)
    row_h, cell_w, cell_h, gap = 154, 160, 128, 8
    rows = len(order)
    canvas = Image.new('RGBA', (COLS * cell_w + (COLS + 1) * gap, rows * row_h + gap), (37, 40, 49, 255))
    draw = ImageDraw.Draw(canvas)
    for row, (name, source) in enumerate(order):
        mapping = move_actions[name] if source is movement else combat_actions[name]
        indices = [item['index'] if isinstance(item, dict) else item for item in mapping]
        y0 = gap + row * row_h
        draw.text((gap, y0), f'{labels.get(name, name)}  {name}  ·  {len(indices)} 帧', font=font, fill='#f2d98c')
        for col, frame_index in enumerate(indices):
            source_x = frame_index % COLS * SIZE[0]
            source_y = frame_index // COLS * SIZE[1]
            frame = source.crop((source_x, source_y, source_x + SIZE[0], source_y + SIZE[1]))
            frame = frame.resize((cell_w, cell_h), Image.Resampling.NEAREST)
            x = gap + col * (cell_w + gap)
            y = y0 + 24
            draw.rectangle((x, y, x + cell_w - 1, y + cell_h - 1), fill=(53, 57, 68, 255))
            canvas.alpha_composite(frame, (x, y))
            draw.text((x + 3, y + 3), str(frame_index), font=ImageFont.truetype('C:/Windows/Fonts/arial.ttf', 14),
                      fill='white', stroke_width=1, stroke_fill='#171923')
    canvas.convert('RGB').save(out, optimize=True)


def write_gif(atlas, mapping, path):
    frames = []
    for item in mapping:
        index = item['index']
        frame = atlas.crop((index % COLS * SIZE[0], index // COLS * SIZE[1],
                            (index % COLS + 1) * SIZE[0], (index // COLS + 1) * SIZE[1]))
        background = Image.new('RGBA', SIZE, (48, 52, 64, 255))
        background.alpha_composite(frame)
        frames.append(background.resize((160, 128), Image.Resampling.NEAREST).convert('P', palette=Image.Palette.ADAPTIVE))
    frames[0].save(path, save_all=True, append_images=frames[1:], duration=[item['durationMs'] for item in mapping],
                   loop=0, disposal=2, optimize=False)


def map_entry(source, root_marker, top_key, actor, image_url):
    root_start = source.index(root_marker) + len(root_marker)
    root_end = json_value_end(source, root_start)
    root_entries = list(object_entries(source, root_start, root_end))
    if top_key is None:
        entries_start, entries_end = root_start, root_end
    else:
        _, entries_start, entries_end = next(entry for entry in root_entries if entry[0] == top_key)
    target = next(entry for entry in object_entries(source, entries_start, entries_end) if entry[0] == actor)
    actor_start, actor_end = target[1], target[2]
    old_actor = source[actor_start:actor_end]
    field = next(entry for entry in object_entries(source, actor_start, actor_end) if entry[0] == 'image')
    value_start, value_end = field[1], field[2]
    assert isinstance(json.loads(source[value_start:value_end]), str)
    replacement = json.dumps(image_url, ensure_ascii=False, separators=(',', ':'))
    updated = source[:value_start] + replacement + source[value_end:]
    return updated, old_actor, old_actor[:value_start - actor_start] + '"<图集>"' + old_actor[value_end - actor_start:]


def raw_actor_entries(source, root_marker, top_key):
    root_start = source.index(root_marker) + len(root_marker)
    root_end = json_value_end(source, root_start)
    if top_key is None:
        entries_start, entries_end = root_start, root_end
    else:
        _, entries_start, entries_end = next(entry for entry in object_entries(source, root_start, root_end)
                                              if entry[0] == top_key)
    return {key: source[start:end] for key, start, end in object_entries(source, entries_start, entries_end)}


def produce(args):
    game = P5 / '游戏'
    move_path = game / 'engine/body-remaster-data.js'
    meta_path = game / 'data/data_meta.js'
    move_source, move_root = js_data(move_path, 'window.JOJO_BODY_REMASTER=')
    meta_source, meta = js_data(meta_path, 'window.GAME_DATA = ')
    move_actions = move_root['actors']
    setups = load_setups()
    template = template_data(args.motion_js)
    actions_by_file, sources_by_file = {}, {}
    for group in ('crew', 'rivals'):
        path = game / f'engine/body-actions-{group}.js'
        sources_by_file[group], actions_by_file[group] = action_data(path)
    before_move_entries = raw_actor_entries(move_source, 'window.JOJO_BODY_REMASTER=', 'actors')
    before_action_entries = {group: raw_actor_entries(source,
        'Object.assign(window.P5_BODY_ACTIONS ||= {}, ', None) for group, source in sources_by_file.items()}
    originals = {}
    outputs = {}
    args.out.mkdir(parents=True, exist_ok=True)
    for actor in args.ids:
        still_path = args.stills / f'{actor}.png'
        still = Image.open(still_path).convert('RGBA')
        assert still.size == SIZE, f'{actor} 站姿不是 80×64'
        assert still.getchannel('A').getextrema() == (0, 255), f'{actor} 透明边不是 0/255'
        palette = {color for color in still.getdata() if color[3]}
        assert len(palette) <= 18 and min(y for y in range(64) if any(still.getpixel((x, y))[3] for x in range(80))) == 6
        assert max(y for y in range(64) if any(still.getpixel((x, y))[3] for x in range(80))) == SOLE
        setup = setups[actor]
        body, poses, _ = legacy.CAST[actor][1]()
        rig = masked_rig(still, setup, body)
        old_move = move_actions[actor]
        old_combat = actions_by_file['crew' if actor in actions_by_file['crew'] else 'rivals'][actor]
        assert old_move['actions'] == move_actions[actor]['actions']
        move_frames = {}
        motion_map = {name: next(item for item in template['actions'] if item['id'] == name)
                      for name in ('idle', 'walk', 'dodge')}
        reference = motion_map['walk']['frames'][0]['rig']
        scale = min(1, old_move['heightPx'] / 52)
        for name in ('idle', 'walk', 'dodge'):
            mapping = old_move['actions'][name]
            specs = motion_map[name]['frames']
            assert len(mapping) == len(specs), (actor, name, len(mapping), len(specs))
            for index, frame_spec in enumerate(specs):
                if name == 'idle' or 'rig' not in frame_spec:
                    frame = still.copy()
                else:
                    frame_pose = frame_spec['pose']
                    motion_scale = setup['walkScale' if name == 'walk' else 'dodgeScale']
                    targets = retarget(frame_spec['rig'], reference, setup, scale, motion_scale)
                    scaled_pose = dict(frame_pose)
                    for key in ('lean', 'drop', 'dy', 'bx'):
                        if key in scaled_pose:
                            scaled_pose[key] *= motion_scale
                    pose = movement_pose(rig, body, setup, targets, scaled_pose)
                    frame = rig.render(pose, actor, name, index)
                frame = legacy.lock_palette(align_sole(frame), still)
                validate_frame(frame, actor, name, index, palette)
                cell = mapping[index]['index']
                move_frames[cell] = frame
        move_sheet = make_sheet(move_frames, max(item['index'] for row in old_move['actions'].values() for item in row))
        assert move_sheet.size == (640, 192)

        combat_frames = {}
        combat_map = old_combat['actions']
        meta_actions = meta['chars'][actor]['animations']
        for name, indices in combat_map.items():
            if name in meta_actions:
                expected = meta_actions[name]['frames']
                assert expected == len(indices), (actor, name, expected, len(indices))
        for name, indices in combat_map.items():
            sequence = poses.get(name)
            sequence = sequence[0] if sequence else fallback_pose(name)
            for index, cell in enumerate(indices):
                pose = sequence[min(index, len(sequence) - 1)]
                frame = rig.render(pose, actor, name, index)
                frame = legacy.lock_palette(align_sole(frame), still)
                validate_frame(frame, actor, name, index, palette)
                combat_frames[cell] = frame
        max_combat = max(cell for cells in combat_map.values() for cell in cells)
        combat_sheet = make_sheet(combat_frames, max_combat)

        originals[actor] = (move_sheet, move_frames, combat_sheet, combat_frames, old_move, old_combat)
        outputs[actor] = {'move': png_url(move_sheet), 'combat': png_url(combat_sheet)}
        move_sheet.save(args.out / f'{actor}-movement.png')
        combat_sheet.resize((combat_sheet.width * 2, combat_sheet.height * 2), Image.Resampling.NEAREST).save(
            args.out / f'{actor}-combat-2x.png')
        bones_preview(still, setup, args.out / f'{actor}-bones-10x.png')

    move_updated = move_source
    untouched_move = {}
    for actor in args.ids:
        move_updated, raw, _ = map_entry(move_updated, 'window.JOJO_BODY_REMASTER=', 'actors', actor,
                                         outputs[actor]['move'])
        untouched_move[actor] = raw
    action_updated = dict(sources_by_file)
    untouched_actions = {}
    for group in ('crew', 'rivals'):
        for actor in args.ids:
            if actor not in actions_by_file[group]:
                continue
            action_updated[group], raw, _ = map_entry(action_updated[group],
                'Object.assign(window.P5_BODY_ACTIONS ||= {}, ', None, actor, outputs[actor]['combat'])
            untouched_actions[(group, actor)] = raw
    if args.install:
        move_path.write_text(move_updated, encoding='utf-8', newline='')
        for group, source in action_updated.items():
            (game / f'engine/body-actions-{group}.js').write_text(source, encoding='utf-8', newline='')
    after_move_entries = raw_actor_entries(move_updated, 'window.JOJO_BODY_REMASTER=', 'actors')
    after_action_entries = {group: raw_actor_entries(source,
        'Object.assign(window.P5_BODY_ACTIONS ||= {}, ', None) for group, source in action_updated.items()}
    unchanged_move_entries = {actor: before_move_entries[actor] == after_move_entries[actor]
                              for actor in before_move_entries if actor not in args.ids}
    unchanged_action_entries = {group: all(before_action_entries[group][actor] == after_action_entries[group][actor]
                                           for actor in before_action_entries[group] if actor not in args.ids)
                                for group in before_action_entries}
    for actor in args.ids:
        sheet, move_frames, combat_sheet, combat_frames, old_move, old_combat = originals[actor]
        action_preview(actor, sheet, old_move['actions'], combat_sheet, old_combat['actions'],
                       args.out / f'{actor}-all-actions-2x.png')
        write_gif(sheet, old_move['actions']['idle'], args.out / f'{actor}-idle.gif')
        write_gif(sheet, old_move['actions']['walk'], args.out / f'{actor}-walk.gif')
    result = {
        'actors': list(args.ids),
        'installed': bool(args.install),
        'sourceStillDirectory': str(args.stills),
        'motionTemplate': str(args.motion_js),
        'moveImageBytesReplaced': {actor: len(outputs[actor]['move']) for actor in args.ids},
        'combatImageBytesReplaced': {actor: len(outputs[actor]['combat']) for actor in args.ids},
        'unchangedMoveMappings': all(originals[actor][4]['actions'] == move_actions[actor]['actions'] for actor in args.ids),
        'unchangedCombatMappings': all(originals[actor][5]['actions'] == actions_by_file['crew' if actor in actions_by_file['crew'] else 'rivals'][actor]['actions'] for actor in args.ids),
        'untouchedMoveActors': sorted(set(move_actions) - set(args.ids)),
        'untouchedCombatActors': sorted(set().union(*(set(entries) for entries in actions_by_file.values())) - set(args.ids)),
        'untouchedMoveEntriesByteIdentical': all(unchanged_move_entries.values()),
        'untouchedCombatEntriesByteIdentical': unchanged_action_entries,
    }
    (args.out / 'build-report.json').write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(json.dumps(result, ensure_ascii=False, indent=2))


def main():
    parser = argparse.ArgumentParser(description='按 80×64 右侧站姿生成并接入第五部人物图集')
    parser.add_argument('--stills', type=Path, required=True, help='80×64 透明站姿目录，只读')
    parser.add_argument('--motion-js', type=Path, required=True, help='徐伦模板求解文件 motion.js，只读')
    parser.add_argument('--out', type=Path, required=True, help='图集预览与验收文件输出目录')
    parser.add_argument('--ids', nargs='+', choices=IDS, default=list(IDS))
    parser.add_argument('--install', action='store_true', help='将图集写入对应第五部数据条目')
    args = parser.parse_args()
    produce(args)


if __name__ == '__main__':
    main()
