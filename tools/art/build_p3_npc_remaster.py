
"""从第三部新绘人物图集烘焙索引内原动作，并生成 2 倍精度的场景贴图。"""
from __future__ import annotations

import argparse
import base64
import io
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance
from scipy.ndimage import label


ROOT = Path(__file__).resolve().parents[2]
GROUPS = {
    'hotel': ('npc_bellhop', 'npc_cat', 'npc_dealer', 'npc_fortune', 'npc_hk_granny',
              'npc_hk_owner', 'npc_hk_passer_a', 'npc_hk_passer_b'),
    'travel': ('npc_islander', 'npc_kid', 'npc_merchant', 'npc_nurse', 'npc_passenger_a',
               'npc_passenger_b', 'npc_passenger_c', 'npc_passenger_d'),
    'street': ('npc_police', 'npc_sailor', 'npc_spw', 'npc_stewardess', 'npc_student_f_a',
               'npc_student_f_b', 'npc_student_m', 'npc_townsfolk'),
    'scene': ('npc_villager_f', 'npc_cow', 's06_pilot_ko', 's09_man', 's09_man2',
              's09_woman', 's10_sunguy', 's19_medic'),
}
PIXEL_SCALE = 2
NEAREST = Image.Resampling.NEAREST
ANIMATED_HEAD = {'talk', 'portrait', 'possessed', 'portrait_possessed', 'portrait_india'}
FALLEN = {'down', 'faint'}
INK = (41, 29, 39, 255)
# 按生成稿逐个记录下颌位置，统一成年人体比例，同时保留儿童和坐姿的差异。
ADULT_HEADS_TALL = 2.85
CHILD_HEADS_TALL = 2.60
NECK = {
    'npc_bellhop': .38, 'npc_dealer': .35, 'npc_fortune': .42,
    'npc_hk_granny': .37, 'npc_hk_owner': .36, 'npc_hk_passer_a': .36,
    'npc_hk_passer_b': .38, 'npc_islander': .36, 'npc_kid': .35,
    'npc_merchant': .40, 'npc_nurse': .36, 'npc_police': .40, 'npc_police_india': .30,
    'npc_sailor': .39, 'npc_spw': .37, 'npc_stewardess': .37,
    'npc_student_f_a': .37, 'npc_student_f_b': .37, 'npc_student_m': .36,
    'npc_townsfolk': .40, 'npc_villager_f': .38, 's09_man': .37,
    's09_man2': .37, 's09_woman': .38, 's10_sunguy': .33, 's19_medic': .36,
}
CHILDREN = {'npc_kid', 'npc_student_f_a', 'npc_student_f_b', 'npc_student_m'}


def read_meta(name):
    return json.loads((ROOT / 'tools' / '_meta' / f'{name}.json').read_text('utf-8'))


def frames():
    for part, ids in GROUPS.items():
        image = Image.open(ROOT / 'art' / 'p3-npc-remaster' / f'{part}.png').convert('RGBA')
        for index, actor in enumerate(ids):
            row, col = index // 2, index % 2 * 2
            cuts = []
            for x in (col, col + 1):
                cell = image.crop((x * image.width // 4, row * image.height // 4,
                                   (x + 1) * image.width // 4, (row + 1) * image.height // 4))
                cuts.append(clean_alpha(cell, actor))
            yield actor, cuts


def special_frames():
    image = Image.open(ROOT / 'art' / 'p3-npc-remaster' / 'variants.png').convert('RGBA')
    w, h = image.width // 2, image.height // 2
    cut = [clean_alpha(image.crop((col * w, row * h, (col + 1) * w, (row + 1) * h)), name)
           for row, col, name in [(0, 0, '印度警察侧身'), (0, 1, '印度警察头像'),
                                  (1, 0, '猫行走'), (1, 1, '猫进食')]]
    return {
        'india': (unify_head_ratio('npc_police_india', cut[0]), cut[1]),
        'cat_walk': cut[2], 'cat_eat': cut[3],
    }


def clean_alpha(image, actor):
    pixels = np.array(image)
    mask = pixels[:, :, 3] >= 234
    labels, count = label(mask, np.ones((3, 3), dtype=np.uint8))
    if not count:
        raise ValueError(f'{actor} 原画为空')
    sizes = np.bincount(labels.ravel(), minlength=count + 1)
    sizes[0] = 0
    main = labels == sizes.argmax()
    pixels[:, :, 3] = main * 255
    pixels[~main, :3] = 0
    clean = Image.fromarray(pixels)
    return clean.crop(clean.getbbox())


def pixel_grid(image, height, max_width, colours):
    ratio = min(height / image.height, max_width / image.width)
    size = (max(1, round(image.width * ratio)), max(1, round(image.height * ratio)))
    cell = image.resize(size, NEAREST)
    mask = cell.getchannel('A')
    rgb = cell.convert('RGB').quantize(colors=colours, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    cell = rgb.convert('RGBA')
    cell.putalpha(mask)
    return cell


def tighten(image):
    bounds = image.getbbox()
    return image.crop(bounds) if bounds else image


def unify_head_ratio(actor, side):
    if actor not in NECK:
        return side
    w, h = side.size
    neck = round(h * NECK[actor])
    wanted = round(h / (CHILD_HEADS_TALL if actor in CHILDREN else ADULT_HEADS_TALL))
    upper = side.crop((0, 0, w, neck)).resize((w, wanted), NEAREST)
    lower = side.crop((0, neck, w, h)).resize((w, h - wanted), NEAREST)
    canvas = Image.new('RGBA', (w, h))
    put(canvas, upper, 0, 0)
    put(canvas, lower, 0, wanted)
    return tighten(canvas)


def fit(image, w, h):
    scale = min(w / image.width, h / image.height)
    if scale >= 1:
        return image
    return image.resize((max(1, round(image.width * scale)), max(1, round(image.height * scale))), NEAREST)


def put(canvas, art, x, y):
    canvas.alpha_composite(art, (round(x), round(y)))


def walk(art, stride, flicker):
    w, h = art.size
    split = round(h * (0.69 if w < h else 0.62))
    legs = art.crop((0, split, w, h))
    shin = max(1, legs.height - 1)
    offset = max(2, round(abs(stride) * h * 0.12))
    signed = offset if stride > 0 else -offset
    spread = abs(signed)
    canvas = Image.new('RGBA', (w + 2 * spread, h + 2))
    if abs(stride) > 0.05:
        # 只变形腰以下的像素。远脚投暗一档，腰和衣领保留绘制稿的轮廓。
        def step(direction, image):
            return image.transform((w + 2 * spread, legs.height), Image.Transform.AFFINE,
                                   (1, -direction / shin, -spread, 0, 1, 0), NEAREST)
        darker = ImageEnhance.Brightness(legs).enhance(.76)
        put(canvas, step(-signed, darker), 0, split)
        put(canvas, step(signed, legs), 0, split - flicker)
    else:
        put(canvas, legs, spread, split - flicker)
    put(canvas, art.crop((0, 0, w, split + 1)), spread, -flicker)
    return tighten(canvas)


def gesture(art, name, phase):
    w, h = art.size
    if name in FALLEN:
        return tighten(art.rotate(83 if phase < .5 else 89, NEAREST, expand=True))
    if name in ('slump', 'bow', 'hurt', 'shock'):
        return tighten(art.rotate(-(17 if name != 'shock' else 10), NEAREST, expand=True))
    if name in ('lick', 'eat'):
        return tighten(art.rotate(-round(4 + phase * 10), NEAREST, expand=True))
    if name in ('read', 'deal', 'cheer', 'stab'):
        canvas = art.copy()
        draw = ImageDraw.Draw(canvas)
        extent = max(2, w // 5)
        y = int(h * (.48 if name == 'cheer' else .63))
        x = min(w - 1, round(w * .67))
        y2 = y - max(1, int(h * (.20 if name == 'cheer' else .08)))
        draw.line((x, y, min(w - 2, x + extent), y2), fill=INK, width=max(3, w // 7))
        draw.line((x, y, min(w - 2, x + extent), y2), fill=(216, 155, 121, 255), width=max(1, w // 10))
        if name in ('read', 'deal', 'stab'):
            px = min(w - 2, x + extent)
            tip = min(w - 1, px + max(2, w // 6))
            draw.line((px, y2 - 2, tip, y2 - max(2, int(phase * 5))), fill=INK, width=3)
            draw.line((px, y2 - 2, tip, y2 - max(2, int(phase * 5))), fill=(233, 227, 212, 255))
        return canvas
    if name == 'possessed':
        canvas = art.copy()
        ImageDraw.Draw(canvas).point((int(w * .82), int(h * .26)), fill=(157, 55, 82, 255))
        return canvas
    return art


def face(art, width, height, expr, index, count):
    sprite = pixel_grid(art, height - 1, width - 2, 38)
    canvas = Image.new('RGBA', (width, height))
    x,y = (width - sprite.width) // 2, height - sprite.height
    put(canvas, sprite, x, y)
    draw = ImageDraw.Draw(canvas)
    if expr == 'possessed':
        eye_x, eye_y = x + round(sprite.width * .43), y + round(sprite.height * .51)
        draw.point((eye_x, eye_y), fill=(190, 47, 72, 255))
        draw.point((eye_x + max(2, sprite.width // 6), eye_y), fill=(190, 47, 72, 255))
    if count > 1 and index % 2:
        mx, my = x + sprite.width // 2, y + round(sprite.height * .66)
        draw.line((mx - max(1, width // 32), my, mx + max(1, width // 32), my), fill=INK)
        if width >= 42:
            draw.line((mx - 1, my + 1, mx + 1, my + 1), fill=(140, 77, 86, 255))
    return canvas


def action_sprite(side, portrait, actor, name, frame, n, width, height, pivot):
    name = name.removeprefix('india_')
    phase = frame / max(1, n - 1)
    if name.startswith('portrait'):
        return face(portrait, width, height, 'possessed' if name.endswith('possessed') else '', frame, n)
    px, py = pivot
    passenger = actor.startswith('npc_passenger_')
    animal = actor in ('npc_cat', 'npc_cow', 's09_cow')
    available = max(4, min(py - 2, height - 2))
    # 乘客只露脸和肩部，座椅是单独图层。
    if passenger:
        side = tighten(side.crop((0, 0, side.width, round(side.height * .55))))
    sprite = pixel_grid(side, available - (1 if n > 1 else 0), width - 4, 34)
    if name in ('walk', 'run') and n > 1:
        gait = math.sin(2 * math.pi * frame / n + math.pi / 5)
        if not animal:
            sprite = walk(sprite, gait * (1.45 if name == 'run' else 1), frame % 2)
        elif frame % 2:
            sprite = tighten(sprite.rotate(4 * (1 if gait > 0 else -1), NEAREST, expand=True))
    elif name == 'pilot_ko':
        # 机长帽在旁边另有一个道具，倒地人物从制服和帽檐以下取形。
        cut = tighten(side.crop((0, round(side.height * .135), side.width, side.height)))
        sprite = pixel_grid(cut.rotate(87, NEAREST, expand=True), min(available, 29), width - 3, 32)
    else:
        sprite = gesture(sprite, name, phase)
    sprite = fit(sprite, width - 2, available + (2 if name in FALLEN else 0))
    bob = frame % 2 if n > 1 and name in {'idle', *ANIMATED_HEAD} else 0
    dst = Image.new('RGBA', (width, height))
    x = max(0, min(width - sprite.width, px - sprite.width // 2))
    y = max(0, min(height - sprite.height, py - sprite.height - bob))
    put(dst, sprite, x, y)
    return dst


def atlas(actor, model, pictures, variants, scene=False):
    scale = PIXEL_SCALE
    width, height = [x * scale for x in model['size' if scene else 'cell']]
    pivot = [x * scale for x in model['pivot']]
    if scene:
        if actor == 's06_pilot_ko':
            action = 'pilot_ko'
        elif actor.startswith('s09_'):
            action = 'walk'
        else:
            action = 'idle'
        anims = {action: dict(row=0, frames=model['frames'])}
    else:
        anims = model['animations']
    cols = max(spec['frames'] for spec in anims.values())
    rows = max(spec['row'] for spec in anims.values()) + 1
    result = Image.new('RGBA', (width * cols, height * rows))
    for action, clip in anims.items():
        art = pictures
        if actor == 'npc_police' and (action.startswith('india_') or action == 'portrait_india'):
            art = variants['india']
        if actor == 'npc_cat' and action in {'walk', 'eat'}:
            art = (variants['cat_' + action], pictures[1])
        for index in range(clip['frames']):
            sprite = action_sprite(*art, actor, action, index, clip['frames'], width, height, pivot)
            assert sprite.getbbox(), (actor, action, index)
            put(result, sprite, index * width, clip['row'] * height)
    return result


def data_uri(image):
    stream = io.BytesIO()
    image.save(stream, format='PNG', optimize=True)
    return 'data:image/png;base64,' + base64.b64encode(stream.getvalue()).decode('ascii')


def compile_art(output, preview):
    characters = read_meta('chars')['chars']
    scene = read_meta('props')['scene']
    concepts = dict(frames())
    variants = special_frames()
    concepts['s09_cow'] = concepts['npc_cow']
    collected = {}
    zoom = {}
    hud = {}
    rows = []
    for actor, pictures in concepts.items():
        is_scene = actor.startswith('s')
        model = (scene if is_scene else characters)[actor]
        pictures = (unify_head_ratio(actor, pictures[0]), pictures[1])
        primary = model['image']
        sheet = atlas(actor, model, pictures, variants, is_scene)
        hd = 'npc-remaster/' + primary
        zoom[primary] = hd
        collected[hd] = data_uri(sheet)
        collected[primary] = data_uri(sheet.resize((sheet.width // 2, sheet.height // 2), NEAREST))
        front = None
        for expr, keys in model.get('heads', {}).items():
            for i, key in enumerate(keys):
                portrait = variants['india'][1] if actor == 'npc_police' and expr == 'india' else pictures[1]
                main = face(portrait, 56, 56, expr, i, len(keys))
                collected[key] = data_uri(main)
                if expr == 'normal' and i == 0:
                    front = main
                    hud[actor] = {'front': True, 'image': key, 'source': '第三部路人重绘'}
        cell_w, cell_h = [d * PIXEL_SCALE for d in model['size' if is_scene else 'cell']]
        actions = model.get('animations')
        row = 0 if not actions else (actions.get('idle') or next(iter(actions.values())))['row']
        side = sheet.crop((0, row * cell_h, cell_w, (row + 1) * cell_h))
        rows.append((actor, (tighten(side), tighten(front) if front else None)))
        if actor == 'npc_police':
            row = actions['india_idle']['row']
            side = sheet.crop((0, row * cell_h, cell_w, (row + 1) * cell_h))
            rows.append(('npc_police · india', (tighten(side), variants['india'][1])))
    layout = {'scale': PIXEL_SCALE, 'sources': zoom, 'faces': hud}
    with output.open('w', encoding='utf-8', newline='\n') as stream:
        stream.write('// 第三部场景路人重绘。由 tools/art/build_p3_npc_remaster.py 按现有图集合同生成。\n')
        stream.write("(() => {\n  'use strict';\n  const D = window.GAME_DATA;\n")
        stream.write('  const assets = ' + json.dumps(collected, separators=(',', ':')) + ';\n')
        stream.write('  D.p3NpcArt = ' + json.dumps(layout, ensure_ascii=False, separators=(',', ':')) + ';\n')
        stream.write('  Object.assign(D.img, assets);\n')
        stream.write('  for (const key of Object.keys(assets)) if (D.missingArt?.[key]) delete D.missingArt[key];\n')
        stream.write('  Object.assign(D.hudFaces ||= {}, D.p3NpcArt.faces);\n')
        stream.write('  D.packKeys.core.push(...Object.keys(assets).filter(key => !D.packKeys.core.includes(key)));\n')
        stream.write('})();\n')
    if preview:
        preview_sheet(rows, preview)
    print(f'{len(zoom)} 套人物与场景图集，{sum(k.startswith("heads/") for k in collected)} 张对白帧')


def preview_sheet(rows, path):
    tile_w, tile_h = 182, 132
    page = Image.new('RGBA', (tile_w * 4, tile_h * math.ceil(len(rows) / 4)), '#f1ede5')
    captions = ImageDraw.Draw(page)
    for i, (actor, pictures) in enumerate(rows):
        xpos, ypos = i % 4 * tile_w, i // 4 * tile_h
        for col, concept in enumerate(pictures):
            if concept is None:
                captions.text((xpos + 101, ypos + 48), '—', fill='#7b6f78')
                continue
            factor = min(92 / concept.height, 82 / concept.width)
            image = concept.resize((round(concept.width * factor), round(concept.height * factor)), NEAREST)
            put(page, image, xpos + col * 90 + (90 - image.width) // 2, ypos + 5)
        captions.text((xpos + 5, ypos + 113), actor, fill='#2d2633')
    page.convert('RGB').save(path)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=ROOT / 'data' / 'p3-npc-art.js')
    parser.add_argument('--preview', type=Path)
    args = parser.parse_args()
    compile_art(args.output, args.preview)


if __name__ == '__main__':
    main()
