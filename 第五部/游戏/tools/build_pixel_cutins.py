"""从只读 manifest 导入第五部像素立绘，或由仓库内快照重建内嵌数据。"""
import argparse
import base64
import json
import re
from pathlib import Path

from PIL import Image

GAME = Path(__file__).resolve().parents[1]


def validate(path, vs=False):
    with Image.open(path) as image:
        assert image.mode == 'RGBA', (str(path), '必须为 RGBA')
        assert image.height == 128 if vs else 140 <= image.height <= 160, (str(path), '高度不符')
        assert 1 <= image.width <= 160, (str(path), '宽度超过半屏')
        assert image.getchannel('A').getextrema() == (0, 255), (str(path), '缺少透明像素或可见像素')
        assert not any(a and g > 220 and r < 90 and b < 90 for r, g, b, a in image.getdata()), (str(path), '荧光绿残留')


def build(source=None, game=GAME):
    assets = game / 'assets/pixel-cutins'
    snapshot = assets / 'manifest.json'
    if source:
        raw = json.loads(source.read_text(encoding='utf-8-sig'))
        manifest = raw.get('5', raw.get('p5', raw.get('第五部', {})))
        directory = source.parent / 'p5'
    else:
        manifest = json.loads(snapshot.read_text(encoding='utf-8'))['5']
        directory = assets
    assert isinstance(manifest, dict), '第五部清单必须是角色 ID 到文件基名的映射'
    images, copies = {}, {}
    for base in sorted(set(manifest.values())):
        assert re.fullmatch(r'[\w-]+', base), ('非法文件基名', base)
        for suffix in ('', '@vs128'):
            name = base + suffix + '.png'
            path = directory / name
            validate(path, bool(suffix))
            copies[name] = path.read_bytes()
            images['pixel-cutins/' + base + suffix] = 'data:image/png;base64,' + base64.b64encode(copies[name]).decode('ascii')
    # 所有输入检查完再写，清单更新到一半时不会覆盖上次可用的数据包。
    assets.mkdir(parents=True, exist_ok=True)
    for name, raw in copies.items():
        (assets / name).write_bytes(raw)
    snapshot.write_text(json.dumps({'5': manifest}, ensure_ascii=False, sort_keys=True, indent=2) + '\n', encoding='utf-8', newline='\n')
    compact = lambda value: json.dumps(value, ensure_ascii=False, separators=(',', ':'), sort_keys=True)
    text = ('(function(){var D=window.GAME_DATA;Object.assign(D.img,' + compact(images) +
            ');D.packKeys["pixel_cutins"]=' + compact(sorted(images)) + ';D.packsLoaded["pixel_cutins"]=true;'
            'D.packs.pixel_cutins={file:"data/img_pixel_cutins.js"};D.pixelCutins=' + compact(manifest) + ';})();\n')
    (game / 'data/img_pixel_cutins.js').write_text(text, encoding='utf-8', newline='\n')
    return manifest


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--manifest', type=Path, help='外部美术清单；省略时只使用仓库内快照')
    args = parser.parse_args()
    result = build(args.manifest)
    print(f'PASS：{len(result)} 个角色，{len(set(result.values()))} 组 PNG；相同基名只嵌入一次')
