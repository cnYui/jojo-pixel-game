"""独立核对运行时角色包、原生源帧和历史包，输出逐帧合同与新旧对比。"""
import argparse
import base64
import hashlib
import io
import json
from pathlib import Path
import subprocess

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / '游戏/data'
NEAREST = Image.Resampling.NEAREST


def parse(text):
    return json.loads(text.split('=', 1)[1].strip().removesuffix(';'))


def decode(uri):
    return Image.open(io.BytesIO(base64.b64decode(uri.split(',', 1)[1]))).convert('RGBA')


def check_frame(frame, palette):
    assert frame.getbbox(), '空帧'
    assert set(frame.getchannel('A').getdata()) <= {0, 255}, '透明度不是二值'
    assert {p for p in frame.getdata() if p[3]} <= palette, '颜色超出角色色板'
    # 动作的手脚不得跨出格边，脚底最后一行仍是 58。
    box = frame.getbbox()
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
    changed = {p.name for p in folders}
    for folder in folders:
        changed.update(json.loads((folder / 'rig.json').read_text(encoding='utf-8')).get('variants', []))
    preserved = {}
    for name in current:
        before = old[name]['actors'] if name == 'body-remaster.js' else old[name]
        after = current[name]['actors'] if name == 'body-remaster.js' else current[name]
        assert set(before) == set(after), '本轮不应增删角色编号'
        for cid in before.keys() - changed:
            assert before[cid] == after[cid], f'{name}/{cid} 被意外修改'
        preserved[name] = len(before.keys() - changed)
    checks, comparison = [], []
    for folder in folders:
        cid = folder.name
        source = Image.open(folder / 'source.png').convert('RGBA')
        palette = {p for p in source.getdata() if p[3]}
        assert len(palette) <= 18
        assert (17, 21, 18, 255) in palette
        height = source.getbbox()[3] - source.getbbox()[1]
        assert 52 <= height <= 54
        movement = current['body-remaster.js']['actors'][cid]
        prior = old['body-remaster.js']['actors'][cid]
        assert movement['actions'] == prior['actions'], '动作时序或索引改变'
        for key in ('cell', 'pivot', 'columns'):
            assert movement[key] == prior[key], key
        sheet = decode(movement['image'])
        movement_boxes = {}
        for action, frames in movement['actions'].items():
            movement_boxes[action] = []
            for entry in frames:
                index = entry['index']
                x, y = index % movement['columns'] * 80, index // movement['columns'] * 64
                frame = sheet.crop((x, y, x + 80, y + 64))
                movement_boxes[action].append(check_frame(frame, palette))
        index = movement['actions']['idle'][0]['index']
        x, y = index % movement['columns'] * 80, index // movement['columns'] * 64
        assert sheet.crop((x, y, x + 80, y + 64)).tobytes() == source.tobytes(), '待机源图被改写'
        art = current['body-action-remaster.js'][cid]
        sheet = decode(art['image'])
        action_boxes = {}
        for action, animation in meta[cid]['animations'].items():
            assert art['poses'][action] == animation['frames']
            y = animation['row'] * 64
            action_boxes[action] = [check_frame(sheet.crop((i * 80, y, (i + 1) * 80, y + 64)), palette)
                                    for i in range(animation['frames'])]
        assert set(art['heads']) == set(meta[cid]['heads'])
        for frames in art['heads'].values():
            assert len(frames) == 2
            for uri in frames:
                image = decode(uri)
                assert image.size == (32, 32)
                assert {p for p in image.getdata() if p[3]} <= palette
        for name, uri in art['portraits'].items():
            size = int(name.split('/')[-1])
            image = decode(uri)
            assert image.size == (size, size)
            assert {p for p in image.getdata() if p[3]} <= palette
        check = dict(id=cid, source_sha256=hashlib.sha256((folder / 'source.png').read_bytes()).hexdigest(),
                     height=height, colors=len(palette), movement=movement_boxes, actions=action_boxes,
                     variants=json.loads((folder / 'rig.json').read_text(encoding='utf-8')).get('variants', []))
        checks.append(check)
        old_spec = old['body-remaster.js']['actors'][cid]
        old_sheet = decode(old_spec['image'])
        index = old_spec['actions']['idle'][0]['index']
        x, y = index % old_spec['columns'] * 80, index // old_spec['columns'] * 64
        old_frame = old_sheet.crop((x, y, x + 80, y + 64))
        comparison.append((cid, old_frame, source, sheet.crop((0, 0, 80, 64))))
    report = dict(ok=True, baseline=args.baseline, preserved=preserved, characters=checks)
    (args.out / 'asset-contract.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    font_path = Path('C:/Windows/Fonts/msyh.ttc')
    font = ImageFont.truetype(str(font_path), 22) if font_path.exists() else ImageFont.load_default()
    board = Image.new('RGB', (1260, 650), '#f1efe9')
    draw = ImageDraw.Draw(board)
    draw.text((28, 14), '第四部首批 Q 版 · 原生 4 倍最近邻 · 脚底对齐', fill='#262626', font=font)
    for row, (cid, before, approved, after) in enumerate(comparison):
        for column, (label, image) in enumerate([('接图前', before), ('已确认样张', approved), ('运行时待机', after)]):
            # 每行一个人物，用紧凑裁切放大查看比例；源帧不做重绘。
            x, y = 28 + column * 410, 70 + row * 285
            crop = image.crop((22, 0, 58, 64)).resize((144, 256), NEAREST)
            board.paste(crop, (x, y), crop)
            draw.text((x + 150, y + 40), ('仗助' if cid == 'josuke' else '承太郎') + ' / ' + label, fill='#262626', font=font)
    board.save(args.out / '首批Q版对比.png')
    print(json.dumps(dict(ok=True, preserved=preserved, characters=[dict(id=c['id'], height=c['height'], colors=c['colors']) for c in checks]), ensure_ascii=False))


if __name__ == '__main__':
    main()
