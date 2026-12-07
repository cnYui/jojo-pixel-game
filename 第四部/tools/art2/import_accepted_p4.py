"""按交接 targets 导入当前克隆；外部素材只读，历史两份检出映射为同一份本地目标。"""
import argparse
import base64
import copy
import hashlib
import io
import json
import shutil
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
DATA = ROOT / '第四部/游戏/data'
ACCEPTED = ROOT / '第四部/assets/accepted_p4'
DECODER = json.JSONDecoder()


def obj(text, marker):
    start = text.index(marker) + len(marker)
    while text[start].isspace():
        start += 1
    value, size = DECODER.raw_decode(text[start:])
    return value, start, start + size


def read(path, marker):
    return obj(path.read_text('utf-8'), marker)[0]


def write(path, marker, value):
    text = path.read_text('utf-8')
    _, start, end = obj(text, marker)
    path.write_text(text[:start] + json.dumps(value, ensure_ascii=False, separators=(',', ':')) + text[end:], 'utf-8', newline='\n')


def png(image):
    stream = io.BytesIO()
    image.save(stream, 'PNG', optimize=True)
    return 'data:image/png;base64,' + base64.b64encode(stream.getvalue()).decode('ascii')


def merge_member(data, member, fragment, fields=None, existing=False):
    keys = member.split('.')
    parent = data
    for key in keys[:-1]:
        parent = parent[key]
    key = keys[-1]
    if existing and key not in parent:
        return
    if fields:
        for field in fields:
            parent[key][field] = fragment[field]
    else:
        parent[key] = fragment


def destination(target):
    for prefix in ('merge345/', 'hudfront/'):
        if target.startswith(prefix):
            target = target[len(prefix):]
            break
    path = (ROOT / target).resolve()
    if not path.is_relative_to(ROOT):
        raise ValueError('目标越界：' + target)
    return path


def import_items(source, ids):
    spec = json.loads((source / 'qa/stands-gen/p4/integration-ready/integration.json').read_text('utf-8'))
    items = [item for item in spec['items'] if item['id'] in ids]
    assert {item['id'] for item in items} == set(ids)
    markers = {'body-remaster.js': '=', 'body-action-remaster.js': '=', 'data_meta.js': '=',
               'portrait-remaster.js': 'D.portraitRemaster='}
    packages = {name: read(DATA / name, marker) for name, marker in markers.items()}
    hud_path = DATA / 'hud-portraits.js'
    images = read(hud_path, 'Object.assign(D.img,')
    hud = read(hud_path, 'D.hudPortraits=')
    before = copy.deepcopy(packages)
    touched, reports = set(), []
    for item in items:
        cid = item['id']
        folder = ACCEPTED / cid
        folder.mkdir(parents=True, exist_ok=True)
        seen, proofs = set(), []
        for target in item['targets']:
            src, dest = source / target['file'], destination(target['target_path'])
            signature = (str(dest), target['operation'], target.get('member'))
            if signature in seen:
                continue
            seen.add(signature)
            assert src.is_file(), str(src)
            proofs.append({'source': target['file'], 'target': dest.relative_to(ROOT).as_posix(),
                           'sha256': hashlib.sha256(src.read_bytes()).hexdigest(), 'operation': target['operation']})
            op = target['operation']
            if op == 'copy':
                if target.get('size'):
                    assert list(Image.open(src).size) == target['size'], str(src)
                dest.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(src, dest)
                touched.add(dest)
            else:
                fragment = json.loads(src.read_text('utf-8'))
                if op == 'merge_image_map':
                    images.update(fragment)
                else:
                    merge_member(packages[dest.name], target['member'], fragment,
                                 target.get('fields'), target.get('existing_member_only', False))
                    if dest.name == 'portrait-remaster.js':
                        packages[dest.name]['actors'][cid]['inline'] = True
                # 保存明确交接的字段输入，使本体构建可重复且不丢独立正面头像。
                shutil.copyfile(src, folder / src.name)
                touched.add(folder / src.name)
        registration = item.get('hud_registration')
        if registration:
            image_path = ROOT / f'第四部/assets/hud_front_flare/{cid}.png'
            images[registration['image']] = png(Image.open(image_path).convert('RGBA'))
            hud[cid] = {'image': registration['image'], 'front': True,
                        'source': f'assets/portraits_remaster/{cid}/front.png'}
            portrait = packages['portrait-remaster.js']['actors'].get(cid)
            if portrait is not None and not portrait.get('dialogue'):
                # 原来没有 heads 的单位也必须能消费已验收正脸，而不是落回空对白头像。
                keys = [f'p4-generated-front/{cid}/normal/{n}' for n in range(2)]
                uri = images[registration['image']]
                head_meta = {'heads': {'normal': keys}, 'headSize': {'normal': [32, 32]}}
                images.update({key: uri for key in keys})
                packages['data_meta.js']['chars'][cid].update(head_meta)
                portrait['dialogue'] = {'normal': {'images': [keys[0]], 'w': 32, 'h': 32}}
                portrait['closeup'] = {'normal': portrait['cutin']}
                face = json.loads((folder / 'front.fragment.json').read_text('utf-8'))
                face['heads']['normal'] = [uri, uri]
                for size, usage in [(120, 'cutin'), (128, 'vs')]:
                    face['portraits'][f'normal/{size}'] = images[f'p4-generated-front/{cid}/{usage}']
                if cid in packages['body-action-remaster.js']:
                    packages['body-action-remaster.js'][cid].update(face)
                head_images = json.loads((folder / 'heads-images.fragment.json').read_text('utf-8'))
                head_images.update({key: uri for key in keys})
                for filename, value in [('front.fragment.json', face), ('heads-meta.fragment.json', head_meta),
                                        ('heads-images.fragment.json', head_images), ('portrait-remaster.fragment.json', portrait)]:
                    path = folder / filename
                    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n', 'utf-8')
        if 'pixel' in item:
            rig_path = ROOT / f'第四部/tools/art2/q_chars/{cid}/rig.json'
            rig = json.loads(rig_path.read_text('utf-8'))
            # 交接的独立爬行原画已量化并烘入动作包，保留对应格作为本地只读输入。
            if rig.get('action_frames'):
                action = packages['body-action-remaster.js'][cid]
                atlas = Image.open(io.BytesIO(base64.b64decode(action['image'].split(',')[1])))
                rig['source_frames'] = {}
                for name, paths in rig['action_frames'].items():
                    anim = packages['data_meta.js']['chars'][cid]['animations'][name]
                    rig['source_frames'][name] = []
                    for frame in range(len(paths)):
                        path = rig_path.parent / f'{name}-{frame}.png'
                        atlas.crop((frame * 80, anim['row'] * 64, (frame + 1) * 80, (anim['row'] + 1) * 64)).save(path)
                        rig['source_frames'][name].append(path.relative_to(ROOT / '第四部').as_posix())
                        touched.add(path)
                rig.pop('action_frames')
                rig_path.write_text(json.dumps(rig, ensure_ascii=False, indent=2) + '\n', 'utf-8')
            prior = before['body-remaster.js']['actors'].get(cid)
            movement = packages['body-remaster.js']['actors'][cid]
            if prior and prior['actions'] != movement['actions']:
                from build_body_action_remaster import Body, load_overrides
                rig, image = load_overrides()[cid]
                # 交接旧检出缺少这六人的移动包，重烘新原画以沿用 main 的全部时序和索引。
                movement = Body(prior, rig, image).movement_spec()
                packages['body-remaster.js']['actors'][cid] = movement
                exported = folder / 'body-remaster.fragment.json'
                shutil.copyfile(exported, folder / 'supplied-body-remaster.fragment.json')
                exported.write_text(json.dumps(movement, ensure_ascii=False, indent=2) + '\n', 'utf-8')
                touched.add(folder / 'supplied-body-remaster.fragment.json')
        reports.append({'id': cid, 'scope': 'body' if 'pixel' in item else 'front' if registration else 'side', 'targets': proofs})
    for name, value in packages.items():
        if value != before[name]:
            write(DATA / name, markers[name], value)
            touched.add(DATA / name)
    write(hud_path, 'Object.assign(D.img,', images)
    write(hud_path, 'D.hudPortraits=', hud)
    keys = read(hud_path, 'D.packKeys.core.push(...')
    keys = list(dict.fromkeys([*keys, *images]))
    write(hud_path, 'D.packKeys.core.push(...', keys)
    touched.add(hud_path)
    # 未触及角色的共享成员必须原样保留；侧稿/头像也不得改变任何动作字段。
    for name in ('body-remaster.js', 'body-action-remaster.js'):
        old = before[name].get('actors', before[name])
        new = packages[name].get('actors', packages[name])
        for cid, value in old.items():
            if cid not in ids:
                assert new[cid] == value, (name, cid)
            elif not any(item['id'] == cid and 'pixel' in item for item in items):
                assert {k: v for k, v in new[cid].items() if k not in ('heads', 'portraits')} == {
                    k: v for k, v in value.items() if k not in ('heads', 'portraits')}, (name, cid)
    return reports, touched


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('ids', nargs='+')
    args = parser.parse_args()
    reports, _ = import_items(args.source.resolve(), args.ids)
    print(json.dumps(reports, ensure_ascii=False, indent=2))
