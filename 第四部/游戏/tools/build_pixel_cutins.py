"""从只读美术清单导入第四部立绘；不传清单时由仓库内快照重复构建。"""
import argparse
import base64
import io
import json
from pathlib import Path

from PIL import Image

GAME = Path(__file__).resolve().parents[1]
ASSETS = GAME / 'assets/pixel-cutins'


def dump(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':'))


def write(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    data = value.encode('utf-8') if isinstance(value, str) else value
    if not path.exists() or path.read_bytes() != data:
        path.write_bytes(data)


def build(manifest=None, allow_missing=False):
    source = Path(manifest).resolve() if manifest else ASSETS / 'manifest.json'
    actors = json.loads(source.read_text('utf-8-sig')).get('4', {})
    assert isinstance(actors, dict), '第四部清单必须为角色 id 到基名的映射'
    folder = source.parent / 'p4' if manifest else ASSETS
    files, packs = {}, {}
    for base in sorted(set(actors.values())):
        assert isinstance(base, str) and base not in ('.', '..') and not any(c in base for c in '/\\:'), '基名不能越过素材目录'
        paths = [folder / (base + suffix) for suffix in ('.png', '@vs128.png')]
        if not all(p.is_file() for p in paths):
            if allow_missing:
                print('等待美术补齐：' + base)
                continue
            raise FileNotFoundError('缺少立绘：' + str(next(p for p in paths if not p.is_file())))
        images = [Image.open(p).convert('RGBA') for p in paths]
        # 两种尺寸合成一张无损图集，每个共享基名只嵌入一次。
        atlas = Image.new('RGBA', (sum(im.width for im in images), max(im.height for im in images)))
        key, x, specs = 'pixel-cutins/' + base, 0, {}
        for usage, path, image in zip(('cutin', 'vs'), paths, images):
            specs[usage] = dict(image=key, x=x, y=0, w=image.width, h=image.height)
            atlas.paste(image, (x, 0))
            x += image.width
            write(ASSETS / path.name, path.read_bytes())
        output = io.BytesIO()
        atlas.save(output, 'PNG', optimize=True)
        uri = 'data:image/png;base64,' + base64.b64encode(output.getvalue()).decode('ascii')
        pack = 'pixel_cutin_' + base
        packs[pack] = dict(file='data/img_' + pack + '.js')
        files[base] = specs
        write(GAME / packs[pack]['file'], '(function(){var D=window.GAME_DATA;Object.assign(D.img,' + dump({key: uri}) + ');D.packKeys[' + dump(pack) + ']=' + dump([key]) + ';D.packsLoaded[' + dump(pack) + ']=true;})();\n')
    write(ASSETS / 'manifest.json', dump({'4': actors}) + '\n')
    write(GAME / 'data/pixel-cutins.js', '// 由 tools/build_pixel_cutins.py 生成，共享角色基名与图集。\n(function(){var D=window.GAME_DATA;D.pixelCutins=' + dump(dict(actors=actors, files=files)) + ';Object.assign(D.packs,' + dump(packs) + ');})();\n')
    # 清单删项后清理本脚本专属产物，避免平台收集器继续装入旧图集。
    keep = {spec['file'] for spec in packs.values()}
    for path in (GAME / 'data').glob('img_pixel_cutin_*.js'):
        if path.relative_to(GAME).as_posix() not in keep:
            path.unlink()
    for path in ASSETS.glob('*.png'):
        if not any(path.name == base + suffix for base in files for suffix in ('.png', '@vs128.png')):
            path.unlink()
    print(f'第四部像素立绘：{len(actors)} 个角色，{len(files)} 张共享图集')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--manifest', type=Path)
    parser.add_argument('--allow-missing', action='store_true')
    args = parser.parse_args()
    build(args.manifest, args.allow_missing)
