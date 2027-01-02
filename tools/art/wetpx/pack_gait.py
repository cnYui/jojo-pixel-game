"""把 Wet Pixels 导出的走路图（walk.png + actor.json）排成一行，写成游戏数据 data/gait.js。

用法：python tools/art/wetpx/pack_gait.py 导出目录 角色id data/gait.js
"""
import base64
import io
import json
import sys
from pathlib import Path

from PIL import Image

src, cid, out = Path(sys.argv[1]), sys.argv[2], Path(sys.argv[3])
actor = json.loads((src / 'actor.json').read_text(encoding='utf-8'))
clip = actor['clips']['walk']
sheet = Image.open(src / 'walk.png').convert('RGBA')
frames = clip['frames']
w, h = frames[0]['rect'][2:]
strip = Image.new('RGBA', (w * len(frames), h))
for i, f in enumerate(frames):
    x, y, fw, fh = f['rect']
    strip.paste(sheet.crop((x, y, x + fw, y + fh)), (i * w, 0))
buf = io.BytesIO()
strip.save(buf, 'PNG', optimize=True)
spec = {'image': 'data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode(), 'cell': [w, h],
        'pivot': actor.get('pivot', [24, 34]), 'top': 27, 'frames': len(frames), 'pxPerFrame': 24 / len(frames), 'scale': 0.76}
out.write_text('// 由 tools/art/wetpx 生成，勿手改。\nwindow.JOJO_GAIT=' + json.dumps({cid: spec}, separators=(',', ':')) + ';\n', encoding='utf-8')
print(out, out.stat().st_size, '字节')
