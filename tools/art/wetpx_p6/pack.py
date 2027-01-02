"""把 people/*.txt 出成 第六部/游戏/data/gait.js。要用装了 wet-pixels 的独立 Python 跑：

  D:/CodeWorkSpace/wet-pixels-src/venv/Scripts/python.exe -B tools/art/wetpx_p6/pack.py
可操控角色的 id 就是文件名；敌人和剧情人物在游戏里叫 p6_<文件名>。
"""
import base64
import io
import json
from pathlib import Path

from PIL import Image

import rig

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / '第六部' / '游戏' / 'data' / 'gait.js'
HEROES = ['jolyne', 'ermes', 'ff', 'weather', 'anasui', 'jotaro', 'emporio']
ALIAS = {'heavy_weather': 'weather', 'p6_ff': 'p6_ff-wetland', 'p6_pucci-heaven': 'p6_pucci-cmoon', 'p6_pucci-heaven-sea': 'p6_pucci-cmoon'}


def pack(cid):
    who = rig.load(cid)
    same = {}                                      # 省体积：敌人不飞奔，jog 直接用 stride 那一行；会飘的只有一套
    if '飘' in who['opt']:
        same = {'walk': 'stride', 'jog': 'stride'}
    elif cid not in HEROES:
        same = {'jog': 'stride'}
    clips = {'stand': rig.stand(who), **{g: rig.draw(who, g) for g in ('walk', 'stride', 'jog') if g not in same}}
    sheet = Image.new('RGBA', (rig.W * max(d.count for d in clips.values()), rig.H * len(clips)))
    meta = {}
    for row, (name, doc) in enumerate(clips.items()):
        for i in range(doc.count):
            sheet.paste(doc.flatten(i), (i * rig.W, row * rig.H))
        meta[name] = {'row': row, 'frames': doc.count, **({'stance': who['gaits'][name]['stance']} if name != 'stand' else {})}
    for name, use in same.items():
        meta[name] = meta[use]
    buf = io.BytesIO()
    sheet.quantize(64).save(buf, 'PNG', optimize=True)
    top = rig.PY - min(y for _, y in who['px'])
    return {'image': 'data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode(), 'cell': [rig.W, rig.H],
            'pivot': [rig.PX, rig.PY], 'top': top, 'scale': 1, 'clips': meta}


def main():
    names = [f.stem for f in sorted((Path(__file__).parent / 'people').glob('*.txt'))]
    data = {(n if n in HEROES else 'p6_' + n): pack(n) for n in names}
    alias = ''.join(f'window.JOJO_GAIT[{json.dumps(a)}]=window.JOJO_GAIT[{json.dumps(b)}];' for a, b in ALIAS.items() if b in data)
    OUT.write_text('// 由 tools/art/wetpx_p6/pack.py 生成，勿手改。\nwindow.JOJO_GAIT=' + json.dumps(data, separators=(',', ':')) + ';\n' + alias + '\n',
                   encoding='utf-8', newline='\n')
    print(OUT.name, OUT.stat().st_size, '字节', len(data), '人')


if __name__ == '__main__':
    main()
