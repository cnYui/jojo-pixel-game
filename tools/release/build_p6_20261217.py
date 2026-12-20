"""Build JoJo Part 6 (Stone Ocean) packages for Xiaohongshu (XHS), 233 Leyuan, and iQIYI."""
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
ESBUILD = pathlib.Path(r'd:\GameWorkSpace\rusty-lake\rusty-lake-promo\233-listing\_ark\bin\esbuild.exe')

sys.path.insert(0, str(ROOT / 'tools/release'))
import force_landscape
import audit_xhs_1208
import iqiyi_sanitize
from platform_release import shared_engine_target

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
    args = [str(ESBUILD), '--loader=js', '--target=chrome61,es2017', '--charset=utf8']
    if minify:
        args += ['--minify', '--format=iife']
    args.append(f'--sourcefile={name}')
    p = subprocess.run(args, input=text.encode('utf-8'), stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=False)
    if p.returncode != 0:
        raise RuntimeError(f'esbuild failed on {name}: {p.stderr.decode("utf-8", "replace")[:400]}')
    return p.stdout.decode('utf-8')


def compress_png_bytes(raw: bytes, *, lossy: bool, quality: int = 74) -> tuple[bytes, str]:
    try:
        im = Image.open(io.BytesIO(raw)).convert('RGBA')
        buf = io.BytesIO()
        if lossy:
            im.save(buf, 'WEBP', quality=quality, method=4, alpha_quality=100, use_sharp_yuv=True)
        else:
            im.save(buf, 'WEBP', lossless=True, quality=100, method=4, exact=True)
        webp = buf.getvalue()
        if len(webp) < len(raw):
            return webp, 'webp'
    except Exception:
        pass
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
        cmd += ['-ar', '32000', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', '-map_metadata', '-1', out_p]
        subprocess.run(cmd, check=True)
        b64 = base64.b64encode(pathlib.Path(out_p).read_bytes()).decode('ascii')
        return f'window.JOJO_AUDIO=window.JOJO_AUDIO||{{music:{{}},sfx:{{}}}};JOJO_AUDIO.music["{track_key}"]="{b64}";\n'
    finally:
        if os.path.exists(in_p):
            os.unlink(in_p)
        if os.path.exists(out_p):
            os.unlink(out_p)


def build_common_cache():
    cache_dir = WORK / 'cache'
    cache_dir.mkdir(parents=True, exist_ok=True)
    vfs_chunks_dir = cache_dir / 'chunks'
    if vfs_chunks_dir.exists() and list(vfs_chunks_dir.glob('p6-art-*.js')) and (cache_dir / 'manifest.json').exists():
        manifest = json.loads((cache_dir / 'manifest.json').read_text('utf-8'))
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

    # 2. Music tracks
    music_files = {}
    for name in ('title', 'sad', 'tension', 'daily', 'battle', 'victory'):
        src_p = P5_SHARED / f'data/music/{name}.js'
        rel = f'_shared_p5/data/music/{name}.js'
        print(f'Encoding {rel} ...', flush=True)
        code = reencode_music_js(src_p, name, 32)
        out_p = cache_dir / rel
        out_p.parent.mkdir(parents=True, exist_ok=True)
        out_p.write_text(code, encoding='utf-8')
        music_files[rel] = rel

    title_rel = 'data/music/title_p6.js'
    print(f'Encoding {title_rel} (48k 115s)...', flush=True)
    code_t6 = reencode_music_js(P6_SRC / title_rel, 'title_p6', 48, max_sec=115.0)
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
    }
    (cache_dir / 'manifest.json').write_text(json.dumps(manifest, indent=2), encoding='utf-8')
    return cache_dir, manifest


def compile_p6_scripts(cache_dir: pathlib.Path, *, strip_inline_sfx: bool = True, iqiyi: bool = False):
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
        if src == '_shared_p5/data/sfx.js':
            continue
        txt = p.read_text('utf-8')
        if iqiyi:
            if src == '_shared_p5/data/data_meta.js':
                meta_obj, _ = json.JSONDecoder().raw_decode(txt.split('window.GAME_DATA', 1)[1].lstrip(' ='))
                iqiyi_sanitize.sanitize_meta(meta_obj)
                txt = 'window.GAME_DATA = ' + json.dumps(meta_obj, ensure_ascii=False, separators=(',', ':')) + ';\n'
            else:
                txt = iqiyi_sanitize.sanitize_source_file(src, txt, 'p6')
        if src == 'data/p6-runtime.js':
            txt = txt.replace("const SHARED_ROOT = '../../第五部/游戏/';", "const SHARED_ROOT = '_shared_p5/';", 1)
        # Disable unloaded personal hero themes in offline packs while keeping theme_continued active
        if src == '_shared_p5/engine/battle-score.js':
            txt = txt.replace(
                "6: ['jolyne','ermes','ff','weather','anasui','emporio','jotaro']",
                "6: []"
            )
        if src == '_shared_p5/engine/audio.js':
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
                txt = convert_js_data_uris(txt, lossy_if_large=True, quality=74)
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


def build_platform(platform: str, cache_dir: pathlib.Path, manifest: dict, base_html: str, compiled_list: list):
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
        file_map[m_rel] = (cache_dir / m_rel).read_bytes()
    for s_rel in manifest['sfx_files']:
        file_map[s_rel] = (cache_dir / s_rel).read_bytes()
    file_map['p6-vfs.js'] = esbuild_minify(P6_VFS_SHIM, 'p6-vfs.js').encode('utf-8')

    head_extra = ''
    pre_scripts = []
    post_scripts = []

    if platform == 'xhs':
        zx = zipfile.ZipFile(TPL_XHS)
        file_map['polyfill.js'] = zx.read('polyfill.js')
        file_map['xhs_variant.js'] = b"window.XHS_VARIANT='full';window.XHS_REWARD=true;\n"
        file_map['xhs_platform.js'] = zx.read('xhs_platform.js')
        file_map['xhs_share_art.js'] = zx.read('xhs_share_art.js')
        file_map['engine/audio_xhs.js'] = zx.read('engine/audio_xhs.js')
        file_map['assets/share_art/stone.jpg'] = (cache_dir / 'share_stone.jpg').read_bytes()
        pre_scripts = ['polyfill.js', 'xhs_variant.js', 'xhs_platform.js', 'xhs_share_art.js']
        # Insert audio_xhs right after engine/core.js
        idx_core = ordered_scripts.index('engine/core.js')
        ordered_scripts.insert(idx_core + 1, 'engine/audio_xhs.js')
        out_name = 'p6-xhs-full.zip'

    elif platform == '233':
        z233 = zipfile.ZipFile(TPL_233)
        file_map['polyfill.js'] = z233.read('polyfill.js')
        file_map['ark_support_cfg.js'] = (
            'window.__ArkSupportConfig = {"appKey": "", "developerId": "111937451", '
            '"gameName": "石之海像素剧场（粉丝自制）", "opening": true, "adFreeTip": true};\n'
        ).encode('utf-8')
        file_map['ark_support.js'] = z233.read('ark_support.js')
        file_map['ark_support_hook.js'] = z233.read('ark_support_hook.js')
        file_map['engine/ads.js'] = z233.read('engine/ads.js')
        head_extra = '<script async src="https://cdn.233xyx.com/h5ad/metah5ad_v1.min.js"></script>\n'
        pre_scripts = ['polyfill.js', 'ark_support_cfg.js', 'ark_support.js']
        idx_fight = ordered_scripts.index('engine/fight.js')
        ordered_scripts.insert(idx_fight, 'engine/ads.js')
        post_scripts = ['ark_support_hook.js']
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
        + ordered_scripts
        + post_scripts
    )
    script_html = '\n'.join(f'<script defer src="{s}"></script>' for s in all_tags) + '\n</body>'
    new_html = base_html[:m_scripts.start()] + script_html
    if head_extra:
        new_html = new_html.replace('</head>', head_extra + '</head>', 1)
    file_map['index.html'] = new_html.encode('utf-8')
    file_map['release-info.json'] = json.dumps({
        'part': 'p6', 'platform': platform, 'variant': 'full' if platform == 'xhs' else 'standard',
        'version': '1.0.1', 'date': '2026-12-18'
    }, ensure_ascii=False, indent=2).encode('utf-8')

    if platform == 'iqiyi':
        file_map = apply_iqiyi_text_replacements(file_map)

    # 净化完成后才做最后一次横屏处理，之后只压缩与校验。
    file_map.update(force_landscape.patch_files(file_map))

    out_path = OUT / platform / out_name
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(out_path, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        for k in sorted(file_map):
            zf.writestr(k, file_map[k])

    sz = out_path.stat().st_size
    unpacked = sum(len(v) for v in file_map.values())
    print(f'BUILT {platform} p6 -> {out_path} | entries={len(file_map)} | zip={sz/1048576:.3f} MiB | unpacked={unpacked/1048576:.3f} MiB', flush=True)
    if platform == 'xhs':
        assert sz <= 9.5 * 1024 * 1024, f'XHS ZIP {sz} > 9.5 MiB'
        assert unpacked <= 30 * 1024 * 1024, f'XHS unpacked {unpacked} > 30 MiB'
        assert len(file_map) <= 180, f'XHS entries {len(file_map)} > 180'
        for k, v in file_map.items():
            if k.endswith(('.html', '.js', '.css')):
                txt = v.decode('utf-8', 'ignore')
                assert 'http://' not in txt and 'https://' not in txt or 'w3.org' in txt, f'External URL in XHS {k}'
    return out_path


def main():
    cache_dir, manifest = build_common_cache()
    base_html, compiled = compile_p6_scripts(cache_dir)
    for plat in ('xhs', '233'):
        build_platform(plat, cache_dir, manifest, base_html, compiled)
    base_html_iq, compiled_iq = compile_p6_scripts(cache_dir, iqiyi=True)
    build_platform('iqiyi', cache_dir, manifest, base_html_iq, compiled_iq)
    print('=== ALL PART 6 PACKAGES BUILT ===', flush=True)


if __name__ == '__main__':
    main()
