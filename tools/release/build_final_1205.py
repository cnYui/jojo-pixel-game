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
from runtime_parts import script_parts, script_text, transform_parts
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
BASE = Path('D:/CodeWorkSpace/jojo-landscape-1205/in')
DEST = ROOT / '发布/final1205'
ESBUILD = next(Path('D:/CodeWorkSpace/233-ads-20261129/p5-training-20261204/build-tools').rglob('esbuild.exe'))
SOURCES = {'p3': ROOT, 'p4': ROOT/'第四部/游戏', 'p5': ROOT/'第五部/游戏'}
TEMPLATES = {f'{p}-{s}': BASE/(f'{p}-xhs-base.zip' if s=='xhs' else f'{p}-233-online-{v}.zip')
             for p,v in [('p3','1.0.11'),('p4','1.0.7'),('p5','1.0.4')] for s in ['233','xhs']}


def digest(data):
    return hashlib.sha256(data).hexdigest()


def compile_js(data):
    if isinstance(data,str):
        data=data.encode('utf-8')
    return subprocess.check_output([str(ESBUILD),'--target=es2017','--legal-comments=none',
                                    '--log-level=error'], input=data).decode('utf-8').replace('\r\n','\n')


def js_object(text, marker):
    return json.JSONDecoder().raw_decode(text.split(marker,1)[1].lstrip())[0]


def load_recipe(name):
    spec=importlib.util.spec_from_file_location(name,Path('D:/CodeWorkSpace/jojo4_release/tools')/(name+'.py'))
    module=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def compact_images(data, background=False):
    cache=DEST/'cache/images'
    cache.mkdir(parents=True,exist_ok=True)
    def convert(encoded):
        raw=base64.b64decode(encoded)
        target=cache/(digest(raw)+('-bg80' if background else '')+'.txt')
        if target.exists():
            try:
                Image.open(io.BytesIO(base64.b64decode(target.read_text('ascii').split(',',1)[1]))).verify()
            except (ValueError,OSError):
                target.unlink()
        if not target.exists():
            image=Image.open(io.BytesIO(raw)).convert('RGBA')
            buffer=io.BytesIO()
            if background:
                # 沿用既有发布配方的场景 Q80 压缩；人物、头像和界面始终走无损路径。
                image.save(buffer,'WEBP',quality=80,method=4,alpha_quality=100,use_sharp_yuv=True)
            else:
                image.save(buffer,'WEBP',lossless=True,quality=100,method=4,exact=True)
            webp=buffer.getvalue()
            restored=Image.open(io.BytesIO(webp)).convert('RGBA')
            assert restored.size==image.size
            if not background:
                assert restored.tobytes()==image.tobytes()
            uri=('data:image/webp;base64,'+base64.b64encode(webp).decode()) if len(webp)<len(raw) else 'data:image/png;base64,'+encoded
            temporary=target.with_suffix('.tmp')
            temporary.write_text(uri,'ascii')
            os.replace(temporary,target)
        return target.read_text('ascii')
    text=data.decode('utf-8')
    pattern=r'data:image/png;base64,([A-Za-z0-9+/=]+)'
    unique=list(dict.fromkeys(re.findall(pattern,text)))
    with ThreadPoolExecutor(max_workers=4) as workers:
        converted=dict(zip(unique,workers.map(convert,unique)))
    return re.sub(pattern,lambda m:converted[m[1]],text).encode('utf-8')


def build(part, platform, final_out):
    key = part+'-'+platform
    source = SOURCES[part]
    with zipfile.ZipFile(TEMPLATES[key]) as old:
        legacy = {n:old.read(n) for n in old.namelist()}
    extra = {n:v for n,v in legacy.items() if n.endswith('.js') and not n.startswith(('data/','engine/','story/','src/')) and n!='main.js'}
    # 分享模块引用现有平台海报，不能只复制脚本而漏掉它实际读取的图片。
    if platform=='xhs':
        extra.update({n:v for n,v in legacy.items() if n.startswith('assets/share_art/') and not n.endswith('/')})
    extra.update({n:legacy[n] for n in ['engine/audio_xhs.js','engine/ads.js'] if n in legacy and
                  (platform=='xhs' and n=='engine/audio_xhs.js' or platform=='233' and n=='engine/ads.js')})
    html = (source/'index.html').read_text('utf-8')
    meta=js_object((source/'data/data_meta.js').read_text('utf-8'),'=')
    audio=load_recipe('audio_patch')
    audio.CACHE=str(DEST/'cache/audio')
    audio_dir=DEST/'audio'/part
    audio_stats=audio.pack_data(str(audio_dir),meta,str(source),12,music_kbps=32,sfx_kbps=32,all_music=True)
    ordered = re.findall(r'<script\b[^>]*\bsrc="([^"]+)"[^>]*></script>',html)
    assert all(not n.startswith('http') for n in ordered)
    files = {}
    proof = {}
    # 分包索引包含动态场景、音乐和人像，全部来自当前源文件。
    selected = {p.relative_to(source).as_posix():p for folder in ['data','engine','story','src']
                for p in (source/folder).rglob('*.js')}
    selected['main.js'] = source/'main.js'
    for name,path in selected.items():
        if name=='data/music/title_song.js' or name.startswith('data/_'):
            continue
        raw = path.read_bytes()
        proof[name] = digest(raw)
        files[name] = compile_js(raw).encode('utf-8')
    for name in list(files):
        if name.startswith('data/music/') or re.fullmatch(r'data/sfx(?:_\d+)?\.js',name):
            del files[name]
    for name in audio_stats['sfx_files']+audio_stats['music_files']:
        files[name]=(audio_dir/name).read_bytes()
    files['data/data_meta.js']=('window.GAME_DATA='+json.dumps(meta,ensure_ascii=False,separators=(',',':'))+';\n').encode('utf-8')
    for name,value in list(files.items()):
        if b'data:image/png;base64,' in value:
            files[name]=compact_images(value,name.startswith('data/img_scene_'))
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
    files['index.html'] = html.encode('utf-8')
    core = script_text(files, 'engine/core.js')
    if platform=='xhs':
        # 平台云存档只收集各部原有前缀；源码通用前缀会使存档被静默漏收。
        if core.count('"jojo-"') != (1 if part=='p3' else 2):
            raise ValueError('源码存档通用前缀缺失或重复')
        files.update(transform_parts(files, 'engine/core.js',
                     lambda text: text.replace('"jojo-"',json.dumps(f'jojo-{part}-first-'))))
    old_core = script_text(legacy, 'engine/core.js').replace('\r\n','\n')
    source_landscape = 'G.landscapeVersion' in core
    if not source_landscape:
        a,b = old_core.index('  G.scale = 2;'),old_core.index('  G.cam =')
        layout = old_core[a:b]
        # 旧源版仍复用历史发布布局；新源版必须保留自身经过实测的坐标转换。
        layout = layout.replace('G.W * s) G.screen.width = G.W * s;', 'G.UW) G.screen.width = G.UW;')
        layout = layout.replace('G.H * s) G.screen.height = G.H * s;', 'G.UH) G.screen.height = G.UH;')
        assert 'G.screen.width = G.UW' in layout
        def patch_layout(text):
            start,end = text.index('  G.scale = 2;'),text.index('  G.cam =')
            return text[:start]+layout+text[end:]
        files.update(transform_parts(files, 'engine/core.js', patch_layout))
    if platform=='xhs':
        audio_source = {'index.html': (source/'index.html').read_bytes()}
        audio_source.update({name:(source/name).read_text('utf-8').encode('utf-8')
                             for name in script_parts(files, 'engine/audio.js')})
        patched_audio = transform_parts(audio_source, 'engine/audio.js', audio.patch_engine)
        files.update({name:compile_js(value).encode('utf-8') for name,value in patched_audio.items()})
        pos=ordered.index(script_parts(files, 'engine/audio.js')[0])
        ordered.insert(pos,'engine/audio_xhs.js')
    elif 'engine/ads.js' not in ordered:
        ordered.insert(ordered.index('engine/fight.js'),'engine/ads.js')
    assert 'title_song' not in meta.get('audio',{}).get('music',{})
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
    if platform=='233':
        scripts+=['ark_support_cfg.js','ark_support.js']
        html=html.replace('<meta charset=', '<script async src="https://cdn.233xyx.com/h5ad/metah5ad_v1.min.js"></script>\n<meta charset=',1)
    else:
        scripts += [n for n in re.findall(r'<script\b[^>]*\bsrc="([^"]+)"',old_html)
                    if n in extra and n!='engine/audio_xhs.js' and n!='polyfill.js']
    scripts=['polyfill.js']+scripts+ordered
    if platform=='233':
        scripts+=['ark_support_hook.js']
    # 平台适配脚本在各自既有顺序下装载；正式游戏脚本仍以源码的顺序运行。
    scripts=list(dict.fromkeys(scripts))
    assert all(n in files for n in scripts), [n for n in scripts if n not in files]
    html=html.replace('</body>','\n'.join('<script src="'+n+'"></script>' for n in scripts)+'\n</body>')
    if 'rel="icon"' not in html:
        html=html.replace('</head>','<link rel="icon" href="data:,">\n</head>')
    files['index.html']=html.encode('utf-8')
    assert not re.search(r'<script(?![^>]*\bsrc=)[^>]*>',html)
    target=DEST/'in'/f'{key}.zip'
    target.parent.mkdir(parents=True,exist_ok=True)
    with zipfile.ZipFile(target,'w',zipfile.ZIP_DEFLATED,compresslevel=9) as z:
        for name,value in sorted(files.items()):
            z.writestr(zipfile.ZipInfo(name,date_time=(2026,12,5,0,0,0)),value,
                       compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
    # 最后一次修改 ZIP 必须经过统一横屏门禁；此后只读验收。
    final_target=final_out/f'{key}.zip'
    result=subprocess.check_output([sys.executable,'-B',str(ROOT/'tools/release/force_landscape.py'),
                                    str(target),str(final_target)],env=dict(os.environ,PYTHONUTF8='1'))
    record=json.loads(result)
    record.update(source_head=subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT).decode().strip(),
                  source_files=proof, audio=audio_stats, image_conversion='人物头像界面逐像素一致的无损 WebP；场景沿用发布配方 WebP Q80，尺寸不变',
                  template=str(TEMPLATES[key]),template_sha256=digest(TEMPLATES[key].read_bytes()))
    (DEST/'audit/p345').mkdir(parents=True,exist_ok=True)
    (DEST/'audit/p345'/f'{key}-build.json').write_text(json.dumps(record,ensure_ascii=False,indent=2),'utf-8')
    print(key,record['entries'],record['bytes'],record['sha256'],flush=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--part',choices=list(SOURCES),action='append',required=True)
    parser.add_argument('--platform',choices=['233','xhs'],action='append')
    parser.add_argument('--final-out',type=Path,default=DEST/'out')
    args=parser.parse_args()
    args.final_out.mkdir(parents=True,exist_ok=True)
    for part in args.part:
        for platform in args.platform or ['233','xhs']:
            build(part,platform,args.final_out)
