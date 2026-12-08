"""独立比对删除前运行包、缺图表和真实资源接口；未登记的缺失仍失败。"""
import base64
import hashlib
import json
import re
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / 'tools'))
from missing_art import GAMES, image_objects, manifest, packed_images, read_meta, validate


def main():
    frozen = manifest()
    commit = frozen['baselineCommit']
    rows = frozen['deletions']
    assert len(rows) + len(frozen['protected']) == frozen['inputCount'] == 1540
    assert len({r['rel'] for r in rows}) == len(rows)
    digests = {r['sha256'] for r in rows}
    by_path = {r['rel']: r for r in rows}
    assert all(not (ROOT / r['rel']).exists() for r in rows)
    # 从 Git 原对象独立重算原包中实际存在的键，不能只比较两个由同一脚本写出的计数。
    files = subprocess.check_output(['git', 'ls-tree', '-rz', '--name-only', commit], cwd=ROOT).decode('utf-8')
    paths = [p for p in files.split('\0') if any(Path(p).parent.as_posix() == (g / 'data').relative_to(ROOT).as_posix() for g in GAMES.values()) and p.endswith('.js')]
    proc = subprocess.Popen(['git', 'cat-file', '--batch'], cwd=ROOT, stdin=subprocess.PIPE, stdout=subprocess.PIPE)
    expected = {p: set() for p in GAMES}
    try:
        for path in [r['rel'] for r in rows] + paths:
            proc.stdin.write((commit + ':' + path + '\n').encode('utf-8'))
            proc.stdin.flush()
            header = proc.stdout.readline().decode().strip()
            size = int(header.rsplit(' ', 1)[1])
            raw = proc.stdout.read(size)
            assert proc.stdout.read(1) == b'\n'
            if path not in paths:
                assert hashlib.sha256(raw).hexdigest() == by_path[path]['sha256'], path
                continue
            part = next(p for p, g in GAMES.items() if Path(path).parent == (g / 'data').relative_to(ROOT))
            for images in image_objects(raw.decode('utf-8')):
                for key, uri in images.items():
                    if isinstance(uri, str) and uri.startswith('data:image/'):
                        digest = hashlib.sha256(base64.b64decode(uri.split(',', 1)[1])).hexdigest()
                        if digest in digests:
                            expected[part].add(key)
    finally:
        proc.stdin.close()
        assert proc.wait() == 0
    totals = {}
    for part, game in GAMES.items():
        meta = read_meta(game)
        entries = validate(part, meta.get('missingArt', {}))
        assert set(entries) == expected[part], (part, set(entries) ^ expected[part])
        images = packed_images(game)
        assert not images.keys() & entries.keys(), (part, '已登记旧图仍被打包')
        for entry in entries.values():
            assert entry['sha256'] == by_path[entry['oldPath']]['sha256']
        for source in (game / 'data').glob('*.js'):
            for encoded in re.findall(r'data:image/[^;]+;base64,([A-Za-z0-9+/=]+)', source.read_text('utf-8')):
                assert hashlib.sha256(base64.b64decode(encoded)).hexdigest() not in digests, (source, '仍嵌入已删除旧图')
        for char in meta['chars'].values():
            for key in [char['image'], *(key for keys in char.get('heads', {}).values() for key in keys)]:
                assert key in images or key in entries, (part, '未登记角色缺图', key)
        meta_path = (game / 'data/data_meta.js').relative_to(ROOT).as_posix()
        original_text = subprocess.check_output(['git', 'show', commit + ':' + meta_path], cwd=ROOT).decode('utf-8')
        original_meta = json.JSONDecoder().raw_decode(original_text.split('=', 1)[1].lstrip())[0]
        assert meta['chars']['starplat'] == original_meta['chars']['starplat'], (part, '白金之星合同变化')
        def refs(obj):
            if isinstance(obj, str):
                if obj.startswith(('chars/', 'heads/', 'ui/', 'props/', 'scene/', 'bg/', 'font/', 'fx/')):
                    assert obj in images or obj in entries, (part, '未登记缺图', obj)
            elif isinstance(obj, dict):
                for value in obj.values():
                    refs(value)
            elif isinstance(obj, list):
                for value in obj:
                    refs(value)
        for section in ('chars', 'props', 'scene', 'bg', 'ui', 'font', 'fxtex'):
            refs(meta[section])
        for key, entry in entries.items():
            if not key.startswith('chars/') or key.split('/')[1] not in meta['chars']:
                continue
            char = meta['chars'][key.split('/')[1]]
            w, h = entry['oldSize']
            for action in char.get('animations', {}).values():
                assert action['frames'] * char['cell'][0] <= w
                assert (action['row'] + 1) * char['cell'][1] <= h
        totals[part] = len(entries)
    assert sum(totals.values()) == frozen['originalKeyCount'] == sum(map(len, expected.values()))
    # 保护项和专门冻结的白金之星、标题入口逐字节保持当前分支起点。
    for path in [r['rel'] for r in frozen['protected']] + ['data/stand-remaster.js', 'index.html']:
        original = subprocess.check_output(['git', 'show', commit + ':' + path], cwd=ROOT)
        assert (ROOT / path).read_bytes().replace(b'\r\n', b'\n') == original.replace(b'\r\n', b'\n'), path
    subprocess.run(['node', str(Path(__file__).with_suffix('.cjs'))], cwd=ROOT, check=True)
    print('PASS 缺图表格式、Git 原运行键逐项相等、未登记缺图失败、旧尺寸边界、保护文件：' + json.dumps(totals))


if __name__ == '__main__':
    main()
