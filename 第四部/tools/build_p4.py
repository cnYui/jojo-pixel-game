# 第四部的数据构建：把 第四部/assets 里的图和元数据，加上第三部已经构建好的通用部件（特效贴图、拟声字、VS 标、白金之星、音效），
#   合成 第四部/游戏/data/ 下的运行时文件（格式和第三部 data/ 完全一样：window.GAME_DATA + 按包分的 img_*.js）。
#   用法：python3 第四部/tools/build_p4.py        （先重烘字库，再合成）
#         python3 第四部/tools/build_p4.py --no-font
#         python3 第四部/tools/build_p4.py --no-font --include-user-audio   （只在本地：把用户的歌登记成标题曲，见 p4_title_song.py）
import base64
import glob
import json
import os
import re
import shutil
import sys
import time
from pathlib import Path

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, str(Path(HERE).parents[1] / 'tools'))
from missing_art import filter_images, image_objects
sys.path.insert(0, os.path.join(HERE, 'art'))
import p4lib as L  # noqa: E402

GAME = os.path.join(L.P4, '游戏')
DATA = os.path.join(GAME, 'data')
P3DATA = os.path.join(L.REPO, 'data')

# 从第三部直接拿来用的图（前缀匹配）
P3_REUSE = ['fx/', 'ui/sfx/', 'ui/menace/', 'ui/vs/mark', 'ui/tbc', 'ui/title/stand', 'chars/starplat', 'heads/starplat/',
            'ui/standcard/starplat', 'ui/special/jotaro_ts', 'ui/title/jotaro_ts', 'ui/title/jotaro_resume']
P3_CHARS = ['starplat']
P3_STANDS = ['starplat']
MUSIC = ['title', 'daily', 'tension', 'battle', 'sad', 'victory']
# 引擎里的 VS 卡、插入画、眼睛特写会按第三部的表情名要头像（angry / glare / surprise …），
#   第四部只画了 normal / rage / smile / shock 四种，所以构建时给每个角色补一份别名，缺的表情落到最像的那张上
HEAD_ALIAS = {'angry': 'rage', 'glare': 'rage', 'surprise': 'shock', 'hurt': 'shock', 'happy': 'smile',
              'sad': 'normal', 'serious': 'normal', 'portrait': 'normal', 'portrait_angry': 'rage'}


def read_gd(path):
    with open(path, encoding='utf-8') as fh:
        s = fh.read()
    return json.loads(s[s.index('=') + 1:s.rindex(';')])


def read_pack(path):
    with open(path, encoding='utf-8') as fh:
        s = fh.read()
    a = s.index('Object.assign(D.img,') + len('Object.assign(D.img,')
    b = s.index(');D.packKeys')
    return json.loads(s[a:b])


def write_text(path, s):
    tmp = path + '.tmp'
    with open(tmp, 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(s)
    os.replace(tmp, path)


def deep_merge(a, b):
    out = dict(a)
    for k, v in (b or {}).items():
        out[k] = deep_merge(out[k], v) if isinstance(v, dict) and isinstance(out.get(k), dict) else v
    return out


def background_layers(spec):
    for layer in spec.get('layers', []) + spec.get('fg', []):
        yield layer
        yield from background_layers(layer)


def background_keys(spec):
    keys = set()
    for layer in background_layers(spec):
        for item in [layer, *layer.get('clouds', []), *layer.get('signs', [])]:
            if item.get('image'):
                keys.add(item['image'])
        keys.update(layer.get('images', []))
    return keys


def generated_background(spec, baked_clouds=False):
    # 只改运行时副本，原元数据保留，撤回生图时自动恢复程序云。
    result = dict(spec)
    for section in ('layers', 'fg'):
        if section in spec:
            result[section] = [generated_background(layer, baked_clouds) for layer in spec[section]
                               if not (baked_clouds and layer.get('type') == 'clouds')]
    return result


def main():
    if '--no-font' not in sys.argv:
        import p4_font
        p4_font.build()
    p3 = read_gd(os.path.join(P3DATA, 'data_meta.js'))
    p3img = read_pack(os.path.join(P3DATA, 'img_core.js'))
    meta = lambda n, d=None: L.load_json(os.path.join(L.META, n + '.json'), d)
    cm = meta('chars', {})
    pm = meta('props', {})
    bgm = meta('bg', {})
    for fp in sorted(glob.glob(os.path.join(L.META, 'bg_*.json'))):
        bgm.update(L.load_json(fp, {}) or {})
    report = L.load_json(os.path.join(L.ASSETS, 'bg_gpt', '_report.json'), {}) or {}
    baked_clouds = set(report.get('baked_clouds', [])) & set(report.get('enabled', []))
    bgm = {key: generated_background(spec, key in baked_clouds) for key, spec in bgm.items()}
    uim = meta('ui', {})
    font = meta('font', {})
    # 各章自己的元数据（第四部/docs/分章开发约定.md）：chars_chN.json / props_chN.json / ui_chN.json 深合并进来。
    #   每章只写自己的文件，几条分支就不会同时改 chars.json、props.json、ui.json（这几份是各自生成脚本整份重写的）
    def parts(name, into):
        for fp in sorted(glob.glob(os.path.join(L.META, name + '_*.json'))):
            into = deep_merge(into, L.load_json(fp, {}) or {})
        return into
    cm, pm, uim = parts('chars', cm), parts('props', pm), parts('ui', uim)

    gd = dict(v=1, built=time.strftime('%Y-%m-%dT%H:%M:%S'), img={}, packsLoaded={}, packKeys={})
    scene_keys = {key: background_keys(spec) for key, spec in bgm.items()}
    bg_keys = set().union(*scene_keys.values())
    groups = {'core': []}
    for key, spec in bgm.items():
        spec['scenePack'] = f'scene_{key}'
        groups[spec['scenePack']] = []
    # 1) 第三部通用部件
    for k, uri in p3img.items():
        if any(k == p or k.startswith(p) for p in P3_REUSE):
            gd['img'][k] = uri
            groups['core'].append(k)
    # 2) 第四部的图（同名时第四部覆盖）
    for fp in sorted(glob.glob(os.path.join(L.ASSETS, '**', '*.png'), recursive=True)):
        rel = os.path.relpath(fp, L.ASSETS).replace(os.sep, '/')
        if rel.startswith('_') or '/_' in rel or rel.startswith(('preview/', 'chars_full/', 'bg_gpt/', 'portraits_remaster/')):
            continue
        key = rel[:-4]
        pack = 'core'
        if key.startswith('bg/'):
            if key not in bg_keys:
                continue
            pack = None
        elif key.startswith('ui/chapter/'):
            pack = 'card_' + key.split('/')[2]
        # 流水线只输出清单内的图层，整屏开关变体也必须沿用对应替换图。
        replacement = os.path.join(L.ASSETS, 'bg_gpt', *rel.split('/'))
        source = replacement if key.startswith('bg/') and os.path.isfile(replacement) else fp
        with open(source, 'rb') as fh:
            gd['img'][key] = 'data:image/png;base64,' + base64.b64encode(fh.read()).decode('ascii')
        for g in groups.values():
            if key in g:
                g.remove(key)
        if pack:
            groups.setdefault(pack, []).append(key)
    for bg, keys in scene_keys.items():
        missing = keys.difference(gd['img'])
        if missing:
            raise RuntimeError(f'{bg} 缺少背景图片：' + ', '.join(sorted(missing)))
        groups[bgm[bg]['scenePack']] = sorted(keys)
    # 标题属于启动预载包，缺少任一素材时停止构建，避免发布包只剩文字兜底。
    title_keys = {'ui/title_a/' + name for name in ('logo_main', 'logo_sub', 'logo_en', 'go', 'emblem', 'env')}
    if not title_keys.issubset(groups['core']):
        raise RuntimeError('标题 A 素材未进入 core：' + ', '.join(sorted(title_keys - set(groups['core']))))
    # 3) 元数据
    gd['ck'] = p3['ck']
    gd['chars'] = {k: p3['chars'][k] for k in P3_CHARS}
    gd['chars'].update(cm.get('chars', {}))
    if '--preserve-starplat' in sys.argv:
        # 并行换图时只读本部已有白金之星合同，避免例行打包同步另一任务的改动。
        gd['chars']['starplat'] = read_gd(os.path.join(DATA, 'data_meta.js'))['chars']['starplat']
    for cid, c in cm.get('chars', {}).items():
        heads = c.get('heads') or {}
        if not heads:
            continue
        alias = dict(c.get('headAlias') or {})
        for k, v in HEAD_ALIAS.items():
            if k not in heads and k not in alias:
                alias[k] = v if v in heads else 'normal'
        gd['chars'][cid] = dict(c, headAlias=alias)
    gd['heroes'] = dict(cm.get('heroes', {}))
    gd['speakers'] = dict(cm.get('speakers', {}))
    gd['stands'] = {k: p3['stands'][k] for k in P3_STANDS}
    gd['stands'].update(cm.get('stands', {}))
    gd['props'] = pm.get('props', {})
    gd['scene'] = pm.get('scene', {})
    gd['bg'] = bgm
    ui = {k: p3['ui'][k] for k in ('sfx', 'menace', 'tbc') if k in p3['ui']}
    ui['vs'] = {'mark': p3['ui']['vs']['mark']}
    ui['standcards'] = {'starplat': p3['ui']['standcards']['starplat']}
    ui['titles'] = {k: v for k, v in p3['ui'].get('titles', {}).items() if k in ('stand', 'jotaro_ts', 'jotaro_resume')}
    ui['specials'] = {k: v for k, v in p3['ui'].get('specials', {}).items() if k in ('jotaro_ts',)}
    ui = deep_merge(ui, uim)
    gd['ui'] = ui
    gd['font'] = font
    gd['fxtex'] = p3['fxtex']
    gd['audio'] = {'music': {k: v for k, v in p3['audio']['music'].items() if k in MUSIC}, 'sfx': p3['audio']['sfx']}
    gd['video'] = {}
    # 4) 分包
    packs = {'core': {'file': 'data/img_core.js'}}
    for pack in sorted(groups.keys() - {'core'}):
        packs[pack] = {'file': f'data/img_{pack}.js'}
    for key, spec in bgm.items():
        packs[spec['scenePack']]['bg'] = [key]
    gd['packs'] = packs
    # 用户指定的标题曲是商业歌曲，只在本地用：显式加 --include-user-audio 才登记（默认构建的 data_meta 里没有它，
    #   提交上去的生成文件不会指向仓库里没有的 title_song.js）
    if '--include-user-audio' in sys.argv:
        import p4_title_song
        p4_title_song.register(gd)
    # 5) 校验：元数据里提到的图都要在
    want = set()
    for c in gd['chars'].values():
        want.add(c['image'])
        for fr in (c.get('heads') or {}).values():
            want.update(fr)
    for sec in ('namecards', 'standcards', 'locations', 'chapters', 'titles', 'sfx', 'specials'):
        for m in (ui.get(sec) or {}).values():
            if isinstance(m, dict) and m.get('image'):
                want.add(m['image'])
    for p in list(gd['props'].values()) + list(gd['scene'].values()):
        if isinstance(p, dict) and p.get('image'):
            want.add(p['image'])
    gd['missingArt'] = filter_images(4, gd['img'], groups)
    auxiliary = set()
    replacement_keys = set()
    for source in Path(DATA).glob('*.js'):
        if not source.name.startswith('img_'):
            for images in image_objects(source.read_text('utf-8')):
                auxiliary.update(images)
                if source.name in {'side-remaster.js', 'surface-portraits.js'}:
                    replacement_keys.update(images)
    miss = sorted(k for k in want if k not in gd['img'] and k not in gd['missingArt'] and k not in auxiliary)
    if miss:
        raise RuntimeError('元数据有未登记的缺图：' + ', '.join(miss))
    # 6) 写文件
    os.makedirs(DATA, exist_ok=True)
    data_keys = {k: v for k, v in gd.items() if k != 'img'}
    data_keys['img'] = {}
    js = 'window.GAME_DATA = ' + json.dumps(data_keys, ensure_ascii=False, separators=(',', ':')) + ';\n'
    write_text(os.path.join(DATA, 'data_meta.js'), js)
    sizes = {'data_meta.js': len(js.encode('utf-8'))}
    for rp, keys in sorted(groups.items()):
        fname = 'img_core.js' if rp == 'core' else f'img_{rp}.js'
        parts = [json.dumps(k, ensure_ascii=False) + ':' + json.dumps(gd['img'][k])
                 for k in keys if k not in replacement_keys]
        tail = f'D.packKeys[{json.dumps(rp)}]={json.dumps(keys, ensure_ascii=False)};D.packsLoaded[{json.dumps(rp)}]=true;'
        js = '(function(){var D=window.GAME_DATA;Object.assign(D.img,{' + ','.join(parts) + '});' + tail + '})();\n'
        write_text(os.path.join(DATA, fname), js)
        sizes[fname] = len(js.encode('utf-8'))
    # 旧的、已经不用的背景包删掉
    for pattern in ('img_bg_*.js', 'img_scene_*.js', 'img_card_*.js'):
        for fp in glob.glob(os.path.join(DATA, pattern)):
            if os.path.basename(fp)[4:-3] not in groups:
                os.remove(fp)
    for k, v in sorted(sizes.items()):
        print(f'  {k:28s} {v / 1024:8.1f} KB')
    print('图片', len(gd['img']), '张；角色', len(gd['chars']), '；背景', len(bgm))
    # 元数据直接继承第三部音频，运行包必须同时同步，避免旧 sfx.js 漏掉后加的音效。
    shutil.copyfile(os.path.join(P3DATA, 'sfx.js'), os.path.join(DATA, 'sfx.js'))
    for name, track in gd['audio']['music'].items():
        if name == 'title_song':
            continue
        relative = track['file'].removeprefix('data/')
        target = os.path.join(DATA, relative)
        os.makedirs(os.path.dirname(target), exist_ok=True)
        shutil.copyfile(os.path.join(P3DATA, relative), target)


if __name__ == '__main__':
    main()
    # 构建基础包后再恢复验收字段，避免头像接入被常规 data 重建抹掉。
    sys.path.insert(0, os.path.join(HERE, 'art2'))
    import accepted_p4
    accepted_p4.restore_portraits()
