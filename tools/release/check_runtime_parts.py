"""只运行发版脚本的文本补丁；不重建资源、不发布，也不修改 data。"""
import ast
import importlib.util
import json
from pathlib import Path
import re
import sys
import zipfile

from runtime_parts import script_parts, script_text


ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'tools/dev/refactor/_out/split-release'


def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def patch_block(path):
    # 执行打包器自身的补丁语句，避免另抄一份逻辑后只证明测试副本可用。
    source = path.read_text('utf-8')
    tree = ast.parse(source)
    build = next(n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name == 'build')
    start = next(i for i, n in enumerate(build.body)
                 if ast.get_source_segment(source, n) == "files['index.html'] = html.encode('utf-8')")
    end = next(i for i, n in enumerate(build.body)
               if isinstance(n, ast.Assert) and 'title_song' in ast.get_source_segment(source, n))
    return compile(ast.Module(body=build.body[start:end], type_ignores=[]), str(path), 'exec')


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    final = load('build_final_probe', ROOT / 'tools/release/build_final_1205.py')
    gate = load('landscape_probe', ROOT / 'tools/release/force_landscape.py')
    audio = final.load_recipe('audio_patch')
    block = patch_block(ROOT / 'tools/release/build_final_1205.py')
    report = {'final': [], 'overlay': False, 'platforms': []}
    p5_xhs = None
    for part, source in final.SOURCES.items():
        html = (source / 'index.html').read_text('utf-8')
        raw = {'index.html': html.encode()}
        for name in re.findall(r'<script\b[^>]*\bsrc="([^"]+)"', html):
            if re.fullmatch(r'engine/(?:core|audio|combat)(?:_[a-h])?\.js', name):
                raw[name] = (source / name).read_text('utf-8').encode()
        for platform in ('233', 'xhs'):
            with zipfile.ZipFile(final.TEMPLATES[part + '-' + platform]) as template:
                legacy = {n: template.read(n) for n in template.namelist()
                          if n == 'index.html' or not n.startswith(('data/', 'story/', 'src/')) and n.endswith('.js')}
            files = {n: final.compile_js(value).encode() for n, value in raw.items() if n.endswith('.js')}
            ordered = re.findall(r'<script\b[^>]*\bsrc="([^"]+)"', html)
            scope = dict(vars(final), part=part, platform=platform, source=source,
                         files=files, ordered=ordered, html=html, legacy=legacy, audio=audio)
            exec(block, scope)
            for rel in ('engine/core.js', 'engine/audio.js', 'engine/combat.js'):
                assert script_parts(files, rel) == script_parts(raw, rel)
            core = script_text(files, 'engine/core.js')
            assert 'G.layoutFrame' in core
            sound = script_text(files, 'engine/audio.js')
            if platform == 'xhs':
                assert '"jojo-"' not in core and f'"jojo-{part}-first-"' in core
                assert 'window.XHS_AUDIO' in sound and 'G.res.loadScript(' not in sound
                assert ordered.index('engine/audio_xhs.js') < ordered.index('engine/audio_a.js')
                if part == 'p5':
                    p5_xhs = {name: value for name, value in files.items() if name.startswith('engine/audio')}
            else:
                assert 'window.XHS_AUDIO' not in sound
            # 使用真实平台外壳核对最后横屏门禁；这里只产出补丁结果，不生成平台交付包。
            for name in ('main.js', 'engine/touch.js'):
                files[name] = final.compile_js((source / name).read_bytes()).encode()
            for name in ('ark_support.js', 'xhs_abilities.js', 'xhs_storage.js', 'xhs_share_art.js'):
                if name in legacy:
                    files[name] = legacy[name]
            changes = gate.patch_files(files)
            checked = script_text(dict(files, **changes), 'engine/core.js')
            assert 'force-landscape-v1' in checked
            if 'G.landscapeVersion' in core:
                assert 'G.releaseLandscapeChecked=true' in checked
            try:
                gate.patch_files(dict(files, **changes))
            except ValueError as error:
                assert '重复' in str(error)
            else:
                raise AssertionError('横屏门禁没有拒绝重复补丁')
            report['final'].append({'part': part, 'platform': platform, 'parts': script_parts(files, 'engine/core.js'),
                                    'landscapeChanges': sorted(changes)})
    overlay = load('overlay_probe', ROOT / '第五部/tools/adsiq/overlay.py')
    game = OUT / 'overlay'
    game.mkdir(exist_ok=True)
    for rel in overlay.PATCHES:
        path = game / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes((overlay.SOURCE / rel).read_bytes())
        for shard in (overlay.SOURCE / rel).parent.glob(path.stem + '_[a-h].js'):
            (path.parent / shard.name).write_bytes(shard.read_bytes())
    # 支持重跑验证，不复用上一次广告覆盖后的文件。
    for name in ('ads.js', 'iq_ad.js'):
        (game / 'engine' / name).unlink(missing_ok=True)
    overlay.apply(game)
    assert 'c&&c.assist&&!c.revived?CFG.assistMul:1' in (game / 'engine/combat.js').read_text('utf-8')
    assert "if(lost&&spec.trial){result='failed';break;}" in (game / 'engine/fight.js').read_text('utf-8')
    report['overlay'] = True
    # 平台派生器必须把 audio_a 上已修改的输出送进爱奇艺流程，不能重新读取未修补的基础文件。
    derived = load('platform_probe', ROOT / '第五部/tools/release/build_platforms.py')
    derived.arklib.ESBUILD = final.ESBUILD
    base = OUT / 'platform-base'
    (base / 'engine').mkdir(parents=True, exist_ok=True)
    for name, value in p5_xhs.items():
        (base / name).write_bytes(value)
    (base / 'polyfill.js').write_bytes(b'')
    (base / 'engine/audio_xhs.js').write_bytes(b'')
    (base / 'index.html').write_text('<title>黄金之风像素剧场</title><style></style>'
        '<script src="polyfill.js"></script><script src="engine/audio_xhs.js"></script>'
        '<script src="engine/audio_a.js"></script><script src="engine/audio.js"></script>', 'utf-8')
    for platform in ('233', 'iqiyi'):
        derived.build(platform, base, OUT, 'probe')
        with zipfile.ZipFile(OUT / f'jojo5-{platform}-probe.zip') as archive:
            files = {n: archive.read(n) for n in archive.namelist()}
        sound = script_text(files, 'engine/audio.js')
        assert 'comp.connect(ctx.destination)' in sound and 'window.XHS_AUDIO' not in sound
        report['platforms'].append(platform)
    (OUT / 'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', 'utf-8')
    print('PASS：三部六种发版补丁、横屏门禁与重复拒绝、第五部广告覆盖和两种平台音频派生。')


if __name__ == '__main__':
    main()
