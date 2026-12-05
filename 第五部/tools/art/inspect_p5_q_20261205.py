"""从实际载入的图集导出人物盘点与旧图，避免用未接入的原稿判断比例。"""
import base64
import io
import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'docs/ai/context/20261205-人物Q版核验'
OUT.mkdir(parents=True, exist_ok=True)


def read(path):
    return json.loads(path.read_text(encoding='utf-8').split('=', 1)[1].strip().removesuffix(';'))


def actions():
    result = {}
    for path in (ROOT / '游戏/engine').glob('body-actions-*.js'):
        text = path.read_text(encoding='utf-8')
        result.update(json.loads(text[text.index(', ') + 2:text.rindex(');')]))
    return result


def decode(url):
    return Image.open(io.BytesIO(base64.b64decode(url.split(',')[1]))).convert('RGBA')


if __name__ == '__main__':
    if (OUT / '第五部全部本体_换图前.png').exists():
        raise SystemExit('换图前基线已经归档；如需新一轮盘点，请使用新的时间戳目录，避免覆写历史。')
    actors = read(ROOT / '游戏/engine/body-remaster-data.js')['actors']
    combat = actions()
    actors['jotaro4'] = combat['jotaro4']['motion']
    board = Image.new('RGB', (6 * 240, 5 * 232), '#d6d8df')
    draw = ImageDraw.Draw(board)
    font = ImageFont.truetype('C:/Windows/Fonts/msyh.ttc', 15)
    for index, (actor, spec) in enumerate(actors.items()):
        frame = decode(spec['image']).crop((0, 0, 80, 64))
        x, y = index % 6 * 240, index // 6 * 232
        view = frame.resize((240, 192), Image.Resampling.NEAREST)
        board.paste(view, (x, y), view)
        draw.text((x + 8, y + 196), actor, font=font, fill='#111512')
        if actor == 'jotaro4':
            frame.save(OUT / '承太郎_旧待机.png')
            decode(spec['image']).save(OUT / '承太郎_旧移动图集.png')
            decode(combat[actor]['image']).save(OUT / '承太郎_旧动作图集.png')
    board.save(OUT / '第五部全部本体_换图前.png')
    print(OUT)
    for path in (ROOT / 'assets/portraits-q').glob('jotaro4*.png'):
        print(path.name, Image.open(path).size)
