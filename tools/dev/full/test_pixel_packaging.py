"""执行现有平台包收集表达式，并在浏览器启动包含全部图片数据的单文件版本。"""
import argparse
import ast
import json
import os
from pathlib import Path
import re
import zipfile
import sys

ROOT = Path(__file__).resolve().parents[3]
REQUIRED = {'engine/shared/pixel-cutins.js', 'data/img_pixel_cutins.js'}
sys.path.insert(0, str(ROOT / 'tools'))
from missing_art import read_meta, validate


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--out', type=Path, default=ROOT / 'tools/_playtest/cutin-p3/packaging')
    ap.add_argument('--static-only', action='store_true', help='只验证收集器、ZIP 与内联内容，跳过 Playwright')
    args = ap.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    validate(3, read_meta(ROOT).get('missingArt', {}))
    # 只执行平台打包器原有文件枚举，不读取该旧脚本引用的其他工作目录和平台配置。
    tree = ast.parse((ROOT / 'tools/release/build_final_1205.py').read_text('utf-8'))
    build = next(n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name == 'build')
    expression = next(n.value for n in ast.walk(build) if isinstance(n, ast.Assign)
                      and any(isinstance(t, ast.Name) and t.id == 'selected' for t in n.targets))
    files = eval(compile(ast.Expression(expression), '<平台包收集器>', 'eval'), {'source': ROOT})
    assert REQUIRED <= files.keys(), '233 最终包收集器漏收像素立绘'
    tree = ast.parse((ROOT / 'tools/dev/make_demo.py').read_text('utf-8'))
    collect = next(n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name == 'collect')
    scope = {'os': os, 'GAME': str(ROOT), 'EXCLUDE_MUSIC': {'title_song.js'}}
    exec(compile(ast.Module(body=[collect], type_ignores=[]), '<体验版收集器>', 'exec'), scope)
    assert REQUIRED <= dict(scope['collect']()).keys(), '体验版收集器漏收像素立绘'
    archive = args.out / 'pixel-collector-probe.zip'
    with zipfile.ZipFile(archive, 'w', zipfile.ZIP_DEFLATED) as output:
        for name in sorted(REQUIRED):
            output.write(files[name], name)
    with zipfile.ZipFile(archive) as output:
        assert output.testzip() is None
        for name in REQUIRED:
            assert output.read(name) == files[name].read_bytes()
    html = (ROOT / 'index.html').read_text('utf-8')
    scripts = re.findall(r'<script\s+src="([^"]+)"></script>', html)
    assert REQUIRED <= set(scripts)
    extra = [p for p in sorted((ROOT / 'data').glob('img_*.js')) if p.relative_to(ROOT).as_posix() not in scripts]
    extra += [p for p in sorted((ROOT / 'data').glob('sfx_*.js')) if p.relative_to(ROOT).as_posix() not in scripts]
    extra += [ROOT / 'data/music/title.js']

    def inline(path):
        # </script> 必须转义，防止内联 JS 字符串被 HTML 解析器提前截断。
        return '<script>\n' + path.read_text('utf-8').replace('</script', '<\\/script') + '\n</script>'

    def replace(match):
        path = ROOT / match[1]
        return inline(path) + (''.join(inline(p) for p in extra) if match[1] == 'data/img_core.js' else '')

    single = args.out / 'pixel-single-file.html'
    single.write_text(re.sub(r'<script\s+src="([^"]+)"></script>', replace, html), encoding='utf-8', newline='\n')
    assert 'missingArt' in single.read_text('utf-8'), '单文件版本漏收缺图登记表'
    if args.static_only:
        print('PASS 平台与体验版收集器、ZIP 字节回读、缺图登记内联；未运行浏览器')
        return
    errors, requests = [], []
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True)
        page = browser.new_page()
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type in ('warning', 'error') else None)
        page.on('request', lambda r: requests.append(r.url) if not r.url.startswith(('data:', 'blob:')) else None)
        page.goto(single.resolve().as_uri() + '?autotest=1')
        page.wait_for_function('G.booted', timeout=60000)
        images = page.evaluate("""async()=>{
          const ids=Object.keys(G.D.pixelCutins.characters), result=[];
          for(const id of ids)for(const pose of ['cutin','vs']){
            const im=await G.pixelCutins.load(id,pose);result.push({id,pose,ok:!!im});
          }
          return result;
        }""")
        browser.close()
    assert all(x['ok'] for x in images), images
    assert not errors, errors
    assert len(requests) == 1, '单文件版本仍在请求外部文件：' + repr(requests[1:])
    result = {'ok': True, 'platformCollector': True, 'demoCollector': True, 'singleFileBoot': True,
              'imageLoads': images, 'errors': errors, 'requests': requests,
              'boundary': 'ZIP 是新增文件收集探针；未构建、提交或发布平台发行包。'}
    (args.out / 'report.json').write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print('通过：平台与体验版收集器、ZIP 字节回读、单文件启动与全部立绘解码；零额外文件请求。')


if __name__ == '__main__':
    main()
