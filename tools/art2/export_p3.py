"""把第三部重画人物接入指定副本，已退役的快照改用当前运行包。"""
import sys

sys.dont_write_bytecode = True

import argparse
import copy
import importlib
import json
import shutil
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
SNAP = next((p for p in (HERE / 'old_snapshot', HERE.parent / 'old_snapshot') if p.is_dir()),
            HERE.parent / 'old_snapshot')
MODULES = {'cast3_heroes', 'cast3_villains', 'cast3_npcs', 'cast3_animals'}
PROTECTED = Path(r'D:\CodeWorkSpace\jojo-pixel-game').resolve()
MARKER = '# 第三部重画接入钩子（export_p3.py 管理）'


def read(path):
    return json.loads(path.read_text(encoding='utf-8'))


def write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')


def guard(game, real=False):
    # 默认只许写副本；写真身要显式 --real，而且只能是 游戏\ 目录本身（角色图集、源码等输入永远不许写）
    if (game == PROTECTED or PROTECTED in game.parents) and not (real and game == (PROTECTED / '游戏').resolve()):
        raise ValueError('禁止写入真身或只读构建输入；确认要接入真身时加 --real')
    for rel in ('tools/_meta/chars.json', 'tools/_meta/props.json', 'tools/build_assets.py'):
        if not (game / rel).is_file():
            raise ValueError(f'游戏副本缺少 {rel}：{game}')


def snapshot_image(meta):
    index = read(SNAP / 'meta/img_index.json')
    rel = index[meta['image']]['file']
    path = SNAP / 'assets' / rel
    if not path.exists():
        path = SNAP / rel
    with Image.open(path) as im:
        return im.convert('RGBA')


def keep_old(cid, name):
    return (name.startswith('portrait') or
            cid == 'rubbersoul' and name.startswith(('armor_', 'slime_')) or
            cid == 'nena' and name == 'true_form')


def pack(rows, old):
    """帧携带各自原点；按原点相对坐标求公共图格，禁止缩放、重采样和裁掉像素。"""
    # 保留旧图格底部余量，飞行对象的 center 模式还会使用 cell高-pivot高。
    px, py = old['pivot']
    cw, ch = old.get('cell', old.get('size'))
    left, top, right, bottom = -px, -py, cw - px, ch - py
    for frames in rows.values():
        for im, anchor in frames:
            box = im.getchannel('A').getbbox()
            if box:
                left = min(left, box[0] - anchor[0] - 1)
                top = min(top, box[1] - anchor[1] - 1)
                right = max(right, box[2] - anchor[0] + 1)
                bottom = max(bottom, box[3] - anchor[1])
    cell, pivot = [right - left, bottom - top], [-left, -top]
    anims = old.get('animations') or {'idle': dict(row=0, frames=old['frames'])}
    sheet = Image.new('RGBA', (cell[0] * max(a['frames'] for a in anims.values()),
                               cell[1] * (max(a['row'] for a in anims.values()) + 1)))
    for name, a in anims.items():
        for i, (im, anchor) in enumerate(rows[name]):
            box = im.getchannel('A').getbbox()
            if box:
                # 直接复制 RGBA，避免 paste(mask=源图) 导致半透明像素被再次乘透明度。
                sheet.paste(im.crop(box), (i * cell[0] + pivot[0] - anchor[0] + box[0],
                                          a['row'] * cell[1] + pivot[1] - anchor[1] + box[1]))
    return sheet, cell, pivot


def plan_chars():
    import sheets
    from rig import OX, OY
    chars = read(SNAP / 'meta/chars.json')['chars']
    reg = {cid: mod for cid, mod in sheets.registry().items() if mod.__name__ in MODULES}
    if len(reg) != 70 or set(reg) & {'starplat', 'npc_cow', 'strength'}:
        raise ValueError(f'角色注册表应有 70 个本体，实际 {len(reg)} 个')
    plans, missing, details = [], [], []
    for cid, mod in sorted(reg.items()):
        old = chars[cid]
        # 已迁移的本体整表复用，不能按旧格高裁切，也不能再运行早期人偶生成器。
        if cid in sheets.CURRENT:
            entry, png = sheets.current_atlas(cid)
            plans.append((cid, png, entry))
            details.append(dict(cid=cid, oldCell=old['cell'], cell=entry['cell'],
                                oldPivot=old['pivot'], pivot=entry['pivot'], oldTop=old['top'],
                                top=entry['top'], fallback=[], kept=list(entry['animations']),
                                dropped=[], source='data/img_core.js'))
            continue
        sh = mod.build(cid)
        new = {r[0]: r[1] for r in sh.rows}
        if len(new) != len(sh.rows):
            raise ValueError(f'{cid} 有重复动作名')
        atlas = snapshot_image(old)
        cw, ch = old['cell']
        rows, fallback, kept = {}, [], []
        for name, a in old['animations'].items():
            use_old = keep_old(cid, name)
            if not use_old and (name not in new or len(new[name]) != a['frames']):
                msg = f'{cid}.{name}：旧 {a["frames"]} 帧，新 {len(new[name]) if name in new else "缺失"}'
                missing.append(msg)
                fallback.append(name)
                use_old = True
            if use_old:
                rows[name] = [(atlas.crop((i * cw, a['row'] * ch, (i + 1) * cw,
                                          (a['row'] + 1) * ch)), old['pivot']) for i in range(a['frames'])]
                if keep_old(cid, name):
                    kept.append(name)
            else:
                rows[name] = [(cv.img().convert('RGBA'), (OX, OY + 2)) for cv in new[name]]
        image, cell, pivot = pack(rows, old)
        entry = copy.deepcopy(old)
        entry.update(cell=cell, pivot=pivot, animations=copy.deepcopy(old['animations']))
        idle = rows.get('idle', next(iter(rows.values())))[0]
        box = idle[0].getchannel('A').getbbox()
        entry['top'] = idle[1][1] - box[1] if box else old['top']
        plans.append((cid, image, entry))
        details.append(dict(cid=cid, oldCell=old['cell'], cell=cell, oldPivot=old['pivot'], pivot=pivot,
                            oldTop=old['top'], top=entry['top'], fallback=fallback, kept=kept,
                            dropped=sorted(set(new) - set(old['animations']))))
    return plans, missing, details


def plan_scene():
    """场景姿势仍以脚底定位；替身、头像和圣牛即便被误登记也拒绝替换。"""
    path = HERE / 'cast3_scene.py'
    if not path.exists():
        print('提示：没有 art3/cast3_scene.py，跳过场景小图')
        return [], [], []
    from rig import OX, OY
    old = read(SNAP / 'meta/props.json')['scene']
    stands = {cid for cid, m in read(SNAP / 'meta/chars.json')['chars'].items() if m.get('kind') == 'stand'}
    scene = importlib.import_module('cast3_scene').SCENE
    plans, missing, details = [], [], []
    for key, fn in sorted(scene.items()):
        m = old.get(key)
        if m is None or m.get('category') not in {'pose', 'npc', 'part'} or m.get('character') in stands or key == 's09_cow':
            raise ValueError(f'场景键不在可替换的人物姿势范围内：{key}')
        frames = fn()
        if len(frames) != m['frames']:
            missing.append(f'scene:{key}：旧 {m["frames"]} 帧，新 {len(frames)} 帧（保留旧图）')
            plans.append((key, snapshot_image(m), copy.deepcopy(m)))
            continue
        rows = {'idle': [(f.img().convert('RGBA'), (OX, OY + 2)) for f in frames]}
        image, size, pivot = pack(rows, m)
        entry = copy.deepcopy(m)
        entry.update(size=size, pivot=pivot)
        plans.append((key, image, entry))
        details.append(dict(key=key, oldSize=m['size'], oldPivot=m['pivot'], frames=m['frames'],
                            size=size, pivot=pivot, convention='工作画布脚底(OX,OY+2)对齐旧图pivot'))
    return plans, missing, details


def hook_text(game):
    path = game / 'tools/build_assets.py'
    text = path.read_text(encoding='utf-8')
    if MARKER in text:
        # 允许更新自己的钩子，同时保证重复安装不会叠加。
        start = text.index('                ' + MARKER)
        end = text.index('                B.ran.append(s)', start)
        text = text[:start] + text[end:]
    needle = '                STEP_FUNCS[s](B)\n'
    if text.count(needle) != 1:
        raise ValueError('build_assets.py 的步骤调用不再唯一，拒绝猜测钩子位置')
    # 放在步骤调用后：即使原步骤缓存命中而提前返回，重画覆盖仍会执行。
    extra = ('                ' + MARKER + '\n'
             '                if s in ("chars", "props"):\n'
             '                    subprocess.run([sys.executable, "-B", os.path.join(HERE, "art2", "export_p3.py"),\n'
             '                                    "--game", GAME, "--step", s] +\n'
             '                                   (["--allow-missing"] if os.path.isfile(os.path.join(HERE, "art2", "ALLOW_MISSING")) else []), check=True)\n'
             '                    B.img_index = load_json(os.path.join(META, "img_index.json"), {})\n')
    return text.replace(needle, needle + extra)


def install(game, allow_missing, text):
    dest = game / 'tools/art2'
    dest.mkdir(parents=True, exist_ok=True)
    # 只复制生成所需模块，不把预览脚本中写死真身的入口带入构建。
    names = ['export_p3.py', 'sheets.py', 'rig.py', 'px.py', 'poses.py', 'portrait.py', 'kit3.py',
             'castlib.py', 'anims3.py', *[n + '.py' for n in sorted(MODULES)], 'cast3_stands.py']
    if (HERE / 'cast3_scene.py').exists():
        names.append('cast3_scene.py')
    elif (dest / 'cast3_scene.py').exists() and HERE.resolve() != dest.resolve():
        (dest / 'cast3_scene.py').unlink()
    for name in names:
        src, dst = HERE / name, dest / name
        if src.resolve() != dst.resolve():
            shutil.copy2(src, dst)
    if SNAP.resolve() != (dest / 'old_snapshot').resolve():
        shutil.copytree(SNAP, dest / 'old_snapshot', dirs_exist_ok=True)
    flag = dest / 'ALLOW_MISSING'
    if allow_missing:
        flag.write_text('测试副本允许缺失动作回用冻结旧帧；正式验收请严格重装。\n', encoding='utf-8')
    elif flag.exists():
        flag.unlink()
    (game / 'tools/build_assets.py').write_text(text, encoding='utf-8', newline='\n')


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--game', type=Path, required=True)
    ap.add_argument('--allow-missing', action='store_true')
    ap.add_argument('--check-only', action='store_true', help='完整生成并检查，但不写任何文件')
    ap.add_argument('--install', action='store_true')
    ap.add_argument('--real', action='store_true', help='允许写入真身 游戏 目录')
    ap.add_argument('--step', choices=['chars', 'props'], help=argparse.SUPPRESS)
    a = ap.parse_args()
    game = a.game.resolve()
    guard(game, a.real or a.step is not None)   # --step 是构建钩子调自己，写的就是当前游戏目录
    chars, missing, detail = plan_chars() if a.step != 'props' else ([], [], [])
    scenes, scene_missing, scene_detail = plan_scene() if a.step != 'chars' else ([], [], [])
    missing += scene_missing
    if missing:
        print('缺失或帧数不匹配（全部）：\n' + '\n'.join(missing))
    if missing and not a.allow_missing:
        raise SystemExit(f'校验失败，共 {len(missing)} 项；未写入目标')
    text = hook_text(game) if a.install else None
    print(f'校验完成：{len(chars)} 个角色，{len(scenes)} 个场景小图，旧帧兜底 {len(missing)} 项')
    if a.check_only:
        print('只检查模式：未写入目标，也未安装钩子')
        return
    index = read(game / 'tools/_meta/img_index.json')
    for category, plans in [('chars', chars), ('props', scenes)]:
        if not plans:
            continue
        meta_path = game / f'tools/_meta/{category}.json'
        meta = read(meta_path)
        target = meta['chars' if category == 'chars' else 'scene']
        for key, image, entry in plans:
            rel = f'chars/{key}.png' if category == 'chars' else f'props/scene/{key}.png'
            path = game / 'assets' / rel
            path.parent.mkdir(parents=True, exist_ok=True)
            if isinstance(image, bytes):
                path.write_bytes(image)
            else:
                image.save(path, optimize=False, compress_level=9)
            target[key] = entry
            index[entry['image']] = dict(file=rel, pack='core', step=category)
        write(meta_path, meta)
    write(game / 'tools/_meta/img_index.json', index)
    write(game / f'tools/_meta/p3_export_{a.step or "all"}.json',
          dict(chars=detail, scene=scene_detail, missing=missing, allowMissing=a.allow_missing))
    if a.install:
        install(game, a.allow_missing, text)
    print('已接入；下一步在游戏副本运行 python -B tools\\dev\\full\\locked_build.py data check')


if __name__ == '__main__':
    main()
