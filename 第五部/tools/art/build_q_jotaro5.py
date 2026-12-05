"""把内置生图切成第五部承太郎的 Q 版图集；只处理已有像素，不绘制人物。"""
import base64
import io
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import label

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / 'assets/q-source/jotaro4'
OUT = ROOT / 'assets/chars-q/jotaro4'
REVIEW = ROOT / 'docs/ai/context/20261205-人物Q版核验'
NEAREST = Image.Resampling.NEAREST
PALETTE = ['111512', '1b2522', 'ffcc9b', 'f3b583', 'd89868', 'f8f8f8', 'dedbe4',
           'ada9bd', '4c4c55', 'ffdc72', 'cfa144', '97703c', '18515b', '287b88',
           '3e9ba4', '714695', 'a264bd', '303e60']


def clean(image):
    pixels = np.asarray(image.convert('RGBA')).copy()
    groups, _ = label(pixels[:, :, 3] >= 128)
    sizes = np.bincount(groups.ravel())
    sizes[0] = 0
    keep = groups == sizes.argmax()
    pixels[:, :, 3] = np.where(keep, 255, 0)
    pixels[~keep] = 0
    result = Image.fromarray(pixels)
    return result.crop(result.getbbox())


def quantize(image):
    pixels = np.asarray(image.convert('RGBA')).copy()
    visible = pixels[:, :, 3] >= 128
    approved = set(Image.open(SOURCE / 'approved.png').convert('RGBA').getdata())
    palette = np.array([list(bytes.fromhex(color)) for color in PALETTE
                        if (*bytes.fromhex(color), 255) in approved], dtype=np.int32)
    colors = pixels[:, :, :3][visible].astype(np.int32)
    selected = ((colors[:, None] - palette[None]) ** 2).sum(axis=2).argmin(axis=1)
    pixels[:, :, :3][visible] = palette[selected]
    pixels[:, :, 3] = np.where(visible, 255, 0)
    pixels[~visible] = 0
    return Image.fromarray(pixels)


def split(name, columns, rows):
    sheet = Image.open(SOURCE / name).convert('RGBA')
    return [clean(sheet.crop((round(x * sheet.width / columns), round(y * sheet.height / rows),
                              round((x + 1) * sheet.width / columns), round((y + 1) * sheet.height / rows))))
            for y in range(rows) for x in range(columns)]


def cel(crop, scale, lying=False):
    size = tuple(max(1, round(side * scale)) for side in crop.size)
    sprite = quantize(crop.resize(size, NEAREST))
    y, x = np.where(np.asarray(sprite)[:, :, 3] > 0)
    # 用鞋底中心登记脚点，倒地则以完整人物中心登记，避免外套宽度造成抖动。
    feet = x[y >= y.max() - 2]
    center = round((int(feet.min()) + int(feet.max())) / 2) if not lying else sprite.width // 2
    left, top = 38 - center, 59 - sprite.height
    assert left > 0 and left + sprite.width < 80 and top >= 0, (left, top, sprite.size)
    result = Image.new('RGBA', (80, 64))
    result.alpha_composite(sprite, (left, top))
    return result


def sheet(frames, columns=8):
    result = Image.new('RGBA', (columns * 80, ((len(frames) + columns - 1) // columns) * 64))
    for index, frame in enumerate(frames):
        result.paste(frame, (index % columns * 80, index // columns * 64))
    return result


def uri(image):
    output = io.BytesIO()
    image.save(output, 'PNG', optimize=True)
    return 'data:image/png;base64,' + base64.b64encode(output.getvalue()).decode('ascii')


def portrait(crop, size, height):
    core = quantize(crop.resize((round(crop.width * height / crop.height), height), NEAREST))
    result = Image.new('RGBA', size)
    result.alpha_composite(core, ((size[0] - core.width) // 2, size[1] - core.height))
    return result


def read(path):
    return json.loads(path.read_text(encoding='utf-8').split('=', 1)[1].strip().removesuffix(';'))


def save_json(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    REVIEW.mkdir(parents=True, exist_ok=True)
    motion_raw = split('motion-generated.png', 4, 4)
    action_raw = split('actions-generated.png', 4, 4)
    # 每张图集只量一次站姿倍率；蹲姿、踢击和倒地不能单独拉回站姿高度。
    motion_scale = 54 / max(frame.height for frame in motion_raw[:4])
    action_scale = 53 / action_raw[15].height
    walk_scale = 53 / max(frame.height for frame in motion_raw[4:12])
    motion = [cel(frame, walk_scale if 4 <= index < 12 else motion_scale)
              for index, frame in enumerate(motion_raw)]
    motion[0] = Image.open(SOURCE / 'approved.png').convert('RGBA')
    motion += [cel(frame, action_scale) for frame in action_raw[:2]]
    combat = [cel(frame, action_scale, index == 9) for index, frame in enumerate(action_raw[2:15])]
    names = {'point': [0, 1], 'pose': [2, 3], 'shock': [4], 'hurt': [5], 'guard': [6],
             'kick': [7, 8], 'down': [9], 'sit': [10], 'kneel': [11], 'getup': [12]}
    motion_sheet, action_sheet = sheet(motion), sheet(combat)
    motion_sheet.save(OUT / 'motion.png')
    action_sheet.save(OUT / 'actions.png')
    spec = {'cell': {'width': 80, 'height': 64}, 'pivot': {'x': 38, 'y': 59}, 'columns': 8,
            'heightPx': 54, 'actions': {
                'idle': [{'index': i, 'durationMs': t} for i, t in enumerate([180, 195, 80, 245])],
                'walk': [{'index': i, 'durationMs': 70} for i in range(4, 12)],
                'dodge': [{'index': i, 'durationMs': t} for i, t in zip(range(12, 18), [48, 62, 52, 65, 75, 105])]}}
    save_json(OUT / 'manifest.json', {'motion': spec, 'actions': names})
    spec['image'] = uri(motion_sheet)
    path = ROOT / '游戏/engine/body-actions-story.js'
    old = path.read_text(encoding='utf-8')
    start, end = old.index(', ') + 2, old.rindex(');')
    data = json.loads(old[start:end])
    data['jotaro4'] = {'image': uri(action_sheet), 'actions': names, 'motion': spec}
    path.write_text(old[:start] + json.dumps(data, separators=(',', ':')) + old[end:], encoding='utf-8')

    # 同步旧 Atlas 入口的本地副本，加载回退、碎片和表情均不再露出旧人物。
    shared = ROOT / 'tools/shared_art'
    metadata_path = shared / 'characters.json'
    metadata = json.loads(metadata_path.read_text(encoding='utf-8'))
    character = metadata['chars']['jotaro4']
    character['cell'], character['pivot'] = [80, 64], [38, 59]
    fallback = Image.new('RGBA', (4 * 80, 11 * 64))
    rows = [motion[:2], [motion[i] for i in (4, 6, 8, 10)], [motion[i] for i in (4, 6, 8, 10)],
            combat[:2], combat[2:4], combat[4:5], combat[5:6], motion[15:16], combat[6:7], combat[7:9], combat[9:10]]
    for row, frames in enumerate(rows):
        for column, frame in enumerate(frames):
            fallback.paste(frame, (column * 80, row * 64))
    fallback.save(shared / 'chars/jotaro4.png')
    expressions = split('heads-generated.png', 4, 2)
    for index, frame in enumerate(expressions):
        emotion = ['normal', 'rage', 'smile', 'shock'][index // 2]
        portrait(frame, (32, 32), 30).save(shared / f'heads/jotaro4/{emotion}_{index % 2}.png')
    for role, index, size, height in [('dialogue', 0, (34, 34), 32), ('vs', 0, (120, 122), 116),
                                      ('ultimate', 2, (120, 106), 100)]:
        portrait(expressions[index], size, height).save(ROOT / f'assets/portraits-q/jotaro4-{role}.png')
    metadata_path.write_text(json.dumps(metadata, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')

    labels = [f'{name}:{i}' for name, frames in spec['actions'].items() for i, _ in enumerate(frames)]
    labels += [f'{name}:{i}' for name, frames in names.items() for i, _ in enumerate(frames)]
    board = Image.new('RGB', (8 * 240, 4 * 218), '#d6d8df')
    draw = ImageDraw.Draw(board)
    font = ImageFont.truetype('C:/Windows/Fonts/msyh.ttc', 16)
    report = []
    for index, (name, frame) in enumerate(zip(labels, motion + combat)):
        x, y = index % 8 * 240, index // 8 * 218
        view = frame.resize((240, 192), NEAREST)
        board.paste(view, (x, y), view)
        draw.text((x + 4, y + 192), name, font=font, fill='#111512')
        colors = {p[:3] for p in frame.getdata() if p[3]}
        bounds = frame.getbbox()
        assert len(colors) <= 18 and set(frame.getchannel('A').getdata()) == {0, 255}
        assert bounds[3] == 59 and bounds[0] > 0 and bounds[2] < 80
        report.append({'action': name, 'bounds': bounds, 'height': bounds[3] - bounds[1], 'colors': len(colors)})
    board.save(REVIEW / '承太郎_全部动作.png')
    save_json(REVIEW / '像素检查.json', {'frames': report, 'motionScale': motion_scale, 'actionScale': action_scale})
    print('承太郎：18 个移动帧、13 个动作帧、8 个表情头像、3 张用途人像；全部本地第五部内输出')


if __name__ == '__main__':
    main()
