"""从实际运行包提取特殊动作的新旧帧，防止对比图用待机代替待验动作。"""
import argparse
import json
from pathlib import Path
import subprocess

from PIL import Image, ImageDraw, ImageFont

from check_q_char_assets import decode, parse

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / '游戏/data'
NEAREST = Image.Resampling.NEAREST
CASES = [
    ('由花子灰发', 'yukako', 'grey_idle', 0),
    ('由花子白发', 'yukako', 'white_idle', 0),
    ('由花子白发倒地', 'yukako', 'white_down', 0),
    ('由花子剪影', 'yukako_sil', 'idle', 0),
    ('朋子倒地末帧', 'tomoko', 'faint', 1),
    ('良平读报', 'ryohei', 'read', 0),
    ('玉美倒地', 'tamami', 'fall', 0),
    ('玉美爬行一', 'tamami', 'crawl', 0),
    ('玉美爬行二', 'tamami', 'crawl', 1),
    ('间田击倒', 'hazamada', 'knocked', 0),
    ('重清爬行一', 'shigechi', 'crawl', 0),
    ('重清爬行二', 'shigechi', 'crawl', 1),
    ('未起隆浮空一', 'mikitaka', 'float', 0),
    ('未起隆浮空二', 'mikitaka', 'float', 1),
]


def frame(arts, meta, images, cid, action, index):
    spec = arts.get(cid, {})
    if spec.get('source'):
        spec = arts[spec['source']]
    animation = meta['chars'][cid]['animations'][action]
    if action in spec.get('poses', {}):
        sheet, cell, pivot = decode(spec['image']), spec['cell'], spec['pivot']
        origin = 'body-action/' + cid
    else:
        actor = meta['chars'][cid]
        sheet, cell, pivot = decode(images[actor['image']]), actor['cell'], actor['pivot']
        origin = actor['image']
    x, y = index * cell[0], animation['row'] * cell[1]
    tile = sheet.crop((x, y, x + cell[0], y + cell[1]))
    assert tile.getbbox(), (cid, action, index, origin)
    canvas = Image.new('RGBA', (80, 64))
    canvas.alpha_composite(tile, (38 - pivot[0], 59 - pivot[1]))
    return canvas, origin


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--baseline', default='bf5465a')
    parser.add_argument('--out', type=Path, default=ROOT / 'tools/dev/_out/q-followup')
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)

    def historical(name):
        return subprocess.check_output(['git', 'show', f'{args.baseline}:第四部/游戏/data/{name}'],
                                       cwd=ROOT.parent).decode('utf-8')

    old_meta, new_meta = parse(historical('data_meta.js')), parse((DATA / 'data_meta.js').read_text(encoding='utf-8'))
    old_art = parse(historical('body-action-remaster.js'))
    new_art = parse((DATA / 'body-action-remaster.js').read_text(encoding='utf-8'))

    def image_pack(text):
        return json.loads(text.split('Object.assign(D.img,', 1)[1].split(');D.packKeys', 1)[0])

    old_images = image_pack(historical('img_core.js'))
    new_images = image_pack((DATA / 'img_core.js').read_text(encoding='utf-8'))
    columns, width, height = 2, 520, 252
    board = Image.new('RGB', (columns * width, 50 + (len(CASES) + 1) // 2 * height), '#e8e6df')
    draw = ImageDraw.Draw(board)
    font_file = Path('C:/Windows/Fonts/msyh.ttc')
    font = ImageFont.truetype(str(font_file), 17) if font_file.exists() else ImageFont.load_default()
    draw.text((16, 12), f'第四部特殊动作：左为接手前 {args.baseline}，右为收尾后；原生像素 3×', fill='#252525', font=font)
    records = []
    for i, (label, cid, action, index) in enumerate(CASES):
        x, y = i % columns * width + 10, i // columns * height + 52
        draw.text((x, y), f'{label} / {cid}:{action} #{index}', fill='#252525', font=font)
        origins = []
        for column, (arts, meta, images) in enumerate(((old_art, old_meta, old_images), (new_art, new_meta, new_images))):
            tile, origin = frame(arts, meta, images, cid, action, index)
            scaled = tile.resize((240, 192), NEAREST)
            bx, by = x + column * 252, y + 28
            draw.rectangle((bx, by, bx + 239, by + 191), fill='#c7c5be')
            draw.line((bx, by + 177, bx + 239, by + 177), fill='#a19169')
            board.paste(scaled, (bx, by), scaled)
            origins.append(origin)
        records.append(dict(id=cid, action=action, frame=index, before=origins[0], after=origins[1]))
    target = args.out / '第四部特殊动作新旧对比.png'
    board.save(target)
    (args.out / 'special-comparison.json').write_text(json.dumps(records, ensure_ascii=False, indent=2), encoding='utf-8')
    print(target.resolve())


if __name__ == '__main__':
    main()
