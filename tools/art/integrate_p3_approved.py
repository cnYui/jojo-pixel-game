"""按验收清单复制第三部素材并逐人物烘焙；共享数据只合并选中编号，输出限当前克隆。"""
import argparse
import base64
import copy
import hashlib
import importlib.util
import io
import json
import math
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
MANIFEST = ROOT / 'art/p3-approved-1207.json'


def parse(path):
    return json.JSONDecoder().raw_decode(path.read_text('utf-8').split('=', 1)[1].lstrip())[0]


def approved():
    return json.loads(MANIFEST.read_text('utf-8')) if MANIFEST.exists() else {'items': []}


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def uri(path):
    return 'data:image/png;base64,' + base64.b64encode(path.read_bytes()).decode('ascii')


def local_target(name):
    path = Path(name)
    if path.parts[0] in ('merge345', 'hudfront'):
        path = Path(*path.parts[1:])
    target = (ROOT / path).resolve()
    if not target.is_relative_to(ROOT):
        raise ValueError('目标越过当前克隆：' + name)
    return target


def module(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    result = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(result)
    return result


def write_js(path, value):
    prefix = path.read_text('utf-8').split('=', 1)[0]
    path.write_text(prefix + '= ' + json.dumps(value, ensure_ascii=False, separators=(',', ':')) + ';\n', 'utf-8')


def mirrored(sheet, cell=(80, 64)):
    output = Image.new('RGBA', sheet.size)
    for y in range(0, sheet.height, cell[1]):
        for x in range(0, sheet.width, cell[0]):
            output.paste(sheet.crop((x, y, x + cell[0], y + cell[1])).transpose(Image.Transpose.FLIP_LEFT_RIGHT), (x, y))
    return output


def bake(ids):
    q4 = module('p3_approved_q4', ROOT / '第四部/tools/art2/build_body_action_remaster.py')
    q3 = module('p3_approved_q3', ROOT / 'tools/art/build_p3_body_poses.py')
    move_path, combat_path = ROOT / 'data/body-remaster.js', ROOT / 'data/body-combat-poses.js'
    move, combat = parse(move_path), parse(combat_path)
    before_move, before_combat = copy.deepcopy(move), copy.deepcopy(combat)
    for cid in ids:
        directory = ROOT / 'art/characters_gen' / ('p3-' + cid)
        rig = json.loads((directory / 'rig.json').read_text('utf-8'))
        for field in ('near', 'far', 'fore', 'rear', 'near_mask', 'far_mask', 'fore_mask', 'rear_mask', 'seam'):
            rig[field] = [tuple(point) for point in rig[field]]
        assert rig['source_sha256'] == sha(directory / 'source.png'), cid
        source = Image.open(directory / 'source.png').convert('RGBA')
        assert source.size == (80, 64) and source.getbbox()[3] == 59
        bound = copy.deepcopy(rig)
        q = 54 / 52
        bound['poses'] = {name: [((round(x*q), round(y*q)),
                                 (rig['near'][0][0] + round(near[0]*q), rig['near'][0][1] + round(near[1]*q)),
                                 (rig['far'][0][0] + round(far[0]*q), rig['far'][0][1] + round(far[1]*q)))
                                for x, y, near, far in frames] for name, frames in q3.POSES.items()}
        bound['poses']['sit'] = bound['poses']['seated']
        body = q4.Body(move['actors'][cid], bound, source)
        movement = body.movement_spec()
        assert movement['actions'] == move['actors'][cid]['actions'], cid
        assert movement['heightPx'] == 54, cid
        move['actors'][cid] = movement
        # 共用既有动作语义，以独立骨点和蒙版生成，不能用另一角色的身体或单帧替换图集。
        cell = q3.Body(source, movement, cid, rig)
        count = 1 + max(n for frames in combat['poses'].values() for n in frames)
        sheet = Image.new('RGBA', (640, math.ceil(count / 8) * 64))
        for name, slots in combat['poses'].items():
            for frame, slot in enumerate(slots):
                sprite = cell.pose(name, frame, q3.POSES[name][frame])
                assert sprite.getbbox(), (cid, name, frame)
                sheet.paste(sprite, (slot % 8 * 80, slot // 8 * 64))
        sheet.save(directory / 'combat-atlas.png', optimize=True)
        movement_image = Image.open(io.BytesIO(base64.b64decode(movement['image'].split(',', 1)[1]))).convert('RGBA')
        movement_image.save(directory / 'movement-atlas.png', optimize=True)
        mirrored(sheet).save(directory / 'combat-atlas-left.png', optimize=True)
        mirrored(movement_image).save(directory / 'movement-atlas-left.png', optimize=True)
        combat['images'][cid] = uri(directory / 'combat-atlas.png')
        # 保存分件供验收量骨；所有贴图来自该人物同一张验收原画。
        parts = directory / 'parts'
        parts.mkdir(exist_ok=True)
        for name, image in {**body.parts, 'torso': body.torso, 'legs': body.legs}.items():
            image.save(parts / (name + '.png'), optimize=True)
    for old, new in [(before_move['actors'], move['actors']), (before_combat['images'], combat['images'])]:
        assert {k: v for k, v in old.items() if k not in ids} == {k: v for k, v in new.items() if k not in ids}
    assert before_combat['poses'] == combat['poses']
    write_js(move_path, move)
    write_js(combat_path, combat)


def install(source_root, ids):
    source_root = source_root.resolve()
    source_manifest = source_root / 'qa/stands-gen/p3/integration-ready/integration.json'
    data = json.loads(source_manifest.read_text('utf-8'))
    assert data['tag'] == 'p3'
    selected = [item for item in data['items'] if item['id'] in ids]
    assert len(selected) == len(set(ids)), '编号不在验收清单中'
    current = approved()
    current.update(base_commit='4cdcd24662ba2f5be54f4ac83a2cb7f43a085aab', source_manifest_sha256=sha(source_manifest),
                   uncompleted=data['uncompleted'], already_satisfied=data['already_satisfied'])
    for item in selected:
        row = {k: item[k] for k in ('id', 'kind', 'batch')}
        row['files'] = []
        for file in item['files']:
            source = source_root / file['path']
            assert sha(source) == file['sha256'], source
            assert list(Image.open(source).size) == file['dimensions'], source
            targets = sorted({local_target(target) for target in file['target_paths']})
            for target in targets:
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(source.read_bytes())
            row['files'].append({'stage': file['stage'], 'source': file['path'], 'sha256': file['sha256'],
                                 'targets': [p.relative_to(ROOT).as_posix() for p in targets]})
        current['items'] = [r for r in current['items'] if r['id'] != item['id']] + [row]
    MANIFEST.parent.mkdir(exist_ok=True)
    MANIFEST.write_text(json.dumps(current, ensure_ascii=False, indent=2) + '\n', 'utf-8')
    bodies = [r['id'] for r in selected if any(f['stage'] == 'pixel' for f in r['files'])]
    if bodies:
        bake(bodies)
    print('已按清单接入：' + '、'.join(ids))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source-root', type=Path, required=True)
    parser.add_argument('--ids', nargs='+', required=True)
    args = parser.parse_args()
    install(args.source_root, args.ids)
