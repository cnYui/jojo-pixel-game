"""把手绘角色出成游戏数据：每个角色一张图，一行一个动作（stand / walk / stride / jog）。

用法（在装有 wet-pixels 的独立环境里跑）：
  python tools/art/wetpx/pack_gait.py --out data/gait.js jotaro [更多角色文件名]
角色文件放在本目录，文件里用大写同名变量给出部件，例如 jotaro.py 里的 JOTARO。
"""
import argparse
import base64
import importlib
import io
import json
import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
import gait_rig as R


def pack(who):
    clips = {'stand': R.draw_stand(who), **{g: R.draw_gait(who, g) for g in R.GAITS}}
    sheet = Image.new('RGBA', (R.W * max(d.count for d in clips.values()), R.H * len(clips)))
    meta = {}
    for row, (name, doc) in enumerate(clips.items()):
        for i in range(doc.count):
            sheet.paste(doc.flatten(i), (i * R.W, row * R.H))
        meta[name] = {'row': row, 'frames': doc.count, **({'stance': R.gaits(who)[name]['stance']} if name in R.GAITS else {})}
    buf = io.BytesIO()
    sheet.quantize(64).save(buf, 'PNG', optimize=True) if len(sheet.getcolors(9999)) <= 64 else sheet.save(buf, 'PNG', optimize=True)
    return {'image': 'data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode(), 'cell': [R.W, R.H],
            'pivot': [R.PX, R.PY], 'top': who.get('top', 27), 'scale': who.get('scale', 0.76), 'clips': meta}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--out', type=Path, required=True)
    ap.add_argument('who', nargs='+')
    a = ap.parse_args()
    data = {cid: pack(getattr(importlib.import_module(cid), cid.upper())) for cid in a.who}
    a.out.write_text('// 由 tools/art/wetpx/pack_gait.py 生成，勿手改。\nwindow.JOJO_GAIT=' + json.dumps(data, separators=(',', ':')) + ';\n',
                     encoding='utf-8', newline='\n')
    print(a.out, a.out.stat().st_size, '字节', list(data))


if __name__ == '__main__':
    main()
