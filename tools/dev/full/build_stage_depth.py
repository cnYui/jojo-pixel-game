"""按 3×2 图集的透明通道取每件景物的源矩形，打入离线游戏数据。"""
import base64
import json
from pathlib import Path

from PIL import Image


ROOT = Path(__file__).resolve().parents[3]
ATLAS = {
    'tropical': 'palm cypress cherry leaves reed vine',
    'city': 'lamp pole orange scooter flowers market',
    'structure': 'pier column pipe cart rubble crate',
    'rail': 'rail mooring iron cable barrier stone',
    'inside': 'plant files clock case chair bed',
    'coast': 'watch gantry lighthouse grate sail rock',
}
VIEWS = ['gold', 'day', 'night', 'italy', 'japan']


def pack():
    images, frames = {}, {}
    for name in [*ATLAS, *VIEWS]:
        src = ROOT / 'assets/depth' / (name + '.png')
        images['depth/' + name] = 'data:image/png;base64,' + base64.b64encode(src.read_bytes()).decode()
        with Image.open(src) as image:
            if name in VIEWS:
                assert image.size == (480, 160)
                continue
            assert image.size == (384, 256)
            alpha = image.convert('RGBA').getchannel('A')
            assert alpha.getextrema() == (0, 255) and len(alpha.getcolors()) == 2
            for i, item in enumerate(ATLAS[name].split()):
                x, y = i % 3 * 128, i // 3 * 128
                l, t, r, b = alpha.crop((x, y, x + 128, y + 128)).getbbox()
                assert item not in frames and (r - l) * (b - t) < 128 ** 2
                frames[item] = [name, x + l, y + t, r - l, b - t]
    return ("// 由 tools/dev/full/build_stage_depth.py 生成。\n"
            "(function(){const G=window.G,D=G.D;if(!D)return;\n"
            f"const images={json.dumps(images)};\n"
            "Object.assign(D.img,images);D.packKeys.core.push(...Object.keys(images));\n"
            f"G.depthFrames={json.dumps(frames)};\n"
            "})();\n")


if __name__ == '__main__':
    data = pack().encode('utf-8')
    for base in ('', '第四部/游戏', '第五部/游戏'):
        (ROOT / base / 'data/depth.js').write_bytes(data)
