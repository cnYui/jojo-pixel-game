# 用游戏底图与原显示高度检查每个视图；无插值，便于复核单像素。
import base64
import io
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw


ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'tools/dev/_out/p5-art-qa/frames'
NEAREST = Image.Resampling.NEAREST


def decode(url):
    return Image.open(io.BytesIO(base64.b64decode(url.split(',')[1]))).convert('RGBA')


def frames(meta, clips, source):
    width, height = meta['cell']['width'], meta['cell']['height']
    assert (width, height, meta['pivot']) == (80, 64, {'x': 38, 'y': 59})
    for key, indices in clips.items():
        for order, entry in enumerate(indices):
            index = entry['index'] if isinstance(entry, dict) else entry
            x, y = index % meta['columns'] * width, index // meta['columns'] * height
            yield key, order, source.crop((x, y, x + width, y + height))


def check_actor(id, data):
    motion = data['motion']
    action = data['action']
    all_frames = list(frames(motion, motion['actions'], decode(motion['image'])))
    all_frames += list(frames(motion, action['actions'], decode(action['image'])))
    source_colors = {p[:3] for p in all_frames[0][2].getdata() if p[3]}
    scale = data['top'] / motion['heightPx']
    standing = all_frames[0][2].getbbox()
    assert standing[3] == 59 and standing[3] - standing[1] == motion['heightPx'], (id, standing)
    assert len(source_colors) <= 18, (id, len(source_colors))
    bg = Image.open(ROOT / 'assets/bg/funicular_car/base.png').convert('RGBA')
    photo = Image.new('RGB', (240 * 4, 80 * ((len(all_frames) + 3) // 4)), '#393444')
    pen = ImageDraw.Draw(photo)
    records = []
    for seq, (key, order, sprite) in enumerate(all_frames):
        left = sprite.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        bbox = sprite.getbbox()
        assert bbox and set(sprite.getchannel('A').getdata()) == {0, 255}, (id, key, order)
        assert bbox[0] > 0 and bbox[2] < 80 and bbox[1] >= 0 and bbox[3] <= 64, (id, key, order, bbox)
        x, y = seq % 4 * 240, seq // 4 * 80
        view = photo.crop((x, y + 14, x + 240, y + 78))
        view.paste((120, 97, 116), (0, 59, 160, 60))
        view.paste(sprite, (0, 0), sprite)
        view.paste(left, (80, 0), left)
        tile = bg.crop((124, 96, 204, 160))
        for side, pic, px in [('right', sprite, 18), ('left', left, 61)]:
            actor = pic.resize(tuple(round(d * scale) for d in pic.size), NEAREST)
            tile.alpha_composite(actor, (px - round((38 if side == 'right' else 42) * scale), 58 - round(59 * scale)))
        view.paste(tile, (160, 0))
        photo.paste(view, (x, y + 14))
        pen.text((x + 3, y), f'{key}:{order}   R      L      scene', fill='white')
        colors = {p[:3] for p in sprite.getdata() if p[3]}
        assert colors <= source_colors, (id, key, order, colors - source_colors)
        records.append(dict(action=key, frame=order, bounds=bbox, colors=len(colors)))
    photo.save(OUT / f'{id}.png')
    return records


if __name__ == '__main__':
    sheet = {id: check_actor(id, spec) for id, spec in json.load(sys.stdin).items()}
    (OUT / 'report.json').write_text(json.dumps(sheet, indent=2), encoding='utf-8')
    print(f'{len(sheet)} 人，{sum(map(len, sheet.values()))} 个双朝向场景对照帧')
