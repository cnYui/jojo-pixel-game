"""将第四部玩家与对战头像排成可人工逐个复核的总览图。"""
import argparse
import base64
import io
import json
import re
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / '游戏/data'
PLAYERS = ['josuke', 'koichi', 'okuyasu', 'rohan', 'jotaro4', 'joseph_old', 'yuya', 'mikitaka']


def build(out):
    meta = json.loads((DATA / 'data_meta.js').read_text('utf-8').split('=', 1)[1].rstrip().rstrip(';'))
    text = (DATA / 'hud-portraits.js').read_text('utf-8')
    pos = text.index('D.hudPortraits=') + len('D.hudPortraits=')
    portraits, _ = json.JSONDecoder().raw_decode(text[pos:])
    pos = text.index('Object.assign(D.img,') + len('Object.assign(D.img,')
    images, _ = json.JSONDecoder().raw_decode(text[pos:])
    combat = set()
    pattern = re.compile(r"\b(?:cid|actor|hero|player):\s*['\"]([^'\"]+)['\"]")
    for source in [*(ROOT / '游戏/story').glob('*.js'), *(ROOT / '游戏/src').rglob('*.js')]:
        for match in pattern.finditer(source.read_text('utf-8')):
            if match[1] in meta['chars']:
                combat.add(match[1])
    font_path = Path('C:/Windows/Fonts/msyh.ttc')
    font = ImageFont.truetype(str(font_path), 16) if font_path.is_file() else ImageFont.load_default()
    groups = [('玩家', PLAYERS), ('战斗对象', sorted(combat))]
    boards = []
    for title, ids in groups:
        rows = (len(ids) + 9) // 10
        board = Image.new('RGB', (960, 54 + rows * 92), '#242633')
        draw = ImageDraw.Draw(board)
        draw.text((18, 12), f'第四部{title}头像（已核实正面：绿标；缺正面：红标）', fill='#fff1c6', font=font)
        for index, cid in enumerate(ids):
            x, y = 8 + index % 10 * 96, 48 + index // 10 * 92
            item = portraits[cid]
            image = Image.open(io.BytesIO(base64.b64decode(images[item['image']].split(',', 1)[1])))
            image = image.convert('RGBA').resize((64, 64), Image.Resampling.NEAREST)
            board.paste(image, (x + 16, y), image)
            draw.text((x + 3, y + 66), meta['chars'][cid].get('name', cid)[:7], fill='white', font=font)
            draw.text((x + 75, y + 4), '正' if item['front'] else '?',
                      fill='#55e09c' if item['front'] else '#ff7373', font=font)
        boards.append(board)
    out.parent.mkdir(parents=True, exist_ok=True)
    result = Image.new('RGB', (960, sum(board.height for board in boards) + 3), '#11121b')
    y = 0
    for board in boards:
        result.paste(board, (0, y))
        y += board.height + 3
    result.crop((0, 0, 960, y)).save(out)
    missing = sorted(combat - {cid for cid, item in portraits.items() if item['front']})
    record = {'players': PLAYERS, 'combatants': sorted(combat), 'missing_front': missing,
              'image': str(out.resolve())}
    out.with_suffix('.json').write_text(json.dumps(record, ensure_ascii=False, indent=2), 'utf-8')
    print(json.dumps(record, ensure_ascii=False))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, default=ROOT / 'tools/dev/_out/hud/portrait-overview.png')
    args = parser.parse_args()
    build(args.out)
