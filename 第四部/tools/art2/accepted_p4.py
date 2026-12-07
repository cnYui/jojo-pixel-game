"""读取已验收的独立烘焙输入，防止普通重建丢失新本体和独立正脸。"""
import json
from pathlib import Path

ACCEPTED = Path(__file__).resolve().parents[2] / 'assets/accepted_p4'


def inputs():
    bodies, faces = {}, {}
    for folder in sorted(ACCEPTED.iterdir()) if ACCEPTED.exists() else ():
        if not folder.is_dir():
            continue
        movement = folder / 'body-remaster.fragment.json'
        action = folder / 'body-action-remaster.fragment.json'
        if movement.exists() and action.exists():
            bodies[folder.name] = (json.loads(movement.read_text('utf-8')),
                                   json.loads(action.read_text('utf-8')))
        face = folder / 'front.fragment.json'
        if face.exists():
            faces[folder.name] = json.loads(face.read_text('utf-8'))
    return bodies, faces


def merge(actions, movement):
    bodies, faces = inputs()
    for cid, (move, action) in bodies.items():
        movement[cid] = move
        actions[cid] = action
    for cid, face in faces.items():
        if cid in actions:
            actions[cid].update(face)
    return actions


def restore_portraits():
    """资源打包器重建基础元数据后，恢复明确登记的正脸字段，不覆盖其他成员。"""
    if not (ACCEPTED / 'manifest.json').exists():
        return
    from import_accepted_p4 import DATA, read, write, png
    from PIL import Image
    meta = read(DATA / 'data_meta.js', '=')
    hud_path, portrait_path = DATA / 'hud-portraits.js', DATA / 'portrait-remaster.js'
    images = read(hud_path, 'Object.assign(D.img,')
    hud = read(hud_path, 'D.hudPortraits=')
    portraits = read(portrait_path, 'D.portraitRemaster=')
    items = json.loads((ACCEPTED / 'manifest.json').read_text('utf-8'))['items']
    for item in items:
        cid = item['id']
        if item['scope'] == 'side':
            continue
        folder = ACCEPTED / cid
        for filename, target in [('heads-meta.fragment.json', meta['chars'][cid]),
                                 ('heads-images.fragment.json', images)]:
            if (folder / filename).exists():
                target.update(json.loads((folder / filename).read_text('utf-8')))
        if (folder / 'portrait-remaster.fragment.json').exists():
            portraits['actors'][cid] = {**json.loads((folder / 'portrait-remaster.fragment.json').read_text('utf-8')), 'inline': True}
        image_key = 'hud/portrait/' + cid
        images[image_key] = png(Image.open(ACCEPTED.parent / f'hud_front_flare/{cid}.png').convert('RGBA'))
        hud[cid] = {'image': image_key, 'front': True, 'source': f'assets/portraits_remaster/{cid}/front.png'}
    write(DATA / 'data_meta.js', '=', meta)
    write(portrait_path, 'D.portraitRemaster=', portraits)
    write(hud_path, 'Object.assign(D.img,', images)
    write(hud_path, 'D.hudPortraits=', hud)
    write(hud_path, 'D.packKeys.core.push(...', list(dict.fromkeys([*read(hud_path, 'D.packKeys.core.push(...'), *images])))
    action_path = DATA / 'body-action-remaster.js'
    actions = read(action_path, '=')
    bodies, faces = inputs()
    for cid, face in faces.items():
        if cid in actions:
            actions[cid].update(face)
    write(action_path, '=', actions)
