"""给第四部对话字库补几个字：接在现有图集最后，不重排已有的字，也不重跑整套数据构建。

python -B 第四部/tools/art/p4_font_add.py 字 [字体文件]
原字库是文泉驿点阵正黑，本机没装时用宋体自带的 12 / 16 点阵（第三部字库就是它），同样是单像素笔画。
改 assets/font 的图、assets/_meta/font.json，以及游戏数据包 data_meta.js、img_core.js 里的同一份。
"""
import base64
import io
import json
import re
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

P4 = Path(__file__).resolve().parents[2]
META, CORE, SAVED = P4 / '游戏/data/data_meta.js', P4 / '游戏/data/img_core.js', P4 / 'assets/_meta/font.json'
CELL, COLS = {'12': 13, '16': 17}, 64


def main():
    face = sys.argv[2] if len(sys.argv) > 2 else 'C:/Windows/Fonts/simsun.ttc'
    text, core = (p.read_bytes().decode('utf-8') for p in (META, CORE))
    at = text.index('{')
    end = at + json.JSONDecoder().raw_decode(text[at:])[1]
    data = json.loads(text[at:end])
    for size, spec in data['font'].items():
        cell, lh, asc, glyphs = CELL[size], spec['lh'], spec['asc'], spec['glyphs']
        add = [c for c in dict.fromkeys(sys.argv[1]) if c not in glyphs]
        found = re.search('"' + re.escape(spec['image']) + r'"\s*:\s*"data:image/png;base64,([^"]+)"', core)
        old = Image.open(io.BytesIO(base64.b64decode(found[1]))).convert('RGBA')
        n = 1 + max(y // lh * COLS + x // cell for x, y, _ in glyphs.values())      # 中间有空格子，不能用字数当位置
        atlas = Image.new('RGBA', (old.width, -(-(n + len(add)) // COLS) * lh), (0, 0, 0, 0))
        atlas.paste(old, (0, 0))
        font = ImageFont.truetype(face, int(size))
        for i, ch in enumerate(add, n):
            x, y, g = i % COLS * cell, i // COLS * lh, Image.new('L', (cell, lh), 0)
            d = ImageDraw.Draw(g)
            d.fontmode = '1'
            d.text((0, asc), ch, font=font, fill=255, anchor='ls')
            assert g.getbbox(), '字体里没有：' + ch
            atlas.paste(Image.new('RGBA', (cell, lh), (255, 255, 255, 255)), (x, y), g)
            glyphs[ch] = [x, y, int(size)]
        buf = io.BytesIO()
        atlas.save(buf, 'PNG', optimize=True)
        core = core[:found.start(1)] + base64.b64encode(buf.getvalue()).decode() + core[found.end(1):]
        atlas.save(P4 / 'assets' / (spec['image'] + '.png'), optimize=True)
        print(size, '补', ''.join(add), '共', len(glyphs), '字', atlas.size)
    META.write_bytes((text[:at] + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + text[end:]).encode('utf-8'))
    CORE.write_bytes(core.encode('utf-8'))
    SAVED.write_text(json.dumps(data['font'], ensure_ascii=False, indent=1), encoding='utf-8', newline='\n')


if __name__ == '__main__':
    main()
