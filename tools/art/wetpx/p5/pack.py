"""第五部走路出图：把 leads / foes / folk 里的人和 floaters 里漂浮、游动的敌人一起写进 第五部/游戏/data/gait.js。

在装有 wet-pixels 的独立环境里跑：python -B tools/art/wetpx/p5/pack.py
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[4]
sys.path.insert(0, str(ROOT / 'tools/art/wetpx'))
from p5.floaters import packed  # noqa: E402
from p5.foes import FOES    # noqa: E402
from p5.folk import FOLK    # noqa: E402
from p5.leads import LEADS  # noqa: E402
from pack_gait import pack  # noqa: E402

out = ROOT / '第五部/游戏/data/gait.js'
data = {cid: pack(who) for cid, who in {**LEADS, **FOES, **FOLK}.items()}
data.update(packed())
out.write_text('// 由 tools/art/wetpx/p5/pack.py 生成，勿手改。\nwindow.JOJO_GAIT=' + json.dumps(data, separators=(',', ':')) + ';\n',
               encoding='utf-8', newline='\n')
print(len(data), '个角色', out.stat().st_size // 1024, 'KB')
