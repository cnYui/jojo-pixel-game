"""把 stand_bake 烘好的图集装进第五部：换 assets/chars/<id>.png，更新 assets/_meta/chars.json 的格子、轴心和动作行。
之后跑 tools/build_p5.py 重新打包 data/。旧图集里替身自己的特殊行（rewind / zero 等）新图集没有，改成别名指向 pose 行，
招式表里按名字引用的地方不会找不到动作。"""
import json
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CHARS = ROOT / 'assets/_meta/chars.json'
EXTRA_ALIAS = {'rewind': 'pose', 'zero': 'pose', 'finger': 'pose', 'reach': 'punch', 'fist': 'punch', 'kick': 'punch'}


def install(stand_id, baked):
    baked = Path(baked)
    meta = json.loads((baked / 'atlas.json').read_text('utf-8'))
    data = json.loads(CHARS.read_text('utf-8'))
    char = data['chars'][stand_id]
    old = set(char['animations'])
    char['cell'] = meta['cell']
    char['pivot'] = meta['pivot']
    char['animations'] = meta['animations']
    char['top'] = meta['top']
    char['aliases'] = {k: v for k, v in EXTRA_ALIAS.items() if k in old and k not in meta['animations']}
    shutil.copyfile(baked / 'atlas.png', ROOT / 'assets/chars' / f'{stand_id}.png')
    CHARS.write_text(json.dumps(data, ensure_ascii=False, indent=1) + '\n', 'utf-8')
    print('installed', stand_id, meta['cell'], meta['pivot'], 'aliases', char['aliases'])


if __name__ == '__main__':
    install(sys.argv[1], sys.argv[2])
