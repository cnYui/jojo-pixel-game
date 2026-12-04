"""从已编译的第五部 H5 基础包派生平台包。"""

import argparse
import hashlib
import os
import re
import subprocess
import sys
import zipfile
from pathlib import Path
from types import SimpleNamespace

HERE = Path(__file__).resolve().parent
BASE = HERE / 'build' / 'dist-audio'
UPLOAD = HERE / 'upload'
PORTRAIT_INDEX = 'engine/p5-portrait-index.js'
PRECEDENT = Path(os.environ.get('JOJO_PLATFORM_PRECEDENT', r'D:\CodeWorkSpace\rusty-lake-promo\233-listing'))
ARK = HERE
# 爱奇艺产物只依赖本仓库的转向脚本；其他平台仍可显式指定旧工具目录。
arklib = SimpleNamespace(
    ESBUILD=Path(os.environ.get('ESBUILD_BINARY', str(PRECEDENT / '_ark/bin/esbuild.exe'))),
    SDK_IQ='https://static-d.iqiyi.com/webplatform/jssdk/iqiyi.js',
    strip_css_comments=lambda s: re.sub(r'/\*.*?\*/', '', s, flags=re.S),
)
def decode_u(text):
    return re.sub(r'\\u([0-9a-fA-F]{4})', lambda m: chr(int(m[1], 16)), text)

def esc(text):
    return ''.join('\\u%04x' % ord(c) for c in text)

def replace_words(text):
    for old, new in [('继续游戏', '继续'), ('新游戏', '从头开始'), ('开始游戏', '开始'), ('打开游戏', '打开'), ('解谜游戏', '解谜')]:
        text = text.replace(old, new)
        text = re.sub(re.escape(esc(old)), lambda _: new, text, flags=re.I)
    return text, None

iq_from_ark = SimpleNamespace(decode_u=decode_u, esc=esc, replace_words=replace_words)

TITLE = '黄金之风像素剧场'
FULL_TITLE = TITLE + '（粉丝自制）'
POLYFILL = '<script src="polyfill.js"></script>'
AUDIO_TAG = '<script src="engine/audio_xhs.js"></script>'
XHS_CFG = """window.__XHS_ABIL = {
  id: 'jojo5', name: '黄金之风像素剧场', title: '黄金之风像素剧场',
  keyRe: '^jojo-', ignoreRe: '^jojo-(touch-tip|probe)$',
  canvas: '#screen', host: '#rot',
  pos: { x: 'center', y: 'bottom', dx: 0, dy: 8 },
  text: '像素风 JoJo 第五部《黄金之风》同人剧情作品，在小红书小工具里就能玩。'
};
"""
ARK_CSS = """
  .tc-btn::after {
    top: -9px; left: -9px; right: -9px; bottom: -9px;
  }
  .tc-sys::after {
    top: -10px; left: -10px; right: -10px; bottom: -10px;
  }
"""
KANA = r'[\u3040-\u30ff\u31f0-\u31ff\uff66-\uff9f]'


def replace_one(source, old, new):
    assert source.count(old) == 1, old
    return source.replace(old, new)


def transform_js(path, *, whitespace_only=False):
    option = '--minify-whitespace' if whitespace_only else '--minify'
    return subprocess.run(
        [str(arklib.ESBUILD), '--loader=js', '--target=es2017', '--charset=utf8',
         '--legal-comments=none', option, '--log-level=warning'],
        input=path.read_bytes(), stdout=subprocess.PIPE, check=True,
    ).stdout


def strip_html_comments(html):
    html = re.sub(r'<!--.*?-->', '', html, flags=re.S)
    return re.sub(
        r'(<style[^>]*>)(.*?)(</style>)',
        lambda m: m[1] + arklib.strip_css_comments(m[2]) + m[3], html, flags=re.S,
    )


def rename_iq(text):
    pairs = [('小游戏', '互动作品'), ('像素游戏', '像素剧场'), ('同人游戏', '同人作品'), ('游戏', '作品')]
    text, _ = iq_from_ark.replace_words(text)
    for old, new in pairs:
        text = text.replace(old, new)
        text = re.sub(re.escape(iq_from_ark.esc(old)), lambda _: new, text, flags=re.I)
    return text.replace('GAME_DATA 没加载', '数据没加载')


def alias_iq_sound_effects(text):
    # 沿用爱奇艺第三部的文字兼容方案。代码和两份图片索引共用别名，像素内的拟声词保持原样。
    text = re.sub(r'"' + KANA + r'":\[\d+,\d+,\d+\],?', '', text)

    def alias(match):
        body = match[1]
        prefix = next((p for p in ('ui/sfx/', 'ui/menace/') if body.startswith(p)), '')
        word = body[len(prefix):]
        assert re.fullmatch(r'[\u3040-\u30ff\u31f0-\u31ff\uff66-\uff9f!！…]+', word), body
        return '"' + prefix + 'jp' + hashlib.md5(word.encode()).hexdigest()[:6] + '"'

    text = re.sub(r'"([^"\\\n]*' + KANA + r'[^"\\\n]*)"', alias, text)
    assert not re.search(KANA, iq_from_ark.decode_u(text))
    return text


def check_iq_files(files):
    """打包和成品复核共用门禁，防止 HTML 或 Unicode 转义绕过文本检查。"""
    links = []
    for name, value in files.items():
        text = decode_u(value.decode('utf-8'))
        assert '游戏' not in text and not re.search(KANA, text), name
        readable = re.sub(r'["\'][A-Za-z0-9+/=]{200,}["\']', '""', text)
        readable = re.sub(r'data:image/[^,]+,[A-Za-z0-9+/=]+', '', readable)
        assert not re.search(r'MetaH5Ad|口袋方舟|233(?:\s*乐园|xyx)|["\']233["\']|日元|美元|里拉|现金|欧元|人民币', readable), name
        links.extend(re.findall(r'https?://[^\s"\'<>`]+', readable))
    assert links == [arklib.SDK_IQ], links


def build(platform, base, upload, revision):
    files = {p.relative_to(base).as_posix(): p.read_bytes() for p in base.rglob('*') if p.is_file()}
    html = files['index.html'].decode('utf-8')
    if PORTRAIT_INDEX in files and platform != 'xhs':
        # 小红书的基础包要求静态登记脚本。其他包保留资源，按出场加载。
        html = re.sub(r'(?m)^<script src="data/img_portrait_[a-z0-9_]+\.js"></script>\n', '', html)
    title = TITLE if platform == 'xhs' else FULL_TITLE
    html, n = re.subn(r'<title>[^<]*</title>', f'<title>{title}</title>', html)
    assert n == 1
    if platform == 'xhs':
        files['xhs_abil_cfg.js'] = XHS_CFG.encode()
        files['xhs_abilities.js'] = transform_js(PRECEDENT / '_xhs' / 'xhs_abilities.js')
        html = replace_one(html, POLYFILL, POLYFILL + '\n<script src="xhs_abil_cfg.js"></script>\n<script src="xhs_abilities.js"></script>')
    else:
        html = replace_one(html, AUDIO_TAG, '')
        del files['engine/audio_xhs.js']
        audio = files['engine/audio.js'].decode()
        files['engine/audio.js'] = replace_one(
            audio, 'comp.connect(window.XHS_AUDIO ? window.XHS_AUDIO.out(ctx) : ctx.destination);',
            'comp.connect(ctx.destination);',
        ).encode()
    if platform == '233':
        core = files['engine/core.js'].decode()
        files['engine/core.js'] = replace_one(
            core, 'const rotParam = new URLSearchParams(location.search).get("rot");\n  G.canRot = rotParam === "1" ? true : rotParam === "0" ? false : G.touchDev;',
            'G.canRot = false;',
        ).encode()
        html = replace_one(html, '</style>', ARK_CSS + '</style>')
        html = strip_html_comments(html)
    if platform == 'iqiyi':
        html = strip_html_comments(html)
        html = replace_one(html, POLYFILL, f'<script async src="{arklib.SDK_IQ}"></script>\n<script src="iq_orient.js"></script>\n' + POLYFILL)
        files['iq_orient.js'] = transform_js(ARK / 'iq_orient.js')
        html = rename_iq(html)
        for name, value in list(files.items()):
            if not name.endswith('.js') or name.startswith('data/') or name == 'iq_orient.js':
                continue
            value = transform_js(base / name, whitespace_only=True) if name != 'engine/audio.js' else value
            files[name] = rename_iq(value.decode()).encode()
        for name, value in files.items():
            if not name.endswith('.js'):
                continue
            files[name] = alias_iq_sound_effects(value.decode()).encode()
            decoded = iq_from_ark.decode_u(files[name].decode())
            assert '游戏' not in decoded, name
            assert not re.search(r'(?i)["\'][^"\'\n]*(?:game[^"\'\n]*[一-鿿]|[一-鿿][^"\'\n]*game)[^"\'\n]*["\']', decoded), name
            # 媒体的 Base64 和数字坐标不算平台名称，检查文本与标识符。
            readable = re.sub(r'["\'][A-Za-z0-9+/=]{200,}["\']', '""', decoded)
            readable = re.sub(r'data:image/[^,]+,[A-Za-z0-9+/=]+', '', readable)
            assert not re.search(r'MetaH5Ad|口袋方舟|233(?:\s*乐园|xyx)|["\']233["\']|日元|美元|里拉|现金|欧元|人民币', readable), name
    assert not re.search(r'<script(?![^>]*\bsrc=)[^>]*>', html)
    external = []
    for ref in re.findall(r'<script[^>]*src="([^"]+)"', html):
        if ref.startswith('https://'):
            external.append(ref)
        else:
            assert ref in files, ref
    assert external == ([arklib.SDK_IQ] if platform == 'iqiyi' else [])
    files['index.html'] = html.encode()
    if platform == 'iqiyi':
        check_iq_files(files)

    archive = upload / f'jojo5-{platform}-{revision}.zip'
    assert all(Path(name).suffix in {'.html', '.js'} for name in files)
    with zipfile.ZipFile(archive, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as output:
        for name, value in sorted(files.items()):
            entry = zipfile.ZipInfo(name, date_time=(2026, 11, 26, 0, 0, 0))
            output.writestr(entry, value, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
    with zipfile.ZipFile(archive) as output:
        assert output.testzip() is None and 'index.html' in output.namelist()
    maximum = 20_000_000 if platform == 'iqiyi' else 10_000_000
    assert archive.stat().st_size < maximum and len(files) <= 200
    print(f'{archive.name}\t{len(files)}\t{archive.stat().st_size}\t{hashlib.sha256(archive.read_bytes()).hexdigest()}', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--base', type=Path, default=BASE)
    parser.add_argument('--upload', type=Path, default=UPLOAD)
    parser.add_argument('--revision', default='221be25')
    parser.add_argument('--platform', choices=('xhs', '233', 'iqiyi'), action='append')
    args = parser.parse_args()
    assert re.fullmatch(r'[a-zA-Z0-9-]+', args.revision)
    args.upload.mkdir(parents=True, exist_ok=True)
    for platform in args.platform or ('xhs', '233', 'iqiyi'):
        build(platform, args.base, args.upload, args.revision)
