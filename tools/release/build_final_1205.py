"""从当前三部源码重打本地平台包，只复用既有平台适配，不回写旧发布目录。"""
import argparse
import base64
import hashlib
import importlib.util
import io
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import zipfile
from concurrent.futures import ThreadPoolExecutor
from force_landscape import ROTATE_CSS
from PIL import Image
import release_common

ROOT = Path(__file__).resolve().parents[2]
BASE = Path('D:/CodeWorkSpace/jojo-landscape-1205/in')
DEST = ROOT / '发布/final1205'
ESBUILD_DIR = Path('D:/CodeWorkSpace/233-ads-20261129/p5-training-20261204/build-tools')
SOURCES = {'p3': ROOT, 'p4': ROOT/'第四部/游戏', 'p5': ROOT/'第五部/游戏'}
TEMPLATES = {f'{p}-{s}': BASE/(f'{p}-xhs-base.zip' if s=='xhs' else f'{p}-233-online-{v}.zip')
             for p,v in [('p3','1.0.11'),('p4','1.0.7'),('p5','1.0.4')] for s in ['233','xhs']}


def digest(data):
    return hashlib.sha256(data).hexdigest()


def compile_js(data, esbuild):
    return release_common.compile_js(data, esbuild, target='es2017')


def js_object(text, marker):
    return json.JSONDecoder().raw_decode(text.split(marker,1)[1].lstrip())[0]


def load_recipe(path):
    spec=importlib.util.spec_from_file_location('jojo_release_audio', path)
    module=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def compact_images(data, cache, background=False):
    # 沿用既有发布配方的场景 Q80 压缩；人物、头像和界面始终走无损路径。
    return release_common.compact_data_uri_images(data, cache, lossy=background, quality=80, verify_lossless=True)


def platform_entry(source, part, profile, extra):
    """保留线上版本已启用的章节解锁入口，及平台核对过的标题文案。"""
    packaging = profile['packaging']

    def once(text, old, new):
        if text.count(old) != 1:
            raise ValueError('平台入口与当前源码不匹配：' + old)
        return text.replace(old, new, 1)

    if part in packaging.get('chapter_purchase_guards', ()):
        if b'G.arkRequireChapter' not in extra['ark_support_hook.js']:
            raise ValueError('章节购买入口缺少 233 解锁桥接')
        if part == 'p3':
            for entry, guard in [
                ('G.playChallenge = async def => {',
                 'if (idx > 1 && (!G.arkRequireChapter || !await G.arkRequireChapter(idx))) return;'),
                ('G.playTrial = async squad => {',
                 'if (!G.arkRequireChapter || !await G.arkRequireChapter(2)) return;'),
            ]:
                first = source.index(entry)
                loop = source.index('    for (;;) {', first)
                source = source[:loop] + source[loop:].replace(
                    '    for (;;) {', '    for (;;) {\n      ' + guard, 1)
        elif part == 'p5':
            checkpoint = '      G.P5.checkpoint.clear(); return start + i;'
            guard = '      if (start + i > 1 && (!G.arkRequireChapter || !await G.arkRequireChapter(start + i))) return null;'
            source = once(source, checkpoint, guard + '\n' + checkpoint)
    if part in packaging.get('interactive_title_copy', ()):
        if '同人游戏，免费体验。角色版权归原作者。' in source:
            source = once(source, '同人游戏，免费体验。角色版权归原作者。', '同人互动剧情，免费体验。角色版权归原作者。')
        source = once(source, "'$1').replace(", "(_match, action) => action).replace(")
        source = once(source, "'成就 $1/$2'", "(_match, done, total) => '成就 ' + done + '/' + total")
    suffix = packaging.get('title_suffixes', {}).get(part)
    if suffix:
        anchor = "      if (DEMO) text(g, '体验版', 320, 134, '#b8c4f0', 12, 'center');"
        draw = "      G.f12.draw(g, " + json.dumps(suffix, ensure_ascii=False) + ", 320, 132, '#ffe070', { align: 'center', outline: '#1b1540' });\n"
        source = once(source, anchor, draw + anchor)
    return source


def build(part, platform, final_out, *, source=None, template=None, work=None,
          esbuild=None, audio_recipe=None, source_commit=None, profile=None, adapters=None, release_info=None,
          title_source=None, title_kbps=None):
    key = part+'-'+platform
    source = source or SOURCES[part]
    template = template or TEMPLATES[key]
    work = work or DEST
    esbuild = esbuild or next(ESBUILD_DIR.rglob('esbuild.exe'))
    audio_recipe = audio_recipe or Path('D:/CodeWorkSpace/jojo4_release/tools/audio_patch.py')
    with zipfile.ZipFile(template) as old:
        legacy = {entry.filename: old.read(entry) for entry in old.infolist() if not entry.is_dir()}
    if profile:
        packaging = profile['packaging']
        ads = profile['ads']
        prefix = packaging['before_game']
        suffix = packaging['after_game']
        bridge = ads['bridges'][part]
        required = {'polyfill.js', *prefix, *suffix, ads['adapter'], *bridge}
        if required - legacy.keys() - (adapters or {}).keys():
            raise ValueError('平台模板缺少适配文件：' + ', '.join(sorted(required - legacy.keys() - (adapters or {}).keys())))
        extra = {name: (adapters or {})[name] if name in (adapters or {}) else legacy[name]
                 for name in sorted(required)}
        for name, marker in ads['markers'][part].items():
            if marker.encode('utf-8') not in extra[name]:
                raise ValueError('广告适配与平台配置不符：' + name)
    else:
        extra = {n:v for n,v in legacy.items() if n.endswith('.js') and not n.startswith(('data/','engine/','story/','src/')) and n!='main.js'}
    # 分享模块引用现有平台海报，不能只复制脚本而漏掉它实际读取的图片。
    if platform=='xhs':
        extra.update({n:v for n,v in legacy.items() if n.startswith('assets/share_art/') and not n.endswith('/')})
    if not profile:
        extra.update({n:legacy[n] for n in ['engine/audio_xhs.js','engine/ads.js'] if n in legacy and
                      (platform=='xhs' and n=='engine/audio_xhs.js' or platform=='233' and n=='engine/ads.js')})
    html = (source/'index.html').read_text('utf-8')
    product_name = profile['packaging'].get('product_names', {}).get(part) if profile else None
    if product_name:
        html, count = re.subn(r'<title>.*?</title>', '<title>' + product_name + '</title>', html, count=1, flags=re.S)
        if count != 1:
            raise ValueError('平台产品名称无法写入浏览器标题')
        html, count = re.subn(
            r'(<meta name="apple-mobile-web-app-title" content=")[^"]*(">)',
            lambda match: match.group(1) + product_name + match.group(2), html, count=1)
        if count != 1:
            raise ValueError('平台产品名称无法写入主屏幕标题')
        cfg = (adapters or {}).get('ark_support_cfg.js', legacy.get('ark_support_cfg.js', b'')).decode('utf-8')
        cfg, count = re.subn(
            r'("gameName"\s*:\s*)("(?:\\.|[^"\\])*")',
            lambda match: match.group(1) + json.dumps(product_name, ensure_ascii=False), cfg, count=1)
        if count != 1:
            raise ValueError('平台产品名称无法写入 ark_support_cfg.js')
        extra['ark_support_cfg.js'] = cfg.encode('utf-8')
    meta=js_object((source/'data/data_meta.js').read_text('utf-8'),'=')
    audio=load_recipe(audio_recipe)
    audio.CACHE=str(work/'cache/audio')
    audio_dir=work/'audio'/part
    audio_kbps = profile['packaging']['audio_kbps'] if profile else 32
    # 新配乐是真实乐器音色，32 kbps 会把高频削没；配乐单独给码率，音效照旧
    music_kbps = profile['packaging'].get('music_kbps', audio_kbps) if profile else audio_kbps
    audio_stats=audio.pack_data(str(audio_dir),meta,str(source),12,music_kbps=music_kbps,sfx_kbps=audio_kbps,all_music=True)
    if platform == 'iqiyi':
        import iqiyi_sanitize
        iqiyi_sanitize.sanitize_meta(meta)
    ordered = re.findall(r'<script\b[^>]*\bsrc="([^"]+)"[^>]*></script>',html)
    assert all(not n.startswith('http') for n in ordered)
    files = {}
    if part == 'p4':
        files['engine/vendor/pixelfx-LICENSE.txt'] = (source/'engine/vendor/pixelfx-LICENSE.txt').read_bytes()
    proof = {}
    # 分包索引包含动态场景、音乐和人像，全部来自当前源文件。
    selected = {p.relative_to(source).as_posix():p for folder in ['data','engine','story','src']
                for p in (source/folder).rglob('*.js')}
    selected['main.js'] = source/'main.js'
    for name,path in selected.items():
        if name=='data/music/title_song.js' or name.startswith('data/_'):
            continue
        if platform in ('iqiyi', '233', 'xhs') and name.startswith('data/themes/') and name != 'data/themes/continued.js':
            continue
        raw = path.read_bytes()
        proof[name] = digest(raw)
        if name == 'main.js' and profile:
            raw = platform_entry(raw.decode('utf-8'), part, profile, extra)
        if platform == 'iqiyi':
            import iqiyi_sanitize
            raw_text = raw.decode('utf-8') if isinstance(raw, bytes) else raw
            raw = iqiyi_sanitize.sanitize_source_file(name, raw_text, part).encode('utf-8')
        elif platform in ('233', 'xhs') and name == 'engine/battle-score.js':
            raw_text = raw.decode('utf-8') if isinstance(raw, bytes) else raw
            raw = re.sub(r'^(\s*[3-6]\s*:\s*)\[[^\]]*\]', r'\1[]', raw_text, flags=re.M).encode('utf-8')
        files[name] = compile_js(raw, esbuild).encode('utf-8')
    for name in list(files):
        if name.startswith('data/music/') or re.fullmatch(r'data/sfx(?:_\d+)?\.js',name):
            del files[name]
    for name in audio_stats['sfx_files']+audio_stats['music_files']:
        files[name]=(audio_dir/name).read_bytes()
    title_proof = None
    if title_source is not None:
        title_script, title_proof = release_common.build_title_song(
            part, work, meta,
            source=Path(title_source),
            title_kbps=title_kbps or (profile['packaging'].get('title_kbps', audio_kbps) if profile else audio_kbps),
        )
        files[release_common.TITLE_FILE] = title_script
    files['data/data_meta.js']=('window.GAME_DATA='+json.dumps(meta,ensure_ascii=False,separators=(',',':'))+';\n').encode('utf-8')
    for name,value in list(files.items()):
        if b'data:image/png;base64,' in value:
            files[name]=compact_images(value, work/'cache/images', name.startswith('data/img_scene_'))
    assert {'data/jp_words.js','engine/jp_battle_fx.js'} <= files.keys(), key
    # 复用原平台的广告、音频路由及分享/存档入口；不读取或输出配置值。
    files.update(extra)
    # 新接入的角色动作和标题预载使用了这两个 API，ES2017 语法降级不会替我们补运行时。
    files['polyfill.js'] += b'''\n(function(){
      if(!Array.prototype.at)Object.defineProperty(Array.prototype,'at',{configurable:true,writable:true,value:function(index){
        var n=Number(index)||0;n=n<0?Math.ceil(n):Math.floor(n);if(n<0)n+=this.length;
        return n<0||n>=this.length?void 0:this[n];
      }});
      if(!Promise.allSettled)Promise.allSettled=function(values){return Promise.all(Array.from(values).map(function(value){
        return Promise.resolve(value).then(function(value){return {status:'fulfilled',value:value};},
          function(reason){return {status:'rejected',reason:reason};});
      }));};
    })();\n'''
    core = files['engine/core.js'].decode('utf-8')
    if platform=='xhs':
        # 平台云存档只收集各部原有前缀；源码通用前缀会使存档被静默漏收。
        if core.count('"jojo-"') not in (1, 2):
            raise ValueError('源码存档通用前缀缺失或重复')
        core=core.replace('"jojo-"',json.dumps(f'jojo-{part}-first-'))
        files['engine/core.js']=core.encode('utf-8')
    old_core = legacy['engine/core.js'].decode('utf-8').replace('\r\n','\n')
    source_landscape = 'G.landscapeVersion' in core
    if not source_landscape:
        start,end = core.index('  G.scale = 2;'), core.index('  G.cam =')
        a,b = old_core.index('  G.scale = 2;'),old_core.index('  G.cam =')
        layout = old_core[a:b]
        # 旧源版仍复用历史发布布局；新源版必须保留自身经过实测的坐标转换。
        layout = layout.replace('G.W * s) G.screen.width = G.W * s;', 'G.UW) G.screen.width = G.UW;')
        layout = layout.replace('G.H * s) G.screen.height = G.H * s;', 'G.UH) G.screen.height = G.UH;')
        assert 'G.screen.width = G.UW' in layout
        files['engine/core.js'] = (core[:start]+layout+core[end:]).encode('utf-8')
    if platform=='xhs':
        files['engine/audio.js']=compile_js(audio.patch_engine((source/'engine/audio.js').read_text('utf-8')), esbuild).encode('utf-8')
        pos=ordered.index('engine/audio.js')
        ordered.insert(pos,'engine/audio_xhs.js')
    elif 'engine/ads.js' not in ordered:
        ordered.insert(ordered.index('engine/fight.js'),'engine/ads.js')
    if profile:
        # 平台广告桥接必须早于游戏广告模块执行。
        index = ordered.index(ads['adapter'])
        ordered[index:index] = [name for name in bridge if name not in ordered]
    assert ('title_song' in meta.get('audio',{}).get('music',{})) == (title_source is not None)
    if platform=='xhs':
        extras=sorted(n for n in files if n.startswith('data/') and n not in ordered
                      and (n.startswith(('data/img_','data/music/')) or re.fullmatch(r'data/sfx_\d+\.js',n)))
        index=ordered.index('data/sfx.js')+1
        ordered[index:index]=extras
    else:
        index=ordered.index('data/sfx.js')+1
        ordered[index:index]=[n for n in audio_stats['sfx_files'] if n!='data/sfx.js']
    # 保留当前的按钮和模式样式；只移植已验证的平台外壳。
    old_html=legacy['index.html'].decode('utf-8').replace('\r\n','\n')
    old_html=old_html.replace('\r','')
    if not source_landscape:
        rot_style=re.search(r'\s*#rot\s*\{[^}]+\}',old_html)
        assert rot_style
        html=html.replace('</style>',rot_style[0]+'\n</style>')
        screen_style=re.search(r'#screen\s*\{[^}]+\}',old_html)[0]
        html,n=re.subn(r'#screen\s*\{[^}]+\}',lambda _:screen_style,html)
        assert n==1
        html=html.replace('#loading { position: fixed;', '#loading { position: absolute;')
        # 第四部已移除旋转提示；仅旧外壳需要归一后交给最后门禁删除。
        if '  #tc-rotate {' in html:
            a,b=html.index('  #tc-rotate {'),html.index('  #tc-toast {')
            html=html[:a]+ROTATE_CSS+html[b:]
    # 已有容器不能再包一层，否则触屏坐标和平台弹层会重复旋转。
    if '<div id="rot">' not in html:
        html=html.replace('<body>','<body>\n<div id="rot">')
        first=re.search(r'<script\b',html).start()
        html=html[:first]+'</div>\n'+html[first:]
    html=re.sub(r'<script\b[^>]*>.*?</script>\s*','',html,flags=re.S)
    html=re.sub(r'<!--.*?-->','',html,flags=re.S)
    scripts=[]
    if profile:
        sdk = ads['sdk_url']
        tag = '<script' + (' async' if ads['sdk_async'] else '') + ' src="' + sdk + '"></script>\n'
        html=html.replace('</head>', tag + '</head>', 1)
        scripts=['polyfill.js', *prefix, *ordered, *suffix]
    elif platform=='233':
        scripts=['polyfill.js','ark_support_cfg.js','ark_support.js',*ordered,'ark_support_hook.js']
        html=html.replace('<meta charset=', '<script async src="https://cdn.233xyx.com/h5ad/metah5ad_v1.min.js"></script>\n<meta charset=',1)
    else:
        scripts=['polyfill.js']
        scripts += [n for n in re.findall(r'<script\b[^>]*\bsrc="([^"]+)"',old_html)
                    if n in extra and n!='engine/audio_xhs.js' and n!='polyfill.js']
        scripts+=ordered
    # 平台适配脚本在各自既有顺序下装载；正式游戏脚本仍以源码的顺序运行。
    scripts=list(dict.fromkeys(scripts))
    assert all(n in files for n in scripts), [n for n in scripts if n not in files]
    if platform in ('233', 'iqiyi'):
        from mobile_pack import prepare
        from build_xhs_1208 import bundle_scripts
        scripts = prepare(files, scripts, source, part, 'full', individual=False)
        files, scripts, _ = bundle_scripts(files, scripts, preserve=extra)
        html = html.replace('<div id="loading">', '<div id="loading">' +
                            (product_name or {'p3': '星尘斗士', 'p4': '不灭钻石', 'p5': '黄金之风'}[part]) + ' · ', 1)
    html=html.replace('</body>','\n'.join('<script defer src="'+n+'"></script>' for n in scripts)+'\n</body>')
    if 'rel="icon"' not in html:
        html=html.replace('</head>','<link rel="icon" href="data:,">\n</head>')
    files['index.html']=html.encode('utf-8')
    if release_info:
        files['release-info.json'] = json.dumps(release_info, ensure_ascii=False).encode('utf-8')
    if platform == 'iqiyi' or (profile and profile['packaging'].get('text_replacements')):
        # 平台的文字规范适用于包内各文本。替换实际措辞，包括 JS 中的 Unicode 字符串。
        replacements = profile['packaging'].get('text_replacements') if profile else None
        if platform == 'iqiyi':
            import iqiyi_sanitize
            variant = release_info.get('variant', 'standard') if release_info else 'standard'
            # 体验包没有第六章，改写表会找不到台词，只处理完整包。
            full_p4 = part == 'p4' and variant in ('standard', 'full')
            if full_p4:
                files = iqiyi_sanitize.replace_p4_story(files)
            for name, data in files.items():
                if Path(name).suffix not in ('.js', '.html', '.json', '.css', '.txt'):
                    continue
                files[name] = iqiyi_sanitize.apply_text_replacements(
                    data.decode('utf-8'), replacements
                ).encode('utf-8')
            files = iqiyi_sanitize.strip_dollar_signs(files, esbuild)
            iq_failures = iqiyi_sanitize.audit_iqiyi_zip_clean(files)
            assert not iq_failures, f'iQIYI compliance failed ({key}): {iq_failures}'
            if full_p4:
                p4_failures = iqiyi_sanitize.audit_p4_money_words(files)
                assert not p4_failures, f'iQIYI P4 story compliance failed ({key}): {p4_failures}'
        else:
            for name, data in files.items():
                if Path(name).suffix not in ('.js', '.html', '.json', '.css', '.txt'):
                    continue
                content = data.decode('utf-8')
                for original, revised in replacements.items():
                    escaped = ''.join('\\u%04x' % ord(char) for char in original)
                    content = content.replace(original, revised)
                    content = re.sub(re.escape(escaped), revised, content, flags=re.IGNORECASE)
                files[name] = content.encode('utf-8')
    assert not re.search(r'<script(?![^>]*\bsrc=)[^>]*>',html)
    target=work/'in'/f'{key}.zip'
    target.parent.mkdir(parents=True,exist_ok=True)
    with zipfile.ZipFile(target,'w',zipfile.ZIP_DEFLATED,compresslevel=9) as z:
        for name,value in sorted(files.items()):
            if isinstance(value,(bytes,bytearray)) and name.endswith(('.js','.html','.css','.json')):
                value=bytes(value).replace(b'\r\n',b'\n')
            z.writestr(zipfile.ZipInfo(name,date_time=(2026,12,5,0,0,0)),value,
                       compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
    # 最后一次修改 ZIP 必须经过统一横屏门禁；此后只读验收。
    final_target=final_out/f'{key}.zip'
    result=subprocess.check_output([sys.executable,'-B',str(ROOT/'tools/release/force_landscape.py'),
                                    str(target),str(final_target)],env=dict(os.environ,PYTHONUTF8='1'))
    record=json.loads(result)
    record.update(source_head=source_commit or subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT).decode().strip(),
                  source_files=proof, audio=audio_stats, image_conversion='人物头像界面逐像素一致的无损 WebP；场景沿用发布配方 WebP Q80，尺寸不变',
                  template=str(template),template_sha256=digest(template.read_bytes()))
    if title_proof is not None:
        record['title_song'] = title_proof
    (work/'audit/p345').mkdir(parents=True,exist_ok=True)
    (work/'audit/p345'/f'{key}-build.json').write_text(json.dumps(record,ensure_ascii=False,indent=2),'utf-8')
    print(key,record['entries'],record['bytes'],record['sha256'],flush=True)
    return record


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--part',choices=list(SOURCES),action='append',required=True)
    parser.add_argument('--platform',choices=['233','xhs'],action='append')
    parser.add_argument('--final-out',type=Path,default=DEST/'out')
    parser.add_argument('--title-source',action='append',default=[],help='格式 part=路径，为 233/爱奇艺包打入标题主题曲')
    parser.add_argument('--use-default-title-song',action='store_true',help='自动从本机默认曲源打入标题主题曲')
    parser.add_argument('--title-kbps',type=int,default=None)
    args=parser.parse_args()
    explicit_titles = {}
    for item in args.title_source:
        k, v = item.split('=', 1)
        explicit_titles[k.strip()] = Path(v.strip())
    args.final_out.mkdir(parents=True,exist_ok=True)
    for part in args.part:
        ts = explicit_titles.get(part) or (release_common.resolve_title_source(part) if args.use_default_title_song else None)
        for platform in args.platform or ['233','xhs']:
            build(part,platform,args.final_out,title_source=ts,title_kbps=args.title_kbps)
