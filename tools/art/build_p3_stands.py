"""第三部替身图集构建：把骨骼烘焙出的新替身并进现有数据包，不重跑整条资源管线。

做三件事（都可重复执行）：
1. 按 stand_rig 烘出的帧拼成未缩小的图集，写到 assets/chars_new/<id>/（和标准 chars 步同一入口，之后整包重建也能得到同样结果）；
2. 用 tools/art/shrink.py 按 CK 缩成游戏里的尺寸；
3. 直接改 data/img_core.js 里的 chars/<id>、data/data_meta.js 和 tools/_meta/chars.json 里的登记。
原图集目录（JOJO_WORKSPACE）不一定在手边，所以这里不走 build_assets.py。
用法：python -B tools/art/build_p3_stands.py [id ...]（缺省 = 全部）
"""
import sys

sys.dont_write_bytecode = True
import base64
import io
import json
import re
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE / 'stand_rig'))
import shrink  # noqa: E402

CK = 0.625
COLUMNS = 4

# 每个替身：骨骼烘焙的来源、图集行（动作名, 来源行, 帧率, 类型）、amap 的新增或覆盖项。
# 行顺序保持旧图集的前几行不变（idle / punch / rush / ...），新增行排在后面，避免旧测试按行号找图时错位。
RIG_STANDS = {
    'starplat': {
        'skin': 'star-platinum',
        'rows': [
            ('idle', 'idle', 6, 'loop'), ('punch', 'left', 12, 'oneshot'), ('rush', 'rush', 16, 'loop'),
            ('block', 'block', 1, 'static'), ('pose', 'pose', 4, 'loop'), ('hurt', 'hurt', 1, 'static'),
            ('finger', 'finger', 1, 'static'), ('fist', 'fist', 1, 'static'), ('reach', 'reach', 1, 'static'),
            ('upper', 'heavy', 12, 'oneshot'),
            ('punch2', 'right', 12, 'oneshot'), ('fin', 'finisher', 12, 'oneshot'),
            ('intro', 'intro', 1, 'static'), ('dash', 'dash', 1, 'static'), ('portrait', 'portrait', 8, 'loop'),
        ],
        'amap': {'punch2': 'punch2', 'fin': 'fin', 'intro': 'intro', 'dash': 'dash'},
    },
    'theworld': {
        'skin': 'the-world',
        'rows': [
            ('idle', 'idle', 6, 'loop'), ('punch', 'left', 12, 'oneshot'), ('rush', 'rush', 16, 'loop'),
            ('pose', 'timeStop', 4, 'loop'), ('hurt', 'hurt', 1, 'static'), ('crack', 'idle', 6, 'loop'),
            ('fist', 'fist', 1, 'static'), ('kick', 'kick', 8, 'oneshot'),
            ('punch2', 'right', 12, 'oneshot'), ('upper', 'heavy', 12, 'oneshot'), ('fin', 'finisher', 12, 'oneshot'),
            ('intro', 'intro', 1, 'static'), ('dash', 'dash', 1, 'static'), ('block', 'block', 1, 'static'),
            ('portrait', 'portrait', 8, 'loop'),
        ],
        'amap': {'punch2': 'punch2', 'punch_heavy': 'upper', 'fin': 'fin', 'intro': 'intro', 'dash': 'dash',
                 'block': 'block', 'cast': 'pose'},
    },
}


def bust(image, pivot):
    """剧情插画里的半身像（story/prologue.js 用 starplat.portrait）：取待机图上半身，脚点落回 pivot。"""
    box = image.getbbox()
    top, height = box[1], box[3] - box[1]
    part = image.crop((box[0], top, box[2], top + int(height * .45)))
    cell = Image.new('RGBA', image.size)
    cell.alpha_composite(part, (box[0], pivot[1] - part.height))
    return cell


def assemble(stand_id):
    import combo
    spec = RIG_STANDS[stand_id]
    frames, _ = combo.bake(spec['skin'])
    frames['portrait'] = [bust(frames['idle'][i], combo.PIVOT) for i in (0, 2)]
    cw, ch = combo.CELL
    sheet = Image.new('RGBA', (cw * COLUMNS, ch * len(spec['rows'])))
    animations = {}
    for row, (name, source, fps, kind) in enumerate(spec['rows']):
        # timeStop 只取后两帧（张臂定格）当作 pose
        images = frames[source][1:] if source == 'timeStop' else frames[source]
        if source == 'idle' and name == 'crack':
            images = images[:2]
        for col, image in enumerate(images):
            sheet.alpha_composite(image, (col * cw, row * ch))
        animations[name] = {'row': row, 'frames': len(images), 'fps': fps, 'kind': kind}
    return sheet, animations, list(combo.CELL), list(combo.PIVOT)


def write_source(stand_id, sheet, animations, cell, pivot):
    folder = ROOT / 'assets/chars_new' / stand_id
    meta_path = folder / f'{stand_id}.json'
    meta = json.loads(meta_path.read_text('utf-8'))
    meta['cell'], meta['pivot'] = cell, pivot
    meta['animations'] = animations
    meta['image'] = f'{stand_id}.png'
    meta.pop('k', None)
    sheet.save(folder / f'{stand_id}.png')
    meta_path.write_text(json.dumps(meta, ensure_ascii=False, indent=2) + '\n', 'utf-8')


def png_data_uri(image):
    buffer = io.BytesIO()
    image.save(buffer, 'PNG', optimize=True)
    return 'data:image/png;base64,' + base64.b64encode(buffer.getvalue()).decode()


def patch_image(stand_id, small):
    path = ROOT / 'data/img_core.js'
    text = path.read_bytes().decode('utf-8')
    pattern = re.compile(r'("chars/' + re.escape(stand_id) + r'":")data:image/png;base64,[^"]*(")')
    text, n = pattern.subn(lambda m: m[1] + png_data_uri(small) + m[2], text)
    assert n == 1, (stand_id, n)
    path.write_bytes(text.encode('utf-8'))


def top_of(small, animations, cell, pivot):
    idle = animations.get('idle') or next(iter(animations.values()))
    cw, ch = cell
    box = small.crop((0, idle['row'] * ch, cw, (idle['row'] + 1) * ch)).getchannel('A').getbbox()
    return int(pivot[1] - box[1]) if box else int(ch)


def patch_meta(stand_id, animations, cell, pivot, amap_extra, small):
    top = top_of(small, animations, cell, pivot)

    def apply(chars):
        entry = chars[stand_id]
        entry['cell'], entry['pivot'], entry['k'] = cell, pivot, CK
        entry['animations'] = {k: dict(v) for k, v in animations.items()}
        entry['amap'] = {**entry.get('amap', {}), **amap_extra}
        entry['top'] = top
        return entry

    path = ROOT / 'data/data_meta.js'
    raw = path.read_bytes().decode('utf-8')
    head, body = raw.split('=', 1)
    data = json.loads(body.strip().rstrip(';'))
    apply(data['chars'])
    path.write_bytes((head + '= ' + json.dumps(data, separators=(',', ':'), ensure_ascii=False) + ';\r\n').encode('utf-8'))

    path = ROOT / 'tools/_meta/chars.json'
    raw = path.read_bytes().decode('utf-8')
    data = json.loads(raw)
    apply(data['chars'])
    path.write_bytes((json.dumps(data, separators=(',', ':'), ensure_ascii=False) + '\r\n').encode('utf-8'))


def build(stand_id):
    sheet, animations, cell, pivot = assemble(stand_id)
    write_source(stand_id, sheet, animations, cell, pivot)
    small, small_cell, small_pivot = shrink.shrink_sheet(sheet, cell, pivot, CK)
    small.save(ROOT / 'assets/chars' / f'{stand_id}.png')
    patch_image(stand_id, small)
    patch_meta(stand_id, animations, small_cell, small_pivot, RIG_STANDS[stand_id]['amap'], small)
    print('ok', stand_id, small_cell, small_pivot, len(animations), 'rows')


def main():
    ids = sys.argv[1:] or list(RIG_STANDS)
    for stand_id in ids:
        build(stand_id)


if __name__ == '__main__':
    main()
