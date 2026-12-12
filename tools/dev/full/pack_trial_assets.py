"""把试玩素材内联成数据包，保证 file:// 打开时像素引擎可安全读取画布。"""
from pathlib import Path
from base64 import b64encode
import json

ROOT = Path(__file__).resolve().parents[3]


def pack(game):
    resources = {}
    for p in sorted((game/'assets').glob('*.png')):
        if p.stem.startswith('trial-') or p.stem in {'scene', 'dune', 'bay', 'hero', 'cut', 'vs', 'foe-vs', 'foe-cut'}:
            resources[p.stem] = 'data:image/png;base64,'+b64encode(p.read_bytes()).decode()
    dest = game / 'data/trial-art.js'
    dest.write_text('window.TRIAL_ART='+json.dumps(resources)+';\n', encoding='utf8')
    print(game.parent.name,len(resources),dest.stat().st_size)


if __name__=='__main__':
    for part in ['第一部', '第二部', '第七部']:
        pack(ROOT / part / '游戏')
