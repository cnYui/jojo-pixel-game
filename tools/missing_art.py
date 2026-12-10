"""冻结已批准删除的源图与原运行键；打包和待补文档共用此表，避免重建时丢失缺口。"""
import argparse
import base64
from collections import Counter, defaultdict
import hashlib
import json
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / 'tools/art/missing_art_20261208.json'
GAMES = {'3': ROOT, '4': ROOT / '第四部/游戏', '5': ROOT / '第五部/游戏'}
PURPOSES = ['战斗图集', '头像各表情帧', 'VS 大图', '立绘卡', '命名卡', '其它']


def read_meta(game):
    text = (Path(game) / 'data/data_meta.js').read_text('utf-8')
    return json.JSONDecoder().raw_decode(text.split('=', 1)[1].lstrip())[0]


def image_objects(text):
    for tail in text.split('Object.assign(D.img,')[1:]:
        try:
            value = json.JSONDecoder().raw_decode(tail.lstrip())[0]
        except ValueError:
            continue
        if isinstance(value, dict):
            yield value


def p3_npc_images(game):
    """读取随游戏启动的第三部路人图包，旧 PNG 可在同键已被接管后退役。"""
    source = Path(game) / 'data/p3-npc-art.js'
    if not source.is_file():
        return {}
    return json.JSONDecoder().raw_decode(source.read_text('utf-8').split('const assets = ', 1)[1])[0]


def packed_images(game):
    images = {}
    for path in sorted((Path(game) / 'data').glob('*.js')):
        for obj in image_objects(path.read_text('utf-8')):
            images.update(obj)
    return images


def manifest():
    return json.loads(MANIFEST.read_text('utf-8')) if MANIFEST.exists() else {'parts': {}, 'deletions': []}


def registry(part):
    # 回填同一路径的新图后自动退出缺图表；历史快照仍保留旧尺寸与删除证据。
    return {key: entry for key, entry in manifest()['parts'].get(str(part), {}).items()
            if not (ROOT / entry['oldPath']).is_file()}


def purpose(key):
    if key.startswith('chars/'):
        return '战斗图集'
    if key.startswith('heads/'):
        return '头像各表情帧'
    if key.startswith('ui/vs/'):
        return 'VS 大图'
    if key.startswith('ui/standcard/'):
        return '立绘卡'
    if key.startswith('ui/namecard/'):
        return '命名卡'
    return '其它'


def snapshot(deletions, protect_starplat=True):
    if MANIFEST.exists():
        raise ValueError('历史快照已存在，不能覆盖')
    rows = json.loads(Path(deletions).read_text('utf-8-sig'))
    tracked = set(subprocess.check_output(['git', 'ls-files', '-z'], cwd=ROOT).decode('utf-8').split('\0'))
    by_hash = defaultdict(list)
    excluded, active = [], []
    for row in rows:
        path = row['rel']
        assert path in tracked and not path.startswith('tools/dev/fixture/'), path
        if protect_starplat and row['id'].startswith('starplat'):
            excluded.append(row)
            continue
        raw = (ROOT / path).read_bytes()
        entry = {**row, 'sha256': hashlib.sha256(raw).hexdigest()}
        by_hash[entry['sha256']].append(entry)
        active.append(entry)
    parts = {}
    for part, game in GAMES.items():
        index_path = ROOT / 'tools/_meta/img_index.json'
        index = json.loads(index_path.read_text('utf-8')) if part == '3' else {}
        entries = {}
        for key, uri in packed_images(game).items():
            if not isinstance(uri, str) or not uri.startswith('data:image/'):
                continue
            digest = hashlib.sha256(base64.b64decode(uri.split(',', 1)[1])).hexdigest()
            candidates = by_hash.get(digest, [])
            if not candidates:
                continue
            # 相同 PNG 可能有归档副本；优先记录实际运行索引或本部 assets 中的源图。
            preferred = ('assets/' + index[key]['file']) if key in index else ('第四部/assets/' + key + '.png')
            row = next((r for r in candidates if r['rel'] == preferred), candidates[0])
            entries[key] = dict(part=int(part), id=row['id'], kind=row['kind'], purpose=purpose(key),
                                oldSize=[row['w'], row['h']], oldPath=row['rel'], sha256=digest)
        parts[part] = dict(sorted(entries.items()))
    output = dict(version=1, baselineCommit=subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT).decode().strip(),
                  inputCount=len(rows), deletions=active, protected=excluded, parts=parts,
                  originalKeyCount=sum(map(len, parts.values())))
    MANIFEST.write_text(json.dumps(output, ensure_ascii=False, indent=2) + '\n', 'utf-8', newline='\n')
    print(json.dumps(dict(deletions=len(active), protected=len(excluded), keys={p: len(e) for p, e in parts.items()}), ensure_ascii=False))


def filter_images(part, images, groups=None):
    missing = registry(part)
    for key in missing:
        images.pop(key, None)
    if groups is not None:
        for name, keys in groups.items():
            groups[name] = type(keys)(k for k in keys if k not in missing)
    return missing


def validate(part, entries):
    expected = registry(part)
    assert entries == expected, f'第{part}部缺图表与冻结运行键不一致'
    for key, entry in entries.items():
        assert isinstance(key, str) and '/' in key
        assert entry['part'] == int(part) and entry['purpose'] in PURPOSES
        assert isinstance(entry['id'], str) and entry['id']
        assert entry['kind'] in ('sheet', 'portrait', 'cutin', 'other')
        assert len(entry['oldSize']) == 2 and all(type(n) is int and n > 0 for n in entry['oldSize'])
        path = Path(entry['oldPath'])
        assert not path.is_absolute() and '..' not in path.parts and not (ROOT / path).exists()
    return entries


def display_name(meta, entry):
    cid = entry['id']
    for ident in (cid, cid.removeprefix('fin_'), cid.removeprefix('ph11_'), cid.removeprefix('ph7_')):
        for section in ('chars', 'stands', 'speakers', 'heroes'):
            value = meta.get(section, {}).get(ident, {})
            if isinstance(value, dict) and (value.get('name') or value.get('cn')):
                return value.get('name') or value['cn']
    # 跨部复用的第三部标题文字沿用原人物编号，以原部数据提供中文名。
    original = read_meta(ROOT)
    for section in ('chars', 'stands'):
        value = original.get(section, {}).get(cid, {})
        if isinstance(value, dict) and (value.get('name') or value.get('cn')):
            return value.get('name') or value['cn']
    return cid


def documents():
    records, summary = {}, {}
    for part, game in GAMES.items():
        meta = read_meta(game)
        entries = validate(part, meta.get('missingArt', {}))
        records[part] = {key: {**entry, 'name': display_name(meta, entry)} for key, entry in sorted(entries.items())}
        summary[part] = dict(Counter(e['purpose'] for e in entries.values()))
    lines = ['# 缺图待补清单', '', '由 `python -B tools/missing_art.py docs` 从运行包缺图登记表生成。', '',
             '第六部共用第五部引擎与基础数据，下面单列共享缺口，不重复计入独立登记条目总数。', '',
             '| 部 | 战斗图集 | 头像各表情帧 | VS 大图 | 立绘卡 | 命名卡 | 其它 | 合计 |',
             '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |']
    for part in ('3', '4', '5', '6'):
        source = '5' if part == '6' else part
        counts = summary[source]
        label = f'第{part}部' + ('（共用第五部）' if part == '6' else '')
        lines.append('| ' + label + ' | ' + ' | '.join(str(counts.get(p, 0)) for p in PURPOSES) + f' | {len(records[source])} |')
    frozen = manifest()
    total = sum(map(len, records.values()))
    lines += ['', f'删除 {len(frozen["deletions"])} 个文件；保留白金之星相关 {len(frozen["protected"])} 项；'
              f'独立登记 {total} 个原运行键（同一源图在不同部复用时分别登记）。', '']
    for part, entries in records.items():
        lines += [f'## 第{part}部', '']
        grouped = defaultdict(lambda: defaultdict(list))
        for key, entry in entries.items():
            grouped[(entry['name'], entry['id'])][entry['purpose']].append((key, entry))
        for (name, cid), purposes in sorted(grouped.items()):
            lines += [f'### {name}（{cid}）', '']
            for use in PURPOSES:
                if use not in purposes:
                    continue
                lines += [f'#### {use}', '', '| key | 被删旧路径 | 旧尺寸 |', '| --- | --- | --- |']
                for key, entry in purposes[use]:
                    w, h = entry['oldSize']
                    lines.append(f'| `{key}` | `{entry["oldPath"]}` | {w}×{h} |')
                lines.append('')
    out = ROOT / 'docs/ai/context/20261208-缺图待补清单'
    out.with_suffix('.md').write_text('\n'.join(lines), 'utf-8', newline='\n')
    out.with_suffix('.json').write_text(json.dumps(dict(total=total, summary={**summary, '6': summary['5']}, sharedParts={'6': '5'}, parts=records), ensure_ascii=False, indent=2) + '\n', 'utf-8', newline='\n')
    print(f'已生成待补清单：{total} 个独立运行键')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=['snapshot', 'docs'])
    parser.add_argument('--deletions', type=Path)
    parser.add_argument('--include-starplat', action='store_true')
    args = parser.parse_args()
    if args.action == 'snapshot':
        snapshot(args.deletions, not args.include_starplat)
    else:
        documents()


if __name__ == '__main__':
    main()
