"""一只替身从生图原稿到图集：raw.png -> stand_rigs/<id>/source.png（2 倍分辨率）-> 关节初稿 rig.json
 -> 烘图集（humanoid 用骨骼，否则用 bake_simple）-> 预览。人形替身 rig.json 初稿出来后要对着 overlay.png 人工校正再烘。
用法：python stand_pipeline.py <id> <raw.png> [--stage prep|bake] [--simple]"""
import json
import sys
from pathlib import Path

from PIL import Image

import stand_bake
import stand_fit
import stand_guess

RIGS = stand_bake.RIGS
PREVIEW = Path('D:/CodeWorkSpace/jojo-final-1205/qa/stands-p5')


def prep(stand_id, raw, simple=False):
    d = RIGS / stand_id
    d.mkdir(parents=True, exist_ok=True)
    src = stand_fit.prep(Path(raw).read_bytes(), **({'height': 120, 'max_width': 180} if simple else {}))
    src.save(d / 'source.png')
    if not simple and (not (d / 'rig.json').exists() or '--reguess' in sys.argv):
        rig = stand_guess.guess(src)
        (d / 'rig.json').write_text(json.dumps(rig, indent=1) + '\n')
    elif simple and not (d / 'rig.json').exists():
        bb = src.getbbox()
        (d / 'rig.json').write_text(json.dumps({'cell': {'width': src.width, 'height': src.height},
            'anchor': {'x': (bb[0] + bb[2]) // 2, 'y': bb[3] + 1}, 'scale': round((bb[3] - bb[1]) / 56, 3), 'humanoid': False}, indent=1) + '\n')
    rig = json.loads((d / 'rig.json').read_text())
    if not simple:
        stand_guess.overlay(src, rig, d / 'overlay.png')
    return d


def bake(stand_id, simple=False, legacy=None, upper='hook'):
    d = RIGS / stand_id
    PREVIEW.mkdir(parents=True, exist_ok=True)
    if simple:
        stand_bake.bake_simple(d, d / 'baked', legacy, stand_fit.FACTOR)
        return
    _, rows, _ = stand_bake.bake(d, d / 'baked', upper, stand_fit.FACTOR)
    stand_bake.contact_sheet(rows, PREVIEW / f'{stand_id}-frames.png')
    stand_bake.gif(rows, PREVIEW / f'{stand_id}-combo-ult.gif')


if __name__ == '__main__':
    sid, raw = sys.argv[1:3]
    stage = sys.argv[sys.argv.index('--stage') + 1] if '--stage' in sys.argv else 'prep'
    simple = '--simple' in sys.argv
    if stage == 'prep':
        print(prep(sid, raw, simple))
    else:
        bake(sid, simple)
