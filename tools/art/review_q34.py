"""核对源图、派生角色、未替换对象和每一帧，并从实际运行包输出总览。"""
import argparse
import base64
import hashlib
import io
import json
import math
from pathlib import Path
import subprocess

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]


def parse(text):
    return json.loads(text.split('=', 1)[1].strip().removesuffix(';'))


def read(path):
    return parse(path.read_text('utf-8'))


def decode(uri):
    return Image.open(io.BytesIO(base64.b64decode(uri.split(',', 1)[1]))).convert('RGBA')


def cell(sheet, index, columns):
    x, y = index % columns * 80, index // columns * 64
    return sheet.crop((x, y, x + 80, y + 64))


def validate(image, label, ground=False):
    box = image.getbbox()
    assert box and box[0] > 0 and box[1] > 0 and box[2] < 80 and box[3] <= 59, (label, box)
    if ground:
        assert box[3] == 59, (label, box)
    assert set(image.getchannel('A').getdata()) <= {0, 255}, label


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--baseline', default='2dd2bfe')
    parser.add_argument('--out', type=Path, default=ROOT / 'tools/_playtest/integ34')
    parser.add_argument('--verify-inputs', action='store_true')
    args = parser.parse_args()
    out = args.out.resolve()
    if not out.is_relative_to(ROOT):
        raise ValueError('构建输出必须在当前克隆内')
    out.mkdir(parents=True, exist_ok=True)
    manifest = json.loads((ROOT / 'tools/art/q34_sources.json').read_text('utf-8'))
    if args.verify_inputs:
        for entry in manifest:
            assert hashlib.sha256(Path(entry['source']).read_bytes()).hexdigest() == entry['sha256'], entry
            assert hashlib.sha256((ROOT / entry['target']).read_bytes()).hexdigest() == entry['sha256'], entry
    selected = {part: set() for part in (3, 4)}
    for entry in manifest:
        actor = entry['id']
        selected[entry['part']].add(actor.split('_crawl_')[0] if '_crawl_' in actor else 'midler_back' if actor == 'midler' else actor)
    selected[3].update(('fake_jotaro', 'polnareff_possessed'))
    panels, records, samples = [], [], []
    for part in (3, 4):
        data = ROOT / ('data' if part == 3 else '第四部/游戏/data')
        prefix = data.relative_to(ROOT).as_posix()
        old = lambda name: parse(subprocess.check_output(['git', 'show', f'{args.baseline}:{prefix}/{name}'], cwd=ROOT).decode('utf-8'))
        moves = read(data / 'body-remaster.js')['actors']
        before_moves = old('body-remaster.js')['actors']
        combat_name = 'body-combat-poses.js' if part == 3 else 'body-action-remaster.js'
        combat, before_combat = read(data / combat_name), old(combat_name)
        meta = read(data / 'data_meta.js')['chars']
        previous_meta = old('data_meta.js')['chars']
        for actor in meta:
            for key in ('cell', 'pivot', 'animations', 'amap', 'aliases', 'bodyW', 'top'):
                assert meta[actor].get(key) == previous_meta[actor].get(key), (part, actor, key)
        for actor in set(before_moves) - selected[part]:
            assert moves[actor] == before_moves[actor], ('未换人物移动包变化', part, actor)
        a, b = (combat['images'], before_combat['images']) if part == 3 else (combat, before_combat)
        for actor in set(b) - selected[part]:
            assert a[actor] == b[actor], ('未换人物动作包变化', part, actor)
        if part == 3:
            assert combat['poses'] == before_combat['poses']
            for variant, base in [('fake_jotaro', 'jotaro'), ('polnareff_possessed', 'polnareff')]:
                assert moves[variant]['image'] == moves[base]['image']
                assert combat['images'][variant] == combat['images'][base]
        for actor in sorted(selected[part]):
            frames = []
            spec = moves[actor]
            reference = before_moves.get(actor, before_moves['jotaro' if part == 3 else 'josuke'])
            for key in ('actions', 'cell', 'pivot', 'columns'):
                assert spec[key] == reference[key], (part, actor, key)
            movement = decode(spec['image'])
            for action, entries in spec['actions'].items():
                for i, entry in enumerate(entries):
                    image = cell(movement, entry['index'], spec['columns'])
                    validate(image, (part, actor, action, i), True)
                    frames.append((action, i, image))
            if part == 3:
                sheet = decode(combat['images'][actor])
                for action, indices in combat['poses'].items():
                    for i, slot in enumerate(indices):
                        image = cell(sheet, slot, 8)
                        validate(image, (part, actor, action, i))
                        frames.append((action, i, image))
            else:
                art = combat[actor]
                art = combat[art['source']] if 'source' in art else art
                sheet = decode(art['image'])
                assert set(art['poses']) == set(meta[actor]['animations']), ('缺动作', actor)
                for action, animation in meta[actor]['animations'].items():
                    for i in range(animation['frames']):
                        image = sheet.crop((i * 80, animation['row'] * 64, (i + 1) * 80, (animation['row'] + 1) * 64))
                        validate(image, (part, actor, action, i), True)
                        frames.append((action, i, image))
            panel = Image.new('RGB', (810, 32 + math.ceil(len(frames) / 10) * 80), '#e1e5df')
            draw = ImageDraw.Draw(panel)
            draw.text((8, 8), f'P{part} / {actor} / {len(frames)} frames / pivot (38,59)', fill='#111512')
            for j, (action, frame, image) in enumerate(frames):
                x, y = j % 10 * 81, 32 + j // 10 * 80
                draw.line((x, y + 59, x + 79, y + 59), fill='#b6b7a5')
                panel.paste(image, (x, y), image)
                draw.text((x + 1, y + 64), f'{action[:10]}:{frame}', fill='#202522')
            panel.save(out / f'p{part}-{actor}-all.png')
            panels.append(panel)
            records.append({'part': part, 'id': actor, 'frames': len(frames)})
            sample_keys = ['idle', 'walk', next((key for key in ('command', 'attack', 'point', 'cheer', 'ride')
                if any(action == key for action, _, _ in frames)), 'idle'), 'hurt',
                next((key for key in ('down', 'fall', 'lie') if any(action == key for action, _, _ in frames)), 'idle'),
                next((key for key in ('crawl', 'ride', 'kick', 'camera') if any(action == key for action, _, _ in frames)), 'walk')]
            representative = []
            for key in sample_keys:
                candidates = [(action, image) for action, _, image in frames if action == key]
                representative.append(candidates[min(1, len(candidates) - 1)] if candidates else ('idle', frames[0][2]))
            samples.append((f'P{part}/{actor}', representative))
    rows = [panels[i:i + 3] for i in range(0, len(panels), 3)]
    overview = Image.new('RGB', (2430, sum(max(p.height for p in row) for row in rows)), '#bfc9c2')
    y = 0
    for row in rows:
        for x, panel in enumerate(row):
            overview.paste(panel, (x * 810, y))
        y += max(p.height for p in row)
    overview.save(out / 'overview.png', optimize=True)
    for start in range(0, len(samples), 9):
        rows = samples[start:start + 9]
        board = Image.new('RGB', (1100, len(rows) * 150), '#e1e5df')
        draw = ImageDraw.Draw(board)
        for row, (name, images) in enumerate(rows):
            y = row * 150
            draw.text((5, y + 12), name, fill='#111512')
            for col, (action, image) in enumerate(images):
                x = 140 + col * 160
                draw.text((x, y + 2), action, fill='#111512')
                image = image.resize((160, 128), Image.Resampling.NEAREST)
                board.paste(image, (x, y + 18), image)
        board.save(out / f'samples-{start // 9}.png')
    report = {'ok': True, 'baseline': args.baseline, 'characters': records,
              'total_frames': sum(row['frames'] for row in records), 'overview': str(out / 'overview.png')}
    (out / 'contract.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', 'utf-8')
    print(json.dumps({'ok': True, 'characters': len(records), 'frames': report['total_frames'], 'overview_size': overview.size}))


if __name__ == '__main__':
    main()
