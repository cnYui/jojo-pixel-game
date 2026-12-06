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


# 其余人形替身：原画 + 关节标注自动蒙皮（stand_rig/auto.py），动作表沿用旧图集的行名和帧数，
# 这样 amap、招式的 standSeq 和测试都不用动。行 = (动作名, [(烘焙行, 帧序号)...], 帧率, 类型)。
IDLE4 = [('idle', i) for i in range(4)]
GENERIC_STANDS = {
    'magred': {'rows': [
        ('idle', IDLE4, 6, 'loop'), ('punch', [('left', 0), ('left', 1)], 18, 'oneshot'),
        ('cast', [('reach', 0), ('finger', 0)], 10, 'loop'), ('block', [('block', 0)], 1, 'static'),
        ('hurt', [('hurt', 0)], 1, 'static'), ('heavy', [('heavy', 0), ('heavy', 1)], 10, 'oneshot')]},
    'chariot': {'rows': [
        ('idle', IDLE4, 4, 'loop'), ('thrust', [('right', 0), ('right', 1), ('right', 2)], 12, 'oneshot'),
        ('hurt', [('hurt', 0)], 1, 'static'), ('bare_idle', IDLE4, 4, 'loop'),
        ('bare_thrust', [('right', 0), ('right', 1), ('right', 2)], 12, 'oneshot'),
        ('parry', [('block', 0)], 1, 'static'), ('slash', [('heavy', 0), ('heavy', 1)], 16, 'oneshot')]},
    'hiero': {'rows': [
        ('idle', IDLE4, 5, 'loop'), ('cast', [('reach', 0), ('finger', 0)], 8, 'loop'),
        ('block', [('block', 0)], 1, 'static'), ('hurt', [('hurt', 0)], 1, 'static'),
        ('whip', [('right', 0), ('right', 1)], 12, 'oneshot')]},
    'hangedman': {'rows': [
        ('idle', IDLE4, 4, 'loop'), ('attack', [('left', 0), ('left', 1)], 8, 'oneshot')]},
    'judgement': {'rows': [
        ('idle', IDLE4, 3, 'loop'), ('attack', [('left', 0), ('left', 1)], 8, 'oneshot'),
        ('portrait', [('portrait', 0), ('portrait', 1)], 8, 'loop')]},
    'atum': {'rows': [
        ('idle', IDLE4, 3, 'loop'), ('walk', [('idle', 0), ('walk', 0), ('idle', 2), ('walk', 1)], 6, 'loop'),
        ('hurt', [('hurt', 0)], 1, 'static'), ('down', [('hurt', 0)], 1, 'static'),
        ('portrait', [('portrait', 0), ('portrait', 1)], 8, 'loop')]},
    'darkbluemoon': {'rows': [
        ('swim', IDLE4, 6, 'loop'), ('hurt', [('hurt', 0)], 1, 'static'),
        ('attack', [('left', 0), ('left', 1)], 8, 'oneshot')]},
}


def bust(image, pivot):
    """剧情插画里的半身像（story/prologue.js 用 starplat.portrait）：取待机图上半身，脚点落回 pivot。"""
    box = image.getbbox()
    top, height = box[1], box[3] - box[1]
    part = image.crop((box[0], top, box[2], top + int(height * .45)))
    cell = Image.new('RGBA', image.size)
    cell.alpha_composite(part, (box[0], pivot[1] - part.height))
    return cell


def baked_frames(stand_id):
    import combo
    if stand_id in GENERIC_STANDS:
        import auto
        folder = HERE / 'stand_rig/s3' / stand_id
        skin = auto.AutoSkin(folder / 'source.png', folder / 'rig-notes.json')
        frames, _ = combo.bake_skin(skin, 'auto')
        # 走路：两只脚轮流前后摆（用站立图 + 近战的受击重心前后各挪一格）
        frames['walk'] = [skin.draw({k: [(0, 0)] + [combo.sub(b, v[0]) for b in v[1:]] for k, v in skin.bones.items()},
                                    (0, 0), t, 0, None, False,
                                    {'farLeg': (skin.stance[0] + d, skin.stance[2]), 'nearLeg': (skin.stance[1] - d, skin.stance[2])})[0]
                          for t, d in ((.02, 3), (-.02, -3))]
        return frames
    return combo.bake(RIG_STANDS[stand_id]['skin'])[0]


def assemble(stand_id):
    import combo
    if stand_id in GENERIC_STANDS:
        frames = baked_frames(stand_id)
        frames['portrait'] = [bust(frames['idle'][i], combo.PIVOT) for i in (0, 2)]
        rows = GENERIC_STANDS[stand_id]['rows']
        cw, ch = combo.CELL
        sheet = Image.new('RGBA', (cw * COLUMNS, ch * len(rows)))
        animations = {}
        for row, (name, picks, fps, kind) in enumerate(rows):
            for col, (source, index) in enumerate(picks):
                sheet.alpha_composite(frames[source][index], (col * cw, row * ch))
            animations[name] = {'row': row, 'frames': len(picks), 'fps': fps, 'kind': kind}
        return sheet, animations, list(combo.CELL), list(combo.PIVOT)
    spec = RIG_STANDS[stand_id]
    frames = baked_frames(stand_id)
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
    folder.mkdir(parents=True, exist_ok=True)
    meta = json.loads(meta_path.read_text('utf-8')) if meta_path.exists() else {'id': stand_id}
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
    patch_meta(stand_id, animations, small_cell, small_pivot,
               RIG_STANDS[stand_id]['amap'] if stand_id in RIG_STANDS else {}, small)
    print('ok', stand_id, small_cell, small_pivot, len(animations), 'rows')


def main():
    ids = sys.argv[1:] or list(RIG_STANDS) + list(GENERIC_STANDS)
    for stand_id in ids:
        build(stand_id)


if __name__ == '__main__':
    main()
