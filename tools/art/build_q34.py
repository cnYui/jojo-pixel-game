"""沿用第三、四部现有动作管线构建已验收的 Q 版覆盖。"""
import argparse
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[2]
P4_TOOLS = ROOT / '第四部/tools/art2'
sys.path.insert(0, str(P4_TOOLS))
import build_body_action_remaster as q4
import build_p3_body_poses as q3


def build_p3():
    path = ROOT / 'data/body-remaster.js'
    text = path.read_text('utf-8')
    package = q4.read_js(path)
    actors = package['actors']
    overrides = q4.load_overrides(ROOT / 'tools/art/q_chars')
    for actor, (rig, source) in overrides.items():
        spec = actors.get(actor, actors['jotaro'])
        actors[actor] = q4.Body(spec, rig, source).movement_spec()
        for variant in rig.get('variants', []):
            actors[variant] = q4.Body(actors.get(variant, spec), rig, source).movement_spec()
    path.write_text(text.split('=', 1)[0] + '= ' + json.dumps(package, separators=(',', ':')) + ';\n', 'utf-8')
    q3.compile_poses()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--part', choices=['3', '4', 'all'], default='all')
    args = parser.parse_args()
    if args.part in ('3', 'all'):
        build_p3()
    if args.part in ('4', 'all'):
        # 共用现有入口，使单独执行第四部构建与集成构建的结果一致。
        saved = sys.argv
        try:
            sys.argv = [str(P4_TOOLS / 'build_body_action_remaster.py')]
            q4.main()
        finally:
            sys.argv = saved


if __name__ == '__main__':
    main()
