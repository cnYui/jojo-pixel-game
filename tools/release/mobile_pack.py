"""把手机端首屏、章节图片与音频分开。小图按用途合组，避免超出小工具文件数上限。"""
import base64
from collections import defaultdict
import hashlib
import json
from pathlib import Path
import re

HERE = Path(__file__).resolve().parent
URI = re.compile(rb'data:image/(png|webp);base64,([A-Za-z0-9+/=]+)')
SFX = re.compile(r'data/sfx(?:_\d+)?\.js$')
AUDIO_VALUE = re.compile(rb'["\x27]([A-Za-z0-9+/=]{16,})["\x27]')
MUSIC_FILE = re.compile(r'data/music/([\w-]+)\.js$')
OPENINGS = {
    'p3': {'ch1': 'world_map', 'prologue': 'jail_cell'},
    'p4': {'ch1': 'morioh_map', 'prologue': 'morioh_map'},
    'p5': {'ch1': 'naples_street', 'prologue': 'naples_map'},
}
# 试玩中训练、首章跨地图以及通用转场也使用这些背景。
DEMO_EXTRA = {
    'p3': {'sea_day', 'world_map', 'sky_day', 'tatami_top'},
    'p4': {'morioh_road', 'morioh_map', 'map', 'higashikata_living'},
    'p5': {'naples_harbor'},
}


def chapter_script(name):
    # 战斗和试炼从这些剧情模块读取敌人、招式及关卡配置。
    if name.startswith('story/p4_') and 'fight' in name or name.startswith('story/p5_ep_'):
        return 'shared'
    match = re.fullmatch(r'story/(?:p4_|p5_)?(?:ch0*(\d+)(?:_.*)?|(?:prologue|final|pro_fights)(?:_.*)?)\.js', name)
    if match:
        return 'keep' if match[1] == '1' else 'later'
    return 'shared'


def demo_packs(part, meta, source):
    used = {'core', 'bg_common', 'bg_ch1', 'bg_title', 'card_ch1'}
    sources = '\n'.join(p.read_text('utf-8') for p in (source / 'story').glob('*.js')
                        if chapter_script('story/' + p.name) == 'keep' or
                        any(word in p.name for word in ('practice', 'training', 'modes', 'common')))
    literals = set(re.findall(r'''['"]([\w-]+)['"]''', sources))
    if part == 'p5':
        for file in (source / 'story').glob('p5_ep_*.js'):
            episodes, _ = json.JSONDecoder().raw_decode(file.read_text('utf-8').split('||= {},', 1)[1].lstrip())
            for episode in episodes.values():
                for scene in episode['scenes']:
                    if scene.get('fight'):
                        literals.add(scene.get('bg') or episode['bg'])
    if part == 'p4':
        # 试炼的地图 ID 对应各章节地图表的背景。
        for file in (source / 'src/data/stages').glob('*.js'):
            for stage, backdrop in re.findall(r'''(?:base|map)\(['"]([\w-]+)['"],\s*['"]([\w-]+)['"]''', file.read_text('utf-8')):
                if stage in literals:
                    literals.add(backdrop)
    for key, bg in meta['bg'].items():
        if (bg.get('pack') in {'title', 'common', 'ch1'} or
                key in DEMO_EXTRA[part] or key in literals):
            used.add(bg.get('scenePack') or 'bg_' + bg['pack'])
    return used


def image_group(name, match, data, chapters, openings):
    if name.startswith('data/img_scene_'):
        if Path(name).stem[10:] in openings:
            return 'opening'
        return 'scene-' + chapters.get(Path(name).stem[10:], 'shared')
    key = re.search(rb'''["']([^"\n']+)["']\s*:\s*["']$''', data[max(0, match.start()-120):match.start()])
    if key and key[1].startswith((b'font/', b'ui/title_a/', b'ui/title5/')):
        return 'title'
    if name.startswith('data/img_bg_'):
        if key and any(key[1].startswith(('bg/' + bg + '/').encode()) for bg in openings):
            return 'opening'
        return Path(name).stem[4:]
    if name.startswith('data/img_card_'):
        return 'cards'
    if name.startswith('data/img_portrait_'):
        return 'portraits'
    if name.startswith('data/img_pixel_cutin'):
        return 'cutins'
    return Path(name).stem.replace('_', '-')


def distribute_images(files, part, meta, individual):
    chapters = {k: v.get('pack', 'shared') for k, v in meta['bg'].items()}
    openings = set(OPENINGS[part].values())
    images = {}
    for name, data in sorted(files.items()):
        # data/status-icons.js 由 engine/status-view.js 直接赋给 Image.src，不经 MobileAssets 解析，必须保留内联 data URI。
        if name.startswith(('data/', 'engine/')) and name.endswith('.js') and name != 'data/status-icons.js':
            for match in URI.finditer(data):
                uri = match[0]
                group = image_group(name, match, data, chapters, openings)
                if uri not in images or group == 'title':
                    images[uri] = group
    # 大图独立参与平台分发；小图保持原压缩字节，按章节和用途合并索引。
    separate = set(sorted(images, key=len, reverse=True)[:60])
    replacements, banks = {}, defaultdict(list)
    for uri, group in images.items():
        match = URI.fullmatch(uri)
        if individual or uri in separate or group == 'title':
            raw = base64.b64decode(match[2], validate=True)
            directory = 'critical' if group in ('title', 'opening') else 'assets/art'
            dest = '%s/%s.%s' % (directory, hashlib.sha256(raw).hexdigest()[:24], match[1].decode())
            files[dest] = raw
            replacements[uri] = dest.encode()
        else:
            banks[group].append(uri)
    count = 0
    for group, values in sorted(banks.items()):
        bank, size = [], 0
        for uri in values:
            if not bank or size + len(uri) > 192 * 1024:
                if bank:
                    files['chunks/' + name + '.js'] = bank_js(name, bank)
                count += 1
                name = 'art-%03d' % count
                bank, size = [], 0
            replacements[uri] = ('@%s/%d' % (name, len(bank))).encode()
            bank.append(uri)
            size += len(uri)
        if bank:
            files['chunks/' + name + '.js'] = bank_js(name, bank)
    for name in list(files):
        if name.startswith(('data/', 'engine/')) and name.endswith('.js') and name != 'data/status-icons.js':
            files[name] = URI.sub(lambda m: replacements[m[0]], files[name])


def bank_js(name, values):
    return b'MobileAssets.banks["' + name.encode() + b'"]=["' + b'","'.join(values) + b'"];\n'


def prepare(files, scripts, source, part, variant, individual=False):
    meta = json.JSONDecoder().raw_decode((source/'data/data_meta.js').read_text('utf-8').split('=', 1)[1].lstrip())[0]
    used = demo_packs(part, meta, source) if variant == 'demo' else None
    removed = set()
    if used is not None:
        for name in list(files):
            stem = Path(name).stem.removeprefix('img_')
            if (name.startswith(('data/img_scene_', 'data/img_bg_', 'data/img_card_')) and stem not in used
                    or chapter_script(name) == 'later'):
                removed.add(name)
                del files[name]
        scripts = [s for s in scripts if s not in removed]
    distribute_images(files, part, meta, individual)
    packs = [n for n in scripts if n.startswith('data/img_')]
    packs += sorted(n for n in files if n.startswith('data/img_') and n not in packs)
    first = next(i for i, n in enumerate(scripts) if n in packs)
    pack_index = b'\n;\n'.join(files.pop(n) for n in packs)
    music_paths = {}
    for n in list(files):
        music = MUSIC_FILE.fullmatch(n)
        if music:
            match = AUDIO_VALUE.search(files.pop(n))
            if not match:
                raise ValueError('音乐数据无效：' + n)
            dest = 'assets/music/' + music[1] + '.mp3'
            music_paths[music[1]] = dest
            files[dest] = base64.b64decode(match[1], validate=True)
    sound_files = sorted(n for n in files if SFX.fullmatch(n))
    if individual:
        def save_sound(match):
            raw = base64.b64decode(match[1], validate=True)
            dest = 'assets/sfx/' + hashlib.sha256(raw).hexdigest()[:24] + '.mp3'
            files[dest] = raw
            return json.dumps(dest).encode()
        for path in sound_files:
            files[path] = AUDIO_VALUE.sub(save_sound, files[path])
    manifest = {'part': part, 'music': music_paths, 'sounds': sound_files, 'openings': OPENINGS[part]}
    files['mobile-assets.js'] = (HERE/'mobile_assets.js').read_bytes() + (
        '\nObject.assign(MobileAssets,' + json.dumps(manifest, separators=(',', ':')) + ');\n').encode()
    # 手机包沿用既有的视频选取规则；省略的视频入口直接跳过，避免浏览器等待 404。
    videos = {key: spec for key, spec in meta.get('video', {}).items()
              if spec.get('src') in files or spec.get('webm') in files}
    pack_index += ('\nwindow.GAME_DATA.video=' + json.dumps(videos, ensure_ascii=False) + ';\n').encode()
    # 引擎按名字检查注册状态；首屏只登记引用，不读取图片文件。
    files['mobile-packs.js'] = pack_index + b'''
;(function(D){
  Object.keys(D.packs).forEach(function(key){
    if(D.packsLoaded[key]) D.packs[key].file = "mobile-packs.js";
    else if(D.packs[key].file && /^data\\/img_/.test(D.packs[key].file)) delete D.packs[key];
  });
  Object.keys(MobileAssets.music).forEach(function(key){
    var track=D.audio.music[key];
    if(track){track.file=MobileAssets.music[key];track.stream=true;}
  });
})(window.GAME_DATA);
'''
    scripts[first:first] = ['mobile-assets.js', 'mobile-packs.js']
    scripts = [n for n in scripts if n in files and n not in sound_files]
    return scripts
