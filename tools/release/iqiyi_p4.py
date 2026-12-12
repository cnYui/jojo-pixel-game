"""第四部爱奇艺版使用系统字体、无广告招牌的街景和统一的角色称呼。"""
import json
import re

# 同时更新角色表、章节动态生成的前缀、头像索引和动作表。
LABELS = {
    '杀手皇后': '皇后',
    'KILLER QUEEN': 'QUEEN',
    'killerqueen': 'queen_stand',
    'killerq': 'queen_short',
    'killerQueen': 'queenEncounter',
}
STREETS = {
    'street_crossing': 'residential_street',
    'morioh_avenue': 'morioh_shopping_street',
    'morning_corner_rain': 'higashikata_rain',
}


def rewrite_json(text, marker, edit):
    before, rest = text.split(marker, 1)
    rest = rest.lstrip()
    obj, end = json.JSONDecoder().raw_decode(rest)
    edit(obj)
    return before + marker + json.dumps(obj, ensure_ascii=False, separators=(',', ':')) + rest[end:]


def adapt_source(source, name, raw):
    marker = 'Object.assign(D.img,'
    if name in ('data/img_core.js', 'data/jp_words.js'):
        jp = name == 'data/jp_words.js'
        prefix = 'font/jp_' if jp else 'font/p4_'
        keys = [prefix + size for size in ('12', '16')]

        def remove_fonts(images):
            for key in keys:
                del images[key]

        def remove_keys(items):
            for key in keys:
                items.remove(key)

        text = rewrite_json(raw.decode(), marker, remove_fonts)
        if jp:
            text = rewrite_json(text, 'D.jpWords=', lambda words: words.pop('font'))
        pack = 'D.packKeys.core.push(...' if jp else 'D.packKeys["core"]='
        return rewrite_json(text, pack, remove_keys).encode()

    for scene, replacement in STREETS.items():
        if name != f'data/img_scene_{scene}.js':
            continue
        # 只换同尺寸近景；原地图、远景、天气、行走范围和触发点继续生效。
        other = (source / f'data/img_scene_{replacement}.js').read_text('utf-8')
        images, _ = json.JSONDecoder().raw_decode(other.split(marker, 1)[1].lstrip())

        def swap_near(layers):
            key = f'bg/{scene}/near'
            if key not in layers:
                raise ValueError('缺少街景图层：' + key)
            layers[key] = images[f'bg/{replacement}/near']

        return rewrite_json(raw.decode(), marker, swap_near).encode()
    return raw


def check_package(package):
    """横屏补丁完成后只读核对，防止恢复旧字库、漏改角色或漏装街景。"""
    if len(package.namelist()) > 500:
        raise ValueError('爱奇艺第四部文件数超限')
    for name in package.namelist():
        if not name.endswith('.js') or name.startswith(('chunks/', 'data/sfx')):
            continue
        text = package.read(name).decode()
        if any(old in text for old in LABELS) or re.search(r'font/(?:jp|p4)_', text):
            raise ValueError('第四部仍引用旧称呼或字图：' + name)
    index = package.read('mobile-packs.js').decode()
    refs = dict(re.findall(r'"(bg/[^"]+/near)"\s*:\s*"([^"]+)"', index))
    for scene, replacement in STREETS.items():
        ref = refs[f'bg/{scene}/near']
        if ref != refs[f'bg/{replacement}/near'] or ref not in package.namelist():
            raise ValueError('第四部街景近景引用不一致：' + scene)
