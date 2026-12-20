"""沿用第三、四部现有动作管线构建已验收的 Q 版覆盖。"""
import argparse
import json
from pathlib import Path
import sys

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
P4_TOOLS = ROOT / '第四部/tools/art2'
sys.path.insert(0, str(P4_TOOLS))
import build_body_action_remaster as q4
import build_p3_body_poses as q3


class HollyMotion(q4.Body):
    """荷莉原本没有通用绑定；用校准帧关节保留原来的呼吸、八步和下蹲闪避节拍。"""

    def movement(self, action, frame, count):
        if action == 'idle' or (action == 'dodge' and frame in (0, 5)):
            image = self.idle.copy()
            if action == 'idle' and frame == 1:
                # 只抬上身一像素，不移动脚点。
                image.paste(self.idle.crop((0, 1, 80, 46)), (0, 0))
            return image
        if action == 'walk':
            stride = (-3, -1, 1, 3, 4, 2, -1, -2)[frame]
            shift = (0, (0, 1, 1, -1, 0, 1, 1, -1)[frame])
            hands = ((29 - stride, 41), (46 + stride, 41))
            feet = ((34 - stride, 55 - (frame in (1, 2, 3)) * 2),
                    (42 + stride, 55 - (frame in (5, 6, 7)) * 2))
        elif action == 'dodge':
            shift = [(0, 4), (-2, 7), (-3, 7), (-2, 4)][frame - 1]
            hands = [((34, 46), (48, 42)), ((36, 48), (49, 43)),
                     ((39, 45), (48, 41)), ((34, 45), (48, 43))][frame - 1]
            feet = ((26, 55), (51, 55))
        else:
            return super().movement(action, frame, count)
        image = Image.new('RGBA', q4.SIZE)
        for key, sign, ankle in zip(('rear', 'fore'), (-1, 1), feet):
            self.leg(image, key, q4.offset(self.rig[key][0], shift), ankle, sign)
        self.arm(image, 'far', shift, hands[1])
        image.alpha_composite(self.torso, shift)
        self.arm(image, 'near', shift, hands[0])
        q4.despeckle(image)
        return q4.transform(image, (38, image.getbbox()[3]), q4.PIVOT)


def build_p3(selected=None):
    path = ROOT / 'data/body-remaster.js'
    text = path.read_text('utf-8')
    package = q4.read_js(path)
    actors = package['actors']
    overrides = q3.load_p3_overrides(q4)
    for actor, (rig, source) in overrides.items():
        if selected is not None and actor not in selected:
            continue
        if actor in q3.REDESIGN:
            # 闪避从本人的防御姿态取帧，按校准高度归一显示；原图集的动作索引与时长不动。
            spec = dict(actors[actor], heightPx=source.getbbox()[3] - source.getbbox()[1])
            body = HollyMotion(spec, rig, source) if actor == 'holly' else q3.Body(source, spec, actor, rig).q_body
            actors[actor] = body.movement_spec()
            continue
        spec = actors.get(actor, actors['jotaro'])
        actors[actor] = q4.Body(spec, rig, source).movement_spec()
        for variant in rig.get('variants', []):
            if variant in q3.REDESIGN:
                continue
            actors[variant] = q4.Body(actors.get(variant, spec), rig, source).movement_spec()
    path.write_text(text.split('{', 1)[0] + json.dumps(package, separators=(',', ':')) + ';\n', 'utf-8', newline='\n')
    q3.compile_poses(selected)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--part', choices=['3', '4', 'all'], default='all')
    parser.add_argument('--redesign', action='store_true', help='只烘焙第三部交付包的 21 人')
    args = parser.parse_args()
    if args.redesign and args.part != '3':
        parser.error('--redesign 需要显式指定 --part 3')
    if args.part in ('3', 'all'):
        build_p3(q3.REDESIGN if args.redesign else None)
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
