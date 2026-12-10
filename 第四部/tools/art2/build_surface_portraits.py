
"""把第四部表面的重绘拟态脸整理成实机对白帧和原尺寸兼容帧。"""
import argparse
import base64
import io
import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


DIRECTORY = Path(__file__).resolve().parent
PART4 = DIRECTORY.parents[1]
SOURCE = DIRECTORY / 'surface-portraits-source.png'
OUTPUT = PART4 / '游戏' / 'data' / 'surface-portraits.js'
EMOTIONS = ('normal', 'smile', 'shock', 'rage')
LABELS = ('普通', '笑', '惊愕', '发怒')
NEAREST = Image.Resampling.NEAREST


def crop_expressions():
    image = Image.open(SOURCE).convert('RGBA')
    w, h = image.width // 2, image.height // 2
    regions = []
    for index in range(4):
        x, y = index % 2 * w, index // 2 * h
        region = image.crop((x, y, x + w, y + h))
        region.putalpha(region.getchannel('A').point(lambda a: 255 if a >= 228 else 0))
        regions.append(region)
    bounds = [im.getbbox() for im in regions]
    assert all(bounds), '表情图格为空'
    safe = (min(b[0] for b in bounds), min(b[1] for b in bounds),
            max(b[2] for b in bounds), max(b[3] for b in bounds))
    result = {}
    for emotion, image in zip(EMOTIONS, regions):
        image = image.crop(safe)
        scale = 54 / max(image.width, image.height)
        image = image.resize((round(image.width * scale), round(image.height * scale)), NEAREST)
        frame = Image.new('RGBA', (56, 56))
        frame.alpha_composite(image, ((56 - image.width) // 2, 55 - image.height))
        result[emotion] = frame
    return result


def render_frame(image, emotion, cut, talking):
    frame = image.copy()
    draw = ImageDraw.Draw(frame)
    if cut:
        # 受损时只在左侧脸颊露一条木纹裂口，保留螺丝与表情。
        draw.line([(23, 30), (25, 33), (24, 35)], fill='#593c35')
        draw.point((26, 34), fill='#b87559')
    if talking and emotion != 'shock':
        draw.line([(31, 31), (33, 31), (34, 32), (32, 33), (30, 32)], fill='#39231f')
        draw.line([(31, 32), (33, 32)], fill='#b87368')
    if talking and emotion == 'shock':
        draw.point((31, 33), fill='#c48777')
    return frame


def image_uri(image):
    output = io.BytesIO()
    image.save(output, 'PNG', optimize=True)
    return 'data:image/png;base64,' + base64.b64encode(output.getvalue()).decode('ascii')


def pack(expressions):
    textures, actors = {}, {}
    for cid in ('surface', 'surface_cut'):
        dialogue = {}
        for emotion, art in expressions.items():
            images = []
            for i in range(2):
                frame = render_frame(art, emotion, cid == 'surface_cut', i == 1)
                detail = f'portraits_remaster/{cid}/{emotion}/{i}'
                legacy = f'heads/{cid}/{emotion}_{i}'
                textures[detail] = image_uri(frame)
                textures[legacy] = image_uri(frame.resize((32, 32), NEAREST))
                images.append(detail)
            dialogue[emotion] = {'images': images, 'w': 56, 'h': 56}
        actors[cid] = {'inline': True, 'dialogue': dialogue}
    return textures, actors


def write_bundle(textures, actors):
    def js(value):
        return json.dumps(value, ensure_ascii=False, separators=(',', ':'))
    lines = [
        '// 表面拟态对白。由 第四部/tools/art2/build_surface_portraits.py 生成。',
        "(() => {",
        "  'use strict';",
        '  const D = window.GAME_DATA;',
        '  const actors = ' + js(actors) + ';',
        '  Object.assign(D.img,' + js(textures) + ');',
        '  Object.assign(D.portraitRemaster.actors, actors);',
        '  for (const [id, art] of Object.entries(actors)) {',
        '    D.hudPortraits[id] = { image: art.dialogue.normal.images[0], front: true };',
        '  }',
        '  for (const key of ' + js(list(textures)) + ') {',
        '    if (D.missingArt?.[key]) delete D.missingArt[key];',
        '    if (!D.packKeys.core.includes(key)) D.packKeys.core.push(key);',
        '  }',
        '})();',
    ]
    OUTPUT.write_text('\n'.join(lines) + '\n', encoding='utf-8', newline='\n')


def preview(expressions, path):
    page = Image.new('RGBA', (760, 376), '#eee9df')
    draw = ImageDraw.Draw(page)
    font = ImageFont.truetype('msyh.ttc', 17)
    for row, cut in enumerate((False, True)):
        for i, (emotion, image) in enumerate(expressions.items()):
            picture = render_frame(image, emotion, cut, False).resize((140, 140), NEAREST)
            x, y = 25 + i * 190, 8 + row * 185
            page.alpha_composite(picture, (x, y))
            full = ('受损 · ' if cut else '') + LABELS[i]
            draw.text((x, y + 143), full, fill='#33293a', font=font)
    page.convert('RGB').save(path)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--preview', type=Path)
    args = parser.parse_args()
    expressions = crop_expressions()
    write_bundle(*pack(expressions))
    if args.preview:
        preview(expressions, args.preview)


if __name__ == '__main__':
    main()
