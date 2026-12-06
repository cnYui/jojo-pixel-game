"""导入已验收原画并保存关节标定，所有输出均相对于当前克隆。"""
import argparse
import hashlib
import json
import shutil
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
P3 = ROOT / 'tools/art/q_chars'
P4 = ROOT / '第四部/tools/art2/q_chars'


def rig_for(image, actor, front=False):
    # 标定只分割原画像素，面部和衣服均不重新绘制。
    box = image.getbbox()
    height = box[3] - box[1]
    delta = max(0, 53 - height)
    shoulder, elbow, wrist, waist = 28 + delta, 34 + delta, 40 + delta, 44 + delta // 2
    waist = min(waist, 49)
    def bounds(y):
        xs = [x for x in range(80) if image.getpixel((x, y))[3]]
        return (min(xs), max(xs)) if xs else (30, 47)
    left, right = bounds(elbow)
    nx, fx = left + 2, right - 2
    middle = (box[0] + box[2]) // 2
    rear, fore = middle - 4, middle + 3
    jacket = image.getpixel((middle, min(waist - 5, 46)))[:3]
    rig = {
        'near': [[nx, shoulder], [nx - 1, elbow], [nx, wrist]],
        'far': [[fx, shoulder], [fx + 1, elbow], [fx + 1, wrist]],
        'fore': [[fore, waist], [fore, (waist + 55) // 2], [fore + 1, 55]],
        'rear': [[rear, waist], [rear, (waist + 55) // 2], [rear, 55]],
        'near_mask': [[left - 1, shoulder - 1], [left + 4, shoulder - 1],
                      [left + 5, wrist + 3], [left - 2, wrist + 3]],
        'far_mask': [[right - 3, shoulder + (0 if front else 6)],
                     [right + 1, shoulder + (0 if front else 6)],
                     [right + 2, wrist + 3], [right - 3, wrist + 3]],
        'fore_mask': [[middle, waist + 1], [box[2] - 1, waist + 1],
                      [box[2] - 1, 59], [middle, 59]],
        'rear_mask': [[box[0], waist + 1], [middle - 1, waist + 1],
                      [middle - 1, 59], [box[0], 59]],
        'split': waist, 'jacket': list(jacket), 'seam': [[left + 3, shoulder + 1],
            [left + 5, shoulder + 1], [left + 5, wrist + 1], [left + 3, wrist + 1]],
        'face': {'brow': [middle + 5, box[1] + 12], 'lip': [middle + 6, box[1] + 17]},
        'head_box': [middle - 16, box[1], middle + 16, box[1] + 32],
        'variants': [], 'auto': True,
    }
    if height not in (52, 53, 54):
        rig['native_heights'] = [height]
    if actor == 'koichi_bike':
        # 骑车原画是独立姿态，腿片以外的全车原样保留。
        rig['cycle'] = {'mask': [[33, 36], [40, 36], [45, 46], [40, 49], [34, 44]], 'knee': [38, 39]}
    return rig


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source_root', type=Path)
    args = parser.parse_args()
    source_root = args.source_root.resolve()
    records = []
    selected = {}
    for group in ('p3a', 'p3b', 'p4', 'p4v2'):
        for source in sorted((source_root / group).glob('*/source.png')):
            actor = source.parent.name
            if actor in ('ayana', 'koichi_mom'):
                continue
            selected[(3 if group.startswith('p3') else 4, actor)] = source
    for (part, actor), source in selected.items():
        if '_crawl_' in actor:
            base, frame = actor.split('_crawl_')
            dest = P4 / base / f'crawl_{frame}.png'
            shutil.copyfile(source, dest)
        else:
            cid = 'midler_back' if actor == 'midler' else actor
            folder = (P3 if part == 3 else P4) / cid
            folder.mkdir(parents=True, exist_ok=True)
            dest = folder / 'source.png'
            shutil.copyfile(source, dest)
            image = Image.open(source).convert('RGBA')
            rig = rig_for(image, actor, source.parent.parent.name == 'p4v2' and actor != 'kid')
            if part == 3:
                rig['variants'] = {'jotaro': ['fake_jotaro'], 'polnareff': ['polnareff_possessed']}.get(actor, [])
            if part == 4:
                poses = {}
                # 这些动作与原帧数逐一对应，不修改游戏的别名、行号和计时。
                if actor.startswith(('joseph', 'tmp6_', 'ph8_', 'fin_')):
                    poses['point'] = [[[0, 0], [48, 30], [47, 40]]]
                    poses['camera'] = [[[0, 0], [43, 24], [46, 27]], [[0, 0], [44, 24], [47, 27]]]
                    poses['hold'] = [[[0, 0], [45, 35], [48, 35]], [[0, 0], [46, 35], [49, 35]]]
                    poses['shock'] = [[[-1, 0], [29, 26], [48, 26]], [[0, 0], [30, 27], [47, 27]]]
                    rig['pose_modes'] = {'lie': 'down'}
                if actor.startswith('fan_'):
                    poses['cheer'] = [[[0, 0], [29, 21], [49, 22]], [[0, -1], [27, 19], [50, 20]]]
                if actor == 'robber':
                    poses['attack'] = [[[-2, 0], [33, 31], [47, 34]], [[3, 0], [53, 28], [45, 34]]]
                if poses:
                    rig['poses'] = poses
            (folder / 'rig.json').write_text(json.dumps(rig, ensure_ascii=False, indent=2) + '\n', 'utf-8')
        records.append({'part': part, 'id': actor, 'source': source.as_posix(),
            'target': dest.relative_to(ROOT).as_posix(), 'sha256': hashlib.sha256(source.read_bytes()).hexdigest()})
    for actor in ('tamami', 'shigechi'):
        file = P4 / actor / 'rig.json'
        rig = json.loads(file.read_text('utf-8'))
        rig.pop('preserve_legacy', None)
        rig['source_frames'] = {'crawl': [f'tools/art2/q_chars/{actor}/crawl_{i}.png' for i in range(2)]}
        rig['验收说明'] = '爬行改用本轮验收的两张独立原画，保留 crawl 的原行号、帧数和脚点。'
        file.write_text(json.dumps(rig, ensure_ascii=False, indent=2) + '\n', 'utf-8')
    manifest = ROOT / 'tools/art/q34_sources.json'
    manifest.write_text(json.dumps(records, ensure_ascii=False, indent=2) + '\n', 'utf-8')
    print(f'导入 {len(records)} 张只读原画，清单：{manifest}')


if __name__ == '__main__':
    main()
