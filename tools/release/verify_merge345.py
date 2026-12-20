"""复用现有合同和战斗夹具验收第四部，隔离输出以免改写生产资源。"""
import argparse
import importlib.util
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'tools/_playtest/merge345/p4-fixtures'
GAME = ROOT / '第四部/游戏'


def contract():
    OUT.mkdir(parents=True, exist_ok=True)
    errors = []
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        try:
            page = browser.new_page()
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.on('console', lambda message: errors.append(message.text) if message.type == 'error' else None)
            page.goto((GAME / 'index.html').as_uri())
            page.wait_for_function('() => G.booted && G.ui.menu')
            runtime = page.evaluate('''async () => {
              G.dbg.hold = true;
              await Promise.all(Object.keys(G.D.packs).map(name => G.res.loadPack(name)));
              const D = G.D, checks = [], failures = [];
              const check = (name, ok) => { checks.push(name); if (!ok) failures.push(name); };
              for (const key of Object.keys(D.img)) {
                const image = G.image(key);
                try { await image.decode(); } catch (error) { failures.push(key + ' 解码失败'); }
                check(key + ' 图像可读', image.naturalWidth > 0 && image.naturalHeight > 0);
              }
              for (const [cid, char] of Object.entries(D.chars)) {
                const image = G.image(char.image), [w,h] = char.cell, atlas = G.atlas(cid);
                for (const [name, anim] of Object.entries(char.animations)) {
                  check(cid + ':' + name + ' 图集边界', anim.row >= 0 && anim.frames > 0 &&
                    anim.frames*w <= image.naturalWidth && (anim.row+1)*h <= image.naturalHeight);
                }
                for (const name of Object.keys(char.amap || {})) check(cid + ':' + name + ' 逻辑动作', atlas.has(name));
                for (const key of Object.values(char.heads || {}).flat()) check(cid + ':' + key + ' 头像', !!D.img[key]);
              }
              const refs = (value, path) => {
                if (!value || typeof value !== 'object') return;
                for (const [key,item] of Object.entries(value)) {
                  if (key === 'image' && typeof item === 'string') check(path + ':' + item, !!D.img[item]);
                  else if (key === 'images' && Array.isArray(item)) item.forEach(id => check(path + ':' + id, !!D.img[id]));
                  else if (item && typeof item === 'object') refs(item, path + '/' + key);
                }
              };
              for (const key of ['props','scene','bg','ui','font','fxtex']) refs(D[key], key);
              for (const [name,word] of Object.entries(D.ui.sfx)) if (word.text) {
                check(name + ' 登记文字字形', [...word.text].every(ch => G.f16.has(ch)));
                const canvas = G.mkCanvas(640,360), rendered = G.uifx.sfx(name, {x:320,y:180});
                rendered.t = .2;
                G.uifx.drawWord(canvas.g, rendered);
                check(name + ' 文字实际绘制', canvas.g.getImageData(0,0,640,360).data.some((v,i) => i%4===3 && v));
              }
              check('合同审查没有缺图或缺字', !G.dbg.missingImg.size && !G.dbg.missingGlyph.size);
              for (const [id,stage] of Object.entries(G.STAGES)) {
                check(id + ' 背景', !stage.bg || !!D.bg[stage.bg] || ['black','radial','menace'].includes(stage.bg));
                check(id + ' 配乐', !stage.music || !!D.audio.music[stage.music]);
              }
              const chapters = ['prologue', ...Array.from({length:11}, (_,i) => 'ch'+(i+1)), 'final'];
              for (const key of chapters) check(key + ' 章节注册', typeof G.STORY[key] === 'function');
              return {checks, failures, images:Object.keys(D.img), chars:Object.keys(D.chars),
                stages:Object.keys(G.STAGES), fx:Object.keys(G.FX),
                sfx:[...Object.keys(D.audio.sfx), ...Object.values(D.audio.sfx).map(value => value.group).filter(Boolean)], music:D.audio.music,
                words:Object.keys(D.ui.sfx), translations:D.jpWords.translations};
            }''')
        finally:
            browser.close()
    spec = importlib.util.spec_from_file_location('asset_contract', ROOT / 'tools/dev/full/test_asset_contract.py')
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    # 第四部在章节顶层注册地图、日文表和特效；按正式注册结果审查静态引用。
    failures = list(runtime.pop('failures'))
    checks = runtime.pop('checks')
    # 招式和敌人搬到 src/ 后，里面的静态引用同样要查。
    p4_html = (GAME / 'index.html').read_text('utf-8')
    p4_shared = [ROOT / m for m in re.findall(r'<script\b[^>]*\bsrc="\.\./\.\./((?:src|story)/shared/[^"]+)"', p4_html)]
    for path in [*sorted((GAME / 'story').glob('p4_*.js')), *sorted((GAME / 'src').rglob('*.js')), *p4_shared]:
        source = module.strip_comments(path.read_text('utf-8'))
        for method, keys in [('setStage', 'stages'), ('fx', 'fx'), ('sfx', 'sfx'), ('music', 'music')]:
            for match in re.finditer(r'\.' + method + r'\(\s*(' + module.STR + ')', source):
                if method == 'sfx' and source[max(0,match.start()-4):match.start()] == 'uifx':
                    continue
                key = module.literal(match[1])
                if key is not None:
                    name = path.name + ':' + method + ':' + key
                    checks.append(name)
                    if key not in runtime[keys]:
                        failures.append(name)
        for match in re.finditer(r'\.sfxText\(\s*(' + module.STR + ')', source):
            key = module.literal(match[1])
            if key is None:
                continue
            translated = runtime['translations'].get(key, key)
            if translated == key:
                for original in sorted(runtime['translations'], key=len, reverse=True):
                    translated = translated.replace(original, runtime['translations'][original])
            checks.append(path.name + ':拟声字:' + key)
            if translated not in runtime['words']:
                failures.append(path.name + ':拟声字:' + key + ' -> ' + translated)
    for key, music in runtime['music'].items():
        checks.append(key + ' 配乐文件')
        if not (GAME / music['file']).is_file():
            failures.append(key + ' 配乐文件缺失')
    failures.extend(errors)
    report = dict(ok=not failures, checks=len(checks), failures=failures, errors=errors,
                  counts={key:len(runtime[key]) for key in ['images','chars','stages','fx','sfx','music']},
                  boundary='实际运行数据的图像、图集、动作、头像和注册合同；静态字面量引用另核对，动态剧情由键盘路线验证。')
    (OUT / 'asset-contract.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), 'utf-8')
    print(json.dumps(report, ensure_ascii=False))
    return int(not report['ok'])


def combat():
    source = ROOT / 'tools/dev/p5'
    OUT.mkdir(parents=True, exist_ok=True)
    for name in ['test_combat.py', 'test_specials.py', 'stubs.js', 'demo.js', 'specials.js']:
        shutil.copyfile(source / name, OUT / name)
    for name in ['arena.html', 'specials.html']:
        def resolve(match):
            relative = match[1]
            file = (source / relative).resolve()
            # shared 必须从根取，不能被同名的第四部本地脚本遮蔽。
            if relative.startswith('../../../engine/') and not relative.startswith('../../../engine/shared/'):
                file = GAME / relative.removeprefix('../../../')
            # 第四部的招式表和第三部按同一套 src/ 文件名拆分。
            if relative.startswith('../../../src/') and not relative.startswith('../../../src/shared/'):
                cand = GAME / relative.removeprefix('../../../')
                if cand.exists():
                    file = cand
                else:
                    sh_p45 = ROOT / 'src/shared/p45' / relative.removeprefix('../../../src/')
                    sh_all = ROOT / 'src/shared' / relative.removeprefix('../../../src/')
                    file = sh_p45 if sh_p45.exists() else sh_all
            # 本地断言脚本须用隔离副本，才能补齐第四部专有的事件观察器。
            if relative in ['stubs.js', 'demo.js', 'specials.js']:
                file = OUT / relative
            return 'src="' + file.as_uri() + '"'
        html = re.sub(r'src="([^"]+)"', resolve, (source / name).read_text('utf-8'))
        # 第四部横屏源码要求画布在旋转根容器内；夹具资源与断言保持原样。
        html = html.replace('<canvas id="screen"></canvas>', '<div id="rot"><canvas id="screen"></canvas></div>')
        (OUT / name).write_text(html, 'utf-8')
    with (OUT / 'stubs.js').open('a', encoding='utf-8') as file:
        file.write('\nG.P4 = {chapterSkill() { return false; }}; G.p4Ach = {combatEvent() {}, fightWon() {}};\n')
    demo = (OUT / 'demo.js').read_text('utf-8')
    # 第四部保留 L+J 地火柱；断言仍检查实际产生的地面危险区。
    demo = demo.replace("await tap('technique',10);", "await hold('guard',true,2);await tap('attack',10);")
    (OUT / 'demo.js').write_text(demo, 'utf-8')
    codes = []
    for script, folder in [('test_combat.py', 'combat'), ('test_specials.py', 'specials')]:
        codes.append(subprocess.run([sys.executable, '-B', str(OUT / script), '--out', str(OUT / folder)],
                                    cwd=ROOT, env=dict(os.environ, PYTHONUTF8='1')).returncode)
    return int(any(codes))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('suite', choices=['contract', 'combat'])
    args = parser.parse_args()
    sys.exit(contract() if args.suite == 'contract' else combat())
