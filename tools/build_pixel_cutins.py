"""第三部像素切入的只读导入、图片合同与资源登记；清单决定角色映射，重复基名只打包一次。"""
import argparse
import json
from pathlib import Path
import re
import shutil

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
REL = Path('ui/pixel_cutins')


def read_manifest(path):
    raw = json.loads(Path(path).read_text(encoding='utf-8-sig'))
    mapping = raw.get('3', raw.get('p3', {}))
    if '3' in raw and 'p3' in raw and raw['3'] != raw['p3']:
        raise ValueError('3 与 p3 两个第三部清单不一致')
    if not isinstance(mapping, dict):
        raise ValueError('第三部清单必须是角色 id 到文件基名的对象')
    for cid, base in mapping.items():
        if not isinstance(cid, str) or not cid or not isinstance(base, str) or not re.fullmatch(r'[\w-]+', base):
            raise ValueError('清单包含无效角色或文件基名：' + str(cid))
    return dict(sorted(mapping.items()))


def image_contract(path, vs=False):
    with Image.open(path) as im:
        if im.format != 'PNG' or im.mode != 'RGBA':
            raise ValueError(f'{path.name} 必须是 RGBA PNG')
        if vs:
            valid = im.height == 128 and 1 <= im.width <= 160
        else:
            valid = 140 <= im.height <= 160 and 1 <= im.width <= 170
        if not valid:
            raise ValueError(f'{path.name} 尺寸不符合合同：{im.size}')
        pixels = list(im.getdata())
        if not any(a == 0 for _, _, _, a in pixels) or not any(a > 0 for _, _, _, a in pixels):
            raise ValueError(f'{path.name} 必须同时包含透明像素与可见人物')
        # 只拒绝高饱和键控绿，避免把绿色替身本身当作未去底残留。
        if any(a > 0 and g >= 240 and r <= 40 and b <= 40 for r, g, b, a in pixels):
            raise ValueError(f'{path.name} 有荧光绿残留')
        return list(im.size)


def describe(assets, validate=True):
    folder = Path(assets) / REL
    manifest = folder / 'manifest.json'
    mapping = read_manifest(manifest) if manifest.is_file() else {}
    images = {}
    for base in sorted(set(mapping.values())):
        entry = {}
        for pose, suffix in [('cutin', ''), ('vs', '@vs128')]:
            path = folder / (base + suffix + '.png')
            if validate:
                image_contract(path, pose == 'vs')
            entry[pose] = 'ui/pixel_cutins/' + base + suffix
        images[base] = entry
    return {'characters': mapping, 'images': images}


def register(builder):
    meta = describe(builder.assets)
    old_step = builder.cur_step
    builder.cur_step = 'pixel_cutins'
    builder.drop_step_images(builder.cur_step)
    for base, entry in meta['images'].items():
        for pose, key in entry.items():
            filename = base + ('@vs128' if pose == 'vs' else '') + '.png'
            builder.reg_img(key, str(Path(builder.assets) / REL / filename), 'pixel_cutins')
    builder.cur_step = old_step
    return meta


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--manifest', type=Path, help='外部美术清单；只读取第三部和同级 p3 下的 PNG')
    ap.add_argument('--check', action='store_true', help='只校验当前克隆里的清单与图片')
    args = ap.parse_args()
    if args.manifest:
        if args.check:
            ap.error('--check 不能和导入一起使用')
        mapping = read_manifest(args.manifest)
        source = args.manifest.parent / 'p3'
        # 全部输入先验收，通过后才修改当前克隆；外部清单和美术始终只读。
        files = [source / (base + suffix + '.png') for base in sorted(set(mapping.values()))
                 for suffix in ('', '@vs128')]
        for path in files:
            image_contract(path, '@vs128' in path.stem)
        dest = ROOT / 'assets' / REL
        dest.mkdir(parents=True, exist_ok=True)
        for path in files:
            target = dest / path.name
            if not target.exists() or target.read_bytes() != path.read_bytes():
                shutil.copyfile(path, target)
        (dest / 'manifest.json').write_text(json.dumps({'3': mapping}, ensure_ascii=False, indent=2) + '\n',
                                          encoding='utf-8', newline='\n')
    result = describe(ROOT / 'assets')
    print(f"第三部像素立绘合同通过：{len(result['characters'])} 个角色，{len(result['images'])} 套图片")


if __name__ == '__main__':
    main()
