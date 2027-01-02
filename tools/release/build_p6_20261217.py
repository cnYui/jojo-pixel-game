"""Build JoJo Part 6 (Stone Ocean) packages for Xiaohongshu (XHS), 233 Leyuan, and iQIYI."""
import argparse
import base64
import copy
import hashlib
import io
import json
import os
import pathlib
import re
import subprocess
import sys
import tempfile
import zipfile
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[2]
P6_SRC = ROOT / '第六部' / '游戏'
P5_SHARED = ROOT / '第五部' / '游戏'
OUT = ROOT / '发布/release-20261218/p6'
WORK = OUT / '.work'

sys.path.insert(0, str(ROOT / 'tools/release'))
import force_landscape
import audit_xhs_1208
import build_xhs_1208
import iqiyi_sanitize
import release_common
from platform_release import shared_engine_target

ESBUILD = release_common.find_esbuild()

XHS_PLATFORM_DIR = ROOT / 'tools' / 'xhs'
ARK_P6_APP_KEY = '22cb08019dca48be913e1c76ffd5125a'
ARK_P6_DEV_ID = '111937451'
XHS_FIRST_CHAPTER_END_TPL = """(function() {
  "use strict";
  var notice;
  var timeout;
  function dismiss() {
    clearTimeout(timeout);
    if (notice && notice.parentNode) notice.parentNode.removeChild(notice);
    notice = null;
  }
  function show() {
    if (notice) return;
    var config = window.__XHS_ABIL || {};
    var host = (config.host && document.querySelector(config.host)) || document.getElementById("rot") || document.body;
    var panel = document.createElement("aside");
    panel.id = "xhs-first-chapter-end";
    panel.style.cssText = "position:" + (host === document.body ? "fixed" : "absolute") + ";z-index:2147483615;left:50%;top:12px;transform:translateX(-50%);width:calc(100% - 24px);max-width:calc(100% - 24px);box-sizing:border-box;display:flex;align-items:center;padding:8px 10px 8px 14px;border:1px solid rgba(223,202,165,0.5);border-radius:12px;color:#e9f8ff;background:rgba(11,32,42,0.97);font:14px/1.5 sans-serif;box-shadow:0 4px 18px rgba(0,0,0,0.35)";
    var message = document.createElement("span");
    message.setAttribute("role", "status");
    var text = __COMPLETION_TEXT__;
    message.textContent = text;
    var close = document.createElement("button");
    close.type = "button";
    close.textContent = "知道了";
    close.style.cssText = "min-height:44px;flex-shrink:0;margin-left:12px;padding:0 12px;border:1px solid rgba(88,184,216,0.55);border-radius:8px;color:#e9f8ff;background:#153848;font:inherit";
    close.addEventListener("click", dismiss);
    ["pointerdown", "pointerup", "touchstart", "touchend", "click"].forEach(function(type) {
      panel.addEventListener(type, function(event) { event.stopPropagation(); });
    });
    panel.appendChild(message);
    panel.appendChild(close);
    host.appendChild(panel);
    notice = panel;
    timeout = setTimeout(dismiss, 12000);
  }
  window.__XHS_FIRST_CHAPTER_END = { show: show };
})();
"""

TPL_XHS = ROOT / '发布/release-20261218/builds/xhs/p5/full/1.0.8/jojo-p5-xhs-full-1.0.8.zip'
TPL_233 = ROOT / '发布/release-20261218/builds/233/p5/standard/1.0.12/jojo-p5-233-standard-1.0.12.zip'
TPL_IQIYI = ROOT / '发布/release-20261218/builds/iqiyi/p5/standard/v1.8.0/jojo-p5-iqiyi-standard-v1.8.0.zip'

DATA_URI_RE = re.compile(r'data:image/png;base64,([A-Za-z0-9+/=]+)')

P6_VFS_SHIM = r'''"use strict";
(function(){
  if(window.__P6_VFS_INSTALLED)return;window.__P6_VFS_INSTALLED=true;
  var map=window.__P6_VFS=window.__P6_VFS||{};
  function norm(u){
    if(typeof u!=="string")return u;
    var s=u.split("?")[0].split("#")[0].replace(/^\.\//,"");
    var m=s.match(/((?:assets\/(?:p6|runtime-p6)|data\/(?:music|themes))\/.+)$/);
    return m?m[1]:s;
  }
  function resolve(u){
    var k=norm(u);
    return(k&&Object.prototype.hasOwnProperty.call(map,k))?map[k]:u;
  }
  var desc=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,"src");
  if(desc&&desc.set&&desc.get){
    Object.defineProperty(HTMLImageElement.prototype,"src",{
      configurable:true,enumerable:desc.enumerable,
      get:function(){return desc.get.call(this);},
      set:function(v){desc.set.call(this,resolve(v));}
    });
  }
  var origSetAttr=Element.prototype.setAttribute;
  Element.prototype.setAttribute=function(name,val){
    if(this instanceof HTMLImageElement&&String(name).toLowerCase()==="src")val=resolve(val);
    return origSetAttr.call(this,name,val);
  };
  window.__P6_RESOLVE=resolve;
})();
'''


def esbuild_minify(text: str, name: str = 'input.js', minify: bool = True) -> str:
    return release_common.compile_js(text, ESBUILD, minify=minify, format_iife=minify, sourcefile=name)


def compress_png_bytes(raw: bytes, *, lossy: bool, quality: int = 74) -> tuple[bytes, str]:
    try:
        return release_common.compress_png_bytes(raw, lossy=lossy, quality=quality)
    except Exception:
        return raw, 'png'


def convert_js_data_uris(text: str, lossy_if_large: bool = True, quality: int = 74) -> str:
    def repl(m):
        raw = base64.b64decode(m.group(1))
        try:
            im = Image.open(io.BytesIO(raw))
            lossy = lossy_if_large and max(im.size) >= 240
        except Exception:
            lossy = False
        out_b, ext = compress_png_bytes(raw, lossy=lossy, quality=quality)
        if ext == 'webp':
            return 'data:image/webp;base64,' + base64.b64encode(out_b).decode('ascii')
        return m.group(0)
    return DATA_URI_RE.sub(repl, text)


def reencode_music_js(src_path: pathlib.Path, track_key: str, kbps: int, max_sec: float = 0.0) -> str:
    txt = src_path.read_text('utf-8')
    m = re.search(r'([A-Za-z0-9+/=]{100,})', txt)
    raw = base64.b64decode(m.group(1))
    with tempfile.NamedTemporaryFile(suffix='.mp3', delete=False) as tf:
        tf.write(raw)
        in_p = tf.name
    out_p = in_p + '.out.mp3'
    try:
        cmd = ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', in_p]
        if max_sec > 0:
            fade_st = max(0.5, max_sec - 3.0)
            cmd += ['-t', f'{max_sec}', '-af', f'afade=t=out:st={fade_st}:d=3']
        # 立体声要显式取平均再转单声道，直接 -ac 1 会整体大 2.5 dB、把峰值削平
        stereo = '2' in subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'stream=channels', '-of', 'csv=p=0', in_p], text=True)
        mono = 'pan=mono|c0=0.5*c0+0.5*c1' if stereo else 'aformat=channel_layouts=mono'
        if '-af' in cmd:
            cmd[cmd.index('-af') + 1] = mono + ',' + cmd[cmd.index('-af') + 1]
        else:
            cmd += ['-af', mono]
        cmd += ['-ar', '32000', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', '-map_metadata', '-1', out_p]
        subprocess.run(cmd, check=True)
        b64 = base64.b64encode(pathlib.Path(out_p).read_bytes()).decode('ascii')
        return f'window.JOJO_AUDIO=window.JOJO_AUDIO||{{music:{{}},sfx:{{}}}};JOJO_AUDIO.music["{track_key}"]="{b64}";\n'
    finally:
        if os.path.exists(in_p):
            os.unlink(in_p)
        if os.path.exists(out_p):
            os.unlink(out_p)


def build_xhs_title_song(cache_dir: pathlib.Path) -> dict:
    meta_path = cache_dir / 'title_song_meta.json'
    song_path = cache_dir / 'data/music/title_song.js'
    if meta_path.is_file() and song_path.is_file():
        return json.loads(meta_path.read_text('utf-8'))
    txt = (P6_SRC / 'data/music/title_p6.js').read_text('utf-8')
    m = re.search(r'([A-Za-z0-9+/=]{100,})', txt)
    raw = base64.b64decode(m.group(1))
    with tempfile.NamedTemporaryFile(suffix='.mp3', delete=False) as tf:
        tf.write(raw)
        in_p = tf.name
    out_p = in_p + '.title_song.mp3'
    try:
        probe = json.loads(subprocess.check_output([
            'ffprobe', '-v', 'error', '-show_entries', 'stream=channels:format=duration', '-of', 'json', in_p
        ]))
        duration = min(110.0, float(probe['format']['duration']))
        channels = int(probe['streams'][0]['channels'])
        mono = 'pan=mono|c0=0.5*c0+0.5*c1' if channels == 2 else 'aformat=channel_layouts=mono'
        subprocess.run([
            'ffmpeg', '-y', '-v', 'error', '-i', in_p, '-map', '0:a:0', '-vn', '-t', str(duration),
            '-af', f'{mono},afade=t=out:st={duration - 2.0}:d=2',
            '-ar', '44100', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '40k',
            '-map_metadata', '-1', '-id3v2_version', '0', '-write_id3v1', '0', '-write_xing', '1', out_p,
        ], check=True)
        encoded = pathlib.Path(out_p).read_bytes()
        assert len(encoded) <= 1024 * 1024, f'title_song MP3 > 1 MiB: {len(encoded)}'
        pcm = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', out_p, '-f', 's16le', '-ac', '1', '-ar', '44100', '-'])
        samples = len(pcm) // 2
        sec = round(samples / 44100, 9)
        metadata = {
            'file': 'data/music/title_song.js',
            'sec': sec,
            'samples': samples,
            'encDelay': 1105,
            'loopStart': 0,
            'loopEnd': sec,
        }
        song_path.parent.mkdir(parents=True, exist_ok=True)
        song_path.write_text(
            'window.JOJO_AUDIO=window.JOJO_AUDIO||{music:{},sfx:{}};JOJO_AUDIO.music["title_song"]="'
            + base64.b64encode(encoded).decode('ascii') + '";\n',
            encoding='ascii',
        )
        meta_path.write_text(json.dumps(metadata, indent=2), encoding='utf-8')
        print(f'Encoded XHS title_song.js: {sec:.3f}s, {samples} samples, {len(encoded)} B', flush=True)
        return metadata
    finally:
        for p in (in_p, out_p):
            if os.path.exists(p):
                os.unlink(p)


# 第六部剧情会用到的共享配乐；ominous 以前既没登记也没进包，8 处剧情放不出来
P6_MUSIC = ('sad', 'tension', 'daily', 'battle', 'victory', 'ominous')
P6_MUSIC_KBPS = 48


def encode_shared_music(cache_dir: pathlib.Path) -> dict:
    """每次都从当前源码重压：图片缓存会跨版本复用，配乐跟着复用就会把旧曲带进新包。"""
    out = {}
    for name in P6_MUSIC:
        rel = f'_shared_p5/data/music/{name}.js'
        print(f'Encoding {rel} ({P6_MUSIC_KBPS}k) ...', flush=True)
        (cache_dir / rel).parent.mkdir(parents=True, exist_ok=True)
        (cache_dir / rel).write_text(reencode_music_js(P5_SHARED / f'data/music/{name}.js', name, P6_MUSIC_KBPS), encoding='utf-8')
        out[rel] = rel
    return out


def ensure_p6_music_cache(cache_dir: pathlib.Path, manifest: dict) -> dict:
    manifest['music_files'].update(encode_shared_music(cache_dir))
    title_rel = 'data/music/title_p6.js'
    out_t6 = cache_dir / title_rel
    if not out_t6.is_file() or 'JOJO_AUDIO.music["title"]=' not in out_t6.read_text('utf-8', errors='ignore')[:160]:
        print(f'Re-encoding {title_rel} with track_key="title" (48k 115s)...', flush=True)
        out_t6.parent.mkdir(parents=True, exist_ok=True)
        out_t6.write_text(reencode_music_js(P6_SRC / title_rel, 'title', 48, max_sec=115.0), encoding='utf-8')
    manifest['music_files'].pop('_shared_p5/data/music/title.js', None)
    manifest['music_files'][title_rel] = title_rel
    manifest['title_song_meta'] = build_xhs_title_song(cache_dir)
    (cache_dir / 'manifest.json').write_text(json.dumps(manifest, indent=2), encoding='utf-8')
    return manifest


def build_common_cache():
    cache_dir = WORK / 'cache'
    cache_dir.mkdir(parents=True, exist_ok=True)
    vfs_chunks_dir = cache_dir / 'chunks'
    if vfs_chunks_dir.exists() and list(vfs_chunks_dir.glob('p6-art-*.js')) and (cache_dir / 'manifest.json').exists():
        manifest = json.loads((cache_dir / 'manifest.json').read_text('utf-8'))
        manifest = ensure_p6_music_cache(cache_dir, manifest)
        print(f'Using cached P6 artifacts ({len(manifest["chunk_files"])} art chunks)', flush=True)
        return cache_dir, manifest

    vfs_chunks_dir.mkdir(parents=True, exist_ok=True)
    # 1. Pack Part 6 runtime PNGs -> WebP virtual chunks
    asset_dirs = [
        ('assets/p6', True),
        ('assets/runtime-p6/pixel-cutins', False),
        ('assets/runtime-p6/portraits', False),
        ('assets/runtime-p6/characters', False),
    ]
    vfs_entries = []
    for sub, lossy in asset_dirs:
        base = P6_SRC / sub
        for f in sorted(base.rglob('*.png')):
            rel = f.relative_to(P6_SRC).as_posix()
            raw = f.read_bytes()
            out_b, ext = compress_png_bytes(raw, lossy=lossy, quality=74)
            uri = f'data:image/{ext};base64,' + base64.b64encode(out_b).decode('ascii')
            vfs_entries.append((rel, uri))

    chunk_files = []
    cur_batch = {}
    cur_bytes = 0
    MAX_CHUNK = 175 * 1024
    idx = 1
    for rel, uri in vfs_entries:
        est = len(rel) + len(uri) + 8
        if cur_batch and cur_bytes + est > MAX_CHUNK:
            cname = f'chunks/p6-art-{idx:03d}.js'
            (cache_dir / cname).write_text(
                'Object.assign(window.__P6_VFS=window.__P6_VFS||{},' + json.dumps(cur_batch, ensure_ascii=False) + ');\n',
                encoding='utf-8'
            )
            chunk_files.append(cname)
            idx += 1
            cur_batch = {}
            cur_bytes = 0
        cur_batch[rel] = uri
        cur_bytes += est
    if cur_batch:
        cname = f'chunks/p6-art-{idx:03d}.js'
        (cache_dir / cname).write_text(
            'Object.assign(window.__P6_VFS=window.__P6_VFS||{},' + json.dumps(cur_batch, ensure_ascii=False) + ');\n',
            encoding='utf-8'
        )
        chunk_files.append(cname)
    print(f'Packed {len(vfs_entries)} PNGs -> {len(chunk_files)} chunks', flush=True)

    # 2. Music tracks (skip unused P5 title.js; Part 6 uses title_p6.js / title_song.js)
    music_files = encode_shared_music(cache_dir)

    title_rel = 'data/music/title_p6.js'
    print(f'Encoding {title_rel} (48k 115s, track_key="title")...', flush=True)
    code_t6 = reencode_music_js(P6_SRC / title_rel, 'title', 48, max_sec=115.0)
    out_t6 = cache_dir / title_rel
    out_t6.parent.mkdir(parents=True, exist_ok=True)
    out_t6.write_text(code_t6, encoding='utf-8')
    music_files[title_rel] = title_rel

    cont_rel = 'data/themes/continued.js'
    print(f'Encoding {cont_rel} (24k)...', flush=True)
    code_cont = reencode_music_js(P6_SRC / cont_rel, 'theme_continued', 24)
    out_cont = cache_dir / cont_rel
    out_cont.parent.mkdir(parents=True, exist_ok=True)
    out_cont.write_text(code_cont, encoding='utf-8')
    music_files[cont_rel] = cont_rel

    # 3. SFX (reuse compressed 190-SFX from p5-xhs-full.zip)
    zx_p5 = zipfile.ZipFile(TPL_XHS)
    sfx_dir = cache_dir / '_shared_p5/data'
    sfx_dir.mkdir(parents=True, exist_ok=True)
    (sfx_dir / 'sfx.js').write_bytes(zx_p5.read('data/sfx.js'))
    (sfx_dir / 'sfx_1.js').write_bytes(zx_p5.read('data/sfx_1.js'))

    # 4. Share art image (from assets/p6/stages/ch01.png or generated fallback)
    src_art = P6_SRC / 'assets/p6/stages/ch01.png'
    im = Image.open(src_art).convert('RGB')
    share_jpg = io.BytesIO()
    im.save(share_jpg, 'JPEG', quality=86)
    (cache_dir / 'share_stone.jpg').write_bytes(share_jpg.getvalue())

    manifest = {
        'chunk_files': chunk_files,
        'music_files': music_files,
        'sfx_files': ['_shared_p5/data/sfx.js', '_shared_p5/data/sfx_1.js'],
        'title_song_meta': build_xhs_title_song(cache_dir),
    }
    (cache_dir / 'manifest.json').write_text(json.dumps(manifest, indent=2), encoding='utf-8')
    return cache_dir, manifest


def compile_p6_scripts(
    cache_dir: pathlib.Path,
    *,
    strip_inline_sfx: bool = True,
    iqiyi: bool = False,
    xhs_variant: str | None = None,
    title_song_meta: dict | None = None,
):
    comp_dir = WORK / 'compiled_js'
    comp_dir.mkdir(parents=True, exist_ok=True)
    html = (P6_SRC / 'index.html').read_text('utf-8')
    raw_srcs = re.findall(r'<script\s+src="([^"]+)"', html)
    # Identify inline script block `<script>window.P6_CHAPTERS = ...`
    compiled = []
    img_cache_dir = WORK / 'img_js_cache'
    img_cache_dir.mkdir(parents=True, exist_ok=True)

    unminified_standalone = {
        '_shared_p5/engine/core.js',
        '_shared_p5/engine/touch.js',
        '_shared_p5/engine/fight.js',
        '_shared_p5/main.js',
    }
    seen = set()
    for raw_src in raw_srcs:
        # 共享引擎从本提交的根读取，但仍占原第五部脚本的插槽和逻辑名。
        if raw_src.startswith(('../../engine/', '../../data/', '../../src/', '../../story/')):
            ref = raw_src.removeprefix('../../')
            if not re.fullmatch(r'(?:data|engine|src|story)/(?:[\w-]+/)*[\w-]+\.js', ref):
                raise ValueError('非法共享脚本路径：' + ref)
            p = ROOT / ref
            src = shared_engine_target(ref)
            if src != ref:
                if (P5_SHARED / src).exists():
                    raise ValueError('共享引擎与第五部脚本冲突：' + src)
                src = '_shared_p5/' + src
        else:
            src = raw_src.replace('../../第五部/游戏/', '_shared_p5/')
            p = (P5_SHARED / src[len('_shared_p5/'):]) if src.startswith('_shared_p5/') else (P6_SRC / src)
        logical = src.removeprefix('_shared_p5/').casefold()
        if '..' in src.split('/') or logical in seen:
            raise ValueError('脚本路径越界或重名：' + src)
        seen.add(logical)
        # 第六部不包含第五部黄金试炼入口，剔除无用 p5_trial.js 避免误导平台激励广告静态扫描。
        if src in ('_shared_p5/data/sfx.js', '_shared_p5/story/p5_trial.js'):
            continue
        txt = p.read_text('utf-8')
        if src == '_shared_p5/data/data_meta.js' and (iqiyi or xhs_variant):
            meta_obj, _ = json.JSONDecoder().raw_decode(txt.split('window.GAME_DATA', 1)[1].lstrip(' ='))
            if iqiyi:
                iqiyi_sanitize.sanitize_meta(meta_obj)
            if xhs_variant and title_song_meta:
                meta_obj.setdefault('audio', {}).setdefault('music', {})['title_song'] = title_song_meta
            txt = 'window.GAME_DATA = ' + json.dumps(meta_obj, ensure_ascii=False, separators=(',', ':')) + ';\n'
        elif iqiyi:
            txt = iqiyi_sanitize.sanitize_source_file(src, txt, 'p6')
        if xhs_variant and src == '_shared_p5/engine/core.js':
            txt = build_xhs_1208.variant_core(txt, 'p6', xhs_variant)
        if src == 'data/p6-runtime.js':
            txt = txt.replace("const SHARED_ROOT = '../../第五部/游戏/';", "const SHARED_ROOT = '_shared_p5/';", 1)
        # Disable unloaded personal hero themes in offline packs while keeping theme_continued active
        if src == '_shared_p5/engine/battle-score.js':
            txt = txt.replace(
                "6: ['jolyne','ermes','ff','weather','anasui','emporio','jotaro']",
                "6: []"
            )
        if src == '_shared_p5/engine/audio.js':
            if xhs_variant:
                txt = build_xhs_1208.patch_audio(txt)
            else:
                txt = txt.replace('st.blob.arrayBuffer()', '''new Promise(function(resolve, reject) {
      var reader = new FileReader();
      reader.onload = function() { resolve(reader.result); };
      reader.onerror = function() { reject(reader.error); };
      reader.readAsArrayBuffer(st.blob);
    })''')
        if 'data:image/png;base64,' in txt:
            h = hashlib.sha256(txt.encode('utf-8')).hexdigest()[:16]
            cp = img_cache_dir / f'{h}.js'
            if cp.exists():
                txt = cp.read_text('utf-8')
            else:
                print(f'Compressing embedded images in {src} ...', flush=True)
                # 走路图是按画面实际大小画的，有损压缩会把脸和描边压花，只做无损
                txt = convert_js_data_uris(txt, lossy_if_large=src != 'data/gait.js', quality=74)
                cp.write_text(txt, encoding='utf-8')
        min_js = esbuild_minify(txt, src, minify=(src not in unminified_standalone))
        compiled.append((src, min_js))
    return html, compiled


def make_bundles(compiled_list, *, standalone_map: dict[str, str], max_bundle_bytes: int = 380 * 1024):
    """Group non-standalone scripts into compact JS bundles, keeping standalone scripts at exact root paths."""
    bundles = {}
    ordered_scripts = []
    cur_buf = []
    cur_len = 0
    b_idx = 1

    def flush():
        nonlocal cur_buf, cur_len, b_idx
        if not cur_buf:
            return
        bname = f'bundles/p6-{b_idx:02d}.js'
        bundles[bname] = ';\n'.join(cur_buf).encode('utf-8')
        ordered_scripts.append(bname)
        b_idx += 1
        cur_buf = []
        cur_len = 0

    for src, code in compiled_list:
        if src in standalone_map:
            flush()
            target = standalone_map[src]
            bundles[target] = code.encode('utf-8')
            ordered_scripts.append(target)
            # In bundled ZIP, ensure window.P6_CHAPTERS is initialized right before p6-data/enemies/
            continue
        # Keep >300KB data files as their own single entry to stay well under per-file budget
        if len(code) > 300 * 1024:
            flush()
            target = src.replace('_shared_p5/', '')
            bundles[target] = code.encode('utf-8')
            ordered_scripts.append(target)
            continue
        # Initialize P6_CHAPTERS / P6_ENEMIES right before the first enemy script
        if src == 'src/p6-data/enemies/bohemian-shadow.js':
            code = 'window.P6_CHAPTERS=window.P6_CHAPTERS||[];window.P6_ENEMIES=window.P6_ENEMIES||{};' + code
        if cur_buf and cur_len + len(code) + 2 > max_bundle_bytes:
            flush()
        cur_buf.append(code)
        cur_len += len(code) + 2
    flush()
    return bundles, ordered_scripts


def apply_iqiyi_text_replacements(files: dict[str, bytes]):
    out = {}
    for k, v in files.items():
        if k == 'index.html':
            s = v.decode('utf-8')
            s = re.sub(r'<!--.*?-->', '', s, flags=re.S)
            s = iqiyi_sanitize.apply_text_replacements(s)
            out[k] = s.encode('utf-8')
        elif k.endswith('.js') and not k.startswith(('chunks/', '_shared_p5/data/sfx', '_shared_p5/data/music', 'data/music', 'data/themes', 'data/img_')):
            out[k] = iqiyi_sanitize.apply_text_replacements(v.decode('utf-8')).encode('utf-8')
        else:
            out[k] = v
    failures = iqiyi_sanitize.audit_iqiyi_zip_clean(out)
    assert not failures, f'iQIYI P6 compliance failed: {failures}'
    return out


def build_xhs_p6_platform_files(variant: str) -> dict[str, bytes]:
    prefix = f"jojo-p6-{'first' if variant == 'demo' else 'full'}-"
    config = {
        'id': 'jojo6', 'part': '6',
        'name': '石之海像素剧场', 'title': '石之海像素剧场',
        'prefix': prefix, 'keyRe': '^' + prefix,
        'ignoreRe': '^' + prefix + '(touch-tip|probe)$',
        'bundleKey': prefix + 'storage-v1',
        'canvas': '#screen', 'host': '#rot',
        'pos': {'x': 'center', 'y': 'bottom', 'dx': 0, 'dy': 8},
        'legacyBundleKeys': [],
        'text': '像素风 JoJo《石之海像素剧场》同人剧情游戏，在小红书小工具里就能玩。',
    }
    art = {
        'image': './assets/share_art/stone.jpg',
        'chapters': {},
        'paper': '#0b202a', 'ink': '#e9f8ff', 'detail': '#b8dce8',
        'accent': '#58b8d8', 'stroke': '#608392',
        'subtitle': '完整剧情' if variant == 'full' else '第一章试玩',
    }
    header = (
        'window.XHS_PART="p6";\n'
        'window.__XHS_ABIL=' + json.dumps(config, ensure_ascii=False, separators=(',', ':')) + ';\n'
        'window.__XHS_ILLUSTRATION_DATA=' + json.dumps(art, ensure_ascii=False, separators=(',', ':')) + ';\n'
    ).encode('utf-8')
    chunks = [header]
    for name in ('xhs_abil_cfg.js', 'xhs_platform.js', 'xhs_cloud.js', 'xhs_abilities.js'):
        chunks.append((XHS_PLATFORM_DIR / name).read_bytes())
    raw_platform = b'\n;\n'.join(chunks)
    raw_share = (XHS_PLATFORM_DIR / 'xhs_share_art.js').read_bytes()
    out = {
        'xhs_platform.js': audit_xhs_1208.compile_js(raw_platform, ESBUILD, minify=False),
        'xhs_share_art.js': audit_xhs_1208.compile_js(raw_share, ESBUILD, minify=False),
    }
    if variant == 'demo':
        notice_js = XHS_FIRST_CHAPTER_END_TPL.replace(
            '__COMPLETION_TEXT__', json.dumps(audit_xhs_1208.completion_text('p6'), ensure_ascii=False)
        )
        out['xhs_first_chapter_end.js'] = audit_xhs_1208.compile_js(notice_js, ESBUILD, minify=False)
    return out


def build_platform(
    platform: str,
    cache_dir: pathlib.Path,
    manifest: dict,
    base_html: str,
    compiled_list: list,
    *,
    variant: str | None = None,
    version: str = '1.0.5',
):
    if variant is None:
        variant = 'full' if platform == 'xhs' else 'standard'
    standalone = {
        '_shared_p5/engine/core.js': 'engine/core.js',
        '_shared_p5/engine/touch.js': 'engine/touch.js',
        '_shared_p5/engine/fight.js': 'engine/fight.js',
        '_shared_p5/main.js': 'main.js',
        '_shared_p5/engine/legacy-g-adapter.js': 'engine/legacy-g-adapter.js',
    }
    file_map, ordered_scripts = make_bundles(compiled_list, standalone_map=standalone)

    # Static assets (P6 virtual chunks, music, sfx)
    for cf in manifest['chunk_files']:
        file_map[cf] = (cache_dir / cf).read_bytes()
    for m_rel in manifest['music_files'].values():
        if platform == 'xhs' and m_rel == 'data/music/title_p6.js':
            continue
        file_map[m_rel] = (cache_dir / m_rel).read_bytes()
    for s_rel in manifest['sfx_files']:
        file_map[s_rel] = (cache_dir / s_rel).read_bytes()
    file_map['p6-vfs.js'] = esbuild_minify(P6_VFS_SHIM, 'p6-vfs.js').encode('utf-8')

    head_extra = ''
    pre_scripts = []
    music_preload_scripts = []
    post_scripts = []
    page_title = None

    if platform == 'xhs':
        if variant not in ('demo', 'full'):
            raise ValueError(f'Unsupported XHS variant: {variant}')
        zx = zipfile.ZipFile(TPL_XHS)
        file_map['polyfill.js'] = zx.read('polyfill.js')
        file_map['xhs_variant.js'] = f"window.XHS_VARIANT='{variant}';window.XHS_REWARD=true;\n".encode('utf-8')
        file_map.update(build_xhs_p6_platform_files(variant))
        file_map['engine/audio_xhs.js'] = zx.read('engine/audio_xhs.js')
        file_map['assets/share_art/stone.jpg'] = (cache_dir / 'share_stone.jpg').read_bytes()
        file_map['data/music/title_song.js'] = (cache_dir / 'data/music/title_song.js').read_bytes()
        pre_scripts = ['polyfill.js', 'xhs_variant.js', 'xhs_platform.js', 'xhs_share_art.js']
        music_preload_scripts = ['data/music/title_song.js'] + sorted(
            m for m in manifest['music_files'].values() if m != 'data/music/title_p6.js'
        )
        # Insert audio_xhs right after engine/core.js
        idx_core = ordered_scripts.index('engine/core.js')
        ordered_scripts.insert(idx_core + 1, 'engine/audio_xhs.js')
        if variant == 'demo':
            post_scripts.append('xhs_first_chapter_end.js')
        page_title = '石之海像素剧场完整版' if variant == 'full' else '石之海像素剧场试玩'
        out_name = f'p6-xhs-{variant}.zip'

    elif platform == '233':
        z233 = zipfile.ZipFile(TPL_233)
        file_map['polyfill.js'] = z233.read('polyfill.js')
        file_map['ark_support_cfg.js'] = (
            f'window.__ArkSupportConfig = {{"appKey": "{ARK_P6_APP_KEY}", "developerId": "{ARK_P6_DEV_ID}", '
            '"gameName": "石之海像素剧场（粉丝自制）", "opening": true, "adFreeTip": true};\n'
        ).encode('utf-8')
        file_map['ark_support.js'] = z233.read('ark_support.js')
        hook_js = z233.read('ark_support_hook.js').decode('utf-8')
        hook_js = hook_js.replace('/* 黄金之风：', '/* 石之海：')
        assert 'return idx > 1;' in hook_js and 'if (idx <= 1)' in hook_js, 'Unexpected ark_support_hook.js chapter threshold'
        hook_js = hook_js.replace('return idx > 1;', 'return idx > 0;', 1).replace('if (idx <= 1)', 'if (idx <= 0)', 1)
        file_map['ark_support_hook.js'] = hook_js.encode('utf-8')
        file_map['engine/ads.js'] = z233.read('engine/ads.js')
        head_extra = '<script async src="https://cdn.233xyx.com/h5ad/metah5ad_v1.min.js"></script>\n'
        pre_scripts = ['polyfill.js', 'ark_support_cfg.js', 'ark_support.js']
        idx_fight = ordered_scripts.index('engine/fight.js')
        ordered_scripts.insert(idx_fight, 'engine/ads.js')
        post_scripts = ['ark_support_hook.js']
        page_title = '石之海像素剧场（粉丝自制）'
        out_name = 'p6-233.zip'

    elif platform == 'iqiyi':
        ziq = zipfile.ZipFile(TPL_IQIYI)
        file_map['polyfill.js'] = ziq.read('polyfill.js')
        file_map['iq_orient.js'] = ziq.read('iq_orient.js')
        file_map['engine/iq_ad.js'] = ziq.read('engine/iq_ad.js')
        file_map['engine/ads.js'] = ziq.read('engine/ads.js')
        head_extra = '<script src="https://static-d.iqiyi.com/webplatform/jssdk/iqiyi.js"></script>\n'
        pre_scripts = ['polyfill.js', 'iq_orient.js', 'engine/iq_ad.js']
        idx_fight = ordered_scripts.index('engine/fight.js')
        ordered_scripts.insert(idx_fight, 'engine/ads.js')
        out_name = 'p6-iqiyi.zip'

    else:
        raise ValueError(platform)

    # Assemble index.html replacing old script block
    m_scripts = re.search(r'<script src="(?:_shared_p5|\.\./\.\./第五部/游戏)/data/data_meta\.js"></script>[\s\S]*</body>', base_html)
    assert m_scripts, 'Could not locate script block in jojo6 index.html'
    all_tags = (
        pre_scripts
        + manifest['chunk_files']
        + ['p6-vfs.js']
        + manifest['sfx_files']
        + music_preload_scripts
        + ordered_scripts
        + post_scripts
    )
    script_html = '\n'.join(f'<script defer src="{s}"></script>' for s in all_tags) + '\n</body>'
    new_html = base_html[:m_scripts.start()] + script_html
    if page_title:
        new_html = re.sub(r'<title>.*?</title>', f'<title>{page_title}</title>', new_html, count=1)
    if platform == 'xhs':
        new_html = re.sub(r'<!--.*?-->', '', new_html, flags=re.S)
    if head_extra:
        new_html = new_html.replace('</head>', head_extra + '</head>', 1)
    file_map['index.html'] = new_html.encode('utf-8')
    file_map['release-info.json'] = json.dumps({
        'part': 'p6', 'platform': platform, 'variant': variant,
        'version': version, 'source_head': audit_xhs_1208.git_head(), 'date': '2026-12-23'
    }, ensure_ascii=False, indent=2).encode('utf-8')

    if platform == 'iqiyi':
        file_map = apply_iqiyi_text_replacements(file_map)

    # 净化完成后才做最后一次横屏处理，之后只压缩与校验。
    file_map.update(force_landscape.patch_files(file_map))

    out_path = OUT / platform / out_name
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(out_path, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        for k in sorted(file_map):
            val = file_map[k]
            if isinstance(val, (bytes, bytearray)) and k.endswith(('.js', '.html', '.css', '.json')):
                val = bytes(val).replace(b'\r\n', b'\n')
            zf.writestr(k, val)

    sz = out_path.stat().st_size
    unpacked = sum(len(v) for v in file_map.values())
    print(f'BUILT {platform} ({variant}) p6 -> {out_path} | entries={len(file_map)} | zip={sz/1048576:.3f} MiB | unpacked={unpacked/1048576:.3f} MiB', flush=True)
    if platform == 'xhs':
        rec = audit_xhs_1208.audit_package(out_path, 'p6', variant, ESBUILD)
        audit_xhs_1208.print_summary(rec)
        out_path.with_suffix('.audit.json').write_text(json.dumps(rec, ensure_ascii=False, indent=2), encoding='utf-8')
        if not rec['ok']:
            raise RuntimeError(f'XHS audit failed for {out_path}: {rec["errors"]}')
    return out_path


def main():
    global OUT, WORK, ESBUILD, TPL_XHS, TPL_233, TPL_IQIYI
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--platform', choices=['xhs', '233', 'iqiyi', 'all'], default='all')
    ap.add_argument('--variant', choices=['demo', 'full', 'standard', 'all'], default='all')
    ap.add_argument('--version', help='覆盖单平台输出版本号')
    ap.add_argument('--out', type=pathlib.Path, help='输出目录（默认 发布/release-20261218/p6）')
    ap.add_argument('--esbuild', type=pathlib.Path, help='显式指定 esbuild 路径')
    ap.add_argument('--tpl-xhs', type=pathlib.Path, help='小红书模板 ZIP')
    ap.add_argument('--tpl-233', type=pathlib.Path, help='233 模板 ZIP')
    ap.add_argument('--tpl-iqiyi', type=pathlib.Path, help='爱奇艺模板 ZIP')
    args = ap.parse_args()
    if args.esbuild:
        ESBUILD = release_common.find_esbuild(args.esbuild)
    if args.out:
        OUT = args.out.resolve()
        WORK = OUT / '.work'
    if args.tpl_xhs:
        TPL_XHS = args.tpl_xhs.resolve()
    if args.tpl_233:
        TPL_233 = args.tpl_233.resolve()
    if args.tpl_iqiyi:
        TPL_IQIYI = args.tpl_iqiyi.resolve()
    cache_dir, manifest = build_common_cache()
    if args.platform in ('xhs', 'all'):
        variants = [('demo', args.version or '1.0.5'), ('full', args.version or '1.0.0')]
        for variant, ver in variants:
            if args.variant not in ('all', variant):
                continue
            base_html_xhs, compiled_xhs = compile_p6_scripts(
                cache_dir, xhs_variant=variant, title_song_meta=manifest['title_song_meta']
            )
            build_platform('xhs', cache_dir, manifest, base_html_xhs, compiled_xhs, variant=variant, version=ver)
    if args.platform in ('233', 'all'):
        base_html, compiled = compile_p6_scripts(cache_dir)
        build_platform('233', cache_dir, manifest, base_html, compiled, variant='standard', version=args.version or '1.0.0')
    if args.platform in ('iqiyi', 'all'):
        base_html_iq, compiled_iq = compile_p6_scripts(cache_dir, iqiyi=True)
        build_platform('iqiyi', cache_dir, manifest, base_html_iq, compiled_iq, variant='standard', version=args.version or 'v1.1.2')
    print('=== ALL PART 6 PACKAGES BUILT ===', flush=True)


if __name__ == '__main__':
    main()
