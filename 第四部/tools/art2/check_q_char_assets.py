"""独立核对运行时角色包、原生源帧和历史包，输出逐帧合同与新旧对比。"""
import argparse
import base64
import hashlib
import io
import json
from pathlib import Path
import subprocess

from PIL import Image, ImageDraw, ImageFont
import accepted_p4

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / '游戏/data'
NEAREST = Image.Resampling.NEAREST


def parse(text):
    return json.loads(text.split('=', 1)[1].strip().removesuffix(';'))


def decode(uri):
    return Image.open(io.BytesIO(base64.b64decode(uri.split(',', 1)[1]))).convert('RGBA')


def check_frame(frame, palette, airborne=False):
    assert frame.getbbox(), '空帧'
    assert set(frame.getchannel('A').getdata()) <= {0, 255}, '透明度不是二值'
    assert {p for p in frame.getdata() if p[3]} <= palette, '颜色超出角色色板'
    # 动作的手脚不得跨出格边，脚底最后一行仍是 58。
    box = frame.getbbox()
    if airborne:
        assert box[0] > 0 and box[2] < 80 and box[1] > 0 and box[3] < 59, box
    else:
        assert box[0] > 0 and box[2] < 80 and box[1] > 0 and box[3] == 59, box
    return list(box)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--baseline', required=True, help='接图前的本地提交号')
    parser.add_argument('--out', type=Path, default=ROOT / 'tools/dev/_out/q-review')
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    current = {name: parse((DATA / name).read_text(encoding='utf-8'))
               for name in ('body-remaster.js', 'body-action-remaster.js')}
    old = {name: parse(subprocess.check_output(
        ['git', 'show', f'{args.baseline}:第四部/游戏/data/{name}'], cwd=ROOT.parent).decode('utf-8')) for name in current}
    meta = parse((DATA / 'data_meta.js').read_text(encoding='utf-8'))['chars']
    folders = sorted(p.parent for p in Path(__file__).with_name('q_chars').glob('*/source.png'))
    rigs = {folder.name: json.loads((folder / 'rig.json').read_text(encoding='utf-8-sig')) for folder in folders}
    legacy_ids = {cid for cid, rig in rigs.items() if rig.get('preserve_legacy')}
    legacy_ids.update(variant for cid, rig in rigs.items() if rig.get('preserve_legacy')
                      for variant in rig.get('variants', []))
    if 'koichi_bike' not in rigs:
        legacy_ids.add('koichi_bike')
    changed = set(rigs) - legacy_ids
    changed.update(variant for rig in rigs.values() if not rig.get('preserve_legacy')
                   for variant in rig.get('variants', []))
    preserved = {}
    for name in current:
        before = old[name]['actors'] if name == 'body-remaster.js' else old[name]
        after = current[name]['actors'] if name == 'body-remaster.js' else current[name]
        if name == 'body-remaster.js':
            assert before.keys() - legacy_ids <= after.keys(), '移动包只可移除明确保留原图的角色编号'
            assert after.keys() - before.keys() <= changed, '移动包新增了无画稿的角色'
        else:
            assert before.keys() - legacy_ids <= after.keys(), '动作包只可移除明确保留原图的角色编号'
            assert after.keys() - before.keys() <= changed, '动作包新增了无画稿的角色'
        for cid in before.keys() - changed - legacy_ids:
            assert before[cid] == after[cid], f'{name}/{cid} 被意外修改'
        assert not (legacy_ids & after.keys()), f'{name} 仍覆盖应保留原图的角色'
        preserved[name] = len(before.keys() - changed - legacy_ids)
    for cid in legacy_ids:
        assert meta[cid]['image'] == f'chars/{cid}' or cid != 'koichi_bike' and meta[cid]['image'] == 'chars/joseph_old', \
            f'{cid} 没有指向游戏内原图'
    checks, comparison = [], []
    source_ids = {variant: cid for cid, rig in rigs.items() for variant in rig.get('variants', [])}
    directory = Path(__file__).with_name('q_chars')
    for cid in sorted(changed):
        source_id = cid if cid in rigs else source_ids[cid]
        folder = directory / source_id
        source = Image.open(folder / 'source.png').convert('RGBA')
        palette = {p for p in source.getdata() if p[3]}
        assert len(palette) <= 18
        accepted_bodies, accepted_faces = accepted_p4.inputs()
        if cid in accepted_bodies:
            assert hashlib.sha256((folder / 'source.png').read_bytes()).hexdigest() == rigs[source_id]['source_sha256']
        else:
            assert (17, 21, 18, 255) in palette
        height = source.getbbox()[3] - source.getbbox()[1]
        assert height in rigs[source_id].get('native_heights', (52, 53, 54))
        action_palette = set(palette)
        for files in rigs[source_id].get('source_frames', {}).values():
            for file in files:
                image = Image.open(ROOT / file).convert('RGBA')
                assert len({p for p in image.getdata() if p[3]}) <= 18
                action_palette.update(p for p in image.getdata() if p[3])
        if cid in rigs[source_id].get('variant_styles', {}):
            style = rigs[source_id]['styles'][rigs[source_id]['variant_styles'][cid]]
            if style.get('mode') == 'silhouette':
                action_palette = {(*tuple(int(style['color'].lstrip('#')[i:i + 2], 16)
                                          for i in (0, 2, 4)), 255)}
        movement_palette = set(palette)
        movement = current['body-remaster.js']['actors'].get(cid)
        prior = old['body-remaster.js']['actors'].get(cid)
        movement_boxes = {}
        if movement is not None:
            reference = prior or old['body-remaster.js']['actors']['josuke']
            assert movement['actions'] == reference['actions'], '动作时序或索引改变'
            for key in ('cell', 'pivot', 'columns'):
                assert movement[key] == reference[key], key
            sheet = decode(movement['image'])
            for action, frames in movement['actions'].items():
                movement_boxes[action] = []
                for entry in frames:
                    index = entry['index']
                    x, y = index % movement['columns'] * 80, index // movement['columns'] * 64
                    frame = sheet.crop((x, y, x + 80, y + 64))
                    movement_boxes[action].append(check_frame(frame, movement_palette))
            index = movement['actions']['idle'][0]['index']
            x, y = index % movement['columns'] * 80, index // movement['columns'] * 64
            assert sheet.crop((x, y, x + 80, y + 64)).tobytes() == source.tobytes(), '待机源图被改写'
        else:
            assert cid in rigs[source_id].get('variant_styles', {}), f'{cid} 缺移动包且未声明派生状态'
        arts = current['body-action-remaster.js']
        art = arts[cid]
        if 'source' in art:
            art = arts[art['source']]
        sheet = decode(art['image'])
        action_boxes = {}
        legacy = set(rigs[source_id].get('legacy_poses', []))
        for action, animation in meta[cid]['animations'].items():
            if action in legacy:
                assert action not in art['poses'], f'{cid}/{action} 应使用原动作图'
                continue
            assert art['poses'][action] >= animation['frames']
            frame_palette = set(action_palette)
            for prefix, state in rigs[source_id].get('action_variants', {}).items():
                if action.startswith(prefix):
                    style = rigs[source_id]['styles'][state]
                    if style.get('mode') == 'silhouette':
                        frame_palette = {(*tuple(int(style['color'].lstrip('#')[i:i + 2], 16)
                                                 for i in (0, 2, 4)), 255)}
                    else:
                        frame_palette = set(palette)
                        frame_palette.update((*tuple(int(color.lstrip('#')[i:i + 2], 16)
                                                     for i in (0, 2, 4)), 255)
                                             for color in style['replace'].values())
            y = animation['row'] * 64
            action_boxes[action] = [check_frame(sheet.crop((i * 80, y, (i + 1) * 80, y + 64)), frame_palette,
                                                 airborne=(rigs[source_id].get('pose_modes', {}).get(action) == 'airborne'
                                                     or isinstance(rigs[source_id].get('pose_modes', {}).get(action), (list, tuple))
                                                     and rigs[source_id]['pose_modes'][action][i] == 'airborne'))
                for i in range(animation['frames'])]
        assert set(meta[cid]['heads']) <= set(art['heads'])
        for emotion, frames in art['heads'].items():
            head_palette = set(palette)
            # 独立正脸由模型单独验收，不要求它复用侧身原画的色板。
            accepted_front = ROOT / f'assets/portraits_remaster/{cid}/front.png'
            if cid in accepted_bodies or cid in accepted_faces:
                head_palette = {p for p in Image.open(accepted_front).convert('RGBA').getdata() if p[3]}
            head_state = rigs[source_id].get('head_variants', {}).get(emotion)
            if head_state:
                style = rigs[source_id]['styles'][head_state[0]]
                head_palette.update((*tuple(int(color.lstrip('#')[i:i + 2], 16) for i in (0, 2, 4)), 255)
                                    for color in style['replace'].values())
            assert len(frames) == 2
            for uri in frames:
                image = decode(uri)
                assert image.size == (32, 32)
                assert {p for p in image.getdata() if p[3]} <= head_palette
        for name, uri in art['portraits'].items():
            size = int(name.split('/')[-1])
            image = decode(uri)
            assert image.size == (size, size)
            emotion = name.split('/')[0]
            portrait_palette = set(palette)
            if cid in accepted_bodies or cid in accepted_faces:
                portrait_palette = {p for p in Image.open(accepted_front).convert('RGBA').getdata() if p[3]}
            head_state = rigs[source_id].get('head_variants', {}).get(emotion)
            if head_state:
                style = rigs[source_id]['styles'][head_state[0]]
                portrait_palette.update((*tuple(int(color.lstrip('#')[i:i + 2], 16) for i in (0, 2, 4)), 255)
                                        for color in style['replace'].values())
            assert {p for p in image.getdata() if p[3]} <= portrait_palette
        check = dict(id=cid, source_sha256=hashlib.sha256((folder / 'source.png').read_bytes()).hexdigest(),
                     height=height, colors=len(palette), movement=movement_boxes, actions=action_boxes,
                     legacy=sorted(legacy.intersection(meta[cid]['animations'])))
        checks.append(check)
        if prior is not None and source_id == cid and cid not in source_ids:
            old_sheet = decode(prior['image'])
            index = prior['actions']['idle'][0]['index']
            x, y = index % prior['columns'] * 80, index // prior['columns'] * 64
            old_frame = old_sheet.crop((x, y, x + 80, y + 64))
            comparison.append((cid, old_frame, source))
    report = dict(ok=True, baseline=args.baseline, preserved=preserved, characters=checks)
    (args.out / 'asset-contract.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    font_path = Path('C:/Windows/Fonts/msyh.ttc')
    font = ImageFont.truetype(str(font_path), 22) if font_path.exists() else ImageFont.load_default()
    columns = 4
    tile_w, tile_h = 292, 235
    rows = (len(comparison) + columns - 1) // columns
    board = Image.new('RGB', (columns * tile_w, 45 + rows * tile_h), '#f1efe9')
    draw = ImageDraw.Draw(board)
    draw.text((20, 12), '第四部 Q 版 · 左为旧图 · 右为换图后', fill='#262626', font=font)
    for i, (cid, before, after) in enumerate(comparison):
        x, y = 16 + i % columns * tile_w, 52 + i // columns * tile_h
        draw.text((x, y), cid, fill='#262626', font=font)
        for column, image in enumerate((before, after)):
            crop = image.crop((18, 0, 60, 64)).resize((126, 192), NEAREST)
            board.paste(crop, (x + 130 * column, y + 25), crop)
    board.save(args.out / '第四部Q版对比.png')
    print(json.dumps(dict(ok=True, preserved=preserved, characters=[dict(id=c['id'], height=c['height'], colors=c['colors']) for c in checks]), ensure_ascii=False))


if __name__ == '__main__':
    main()
