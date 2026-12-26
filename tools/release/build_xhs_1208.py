"""从当前克隆构建三至五部的小红书试玩／完整版，最后调用原横屏门禁并只读审计。

例：python tools/release/build_xhs_1208.py --part p5 --variant demo --variant full --out D:/CodeWorkSpace/xhs-paid-1208/out-w3
默认要求 tools/xhs/xhs_platform.js 与 xhs_share_art.js；--platform-dir 仅用于独立集成／临时占位自测。
沿用 1205 的音频与图片配方，JS 同时指定 chrome61,es2017；转译不替代运行期能力检测。
"""
import argparse
import base64
from concurrent.futures import ThreadPoolExecutor
import hashlib
import importlib.util
import io
import json
import os
from pathlib import Path
import posixpath
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile

sys.dont_write_bytecode = True
import force_landscape as landscape
from audit_xhs_1208 import (TARGET, TITLES, audit_package, compile_js, completion_text,
                            find_esbuild, git_head, print_summary)

ROOT = Path(__file__).resolve().parents[2]
SOURCES = {'p3': ROOT, 'p4': ROOT / '第四部/游戏', 'p5': ROOT / '第五部/游戏'}
TEMPLATES = Path('D:/CodeWorkSpace/jojo-landscape-1205/in')
AUDIO_RECIPE = Path('D:/CodeWorkSpace/jojo4_release/tools/audio_patch.py')
REQUIRED_PLATFORM = ('xhs_platform.js', 'xhs_share_art.js')
OPTIONAL_PLATFORM = ('xhs_share_art_data.js', 'xhs_abil_cfg.js', 'xhs_cloud.js', 'xhs_abilities.js')
BUNDLE_LIMIT = 6 * 1024 * 1024
BUNDLE_SEPARATOR = b'\n;\n'
TITLE_FILE = 'data/music/title_song.js'
# 只读输入采用已核对曲目和哈希的本机版本；缺失即失败，不能借用其他部的歌。
TITLE_SOURCES = {
    'p3': Path('D:/CodeWorkSpace/233-ads-20261129/tb/p3/游戏/assets/audio/user/title_song.mp3'),
    'p4': Path('D:/CodeWorkSpace/jojo4_release/repo_bgm/第四部/assets/audio/user/title_song.mp3'),
    'p5': Path('D:/CodeWorkSpace/233-ads-20261129/tb/p5-g2/data/music/title_song.js'),
}
TITLE_NAMES = {'p3': 'STAND PROUD', 'p4': 'Great Days breakdown', 'p5': "il vento d'oro"}
TITLE_HASHES = {
    'p3': '230cc6a9e5d4e392632f2c4882b8076e6b8a2a7e03a1ebb55ecb486ecfeaa8a2',
    'p4': 'eb3c614db5182df6e295969d030b21108f3a471ac2edbce7ddc393c8845666dc',
    'p5': '0e05a305bd70e94276142087358293908b339a1c64ff5d4392aa88bc43399b69',
}
# 四部用户指定的循环源只有 67.76 秒，取前 11 个周期，不补长或换歌。
TITLE_SECONDS = {'p3': 96.0, 'p4': 62.117333333333335, 'p5': 110.0}
# 三部低码率重编码实测峰值超满幅，预留 2 dB 避免播放削顶。
TITLE_GAIN_DB = {'p3': -2, 'p4': 0, 'p5': 0}
TITLE_SR = 44100
TITLE_FADE = 2


def digest(data):
    return hashlib.sha256(data).hexdigest()


def read_template(part, directory):
    path = directory / (part + '-xhs-base.zip')
    if not path.is_file():
        raise ValueError('缺少只读模板 ZIP：' + str(path))
    with zipfile.ZipFile(path) as package:
        return path, {info.filename: package.read(info) for info in package.infolist() if not info.is_dir()}


def load_platform(directory):
    missing = [str(directory / name) for name in REQUIRED_PLATFORM if not (directory / name).is_file()]
    if missing:
        raise ValueError('缺少必需的小红书适配文件：' + '、'.join(missing) +
                         '。请先接入 W1 产物；占位自测可用 --platform-dir 指向仓库外临时目录')
    return {name: (directory / name).read_bytes() for name in REQUIRED_PLATFORM + OPTIONAL_PLATFORM
            if (directory / name).is_file()}


def source_scripts(source):
    selected = {path.relative_to(source).as_posix(): path
                for folder in ('data', 'engine', 'story', 'src')
                for path in (source / folder).rglob('*.js')
                if path.is_file()}
    selected['main.js'] = source / 'main.js'
    return {name: path for name, path in sorted(selected.items())
            if not name.startswith('data/_')}


def collect_licenses(source):
    path = source / 'engine/vendor/pixelfx-LICENSE.txt'
    if not path.is_file():
        return {}
    # JSON 只改变容器格式，许可全文（含换行）保持与输入逐字符一致。
    text = path.read_bytes().decode('utf-8')
    return {'licenses.json': (json.dumps({'engine/vendor/pixelfx-LICENSE.txt': text}, ensure_ascii=False, indent=2) + '\n').encode('utf-8')}


def compact_images(data, cache, background=False):
    # 保留 1205 配方：场景 Q80，人物、头像和界面逐像素一致的无损 WebP，尺寸不变。
    from PIL import Image
    cache.mkdir(parents=True, exist_ok=True)
    def convert(encoded):
        raw = base64.b64decode(encoded)
        target = cache / (digest(raw) + ('-bg70' if background else '') + '.txt')
        if target.exists():
            try:
                Image.open(io.BytesIO(base64.b64decode(target.read_text('ascii').split(',', 1)[1]))).verify()
            except (ValueError, OSError):
                target.unlink()
        if not target.exists():
            original = Image.open(io.BytesIO(raw)).convert('RGBA')
            buffer = io.BytesIO()
            if background:
                original.save(buffer, 'WEBP', quality=70, method=4, alpha_quality=100, use_sharp_yuv=True)
            else:
                original.save(buffer, 'WEBP', lossless=True, quality=100, method=4, exact=True)
            webp = buffer.getvalue()
            restored = Image.open(io.BytesIO(webp)).convert('RGBA')
            if restored.size != original.size or (not background and restored.tobytes() != original.tobytes()):
                raise ValueError('图片压缩破坏尺寸或无损像素合同')
            uri = ('data:image/webp;base64,' + base64.b64encode(webp).decode('ascii')) if len(webp) < len(raw) else 'data:image/png;base64,' + encoded
            temporary = target.with_suffix('.tmp')
            temporary.write_text(uri, 'ascii')
            os.replace(temporary, target)
        return target.read_text('ascii')
    text = data.decode('utf-8')
    pattern = r'data:image/png;base64,([A-Za-z0-9+/=]+)'
    unique = list(dict.fromkeys(re.findall(pattern, text)))
    with ThreadPoolExecutor(max_workers=4) as workers:
        converted = dict(zip(unique, workers.map(convert, unique)))
    return re.sub(pattern, lambda match: converted[match[1]], text).encode('utf-8')


def load_audio_recipe(path, cache):
    if not path.is_file():
        raise ValueError('缺少 1205 音频配方：' + str(path) + '；可用 --audio-recipe 指定')
    if not shutil.which('ffmpeg'):
        raise ValueError('音频打包需要已有 ffmpeg，请将它加入 PATH')
    spec = importlib.util.spec_from_file_location('xhs_1208_audio_recipe', path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    module.CACHE = str(cache)
    return module


def build_title_song(part, args, meta):
    """本机标题曲只在发布中间目录转码；按实际解码样本登记，兼容现有循环补丁。"""
    source = args.title_sources.get(part, TITLE_SOURCES[part]).resolve()
    if not source.is_file():
        raise ValueError('缺少 %s 标题曲源文件：%s；用 --title-source %s=路径 指定' % (part, source, part))
    raw = source.read_bytes()
    input_hash = digest(raw)
    if source.suffix.lower() == '.js':
        match = re.search(rb'JOJO_AUDIO\.music\["title_song"\]\s*=\s*"([A-Za-z0-9+/=]+)"', raw)
        if not match:
            raise ValueError('标题曲 JS 不是可识别的 base64 MP3：' + str(source))
        raw = base64.b64decode(match[1], validate=True)
    raw_hash = digest(raw)
    if part not in args.title_sources and raw_hash != TITLE_HASHES[part]:
        raise ValueError('默认标题曲与已核对的曲目哈希不符：' + str(source))
    directory = args.work_dir / 'title' / part
    directory.mkdir(parents=True, exist_ok=True)
    original = directory / ('source' + ('.mp3' if source.suffix.lower() == '.js' else source.suffix))
    original.write_bytes(raw)
    # ffprobe 的 duration 含容器填充；采样数以真正解码的 PCM 为准。
    probe = json.loads(subprocess.check_output([
        'ffprobe', '-v', 'error', '-show_entries', 'stream=channels:format=duration', '-of', 'json', str(original)]))
    duration = min(TITLE_SECONDS[part], float(probe['format']['duration']))
    if duration <= TITLE_FADE:
        raise ValueError('标题曲源文件短于淡出区间：' + str(source))
    channels = probe['streams'][0]['channels']
    mono = 'pan=mono|c0=0.5*c0+0.5*c1' if channels == 2 else 'aformat=channel_layouts=mono'
    target = directory / 'title_song.mp3'
    subprocess.run([
        'ffmpeg', '-y', '-v', 'error', '-i', str(original), '-map', '0:a:0', '-vn', '-t', str(duration),
        '-af', mono + ',volume=%sdB,afade=t=out:st=%s:d=%s' % (TITLE_GAIN_DB[part], duration - TITLE_FADE, TITLE_FADE),
        '-ar', str(TITLE_SR), '-ac', '1', '-c:a', 'libmp3lame', '-b:a', str(args.title_kbps) + 'k',
        '-map_metadata', '-1', '-id3v2_version', '0', '-write_id3v1', '0', '-write_xing', '1', str(target),
    ], check=True)
    encoded = target.read_bytes()
    if len(encoded) > 1024 * 1024:
        raise ValueError('标题曲 MP3 超过单条 base64 的 1 MiB 预算，请降低 --title-kbps')
    pcm = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', str(target), '-f', 's16le',
                                   '-ac', '1', '-ar', str(TITLE_SR), '-'])
    samples = len(pcm) // 2
    sec = samples / TITLE_SR
    # 输出固定为 44.1 kHz LAME，576 编码延迟 + 529 解码延迟，与原引擎约定一致。
    metadata = dict(file=TITLE_FILE, sec=round(sec, 9), samples=samples, encDelay=1105,
                    loopStart=0, loopEnd=round(sec, 9))
    meta['audio']['music']['title_song'] = metadata
    for name, pack in meta['packs'].items():
        if 'title' in name and name.startswith('bg_'):
            pack['music'] = ['title_song']
    script = ('window.JOJO_AUDIO=window.JOJO_AUDIO||{music:{},sfx:{}};'
              'JOJO_AUDIO.music["title_song"]="' + base64.b64encode(encoded).decode('ascii') + '";\n').encode('ascii')
    proof = dict(name=TITLE_NAMES[part], source=str(source), source_sha256=input_hash, audio_sha256=raw_hash,
                 source_seconds=float(probe['format']['duration']), start=0, end=sec, kbps=args.title_kbps,
                 channels=1, sample_rate=TITLE_SR, fade_out_seconds=TITLE_FADE, bytes=len(encoded),
                 gain_db=TITLE_GAIN_DB[part], sha256=digest(encoded), metadata=metadata)
    print('%s：标题曲 %s，0–%.6f 秒，%d kbps 单声道，%d 字节' %
          (part, TITLE_NAMES[part], sec, args.title_kbps, len(encoded)), flush=True)
    return script, proof


def polyfill(legacy):
    if 'polyfill.js' not in legacy:
        raise ValueError('模板缺少 polyfill.js')
    return legacy['polyfill.js'] + b'''\n(function(){
      if(!Array.prototype.at)Object.defineProperty(Array.prototype,'at',{configurable:true,writable:true,value:function(index){
        var n=Number(index)||0;n=n<0?Math.ceil(n):Math.floor(n);if(n<0)n+=this.length;
        return n<0||n>=this.length?void 0:this[n];
      }});
      if(!Promise.allSettled)Promise.allSettled=function(values){return Promise.all(Array.from(values).map(function(value){
        return Promise.resolve(value).then(function(value){return {status:'fulfilled',value:value};},
          function(reason){return {status:'rejected',reason:reason};});
      }));};
    })();\n'''


def patch_audio(text):
    # 复用旧配方的音频路由与静态预载；允许 W2 已经移除了 Blob 流式分支。
    original = 'comp.connect(ctx.destination);'
    if original in text:
        text = text.replace(original, 'comp.connect(window.XHS_AUDIO ? window.XHS_AUDIO.out(ctx) : ctx.destination);')
    elif 'XHS_AUDIO.out(ctx)' not in text:
        raise ValueError('无法识别音频输出路由')
    text = text.replace("if (!s) { await G.res.loadScript(m.file, { again: true }); s = JA().music[name]; }", '')
    text = text.replace('const u8 = b64ToU8(s);\n      delete JA().music[name];',
                        'const u8 = b64ToU8(s);\n      // 小红书静态预载后保留音频数据，释放解码缓冲后才能重新播放。')
    # 旧源码的潜伏回退也不能调用 Chrome 61 没有的 Blob.arrayBuffer；不修改游戏源文件。
    text = text.replace('st.blob.arrayBuffer()', '''new Promise(function(resolve, reject) {
      var reader = new FileReader();
      reader.onload = function() { resolve(reader.result); };
      reader.onerror = function() { reject(reader.error); };
      reader.readAsArrayBuffer(st.blob);
    })''')
    return text


def replace_assignment(text, name, expression, required=True):
    """只替换一个常量初始化式，平衡括号以兼容 W2 的运行期变体表达式。"""
    match = re.search(r'\b' + re.escape(name) + r'\s*=\s*', text)
    if not match:
        if required:
            raise ValueError('无法识别构建副本中的常量：' + name)
        return text
    i, start, depth = match.end(), match.end(), 0
    while i < len(text):
        c = text[i]
        if c in "'\"`":
            quote = c
            i += 1
            while i < len(text):
                if text[i] == '\\':
                    i += 2
                elif text[i] == quote:
                    i += 1
                    break
                else:
                    i += 1
            continue
        if text.startswith('/*', i):
            end = text.find('*/', i + 2)
            if end < 0:
                raise ValueError('常量初始化式有未闭合注释：' + name)
            i = end + 2
            continue
        if text.startswith('//', i):
            end = text.find('\n', i + 2)
            i = len(text) if end < 0 else end + 1
            continue
        if c in '([{':
            depth += 1
        elif c in ')]}':
            depth -= 1
        elif c in ',;' and depth == 0:
            return text[:start] + expression + text[i:]
        i += 1
    raise ValueError('无法找到常量初始化式结尾：' + name)


def variant_core(text, part, variant):
    prefix = 'jojo-%s-%s-' % (part, 'first' if variant == 'demo' else 'full')
    name = next((key for key in ('PFX', 'PREFIX') if re.search(r'\b' + key + r'\s*=', text)), None)
    if name:
        text = replace_assignment(text, name, json.dumps(prefix))
    else:
        # 第四／五部旧存储直接拼字面量，先在同一闭包内提取前缀再替换其读写位置。
        if not re.search(r'([\'"])jojo-\1', text) or 'G.store =' not in text:
            raise ValueError('无法识别游戏存档前缀，请核对 W2 的 core.js 存储合同')
        anchor = 'const savePrefix =' if 'const savePrefix =' in text else 'G.store ='
        text = text.replace(anchor, 'const PFX = ' + json.dumps(prefix) + ';\n  ' + anchor, 1)
        text = re.sub(r'([\'"])jojo-\1', 'PFX', text)
    # 第三部历史存储还使用独立的时间戳／快照键，它们也必须与另一变体隔离。
    for constant, suffix in [('STAMP_KEY', 'save-t'), ('XHS_KEY', 'save')]:
        text = replace_assignment(text, constant, json.dumps(prefix + suffix), required=False)
    text = re.sub(r'([\'"])jojo-\1', lambda match: json.dumps(prefix), text)
    return text


def variant_main(text, part, variant):
    # 入口的变体开关负责业务分支；试玩仍按模板只注册 ch1，不能因源码只新增 full 分支而漏限章。
    if part == 'p3':
        text = replace_assignment(text, 'DEMO', '{ last: 0 }' if variant == 'demo' else 'null')
        # 试玩的旧规则强制芯片曲；只在小红书构建副本解除，不改源码或其他平台。
        text = re.sub(r'!DEMO\s*&&\s*(G\.D\.audio\.music\.title_song)', r'\1', text)
    if variant == 'demo':
        text = text.replace('从序章开始', '从第一章开始')
        match = re.search(r'(\bconst (?:rawNames|names)\s*=\s*(?:episode\s*\?\s*episode\.names\s*:\s*)?(?:part6\s*\?\s*part6\.names\s*:\s*)?)(\[[\s\S]*?\n\s*\]);', text)
        if not match:
            raise ValueError('无法识别旧版章节表，拒绝生成未限章的试玩包')
        chapter = re.search(r'\[\s*([\'"])ch1\1\s*,[^\[\]]*\]', match[2])
        if not chapter:
            raise ValueError('旧版章节表缺少 ch1')
        text = text[:match.start(2)] + '[' + chapter[0] + ']' + text[match.end(2):]
        # 与旧模板相同，在本章任务与取消编号确认完成后才显示非跳转提示。
        marker = 'if (id !== G.runId) return;'
        start = text.index('G.playFrom =')
        pos = text.find(marker, start)
        if pos < 0:
            raise ValueError('无法识别旧版首章结束位置')
        pos += len(marker)
        text = text[:pos] + '\n      window.__XHS_FIRST_CHAPTER_END.show();' + text[pos:]
    elif part == 'p5':
        text = replace_assignment(text, 'allowed', 'LAST')
    return text, '试玩只注册 ch1；完整版保留全部章节且不伪造通关记录'


def platform_bundle(platform, legacy, part, variant):
    prefix = 'jojo-%s-%s-' % (part, 'first' if variant == 'demo' else 'full')
    config = dict(id='jojo' + part[1:], part=part[1:], name=TITLES[part], title=TITLES[part],
                  prefix=prefix, keyRe='^' + prefix, ignoreRe='^' + prefix + '(touch-tip|probe)$',
                  bundleKey=prefix + 'storage-v1', canvas='#screen', host='#rot',
                  pos=dict(x='center', y='bottom', dx=0, dy=8),
                  legacyBundleKeys=[prefix + 'save', 'jojo-save'] if part == 'p3' and variant == 'demo' else [],
                  text='像素风 JoJo《' + TITLES[part] + '》同人剧情游戏，在小红书小工具里就能玩。')
    initial = 'window.XHS_PART=' + json.dumps(part) + ';\nwindow.__XHS_ABIL=' + json.dumps(config, ensure_ascii=False, separators=(',', ':')) + ';\n'
    # 海报描述是素材数据，继续从对应部别模板读取；不执行模板中的历史适配代码。
    if 'xhs_share_art_data.js' in legacy:
        raw = legacy['xhs_share_art_data.js'].decode('utf-8').split('=', 1)[1].lstrip()
        art = json.JSONDecoder().raw_decode(raw)[0]
        art['subtitle'] = '完整剧情' if variant == 'full' else '第一章试玩'
        initial += 'window.__XHS_ILLUSTRATION_DATA=' + json.dumps(art, ensure_ascii=False, separators=(',', ':')) + ';\n'
    elif 'xhs_share_art_data.js' not in platform and 'xhs_abil_cfg.js' not in platform:
        raise ValueError('模板和新适配均缺少分享海报数据')
    # W1 可以交付单文件，也可以拆开新配置、云档与 UI；一并编入新平台入口以固定前三脚本顺序。
    # 这些实现只从 tools/xhs 读取，ZIP 中不出现旧能力／配置脚本名。
    chunks = [initial.encode('utf-8')]
    for name in ('xhs_abil_cfg.js', 'xhs_platform.js', 'xhs_cloud.js', 'xhs_abilities.js'):
        if name in platform:
            chunks.append(platform[name])
    output = {'xhs_platform.js': b'\n;\n'.join(chunks), 'xhs_share_art.js': platform['xhs_share_art.js']}
    if 'xhs_share_art_data.js' in platform:
        output['xhs_share_art_data.js'] = platform['xhs_share_art_data.js']
    return output


def demo_notice(legacy, part):
    name = 'xhs_first_chapter_end.js'
    if name not in legacy:
        raise ValueError('模板缺少试玩结束提示脚本：' + name)
    text = legacy[name].decode('utf-8').replace('\r\n', '\n')
    start, end = text.find("    var text = "), text.find('    message.textContent = text;')
    if start < 0 or end < start:
        raise ValueError('试玩结束提示脚本结构已变化')
    text = text[:start] + '    var text = ' + json.dumps(completion_text(part), ensure_ascii=False) + ';\n' + text[end:]
    # 原模板的 Flex gap 与 max-content 在旧内核不可靠，关闭按钮改用物理 margin。
    text = text.replace('width:max-content;', 'width:calc(100% - 24px);')
    text = text.replace('gap:12px;', '')
    text = text.replace('min-height:44px;flex-shrink:0;', 'min-height:44px;flex-shrink:0;margin-left:12px;')
    return text.encode('utf-8')


def build_html(html, old_html, source_landscape, scripts):
    if not source_landscape:
        rot_style = re.search(r'\s*#rot\s*\{[^}]+\}', old_html)
        screen_style = re.search(r'#screen\s*\{[^}]+\}', old_html)
        if not rot_style or not screen_style:
            raise ValueError('旧模板缺少横屏布局')
        html = html.replace('</style>', rot_style[0] + '\n</style>')
        html, count = re.subn(r'#screen\s*\{[^}]+\}', lambda _: screen_style[0], html)
        if count != 1:
            raise ValueError('入口 #screen 不唯一')
        html = html.replace('#loading { position: fixed;', '#loading { position: absolute;')
        if '  #tc-rotate {' in html:
            start, end = html.index('  #tc-rotate {'), html.index('  #tc-toast {')
            html = html[:start] + landscape.ROTATE_CSS + html[end:]
    if '<div id="rot">' not in html:
        html = html.replace('<body>', '<body>\n<div id="rot">')
        first_script = re.search(r'<script\b', html)
        if not first_script:
            raise ValueError('入口没有游戏脚本')
        pos = first_script.start()
        html = html[:pos] + '</div>\n' + html[pos:]
    html = re.sub(r'<script\b[^>]*>.*?</script>\s*', '', html, flags=re.S | re.I)
    html = re.sub(r'<!--.*?-->', '', html, flags=re.S)
    html = html.replace('</body>', '\n'.join('<script defer src="' + name + '"></script>' for name in scripts) + '\n</body>')
    if 'rel="icon"' not in html:
        html = html.replace('</head>', '<link rel="icon" href="data:,">\n</head>')
    return html.encode('utf-8')


def dynamic_script_names(files):
    """保留资源分包及 JS 中按名字引用的文件，避免合并后运行期找不到原路径。"""
    protected = {name for name in files if name.startswith(('data/img_', 'data/music/', 'data/sfx_'))}
    references = re.compile(r'''['"]([^'"\\\r\n]*\.js(?:[?#][^'"\\\r\n]*)?)['"]''')
    for origin, data in files.items():
        if not origin.endswith('.js'):
            continue
        for match in references.finditer(data.decode('utf-8-sig')):
            ref = re.split(r'[?#]', match[1], maxsplit=1)[0]
            # 当前 loadScript 相对页面；同时保守保留按脚本目录寻址的字面量。
            for name in (posixpath.normpath(ref), posixpath.normpath(posixpath.join(posixpath.dirname(origin), ref))):
                if name in files:
                    protected.add(name)
    return protected


def script_is_strict(data):
    # 输入已经逐文件经 esbuild 转译；忽略开头注释，不能把闭包内的指令当成文件严格模式。
    text = data.decode('utf-8-sig')
    trivia = re.match(r'(?:\s+|//[^\r\n]*(?:\r?\n|$)|/\*[\s\S]*?\*/)*', text)
    return bool(re.match(r'''(['"])use strict\1(?:[ \t]*(?:;|$)|[ \t]*[\r\n])''', text[trivia.end():]))


def bundle_scripts(files, scripts, limit=BUNDLE_LIMIT, preserve=()):
    """按最终入口次序拼接同模式脚本；不包闭包、不转译拼接结果，保留共享全局作用域。"""
    files = dict(files)
    protected = dynamic_script_names(files) | set(preserve)
    # 原横屏门禁在合并后仍须按原路径检查／修补这三个文件。
    protected.update({'mobile-assets.js', 'mobile-packs.js', 'polyfill.js', 'engine/core.js', 'engine/touch.js', 'main.js'})
    protected.update(name for name in files if Path(name).name.startswith('xhs_'))
    ordered, bundles, pending = [], {}, []
    size, strict = 0, None

    def flush():
        nonlocal size, strict
        if len(pending) > 1:
            name = 'bundles/game-%03d.js' % (len(bundles) + 1)
            if name in files:
                raise ValueError('bundle 路径与输入冲突：' + name)
            files[name] = BUNDLE_SEPARATOR.join(files[item] for item in pending)
            bundles[name] = list(pending)
            for item in pending:
                del files[item]
            ordered.append(name)
        else:
            ordered.extend(pending)
        pending.clear()
        size, strict = 0, None

    for name in scripts:
        data = files[name]
        # 含 HTML 结束标记的原文件保持独立，不能改内部字节来强行合并。
        if name in protected or len(data) > limit or re.search(br'</script', data, re.I):
            flush()
            ordered.append(name)
            continue
        mode = script_is_strict(data)
        extra = len(data) + (len(BUNDLE_SEPARATOR) if pending else 0)
        if pending and (strict != mode or size + extra > limit):
            flush()
            extra = len(data)
        pending.append(name)
        size += extra
        strict = mode
    flush()
    return files, ordered, dict(bundles=bundles, dynamic_preserved=sorted(protected & files.keys()),
                               max_bundle_bytes=max((len(files[name]) for name in bundles), default=0))


def landscape_gate(files, *, prepared_layout=False):
    """运行原 force_landscape.patch_files 的显示／触控合同，不将旧适配哨兵写入包。"""
    # 原函数只识别旧适配文件名。新适配自行布局，不可再套旧平台的文本替换。
    # 哨兵只存在于内存；ZIP 条目数由最终审计按平台硬限 200 检查，不更改门禁源码。
    probe = dict(files, **{'xhs_abilities.js': b''})
    original_patch = landscape.patch_xhs
    try:
        landscape.patch_xhs = lambda text, name: text
        changes = landscape.patch_files(probe, prepared_layout=prepared_layout)
    finally:
        landscape.patch_xhs = original_patch
    if set(changes) - set(files):
        raise ValueError('横屏门禁试图输出识别哨兵')
    return dict(files, **changes), sorted(changes)


def write_zip(files, target):
    target.parent.mkdir(parents=True, exist_ok=True)
    descriptor, temporary = tempfile.mkstemp(prefix=target.name + '.', suffix='.tmp', dir=target.parent)
    os.close(descriptor)
    try:
        with zipfile.ZipFile(temporary, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as package:
            for name, value in sorted(files.items()):
                if isinstance(value, (bytes, bytearray)) and name.endswith(('.js', '.html', '.css', '.json')):
                    value = bytes(value).replace(b'\r\n', b'\n')
                package.writestr(zipfile.ZipInfo(name, date_time=(2026, 12, 8, 0, 0, 0)), value,
                                 compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
        os.replace(temporary, target)
    finally:
        if os.path.exists(temporary):
            os.unlink(temporary)


def common_part(part, args, esbuild):
    source = args.source if getattr(args, 'source', None) else SOURCES[part]
    template, legacy = read_template(part, args.templates)
    selected = source_scripts(source)
    proof = {name: digest(path.read_bytes()) for name, path in selected.items()}
    print(part + '：其余音频 32 kbps／单声道 32 kHz；两变体共享此次压缩结果', flush=True)
    meta = json.JSONDecoder().raw_decode((source / 'data/data_meta.js').read_text('utf-8').split('=', 1)[1].lstrip())[0]
    audio = load_audio_recipe(args.audio_recipe, args.work_dir / 'cache/audio')
    audio_dir = args.work_dir / 'audio' / part
    audio_kbps = getattr(args, 'audio_kbps', 32)
    audio_stats = audio.pack_data(str(audio_dir), meta, str(source), 12, music_kbps=audio_kbps, sfx_kbps=audio_kbps, all_music=True)
    title_script, title_proof = build_title_song(part, args, meta)
    if 'title_song' not in meta['audio']['music']:
        raise ValueError('小红书标题曲���须存在')
    files = {}
    for index, (name, path) in enumerate(selected.items()):
        if name.startswith('data/music/') or re.fullmatch(r'data/sfx(?:_\d+)?\.js', name):
            continue
        if name.startswith('data/themes/') and name != 'data/themes/continued.js':
            continue
        data = path.read_bytes()
        if name == 'data/themes/continued.js':
            m_b64 = re.search(rb'([A-Za-z0-9+/=]{200,})', data)
            if m_b64:
                tdir = args.work_dir / 'themes'
                tdir.mkdir(parents=True, exist_ok=True)
                src_mp3, dst_mp3 = tdir / 'cont_in.mp3', tdir / 'cont_out.mp3'
                src_mp3.write_bytes(base64.b64decode(m_b64[1]))
                subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', str(src_mp3), '-ar', '32000', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '32k', '-map_metadata', '-1', str(dst_mp3)], check=True)
                new_b64 = base64.b64encode(dst_mp3.read_bytes())
                data = data[:m_b64.start(1)] + new_b64 + data[m_b64.end(1):]
        if name == 'engine/battle-score.js':
            data = re.sub(r'^(\s*[3-6]\s*:\s*)\[[^\]]*\]', r'\1[]', data.decode('utf-8'), flags=re.M).encode('utf-8')
        if name == 'engine/audio.js':
            data = patch_audio(data.decode('utf-8')).encode('utf-8')
        if b'data:image/png;base64,' in data:
            print(part + '：压缩图片 ' + name, flush=True)
            data = compact_images(data, args.work_dir / 'cache/images', name.startswith('data/img_scene_'))
        files[name] = compile_js(data, esbuild)
        if index % 40 == 0:
            print('%s：编译 %d / %d JS' % (part, index + 1, len(selected)), flush=True)
    for name in audio_stats['sfx_files'] + audio_stats['music_files']:
        files[name] = compile_js((audio_dir / name).read_bytes(), esbuild)
    # 原音频配方处理其他音乐；标题曲独立截取，保留其静态预载和输出路由。
    files[TITLE_FILE] = compile_js(title_script, esbuild)
    files['data/data_meta.js'] = compile_js('window.GAME_DATA=' + json.dumps(meta, ensure_ascii=False, separators=(',', ':')) + ';\n', esbuild)
    if not {'data/jp_words.js', 'engine/jp_battle_fx.js'} <= files.keys():
        raise ValueError('缺少日文招式资源合同')
    # 白名单复用模板：只保留音频路由、polyfill 和分享图片，不带回任何旧平台能力／存储脚本。
    files.update({name: data for name, data in legacy.items() if name.startswith('assets/share_art/')})
    files['polyfill.js'] = compile_js(polyfill(legacy), esbuild)
    if 'engine/audio_xhs.js' not in legacy:
        raise ValueError('模板缺少 engine/audio_xhs.js')
    files['engine/audio_xhs.js'] = compile_js(legacy['engine/audio_xhs.js'], esbuild)
    files.update(collect_licenses(source))
    return files, legacy, dict(source_files=proof, audio=audio_stats, title_song=title_proof, template=str(template),
                               template_sha256=digest(template.read_bytes()), source_head=getattr(args, 'source_commit', None) or git_head())


def build_variant(part, variant, common, legacy, proof, platform, args, esbuild):
    source = args.source if getattr(args, 'source', None) else SOURCES[part]
    files = dict(common)
    core = variant_core(files['engine/core.js'].decode('utf-8'), part, variant)
    source_landscape = 'G.landscapeVersion' in core
    prepared_layout = False
    if not source_landscape:
        old_core = legacy['engine/core.js'].decode('utf-8').replace('\r\n', '\n')
        start, end = core.index('  G.scale = 2;'), core.index('  G.cam =')
        a, b = old_core.index('  G.scale = 2;'), old_core.index('  G.cam =')
        layout = old_core[a:b].replace('G.W * s) G.screen.width = G.W * s;', 'G.UW) G.screen.width = G.UW;')
        layout = layout.replace('G.H * s) G.screen.height = G.H * s;', 'G.UH) G.screen.height = G.UH;')
        if 'G.screen.width = G.UW' not in layout:
            raise ValueError('旧模板横屏位图合同缺失')
        prepared_layout = landscape.CORE_NEW in layout
        core = core[:start] + layout + core[end:]
    files['engine/core.js'] = compile_js(core, esbuild)
    main, gate_source = variant_main((source / 'main.js').read_text('utf-8'), part, variant)
    files['main.js'] = compile_js(main, esbuild)
    bundled_platform = platform_bundle(platform, legacy, part, variant)
    files.update({name: compile_js(data, esbuild) for name, data in bundled_platform.items()})
    # 唯一变体配置是离线文件，必须在平台适配与游戏启动前运行。
    reward = json.dumps(getattr(args, 'reward', True))
    files['xhs_variant.js'] = ("window.XHS_VARIANT='%s';window.XHS_REWARD=%s;\n" % (variant, reward)).encode('utf-8')
    if variant == 'demo':
        files['xhs_first_chapter_end.js'] = compile_js(demo_notice(legacy, part), esbuild)
    html = (source / 'index.html').read_text('utf-8')
    ordered = re.findall(r'<script\b[^>]*\bsrc=[\'"]([^\'"]+)[\'"][^>]*></script>', html, re.I)
    ordered = [name for name in ordered if not Path(name).name.startswith(('xhs_', 'polyfill'))]
    if 'engine/audio.js' not in ordered or 'data/sfx.js' not in ordered:
        raise ValueError('游戏入口缺少音频脚本')
    if 'engine/audio_xhs.js' not in ordered:
        ordered.insert(ordered.index('engine/audio.js'), 'engine/audio_xhs.js')
    extras = sorted(name for name in files if name.startswith('data/') and name not in ordered
                    and (name.startswith(('data/img_', 'data/music/')) or re.fullmatch(r'data/sfx_\d+\.js', name)))
    index = ordered.index('data/sfx.js') + 1
    ordered[index:index] = extras
    scripts = ['polyfill.js', 'xhs_variant.js', 'xhs_platform.js']
    scripts += [name for name in ('xhs_share_art_data.js', 'xhs_share_art.js') if name in bundled_platform]
    if variant == 'demo':
        scripts.append('xhs_first_chapter_end.js')
    scripts = list(dict.fromkeys(scripts + ordered))
    missing = [name for name in scripts if name not in files]
    if missing:
        raise ValueError('入口引用未打包：' + '、'.join(missing))
    from mobile_pack import prepare
    scripts = prepare(files, scripts, source, part, variant)
    files, scripts, bundle_proof = bundle_scripts(files, scripts)
    for name in bundle_proof['bundles']:
        files[name] = compile_js(files[name], esbuild, minify=True)
    html = html.replace('<div id="loading">', '<div id="loading">' + TITLES[part] + ' · ')
    files['index.html'] = build_html(html, legacy['index.html'].decode('utf-8').replace('\r\n', '\n'), source_landscape, scripts)
    if getattr(args, 'release_info', None):
        files['release-info.json'] = json.dumps(args.release_info, ensure_ascii=False).encode('utf-8')
    # 最后一个内容变更必须经过原 force_landscape.py；此后只压缩、回读、审计，不再修补文件。
    files, changed = landscape_gate(files, prepared_layout=prepared_layout)
    if args.preflight:
        return dict(variant=variant, entries=len(files), landscape_checked=True,
                    landscape_changed=changed, scripts=len(scripts), variant_gate=gate_source, **bundle_proof)
    target = args.out / ('%s-xhs-%s.zip' % (part, variant))
    write_zip(files, target)
    record = audit_package(target, part, variant, esbuild, reward_enabled=getattr(args, 'reward', True))
    record.update(proof, **bundle_proof, variant_gate=gate_source, platform_dir=str(args.platform_dir),
                  platform_sources={name: digest(data) for name, data in platform.items()},
                  landscape_gate='force_landscape.py:patch_files（内存识别哨兵不入包）',
                  landscape_changed=changed, js_target=TARGET,
                  image_conversion='场景 WebP Q80；人物头像界面无损，尺寸保持不变')
    target.with_suffix('.build.json').write_text(json.dumps(record, ensure_ascii=False, indent=2), 'utf-8')
    target.with_suffix('.audit.json').write_text(json.dumps({key: value for key, value in record.items() if key not in proof}, ensure_ascii=False, indent=2), 'utf-8')
    print_summary(record)
    if not record['ok']:
        raise ValueError('最终包审计失败，不能用于发布：' + str(target))
    return record


def preflight(part, platform, args, esbuild):
    template, legacy = read_template(part, args.templates)
    selected = source_scripts(SOURCES[part])
    def check(item):
        name, path = item
        try:
            data = path.read_bytes()
            if name == 'engine/audio.js':
                data = patch_audio(data.decode('utf-8'))
            return name, compile_js(data, esbuild)
        except ValueError as error:
            raise ValueError(name + '：' + str(error)) from error
    with ThreadPoolExecutor(max_workers=4) as workers:
        files = dict(workers.map(check, selected.items()))
    meta = json.JSONDecoder().raw_decode((SOURCES[part] / 'data/data_meta.js').read_text('utf-8').split('=', 1)[1].lstrip())[0]
    title_script, _ = build_title_song(part, args, meta)
    files[TITLE_FILE] = compile_js(title_script, esbuild)
    files['data/data_meta.js'] = compile_js('window.GAME_DATA=' + json.dumps(meta, ensure_ascii=False) + ';', esbuild)
    files['polyfill.js'] = compile_js(polyfill(legacy), esbuild)
    files['engine/audio_xhs.js'] = compile_js(legacy['engine/audio_xhs.js'], esbuild)
    files.update(collect_licenses(SOURCES[part]))
    checks = []
    for variant in args.variant:
        checks.append(build_variant(part, variant, files, legacy, {}, platform, args, esbuild))
    record = dict(part=part, source_head=git_head(), preflight=True, js_files=len(selected),
                  variants=checks, js_target=TARGET, template=str(template),
                  platform_dir=str(args.platform_dir), ok=True)
    (args.out / (part + '-preflight.json')).write_text(json.dumps(record, ensure_ascii=False, indent=2), 'utf-8')
    print('%s 预检 PASS：%d 个源 JS、标题曲、变体转换／提示、入口引用和原横屏门禁；未执行图片／其余音频压缩及最终 ZIP 审计' % (part, len(selected)), flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--part', choices=SOURCES, action='append', required=True)
    parser.add_argument('--variant', choices=['demo', 'full'], action='append', required=True)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--platform-dir', type=Path, default=ROOT / 'tools/xhs')
    parser.add_argument('--templates', type=Path, default=TEMPLATES)
    parser.add_argument('--audio-recipe', type=Path, default=AUDIO_RECIPE)
    parser.add_argument('--title-source', action='append', default=[], metavar='PART=PATH', help='覆盖对应部的本机标题曲源文件（MP3 或 base64 JS）')
    parser.add_argument('--title-kbps', type=int, choices=[48, 56, 64], default=64, help='标题曲单声道码率；默认 64，超预算时可降低')
    parser.add_argument('--work-dir', type=Path, help='缓存及音频中间文件目录，默认 <out>/.work')
    parser.add_argument('--esbuild', type=Path)
    parser.add_argument('--preflight', action='store_true', help='只验证输入、标题曲及 JS 转译，不生成发布包')
    args = parser.parse_args()
    try:
        args.part = list(dict.fromkeys(args.part))
        args.variant = list(dict.fromkeys(args.variant))
        args.title_sources = {}
        for item in args.title_source:
            part, separator, path = item.partition('=')
            if part not in SOURCES or not separator or not path:
                raise ValueError('--title-source 应为 p3=路径、p4=路径 或 p5=路径')
            args.title_sources[part] = Path(path)
        args.out = args.out.resolve()
        args.work_dir = args.work_dir.resolve() if args.work_dir else args.out / '.work'
        args.platform_dir = args.platform_dir.resolve()
        # 先检查新适配，再启动耗时压缩，避免误用 ZIP 内的历史平台实现。
        platform = load_platform(args.platform_dir)
        esbuild = find_esbuild(args.esbuild)
        args.out.mkdir(parents=True, exist_ok=True)
        records = []
        for part in args.part:
            if args.preflight:
                preflight(part, platform, args, esbuild)
                continue
            common, legacy, proof = common_part(part, args, esbuild)
            for variant in args.variant:
                records.append(build_variant(part, variant, common, legacy, proof, platform, args, esbuild))
        if records:
            (args.out / 'build-manifest.json').write_text(json.dumps(records, ensure_ascii=False, indent=2), 'utf-8')
        return 0
    except (ValueError, OSError, KeyError, zipfile.BadZipFile, subprocess.SubprocessError) as error:
        parser.exit(1, '构建失败：%s\n' % error)


if __name__ == '__main__':
    sys.exit(main())
