"""只读复用素材交接运行时检查，按当前第三部动作模式和 SIZE_SCALE 核对图集。"""
import argparse
import hashlib
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT/'tools/dev'))
from stands_check import IMAGE_ONLY, BODY_REF, SIZE_SCALE

parser = argparse.ArgumentParser(add_help=False)
parser.add_argument('--source-check', type=Path, required=True)
source_args, remaining = parser.parse_known_args()
source = source_args.source_check.resolve()
text = source.read_text('utf-8')
old = "const must = ['idle', 'box_jab', 'box_cross', 'box_upper', 'box_finish', 'box_rush', 'u_intro', 'u_dash', 'u_rush', 'u_fin'];"
assert text.count(old) == 1, '交接检查版本变化，请重新核对动作模式适配'
# 只换形象的替身保留各自原动作，不强加拳击模组。
replacement = 'const must = ' + json.dumps(sorted(IMAGE_ONLY)) + '.includes(spec.aliases[id]) ? ["idle"] : ' + old.split(' = ', 1)[1]
text = text.replace(old, replacement)
spec = json.JSONDecoder().raw_decode((ROOT/'data/stand-remaster.js').read_text('utf-8').split('=', 1)[1].lstrip())[0]
ratios = {cid: spec['stands'][art].get('fixedRatio', BODY_REF*SIZE_SCALE[art]/57) for cid, art in spec['aliases'].items()}
assert text.count("r['nativeScale'] != 1") == 1, '交接检查版本变化，请重新核对倍率适配'
# 独立对照当前静态倍率表；不能把核准的显示缩放判为失败。
text = text.replace("r['nativeScale'] != 1", "abs(r['nativeScale'] - _expected_ratios[r['id']]) > 1e-9")
sys.argv = [str(source), *remaining]
print('只读交接检查 SHA256', hashlib.sha256(source.read_bytes()).hexdigest(), flush=True)
exec(compile(text, str(source), 'exec'), {'__name__': '__main__', '__file__': str(source), '_expected_ratios': ratios})
