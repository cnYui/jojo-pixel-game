"""只读审计小红书试玩／完整版 ZIP；含官方标题曲，总包 ≤ 9.5 MiB、文件 ≤ 180。"""
import argparse
import base64
import binascii
from concurrent.futures import ThreadPoolExecutor
import hashlib
from html.parser import HTMLParser
import json
import os
from pathlib import Path, PurePosixPath
import posixpath
import re
import shutil
import subprocess
import sys
from urllib.parse import unquote, urlsplit
import zipfile

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[2]
MIB = 1024 * 1024
ZIP_BUDGET = 19 * MIB // 2
ENTRY_BUDGET = 180
SFX_SCRIPT = re.compile(r'data/sfx(?:_\d+)?\.js')
TITLE_FILE = 'data/music/title_song.js'
TARGET = 'chrome61,es2017'  # 同时取两个目标的兼容交集，ES2017 不是替代 Chrome 61 的运行期保证。
TITLES = {'p3': '星尘斗士像素剧场', 'p4': '不灭钻石像素剧场', 'p5': '黄金之风像素剧场', 'p6': '石之海像素剧场'}
ALLOWED = {'.html', '.css', '.js', '.json', '.png', '.jpg', '.jpeg', '.gif', '.webp',
           '.svg', '.woff', '.woff2', '.mp3', '.m4a', '.aac', '.wav', '.mp4'}
OLD_ADAPTERS = {'xhs_abilities.js', 'xhs_storage.js', 'xhs_abil_cfg.js'}


def find_esbuild(explicit=None):
    candidate = explicit or os.environ.get('ESBUILD_BINARY_PATH') or shutil.which('esbuild')
    if candidate:
        path = Path(candidate)
        if path.is_file():
            return path.resolve()
        raise ValueError('找不到 esbuild：' + str(candidate))
    # 沿用 1205 配方已安装的二进制，不联网安装依赖。
    base = Path('D:/CodeWorkSpace/233-ads-20261129/p5-training-20261204/build-tools')
    path = next(base.rglob('esbuild.exe'), None) if base.is_dir() else None
    if path:
        return path
    raise ValueError('缺少 esbuild；请用 --esbuild 或 ESBUILD_BINARY_PATH 指定已有二进制')


def compile_js(data, esbuild, minify=False):
    if isinstance(data, str):
        data = data.encode('utf-8')
    command = [str(esbuild), '--target=' + TARGET, '--legal-comments=none',
               '--charset=utf8', '--log-level=error']
    if minify:
        command.append('--minify')
    result = subprocess.run(command, input=data, capture_output=True)
    if result.returncode:
        raise ValueError(result.stderr.decode('utf-8', 'replace').strip())
    return result.stdout.replace(b'\r\n', b'\n')


def git_head():
    result = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True)
    return result.stdout.strip() if result.returncode == 0 else None


def completion_text(part):
    return '第一章试玩结束，完整版（含全部章节）请在小红书搜索「' + TITLES[part] + '完整版」'


def js_tokens(text):
    """过滤注释、字符串和正则内容，保留模板插值中的代码，避免把素材文字误当执行代码。"""
    tokens = []
    i, length = 0, len(text)
    expression_starters = {'(', '[', '{', '=', ':', ',', ';', '!', '?', '&&', '||',
                           'return', 'case', 'throw', '=>', 'delete', 'typeof', 'void', 'in'}

    def quoted(start, quote):
        end = start + 1
        while end < length:
            if text[end] == '\\':
                end += 2
            elif text[end] == quote:
                return end + 1
            else:
                end += 1
        return end

    def code(stop_at_brace=False):
        nonlocal i
        depth = 0
        while i < length:
            c = text[i]
            if c.isspace():
                i += 1
            elif text.startswith('//', i):
                end = text.find('\n', i + 2)
                i = length if end < 0 else end + 1
            elif text.startswith('/*', i):
                end = text.find('*/', i + 2)
                i = length if end < 0 else end + 2
            elif c in "'\"":
                end = quoted(i, c)
                # 字符串作为单独 token，支持发现 window['eval'] 等静态计算属性。
                value = text[i + 1:end - 1]
                value = re.sub(r'\\u([0-9a-fA-F]{4})', lambda m: chr(int(m[1], 16)), value)
                value = re.sub(r'\\x([0-9a-fA-F]{2})', lambda m: chr(int(m[1], 16)), value)
                tokens.append(('string', value))
                i = end
            elif c == '`':
                i += 1
                while i < length:
                    if text[i] == '\\':
                        i += 2
                    elif text[i] == '`':
                        i += 1
                        break
                    elif text.startswith('${', i):
                        i += 2
                        code(True)
                    else:
                        i += 1
                tokens.append(('string', ''))
            elif c == '/' and (not tokens or tokens[-1][1] in expression_starters):
                # 正则里的斜杠和字符类不参与调用扫描；合法性仍交给 esbuild。
                i += 1
                in_class = False
                while i < length:
                    if text[i] == '\\':
                        i += 2
                        continue
                    if text[i] == '[':
                        in_class = True
                    elif text[i] == ']':
                        in_class = False
                    elif text[i] == '/' and not in_class:
                        i += 1
                        while i < length and text[i].isalpha():
                            i += 1
                        break
                    i += 1
                tokens.append(('regex', ''))
            elif c.isalpha() or c in '_$':
                end = i + 1
                while end < length and (text[end].isalnum() or text[end] in '_$'):
                    end += 1
                tokens.append(('id', text[i:end]))
                i = end
            else:
                if c == '}' and stop_at_brace and depth == 0:
                    i += 1
                    return
                if c == '{':
                    depth += 1
                elif c == '}':
                    depth -= 1
                op = text[i:i + 2]
                if op in ('&&', '||', '=>', '?.'):
                    tokens.append(('op', op))
                    i += 2
                else:
                    tokens.append(('op', c))
                    i += 1
    code()
    return tokens


def forbidden_js(text):
    tokens = js_tokens(text)
    code = ' '.join(value if kind != 'string' else '<string>' for kind, value in tokens)
    errors = []
    for label, pattern in [
        ('eval 调用', r'\beval\s*(?:\?\.)?\s*\('),
        ('Function 动态执行', r'\b(?:new\s+)?Function\s*\('),
        ('动态 import', r'\bimport\s*\('),
        ('Blob.arrayBuffer / arrayBuffer 调用', r'(?:\.|\?\.)\s*arrayBuffer\s*\('),
    ]:
        if re.search(pattern, code):
            errors.append(label)
    for index, (kind, value) in enumerate(tokens):
        if kind == 'string' and re.match(r'\s*(?:https?:|javascript:)', value, re.I):
            errors.append('脚本残留外部 URL／javascript URI')
        if kind == 'string' and value.lower() in {'iframe', 'object', 'embed'}:
            if index >= 2 and tokens[index - 2][1] == 'createElement':
                errors.append('脚本创建禁止的嵌入元素')
        if kind == 'string' and re.search(r'<\s*(?:iframe|script)\b|\bon[a-z]+\s*=', value, re.I):
            errors.append('脚本字符串含 iframe／script／行内事件标记')
        if kind == 'string' and value in {'eval', 'Function', 'arrayBuffer'}:
            if index and index + 1 < len(tokens) and tokens[index - 1][1] == '[' and tokens[index + 1][1] == ']':
                errors.append('禁止的计算属性：' + value)
    return sorted(set(errors))


def local_ref(ref, origin, names, errors, allow_data=False):
    ref = ref.strip()
    if not ref or ref.startswith('#'):
        return
    try:
        parsed = urlsplit(ref)
    except ValueError:
        errors.append(origin + '：无效引用 ' + ref[:160])
        return
    if parsed.scheme or parsed.netloc or ref.startswith(('/', '\\')):
        if allow_data and parsed.scheme == 'data':
            return
        errors.append(origin + '：外链或非包内引用 ' + ref[:160])
        return
    path = posixpath.normpath(posixpath.join(posixpath.dirname(origin), unquote(parsed.path)))
    if path == '..' or path.startswith('../') or path not in names:
        errors.append(origin + '：引用不存在 ' + ref[:160])


def audit_css(text, origin, names, errors):
    for match in re.finditer(r'url\(\s*([\'"]?)(.*?)\1\s*\)', text, re.I | re.S):
        local_ref(match[2], origin, names, errors, allow_data=True)
    for match in re.finditer(r'@import\s+([\'"])(.*?)\1', text, re.I):
        local_ref(match[2], origin, names, errors)


class PageAudit(HTMLParser):
    def __init__(self, origin, names, errors):
        super().__init__(convert_charrefs=True)
        self.origin, self.names, self.errors = origin, names, errors
        self.scripts = []
        self.in_script = False
        self.in_style = False

    def handle_starttag(self, tag, attributes):
        attrs = dict(attributes)
        if tag in {'iframe', 'object', 'embed'}:
            self.errors.append(self.origin + '：禁止 ' + tag)
        for name, value in attributes:
            if name.startswith('on'):
                self.errors.append(self.origin + '：行内事件 ' + name)
            if value and re.match(r'\s*javascript:', value, re.I):
                self.errors.append(self.origin + '：javascript URI')
        if tag == 'script':
            self.in_script = True
            src = attrs.get('src')
            if not src:
                self.errors.append(self.origin + '：内联脚本')
            else:
                local_ref(src, self.origin, self.names, self.errors)
                self.scripts.append(posixpath.normpath(urlsplit(src).path))
            if 'async' in attrs or attrs.get('type', '').lower() == 'module':
                self.errors.append(self.origin + '：脚本必须按顺序以 classic 方式执行')
        elif tag == 'style':
            self.in_style = True
        elif attrs.get('http-equiv', '').lower() == 'refresh':
            self.errors.append(self.origin + '：禁止跳转 refresh')
        for attr in ('src', 'href', 'poster', 'action', 'data', 'xlink:href'):
            if attrs.get(attr) and not (tag == 'script' and attr == 'src'):
                allow_data = tag in {'img', 'image'} or (tag == 'link' and attrs.get('rel') == 'icon')
                local_ref(attrs[attr], self.origin, self.names, self.errors, allow_data)
        if attrs.get('srcset'):
            for item in attrs['srcset'].split(','):
                local_ref(item.strip().split(' ')[0], self.origin, self.names, self.errors)
        if attrs.get('style'):
            audit_css(attrs['style'], self.origin, self.names, self.errors)

    def handle_endtag(self, tag):
        if tag == 'script':
            self.in_script = False
        elif tag == 'style':
            self.in_style = False

    def handle_data(self, data):
        if self.in_script and data.strip():
            self.errors.append(self.origin + '：script 中有内联正文')
        if self.in_style:
            audit_css(data, self.origin, self.names, self.errors)

    handle_startendtag = handle_starttag


def audit_title_song(files, scripts, errors):
    """标题曲须静态预载、base64 有效且采用 buffer 循环，避免有文件却仍播芯片曲。"""
    if 'mobile-assets.js' in files:
        title = 'assets/music/title_song.mp3'
        raw = files.get(title, b'')
        if not (raw.startswith(b'ID3') or len(raw) > 2 and raw[0] == 255 and raw[1] & 224 == 224):
            errors.append('标题曲缺少独立 MP3 或文件头无效')
        loader = files['mobile-assets.js'].decode('utf-8')
        if title not in loader or TITLE_FILE in files or any(SFX_SCRIPT.fullmatch(n) for n in scripts):
            errors.append('手机入口的标题曲或音效加载顺序不正确')
        for name in re.findall(r'"((?:assets/music/|data/sfx)[^"]+)"', loader):
            if name not in files:
                errors.append('手机音频清单缺文件：' + name)
        if 'mobile-assets.js' not in scripts or 'mobile-packs.js' not in scripts:
            errors.append('缺少手机资源索引入口')
        return dict(bytes=len(raw), sha256=hashlib.sha256(raw).hexdigest())
    if TITLE_FILE not in files:
        errors.append('缺少必需的官方标题曲：' + TITLE_FILE)
        return None
    if TITLE_FILE not in scripts:
        errors.append('标题曲未在入口静态预载：' + TITLE_FILE)
    text = files[TITLE_FILE].decode('utf-8', 'replace')
    match = re.search(r'''JOJO_AUDIO\.music\[(?:"title_song"|'title_song')\]\s*=\s*["']([A-Za-z0-9+/=]+)["']''', text)
    if not match:
        errors.append('标题曲不是预期的 base64 MP3 格式')
        return None
    try:
        raw = base64.b64decode(match[1], validate=True)
    except (ValueError, binascii.Error):
        errors.append('标题曲 base64 无效')
        return None
    if not (raw.startswith(b'ID3') or (len(raw) > 2 and raw[0] == 255 and raw[1] & 224 == 224)):
        errors.append('标题曲缺少 MP3 文件头')
    if len(raw) > MIB:
        errors.append('标题曲解码后超过 1 MiB')
    decoded = '\n'.join(data.decode('utf-8', 'replace') for name, data in files.items()
                        if name.endswith('.js') and not name.startswith(('data/music/', 'data/img_', 'data/sfx')))
    # esbuild 会去掉 JSON 键的引号；这里只读取扁平元数据，不执行包内代码。
    metadata = re.search(r'''(?:\btitle_song|["']title_song["'])\s*:\s*(\{[^{}]*\})''', decoded)
    if not metadata:
        errors.append('标题曲缺少 G.D.audio.music.title_song 元数据')
    else:
        text = metadata[1]
        values = {}
        for key in ('sec', 'samples', 'encDelay', 'loopStart', 'loopEnd'):
            value = re.search(r'''(?:\b|["'])''' + key + r'''["']?\s*:\s*(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)''', text)
            if value:
                values[key] = float(value[1])
        if (len(values) != 5 or not 0 < values.get('sec', 0) <= 120 or
                abs(values.get('samples', 0) - values.get('sec', 0) * 44100) > 1 or
                values.get('samples', 0) % 1 or values.get('encDelay', 0) <= 0 or
                values.get('loopStart') != 0 or values.get('loopEnd') != values.get('sec')):
            errors.append('标题曲时长／采样／循环点元数据不一致或超过 120 秒')
        if TITLE_FILE not in text or re.search(r'''\bstream["']?\s*:\s*true''', text):
            errors.append('标题曲路径不正确或启用了小红书不支持的流式播放')
    main = files.get('main.js', b'').decode('utf-8', 'replace')
    if re.search(r'!DEMO\s*&&\s*G\.D\.audio\.music\.title_song', main):
        errors.append('试玩标题仍被 DEMO 条件强制切回芯片曲')
    return dict(bytes=len(raw), sha256=hashlib.sha256(raw).hexdigest())


def audit_package(archive, part, variant, esbuild, *, reward_enabled=True):
    archive = Path(archive).resolve()
    errors, warnings = [], []
    record = dict(path=str(archive), part=part, variant=variant, source_head=None, audit_head=git_head(),
                  js_target=TARGET, errors=errors, warnings=warnings)
    if not archive.is_file():
        errors.append('ZIP 不存在')
        record['ok'] = False
        return record
    record.update(bytes=archive.stat().st_size, sha256=hashlib.sha256(archive.read_bytes()).hexdigest())
    # 当前审计 checkout 的 HEAD 不能冒充产物源码 HEAD，只有匹配本 ZIP 哈希的构建记录可提供来源。
    try:
        proof = json.loads(archive.with_suffix('.build.json').read_text('utf-8'))
        if proof.get('sha256') == record['sha256'] and proof.get('bytes') == record['bytes']:
            record['source_head'] = proof.get('source_head')
    except (OSError, ValueError):
        pass
    if record['bytes'] > ZIP_BUDGET:
        errors.append('ZIP 超过 9.5 MiB 构建预算')
    try:
        with zipfile.ZipFile(archive) as package:
            infos = package.infolist()
            names = [i.filename for i in infos]
            entries = sum(not info.is_dir() for info in infos)
            record.update(entries=entries, unpacked_bytes=sum(i.file_size for i in infos),
                          max_file_bytes=max((i.file_size for i in infos), default=0))
            if entries > 200:
                errors.append('文件条目 %d 个，超过平台硬限 200' % entries)
            elif entries > ENTRY_BUDGET:
                errors.append('文件条目 %d 个，超过构建预算 180' % entries)
            if len(names) != len(set(names)):
                errors.append('ZIP 存在重名条目')
            if record['unpacked_bytes'] > 30 * MIB:
                errors.append('解压总量超过 30 MiB')
            for info in infos:
                name = info.filename
                path = PurePosixPath(name)
                if name.startswith('/') or '\\' in name or ':' in name or '..' in path.parts:
                    errors.append('不安全 ZIP 路径：' + name)
                if info.file_size > 10 * MIB:
                    errors.append('单文件超过 10 MiB：' + name)
                if name.startswith('bundles/') and name.endswith('.js') and info.file_size > 6 * MIB:
                    errors.append('bundle 超过 6 MiB：' + name)
                if (info.external_attr >> 16) & 0o170000 == 0o120000:
                    errors.append('禁止符号链接：' + name)
                if not info.is_dir() and path.suffix.lower() not in ALLOWED:
                    errors.append('不允许的文件类型：' + name)
            if sorted(n for n in names if PurePosixPath(n).name.lower() == 'index.html') != ['index.html']:
                errors.append('必须只有根目录的 index.html 入口')
            if package.testzip() is not None:
                errors.append('ZIP CRC 校验失败')
            # 超额包不读入所有资源，避免不受信任 ZIP 使审计耗尽内存。
            if record['unpacked_bytes'] > 30 * MIB or record['max_file_bytes'] > 10 * MIB:
                record['ok'] = False
                return record
            files = {i.filename: package.read(i) for i in infos if not i.is_dir()}
    except (OSError, RuntimeError, zipfile.BadZipFile) as error:
        errors.append('无法读取 ZIP：' + str(error))
        record['ok'] = False
        return record
    for name in files:
        if PurePosixPath(name).name in OLD_ADAPTERS:
            errors.append('残留旧平台适配：' + name)
        if name.startswith('assets/audio/user/'):
            errors.append('包含未截取的用户音频目录：' + name)
    scripts = []
    js_files = {}
    for name, data in files.items():
        if not name.endswith(('.html', '.js', '.css', '.svg')):
            continue
        try:
            text = data.decode('utf-8-sig')
        except UnicodeDecodeError:
            errors.append('文本不是 UTF-8：' + name)
            continue
        if name.endswith(('.html', '.svg')):
            parser = PageAudit(name, files, errors)
            parser.feed(text)
            if name == 'index.html':
                scripts = parser.scripts
        elif name.endswith('.css'):
            audit_css(text, name, files, errors)
        else:
            js_files[name] = data
            if name.startswith('bundles/') and re.search(r'</script', text, re.I):
                errors.append('bundle 包含 script 结束标记：' + name)
            errors.extend(name + '：' + issue for issue in forbidden_js(text))
    record['js_files'] = len(js_files)
    def check_js(item):
        name, data = item
        try:
            compile_js(data, esbuild)
            return None
        except (ValueError, OSError) as error:
            return name + '：esbuild Chrome 61 校验失败：' + str(error)
    with ThreadPoolExecutor(max_workers=4) as workers:
        errors.extend(issue for issue in workers.map(check_js, sorted(js_files.items())) if issue)
    if scripts[:3] != ['polyfill.js', 'xhs_variant.js', 'xhs_platform.js']:
        errors.append('入口前三个脚本顺序应为 polyfill.js → xhs_variant.js → xhs_platform.js')
    record['title_song'] = audit_title_song(files, scripts, errors)
    expected = "window.XHS_VARIANT='%s';window.XHS_REWARD=%s;" % (variant, json.dumps(reward_enabled))
    if files.get('xhs_variant.js', b'').decode('utf-8', 'replace').strip() != expected:
        errors.append('XHS_VARIANT / XHS_REWARD 配置不正确')
    if 'xhs_share_art.js' not in files or 'xhs_share_art.js' not in scripts:
        errors.append('缺少包内新分享适配或入口引用')
    helper = 'xhs_first_chapter_end.js'
    decoded = '\n'.join(data.decode('utf-8') for name, data in js_files.items())
    if variant == 'demo':
        if helper not in files or helper not in scripts or completion_text(part) not in files.get(helper, b'').decode('utf-8', 'replace'):
            errors.append('试玩包缺少第一章结束后的完整版搜索提示')
    elif helper in files or helper in scripts or completion_text(part) in decoded:
        errors.append('完整版残留试玩结束脚本或提示')
    prefix = 'jojo-%s-%s-' % (part, 'first' if variant == 'demo' else 'full')
    core = files.get('engine/core.js', b'').decode('utf-8', 'replace')
    # 构建时固定前缀，不能仅凭分享配置出现一次正确字符串就判定游戏存档隔离。
    if not re.search(r'\b(?:PFX|PREFIX)\s*=\s*([\'"])' + re.escape(prefix) + r'\1', core):
        errors.append('engine/core.js 未固定存档前缀 ' + prefix)
    if not ('G.releaseLandscapeChecked' in core or 'force-landscape-v1' in core):
        errors.append('缺少 force_landscape 横屏门禁标记')
    record['storage_prefix'] = prefix
    record['ok'] = not errors
    return record


def print_summary(record):
    print('%s %s | ZIP %.3f MiB | 解压 %.3f MiB | %s 条目 | HEAD %s' % (
        'PASS' if record['ok'] else 'FAIL', record['path'], record.get('bytes', 0) / MIB,
        record.get('unpacked_bytes', 0) / MIB, record.get('entries', 0), record['source_head']), flush=True)
    print('sha256 ' + record.get('sha256', '未知'), flush=True)
    for kind in ('warnings', 'errors'):
        for issue in record[kind]:
            print(('WARN ' if kind == 'warnings' else 'ERROR ') + issue, flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archives', type=Path, nargs='+')
    parser.add_argument('--part', choices=TITLES)
    parser.add_argument('--variant', choices=['demo', 'full'])
    parser.add_argument('--esbuild', type=Path)
    parser.add_argument('--json', type=Path, help='多包时写数组；默认在每个 ZIP 旁写 .audit.json')
    args = parser.parse_args()
    try:
        esbuild = find_esbuild(args.esbuild)
        records = []
        for archive in args.archives:
            match = re.fullmatch(r'(p[3456])-xhs-(demo|full)', archive.stem)
            part = args.part or (match[1] if match else None)
            variant = args.variant or (match[2] if match else None)
            if not part or not variant:
                raise ValueError('无法从包名识别部别／变体，请指定 --part 和 --variant')
            record = audit_package(archive, part, variant, esbuild)
            print_summary(record)
            records.append(record)
            if not args.json:
                archive.with_suffix('.audit.json').write_text(json.dumps(record, ensure_ascii=False, indent=2), 'utf-8')
        if args.json:
            args.json.parent.mkdir(parents=True, exist_ok=True)
            args.json.write_text(json.dumps(records, ensure_ascii=False, indent=2), 'utf-8')
        return 0 if all(record['ok'] for record in records) else 1
    except (ValueError, OSError) as error:
        parser.exit(1, '审计失败：%s\n' % error)


if __name__ == '__main__':
    sys.exit(main())
