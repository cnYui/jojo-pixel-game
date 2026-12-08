"""从正式页面逐帧检查日文大招名；--audit 保存修复前现状，--out 指定仓库外证据目录。"""
import argparse
import base64
import functools
import hashlib
import http.server
import io
import json
import re
import subprocess
import threading
from pathlib import Path

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

GAME = Path(__file__).resolve().parents[2] / '游戏'
EXPECTED = {
    'jotaro': 'スタープラチナ', 'jotaro_ts': 'スタープラチナ・ザ・ワールド',
    'kakyoin': 'エメラルドスプラッシュ', 'avdol': 'クロスファイヤーハリケーン',
    'polnareff': 'シルバーチャリオッツ', 'joseph': '波紋疾走（オーバードライブ）',
    'joseph_old': 'ハーミットパープル', 'iggy': 'ザ・フール',
    'josuke': 'クレイジー・ダイヤモンド', 'okuyasu': 'ザ・ハンド', 'fin_okuyasu': 'ザ・ハンド',
    'koichi': 'エコーズ', 'koichi_act2': 'エコーズ ACT2',
    'koichi_act3': 'エコーズ ACT3 スリー・フリーズ', 'rohan': 'ヘブンズ・ドアー',
    'photo8': 'スタープラチナ', 'yuya': 'ハイウェイ・スター',
    'mikitaka': 'アース・ウインド・アンド・ファイヤー',
    'p4_koichi_act2': 'エコーズ ACT2',
    'p4_killerqueen': 'キラークイーン', 'p4_sha': 'シアーハートアタック',
    'p4_bites_dust': 'キラークイーン バイツァ・ダスト',
    'w6_hg_splash': 'エメラルドスプラッシュ',
}
PRIVATE = {
    'p4_ch7_fights': ['armBlast', 'coinBomb'],
    'p4_ch10_fights': ['cableSwing', 'superflyTick'],
    'p4_final': ['segE'],
    'p4_final_a': ['whiteBurst', 'beatHayatoBomb'],
    'p4_final_fights_a': ['bombs', 'bubbles'],
    'p4_ch11': ['whiteOut'],
}


def check_glyphs(page):
    # 与经目视确认的原始字形逐像素比较；存在元数据但烘焙成方块也会失败。
    reference = json.loads(Path(__file__).with_name('p4_special_jp_names_glyphs.json').read_text(encoding='utf-8'))
    fonts = page.evaluate('''() => Object.fromEntries([12,16].map(size => {
      const m = G.D.jpWords.font[size]; return [size,{meta:m,image:G.D.img[m.image],ready:G.ready(G.image(m.image))}];
    }))''')
    for size, chars in reference.items():
        assert fonts[size]['ready'], f'{size}px 日文字库未加载'
        meta = fonts[size]['meta']
        # 图集的颜色不可代替透明度，直接从 PNG alpha 检查实际字形。
        atlas = Image.open(io.BytesIO(base64.b64decode(fonts[size]['image'].split(',')[1]))).convert('RGBA')
        for ch, expected in chars.items():
            x, y, width = meta['glyphs'][ch]
            tile = atlas.crop((x,y,x+width,y+meta['lh'])).getchannel('A')
            assert hashlib.sha256(tile.tobytes()).hexdigest() == expected, f'{size}px 缺字或方块：{ch}'


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


def image(data):
    return Image.open(io.BytesIO(base64.b64decode(data.split(',')[1]))).convert('RGB')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', required=True, type=Path)
    parser.add_argument('--audit', action='store_true')
    parser.add_argument('--baseline-ref', default='4cdcd24', help='现状回放使用修复前提交，提交后也能复现')
    parser.add_argument('--only', default='', help='仅重跑指定编号前缀，默认穷举全部入口')
    args = parser.parse_args()
    out = args.out.resolve()
    if out.is_relative_to(GAME.parents[1]):
        raise SystemExit('测试输出必须在仓库外')
    out.mkdir(parents=True, exist_ok=True)
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(GAME)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    report = {'audit': args.audit, 'errors': [], 'cases': [], 'failures': []}
    tiles = []
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
            page = browser.new_page(viewport={'width': 640, 'height': 360}, device_scale_factor=1)
            page.set_default_navigation_timeout(120000)
            page.set_default_timeout(120000)
            page.on('pageerror', lambda error: report['errors'].append(str(error)))
            page.on('console', lambda msg: report['errors'].append(msg.type + ': ' + msg.text)
                    if msg.type in ('warning', 'error') else None)
            page.on('requestfailed', lambda req: report['errors'].append(req.url + ': ' + str(req.failure)))
            def instrument(route, request):
                relative = request.url.split('/story/')[1].split('?')[0]
                name = '第四部/游戏/story/' + relative
                source = subprocess.check_output(['git','show',args.baseline_ref + ':' + name], cwd=GAME.parents[1]).decode('utf-8') if args.audit else (GAME / 'story' / relative).read_text(encoding='utf-8')
                stem = Path(relative).stem
                export = '\nObject.assign(window.__jpPrivate || (window.__jpPrivate = {}), {' + ','.join(PRIVATE[stem]) + '});\n'
                at = source.rfind('})();')
                route.fulfill(body=source[:at] + export + source[at:],content_type='text/javascript')
            if args.audit:
                # 从本次工作树的 HEAD 回放修复前版本，避免后续改动污染现状证据。
                prefix = '第四部/游戏/'
                changed = subprocess.check_output(['git','diff',args.baseline_ref,'--name-only','-z'], cwd=GAME.parents[1]).decode().split('\0')
                for name in changed:
                    if name.startswith(prefix) and subprocess.run(['git','cat-file','-e',args.baseline_ref + ':' + name],cwd=GAME.parents[1],stderr=subprocess.DEVNULL).returncode == 0:
                        body = subprocess.check_output(['git','show',args.baseline_ref + ':' + name], cwd=GAME.parents[1])
                        page.route('**/' + name[len(prefix):] + '*', lambda route, request, body=body, name=name:
                                   route.fulfill(body=body, content_type='text/html' if name.endswith('.html') else 'text/javascript'))
            # 只在测试响应中暴露原函数，生产文件无需增加调试入口。
            for stem in PRIVATE:
                page.route('**/story/' + stem + '.js', instrument)
            page.goto(f'http://127.0.0.1:{server.server_port}/index.html?autotest=1')
            page.wait_for_function('window.G && G.booted && G.ui.menu')
            page.add_script_tag(path=str(Path(__file__).with_suffix('.js')))
            inventory = page.evaluate('jpNamesTest.inventory()')
            if not args.audit:
                check_glyphs(page)
            report['inventory'] = inventory
            for entry in inventory:
                if not entry['id'].startswith(args.only):
                    continue
                page.evaluate('id => jpNamesTest.prepare(id)', entry['id'])
                page.keyboard.down('u')
                page.evaluate('jpNamesTest.tick(1)')
                page.keyboard.up('u')
                if entry['kind'] == 'direct':
                    page.evaluate('id => jpNamesTest.fire(id)',entry['id'])
                frames, shot, samples = [], None, []
                recorded = page.evaluate('jpNamesTest.record()')
                samples = recorded['samples']
                for frame in recorded['frames']:
                    if frame['frame'] % 5 == 0:
                        frames.append(image(frame['data']).resize((1920,1080), Image.Resampling.NEAREST))
                    if frame['cut'] and (frame.get('cutT') or 0) >= .25 and shot is None:
                        shot = image(frame['data'])
                drawn = page.evaluate('window.__jpDrawn')
                key = entry['title'] or entry['cid']
                if entry['cid'] == 'joseph_old':
                    key = 'joseph_old'
                if entry['id'] == 'story-b05_lovedeluxe':
                    key = 'koichi_act2'
                expected = EXPECTED[key]
                expected_set = {expected}
                if entry['id'] == 'direct-final-act3':
                    expected_set.add(EXPECTED['jotaro_ts'])
                if entry['id'] == 'direct-final-repair':
                    expected_set.add(EXPECTED['p4_killerqueen'])
                missing = page.evaluate('[...G.dbg.missingGlyph]')
                row = {**entry, 'expected': expected, 'drawn': sorted(set(drawn)), 'missingGlyph': missing,
                       'samples': samples, 'poses': sorted(set(page.evaluate('window.__jpPoses')))}
                report['cases'].append(row)
                if shot is None:
                    shot = image(page.evaluate('G.screen.toDataURL()'))
                shot.save(out / (entry['id'] + '.png'))
                tiles.append((entry['id'], shot))
                if frames:
                    frames[0].save(out / (entry['id'] + '.gif'), save_all=True, append_images=frames[1:],
                                   duration=[80,80,90] * (len(frames)//3) + [80] * (len(frames)%3), loop=0)
                if not args.audit:
                    if not drawn or set(drawn) != expected_set or not re.search('[\u3040-\u30ff]',expected):
                        report['failures'].append(entry['id'] + ': 名条不符 ' + repr(sorted(set(drawn))))
                    if missing:
                        report['failures'].append(entry['id'] + ': 缺字 ' + ''.join(missing))
                    if samples[-1]['cine'] or samples[-1]['state'] not in ('idle','walk') or len(samples) >= 1200:
                        report['failures'].append(entry['id'] + ': 收招未结束')
                    if entry['id'] in ('kit-jotaro','direct-ora-module'):
                        assert {'intro','dash','rush','fin'}.issubset(row['poses']), '欧拉模组缺少实际动作段'
                print(entry['id'], entry.get('title'), repr(sorted(set(drawn))), flush=True)
            if not args.audit:
                report['lifecycle'] = page.evaluate('jpNamesTest.lifecycle()')
            if report['errors']:
                report['failures'].append('页面 warning/error: ' + repr(report['errors']))
            browser.close()
    except Exception as error:
        report['failures'].append(str(error))
        raise
    finally:
        server.shutdown()
        (out / 'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    overview = Image.new('RGB', (1280, ((len(tiles)+1)//2)*390), '#151020')
    draw = ImageDraw.Draw(overview)
    for i, (name, tile) in enumerate(tiles):
        x, y = i % 2 * 640, i // 2 * 390
        draw.text((x+8,y+5),name,fill='white')
        overview.paste(tile,(x,y+25))
    overview.save(out / 'overview-p4.png')
    if report['failures']:
        raise SystemExit('\n'.join(report['failures']))


if __name__ == '__main__':
    main()
