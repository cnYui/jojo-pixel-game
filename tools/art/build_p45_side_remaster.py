
"""按原图集脚点与动作帧布局烘焙第四、五部的小体型角色、载具和替身新稿。"""
from __future__ import annotations

import argparse
import base64
import io
import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageFont


ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / 'art' / 'p45-side-remaster'
PARTS = {4: ('第四部', 4, 4), 5: ('第五部', 3, 2)}
SCALE = 2
NEAREST = Image.Resampling.NEAREST
PART4_NAMES = {
    'nijimura_dad': '虹村兄弟的父亲', 'shizuka': '乔斯达·静', 'arnold': '阿诺德',
    'mushikui': '虫食', 'rat_a': '老鼠', 'badco_tank': '坏公司·坦克',
    'badco_heli': '坏公司·直升机', 'hermit': '隐者之紫', 'sha': '枯萎穿心攻击',
}
PART5_NAMES = {'metallica': '金属制品', 'beachboy': '沙滩男孩'}
LABELS = PART4_NAMES | PART5_NAMES
# 每个行号对应本次重画的状态，动作节拍、帧数、朝向、大小、碰撞与脚点仍来自游戏。
PART4_CELS = {
    'nijimura_dad': (0, {'hug': (9,)}),
    'shizuka': (1, {'cry': (10,)}),
    'arnold': (2, {'run': (11, 2, 11, 2), 'walk': (2, 11, 2, 11), 'sit': (12,), 'bite': (2, 13)}),
    'mushikui': (3, {'aim': (14,), 'fire': (14,), 'hurt': (14,), 'down': (14,)}),
    'rat_a': (4, {'aim': (15,), 'fire': (15,), 'hurt': (15,), 'down': (15,)}),
    'badco_tank': (5, {}),
    'badco_heli': (6, {}),
    'hermit': (7, {}),
    'sha': (8, {}),
}
PART5_CELS = {
    'metallica': (0, {'attack': (1, 1, 2), 'pose': (2,)}),
    'beachboy': (3, {'attack': (5, 4, 4), 'pose': (5,)}),
}
CELS = {4: PART4_CELS, 5: PART5_CELS}
PROFILES = {
    4: {'shizuka': (0.12, 0.05, 0.89, 0.82), 'arnold': (0.56, 0, 1, 0.63),
        'mushikui': (.56, .08, 1, .71), 'badco_tank': (0, 0, 1, 1),
        'badco_heli': (0, 0, 1, 1), 'hermit': (0, 0, 1, 1)},
    5: {actor: (0, 0, 1, 1) for actor in PART5_NAMES},
}


def game(part):
    return ROOT / PARTS[part][0] / '游戏'


def read_object(path, marker):
    text = path.read_text(encoding='utf-8').split(marker, 1)[1].lstrip()
    return json.JSONDecoder().raw_decode(text)[0]


def capture_geometry():
    # 原图仅用于记录每个动作帧的占位矩形。之后重建只需要新画稿和几何表。
    layouts = {}
    for part, acts in CELS.items():
        folder = game(part) / 'data'
        characters = read_object(folder / 'data_meta.js', '=')['chars']
        images = read_object(folder / 'img_core.js', 'Object.assign(D.img,')
        layouts[part] = {}
        for cid in acts:
            spec = characters[cid]
            w, h = spec['cell']
            catalog = Image.open(io.BytesIO(base64.b64decode(images[spec['image']].split(',', 1)[1]))).convert('RGBA')
            animations = {}
            for name, clip in spec['animations'].items():
                row = clip['row']
                boxes = []
                for i in range(clip['frames']):
                    tile = catalog.crop((i * w, row * h, (i + 1) * w, (row + 1) * h))
                    boxes.append(tile.getbbox())
                if not all(boxes):
                    # 个别特效帧原本透明，保留时钟但沿用同一动作的有形占位。
                    default = next((box for box in boxes if box), (0, 0, w, h))
                    boxes = [box or default for box in boxes]
                animations[name] = {'row': row, 'boxes': boxes}
            layouts[part][cid] = {'image': spec['image'], 'cell': spec['cell'], 'pivot': spec['pivot'],
                                  'animations': animations}
    (SOURCE / 'layout.json').write_text(json.dumps(layouts, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def crop_contact(part):
    _, columns, rows = PARTS[part]
    sheet = Image.open(SOURCE / f'part{part}.png').convert('RGBA')
    cuts = []
    for row in range(rows):
        for col in range(columns):
            if part == 4 and (row, col) == (2, 0):
                # 战斗和剧情统一使用二维正侧稿，HUD 沿用已核准的头像。
                region = Image.open(SOURCE / 'sha.png').convert('RGBA')
            else:
                region = sheet.crop((col * sheet.width // columns, row * sheet.height // rows,
                                     (col + 1) * sheet.width // columns, (row + 1) * sheet.height // rows))
            # 鱼线和直升机旋翼很细，降低输入阈值保住线段，再按像素硬边输出。
            threshold = 115 if (part == 5 and row == 1) or (part == 4 and (row, col) == (1, 2)) else 228
            region.putalpha(region.getchannel('A').point(lambda v: 255 if v >= threshold else 0))
            bounds = region.getbbox()
            if not bounds:
                raise ValueError(f'第 {part} 部新稿第 {row + 1} 行第 {col + 1} 格为空')
            region = region.crop(bounds)
            alpha = region.getchannel('A')
            region = region.convert('RGB').quantize(colors=54, dither=Image.Dither.NONE).convert('RGBA')
            region.putalpha(alpha)
            cuts.append(region)
    return cuts


def fit(image, width, height, keep_fine_lines=False):
    scale = min(width / image.width, height / image.height)
    size = (max(1, round(image.width * scale)), max(1, round(image.height * scale)))
    if not keep_fine_lines or scale >= 1:
        return image.resize(size, NEAREST)
    resized = image.resize(size, Image.Resampling.BOX)
    alpha = resized.getchannel('A').point(lambda v: 255 if v >= 54 else 0)
    resized.putalpha(alpha)
    return resized


def accent(frame, cid, action, index, position):
    draw = ImageDraw.Draw(frame)
    left, top, right, bottom = position
    if cid in ('badco_tank', 'badco_heli') and action == 'fire' and index == 0:
        x, y = min(frame.width - 5, right - 2), top + (bottom - top) // 3
        draw.polygon([(x, y), (x + 4, y - 2), (x + 3, y), (x + 4, y + 2)], fill='#ffd586')
        draw.point((x + 2, y), fill='#fff0c5')
    if cid == 'sha' and action == 'walk':
        # 仅让侧面履带的下沿高光移动，车轮与外轮廓保持同一水平投影。
        width = right - left
        for x in range(left + round(width * .16), left + round(width * .80)):
            y = bottom - 2
            r, g, b, alpha = frame.getpixel((x, y))
            if alpha == 255 and max(r, g, b) < 110 and (x + index) % 3 == 0:
                draw.point((x, y), fill=(r + 14, g + 14, b + 14, 255))
    if cid == 'sha' and action == 'boom':
        cx, cy = (left + right) // 2, (top + bottom) // 2
        radius = 6 + 3 * index
        draw.polygon([(cx - 2, cy), (cx - radius, cy - 6), (cx - 2, cy - 4),
                      (cx + 1, cy - radius), (cx + 4, cy - 3), (cx + radius, cy - 1),
                      (cx + 5, cy + 2), (cx + 2, cy + radius), (cx - 2, cy + 4),
                      (cx - radius, cy + 6)], fill='#f08a45', outline='#723e45')
        draw.ellipse((cx - 3, cy - 3, cx + 3, cy + 3), fill='#fff0bc')


def draw_cell(cid, action, index, art, model, box):
    w, h = [n * SCALE for n in model['cell']]
    left, top, right, bottom = [n * SCALE for n in box]
    if action in ('hurt', 'down'):
        # 受击与倒地使用同一新设计，保持低姿势，不借用其它角色的图集。
        angle = 9 if action == 'hurt' else (28 if cid in ('badco_tank', 'badco_heli') else 55)
        if cid != 'sha':
            art = art.rotate(angle, NEAREST, expand=True)
            art = art.crop(art.getbbox())
        art = ImageEnhance.Brightness(art).enhance(.8)
    if action == 'walk' and cid in ('mushikui', 'rat_a') and index % 2:
        art = art.rotate(-6, NEAREST, expand=True)
        art = art.crop(art.getbbox())
    if action == 'attack' and cid == 'beachboy' and index == 0:
        art = art.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    frame = Image.new('RGBA', (w, h))
    sprite = fit(art, right - left, bottom - top, cid in ('beachboy', 'badco_heli', 'hermit'))
    x = left + (right - left - sprite.width) // 2
    y = bottom - sprite.height
    frame.alpha_composite(sprite, (x, y))
    accent(frame, cid, action, index, (x, y, x + sprite.width, bottom))
    return frame


def atlas(cid, model, sprites, choices):
    w, h = [n * SCALE for n in model['cell']]
    rows = max(clip['row'] for clip in model['animations'].values()) + 1
    cols = max(len(clip['boxes']) for clip in model['animations'].values())
    result = Image.new('RGBA', (w * cols, h * rows))
    default, overrides = choices
    previews = {}
    for name, clip in model['animations'].items():
        variants = overrides.get(name, (default,))
        for index, box in enumerate(clip['boxes']):
            variant = variants[index % len(variants)]
            frame = draw_cell(cid, name, index, sprites[variant], model, box)
            assert frame.getbbox(), (cid, name, index)
            result.alpha_composite(frame, (index * w, clip['row'] * h))
            previews.setdefault(name, []).append(frame)
    return result, previews


def uri(image):
    buffer = io.BytesIO()
    image.save(buffer, 'PNG', optimize=True)
    return 'data:image/png;base64,' + base64.b64encode(buffer.getvalue()).decode('ascii')


def portrait(art, fraction):
    w, h = art.size
    cut = art.crop(tuple(round(v * (w if i % 2 == 0 else h)) for i, v in enumerate(fraction)))
    sprite = fit(cut, 30, 29)
    canvas = Image.new('RGBA', (32, 32))
    canvas.alpha_composite(sprite, ((32 - sprite.width) // 2, 31 - sprite.height))
    return uri(canvas)


def head_updates(part, cid, sprites, variants, roster):
    profile = PROFILES[part].get(cid)
    if profile is None:
        return
    art = sprites[variants[0]]
    frames = portrait(art, profile)
    for actor in (cid, 'fin_arnold') if cid == 'arnold' else (cid,):
        for emotion, keys in roster[actor].get('heads', {}).items():
            # 本批统一普通肖像；仍区分原来独立存在的惊讶或愤怒表情。
            source = art
            if emotion == 'shock' and cid == 'shizuka':
                source = sprites[10]
            if part == 5 and emotion in ('rage', 'shock'):
                action = 'attack' if emotion == 'rage' else 'pose'
                source = sprites[variants[1][action][0]]
            if emotion != 'normal' and source is art and part == 4:
                continue
            image = frames if source is art else portrait(source, profile)
            yield from ((key, image) for key in keys)


def write_bundle(part, images, sources, hud):
    def js(value):
        return json.dumps(value, ensure_ascii=False, separators=(',', ':'))

    file = game(part) / 'data' / 'side-remaster.js'
    lines = [
        '// 四、五部场景角色、载具和替身新图，由 tools/art/build_p45_side_remaster.py 生成。',
        '(() => {',
        "  'use strict';",
        '  const D = window.GAME_DATA;',
        '  D.sideRemaster = ' + js({'scale': SCALE, 'sources': sources}) + ';',
        '  Object.assign(D.img,' + js(images) + ');',
        '  const hud = ' + js(hud) + ';',
        '  const faces = D.hudPortraits || D.hudFaces;',
        '  if (faces) for (const [id, image] of Object.entries(hud)) faces[id] = { image, front: true };',
    ]
    if part == 4:
        lines += [
            '  // 台词或特写要用头像时，也指向已经确认的蓝色正面造型。',
            '  const shaFront = D.hudPortraits?.sha?.image;',
            '  if (shaFront && D.img[shaFront]) D.chars.sha.heads.normal = [shaFront, shaFront];',
        ]
    lines += [
        '  for (const key of ' + js(list(images)) + ') {',
        '    if (D.missingArt?.[key]) delete D.missingArt[key];',
        '    if (!D.packKeys.core.includes(key)) D.packKeys.core.push(key);',
        '  }',
        '})();',
    ]
    file.write_text('\n'.join(lines) + '\n', encoding='utf-8', newline='\n')


def write_preview(rows, output):
    w, h = 840, 135
    page = Image.new('RGBA', (w, h * len(rows)), '#efebe3')
    draw = ImageDraw.Draw(page)
    labels = ImageFont.truetype('msyh.ttc', 18)
    sub = ImageFont.truetype('msyh.ttc', 14)
    for row, (part, cid, slots) in enumerate(rows):
        y = row * h
        draw.text((18, y + 30), LABELS[cid], font=labels, fill='#2c2431')
        draw.text((18, y + 62), f'第 {part} 部 · {cid}', font=sub, fill='#605760')
        for col, (caption, frame) in enumerate(slots[:4]):
            x = 225 + col * 145
            image = fit(frame.crop(frame.getbbox()), 112, 93)
            page.alpha_composite(image, (x + (112 - image.width) // 2, y + 3 + (93 - image.height) // 2))
            draw.text((x + 16, y + 105), caption, fill='#605760', font=sub)
        draw.line((0, y + h - 1, w, y + h - 1), fill='#d9d2c7')
    page.convert('RGB').save(output)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--capture-layout', action='store_true')
    parser.add_argument('--preview', type=Path)
    args = parser.parse_args()
    if args.capture_layout:
        capture_geometry()
        return
    layouts = json.loads((SOURCE / 'layout.json').read_text(encoding='utf-8'))
    rows = []
    for part, choices in CELS.items():
        sprites = crop_contact(part)
        roster = read_object(game(part) / 'data' / 'data_meta.js', '=')['chars']
        images, sources, hud = {}, {}, {}
        for cid, variants in choices.items():
            model = layouts[str(part)][cid]
            key = model['image']
            sheet, frames = atlas(cid, model, sprites, variants)
            high = 'side-remaster/' + key
            images[key] = uri(sheet.resize((sheet.width // SCALE, sheet.height // SCALE), NEAREST))
            images[high] = uri(sheet)
            sources[key] = high
            updated = dict(head_updates(part, cid, sprites, variants, roster))
            images.update(updated)
            for actor in (cid, 'fin_arnold') if cid == 'arnold' else (cid,):
                heads = roster[actor].get('heads', {}).get('normal', [])
                if heads and heads[0] in updated:
                    hud[actor] = heads[0]
            selection = [(action, clip[0]) for action, clip in frames.items()]
            rows.append((part, cid, selection))
        write_bundle(part, images, sources, hud)
        print(f'第 {part} 部：{len(sources)} 套新图集，{len(images)} 项载入资源')
    if args.preview:
        write_preview(rows, args.preview)


if __name__ == '__main__':
    main()
