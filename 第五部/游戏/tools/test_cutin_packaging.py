"""复用正式收集表达式，并在 Chromium 打开内嵌单 HTML，防止新图只在源码目录生效。"""
import ast
import json
from pathlib import Path
import re
import tempfile
import zipfile

from playwright.sync_api import sync_playwright

from build_pixel_cutins import GAME

REPO = GAME.parents[1]
OUT = GAME / 'tools/_out/packaging'
NAMES = {'data/img_pixel_cutins.js', 'engine/pixel-cutins.js'}


def expression(script, function, name):
    tree = ast.parse(script.read_text('utf-8-sig'))
    body = next(node for node in tree.body if isinstance(node, ast.FunctionDef) and node.name == function)
    value = next(node.value for node in ast.walk(body) if isinstance(node, ast.Assign)
                 and any(isinstance(target, ast.Name) and target.id == name for target in node.targets))
    return compile(ast.Expression(value), str(script), 'eval')


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    selected = eval(expression(REPO / 'tools/release/build_final_1205.py', 'build', 'selected'), {'source': GAME})
    for shared in (REPO / 'engine/shared').glob('*.js'):
        selected.setdefault('engine/' + shared.name, shared)
    # 派生器输入是已收集的 JS 基础包；隔离它，避免把测试报告目录也当作待发布文件。
    with tempfile.TemporaryDirectory(dir=OUT, prefix='derived-') as temp:
        base = Path(temp)
        for name in NAMES:
            path = base / name
            path.parent.mkdir(parents=True, exist_ok=True)
            src = GAME / name if (GAME / name).exists() else selected[name]
            path.write_bytes(src.read_bytes())
        derived = eval(expression(REPO / '第五部/tools/release/build_platforms.py', 'build', 'files'), {'base': base})
        assert NAMES <= selected.keys() and NAMES <= derived.keys(), '正式打包器漏收立绘代码或数据'
    html = (GAME / 'index.html').read_text('utf-8')
    scripts = [s.removeprefix('../../').replace('engine/shared/', 'engine/') for s in re.findall(r'<script\b[^>]*src="([^"]+)"[^>]*></script>', html)]
    assert all(scripts.count(name) == 1 for name in NAMES)
    # ZIP 仅为正式收集器探针，不包含平台适配，不作为发布包提交。
    probe = OUT / 'p5-cutin-collector-probe.zip'
    with zipfile.ZipFile(probe, 'w', zipfile.ZIP_DEFLATED) as archive:
        for name in sorted(NAMES):
            archive.write(selected[name], name)
    with zipfile.ZipFile(probe) as archive:
        assert archive.testzip() is None
        assert all(archive.read(name) == selected[name].read_bytes() for name in NAMES)
    extra = sorted(p.relative_to(GAME).as_posix() for p in (GAME / 'data').rglob('*.js')
                   if p.relative_to(GAME).as_posix() not in scripts and p.name != 'title_song.js')

    def inline(match):
        name = match[1]
        names = [name] + extra if name == 'data/img_core.js' else [name]
        return '\n'.join('<script>\n' + (GAME / item).resolve().read_text('utf-8').replace('</script', '<\\/script') + '\n</script>' for item in names)

    single = re.sub(r'<script\b[^>]*src="([^"]+)"[^>]*></script>', inline, html)
    assert not re.search(r'<script\b[^>]*\bsrc=', single)
    target = OUT / 'p5-single.html'
    target.write_text(single, encoding='utf-8', newline='\n')
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True)
        page = browser.new_page(viewport={'width':640, 'height':360})
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type in ('warning','error') else None)
        page.goto(target.as_uri())
        page.wait_for_function('window.G?.booted')
        decoded = page.evaluate("""async () => {
          const ids=Object.keys(G.D.pixelCutins);
          return Promise.all(ids.map(async id=>({id,cut:!!await G.pixelCutins.load(id),vs:!!await G.pixelCutins.load(id,'vs')})));
        }""")
        browser.close()
    assert decoded and all(item['cut'] and item['vs'] for item in decoded) and not errors, (decoded,errors)
    report = {'ok':True, 'selected':sorted(NAMES), 'singleHtmlBytes':target.stat().st_size, 'decoded':decoded, 'errors':errors}
    (OUT / 'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2), encoding='utf-8')
    print('PASS：正式最终包与 233 派生收集器、ZIP 字节一致、单 HTML 浏览器启动与立绘解码')


if __name__ == '__main__':
    main()
