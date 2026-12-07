"""在正式第五部页面逐个释放必杀，检查实际文字、字形和可见时间；产物目录由调用方指定。"""
import argparse
import functools
import io
import json
import subprocess
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
GAME = HERE.parents[1] / '游戏'
NAMES = {
    'giorno': 'ゴールド・エクスペリエンス',
    'bucciarati': 'スティッキィ・フィンガーズ',
    'abbacchio': 'ムーディー・ブルース',
    'mista': 'セックス・ピストルズ',
    'narancia': 'エアロスミス',
    'fugo': 'パープル・ヘイズ',
    'trish': 'スパイス・ガール',
    'requiem': 'ゴールド・エクスペリエンス・レクイエム',
    'doppio': 'エピタフ',
    'koichi': 'エコーズ ACT3 スリー・フリーズ',
    'jotaro': 'スタープラチナ',
    'kakyoin': 'エメラルドスプラッシュ',
    'avdol': 'クロスファイヤーハリケーン',
    'joseph': '波紋疾走（オーバードライブ）',
    'polnareff': 'シルバーチャリオッツ',
    'iggy': 'ザ・フール',
}
STANDS = {
    'blacksabbath': 'ブラック・サバス', 'softmachine': 'ソフト・マシーン',
    'kraftwork': 'クラフト・ワーク', 'littlefeet': 'リトル・フィート',
    'mirrorman': 'マン・イン・ザ・ミラー', 'gratefuldead': 'ザ・グレイトフル・デッド',
    'beachboy': 'ビーチ・ボーイ', 'babyface': 'ベイビィ・フェイス',
    'whitealbum': 'ホワイト・アルバム', 'clash': 'クラッシュ',
    'talkinghead': 'トーキング・ヘッド', 'kingcrimson': 'キング・クリムゾン',
    'metallica': 'メタリカ', 'greenday': 'グリーン・ディ', 'oasis': 'オアシス',
}


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def do_GET(self):
        if self.path == '/favicon.ico':
            self.send_response(204)
            self.end_headers()
        else:
            super().do_GET()


def run(args):
    args.out.mkdir(parents=True, exist_ok=True)
    report = {'baseline': args.baseline, 'results': [], 'errors': []}
    server = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=str(GAME)))
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    overview = []
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
            page = browser.new_page(viewport={'width': 1920, 'height': 1080})
            page.on('pageerror', lambda error: report['errors'].append(str(error)))
            page.on('console', lambda msg: report['errors'].append(msg.text) if msg.type in ('warning', 'error') else None)
            page.on('response', lambda res: report['errors'].append(f'{res.status} {res.url}') if res.status >= 400 else None)
            if args.baseline:
                # 改完后仍能复查提交前的真实页面；夹具和浏览器操作保持完全相同。
                root = GAME.parents[1]
                changed = subprocess.check_output(['git', '-c', 'core.quotepath=false', 'diff', '--name-only'], cwd=root).decode().splitlines()
                old = {file.removeprefix('第五部/游戏/'): subprocess.check_output(['git', 'show', 'HEAD:' + file], cwd=root)
                       for file in changed if file.startswith('第五部/游戏/')}
                from urllib.parse import unquote, urlparse
                def original(route):
                    file = unquote(urlparse(route.request.url).path).lstrip('/') or 'index.html'
                    if file in old:
                        route.fulfill(body=old[file], content_type='text/html; charset=utf-8' if file.endswith('.html') else 'text/javascript; charset=utf-8')
                    else:
                        route.continue_()
                page.route('**/*', original)
            page.goto(f'http://127.0.0.1:{server.server_port}/')
            page.wait_for_function('window.G?.booted && G.ui.menu?.t > .3')
            page.add_script_tag(path=str(HERE / 'special_jp_names.js'))
            for cid, expected in NAMES.items():
                result = page.evaluate('id => JpNames.prepare(id)', cid)
                frames, timeline, cutshot, cut_seen, cut_ended = [], [], None, False, False
                result['expected'] = expected
                result['failures'] = []
                if not args.baseline:
                    glyphs = page.evaluate('text => JpNames.glyphs(text)', expected)
                    result['glyphs'] = glyphs
                    result['failures'].extend(glyphs['failures'])
                    if glyphs['width'] * glyphs['scale'] > 608.01:
                        result['failures'].append('文字越出斜条')
                if not result['hasSpecial']:
                    result['failures'].append('没有必杀入口')
                # 玩家按 U 进入正常输入管线；其他角色也通过正式战斗上下文释放。
                page.keyboard.press('u')
                if args.gifs:
                    frames.append(Image.open(io.BytesIO(page.screenshot())).convert('RGB'))
                for frame in range(0, 390, 5):
                    page.evaluate('JpNames.step(5)')
                    sample = page.evaluate('JpNames.sample()')
                    timeline.append({'frame': frame + 5, **sample})
                    if args.gifs and not cut_ended:
                        frames.append(Image.open(io.BytesIO(page.screenshot())).convert('RGB'))
                    if sample['cut']:
                        cut_seen = True
                    elif cut_seen:
                        cut_ended = True
                    if sample['cut']:
                        if cutshot is None and sample['t'] >= .35:
                            cutshot = args.out / f'{cid}-cutin.png'
                            page.screenshot(path=str(cutshot))
                            overview.append((cid, Image.open(cutshot).convert('RGB')))
                    if frame > 100 and not sample['cine']:
                        break
                actual = sorted({draw['text'] for sample in timeline for draw in sample['drawn']})
                result['actual'] = actual
                result['timeline'] = timeline
                result['screenshot'] = str(cutshot) if cutshot else None
                result['visibleFrames'] = [sample['frame'] for sample in timeline if sample['drawn']]
                if actual != [expected]:
                    result['failures'].append(f'实际切入文字 {actual} != {expected}')
                if not any('\u3040' <= ch <= '\u30ff' for text in actual for ch in text):
                    result['failures'].append('没有假名')
                missing = sorted({ch for sample in timeline for ch in sample['missingGlyph']})
                result['missingGlyph'] = missing
                if missing:
                    result['failures'].append('字库缺字：' + ''.join(missing))
                if any(sample['events'] for sample in timeline):
                    result['failures'].append('引擎记录异常')
                if not any(sample['cut'] and sample['t'] >= .35 for sample in timeline):
                    result['failures'].append('没有实际切入')
                if timeline[-1]['cine']:
                    result['failures'].append('必杀没有收招')
                if cid == 'jotaro' and not {'intro', 'dash', 'rush', 'fin'} <= {sample['phase'] for sample in timeline}:
                    result['failures'].append('白金之星未经过四段演出')
                if frames:
                    frames[0].save(args.out / f'{cid}.gif', save_all=True, append_images=frames[1:], duration=83, loop=0)
                report['results'].append(result)
                print(cid, result['actual'], '现状' if args.baseline else ('通过' if not result['failures'] else result['failures']), flush=True)
            # 每场剧情的每种自定义 Boss 招式均执行实际入口，不能拿摆替身动作代替释放。
            configs = page.evaluate('JpNames.bosses()')
            boss_results = []
            for config in configs:
                for move in config['moves']:
                    result = page.evaluate('([config, move]) => JpNames.boss(config, move)', [config, move])
                    page.evaluate('JpNames.step(24)')
                    sample = page.evaluate('JpNames.sample()')
                    expected = STANDS[config['stand']]
                    actual = sorted({draw['text'] for draw in sample['drawn']})
                    failures = [] if actual == [expected] and result['accepted'] else ['Boss 名条缺失或内容错误']
                    shot = args.out / (result['id'].replace(':', '-') + '.png')
                    page.screenshot(path=str(shot))
                    if not args.baseline:
                        failures.extend(page.evaluate('text => JpNames.glyphs(text)', expected)['failures'])
                    boss_results.append({**result, 'actual': actual, 'expected': expected, 'failures': failures, 'screenshot': str(shot)})
            report['bosses'] = boss_results
            print('Boss招式', len(boss_results), '缺名', sum(bool(result['failures']) for result in boss_results), flush=True)
            mechanisms = []
            fields = {'blacksabbath': ['nextMechanism'], 'softmachine': ['nextMechanism'],
                      'littlefeet': ['nextMechanism'], 'mirrorman': ['nextMechanism'],
                      'beachboy': ['nextMechanism'], 'babyface': ['nextMechanism'],
                      'whitealbum': ['nextMechanism'], 'talkinghead': ['reverseNext'],
                      'kingcrimson': ['eraseNext'], 'metallica': ['nextMechanism', 'bladeNext'],
                      'greenday': ['nextMechanism'], 'oasis': ['nextMechanism']}
            for config in configs:
                names = list(fields.get(config['stand'], []))
                if config['id'] == 'b_p5_final_5':
                    names.extend(['counterAt', 'clash'])
                for field in names:
                    result = page.evaluate('([config, field]) => JpNames.mechanism(config, field)', [config, field])
                    page.evaluate('JpNames.step(24)')
                    sample = page.evaluate('JpNames.sample()')
                    actual = sorted({draw['text'] for draw in sample['drawn']})
                    expected = NAMES['doppio'] if field == 'counterAt' else NAMES['requiem'] if field == 'clash' else STANDS[config['stand']]
                    shot = args.out / (result['id'].replace(':', '-') + '.png')
                    page.screenshot(path=str(shot))
                    mechanisms.append({**result, 'actual': actual, 'expected': expected, 'failures': [] if actual == [expected] else ['专属演出缺名'], 'screenshot': str(shot)})
            report['mechanisms'] = mechanisms
            print('专属演出', len(mechanisms), '缺名', sum(bool(result['failures']) for result in mechanisms), flush=True)
            allies = []
            for cid in list(NAMES)[:9]:
                result = page.evaluate('id => JpNames.ally(id)', cid)
                page.evaluate('JpNames.step(24)')
                sample = page.evaluate('JpNames.sample()')
                actual = sorted({draw['text'] for draw in sample['drawn']})
                shot = args.out / f'ally-{cid}.png'
                page.screenshot(path=str(shot))
                allies.append({**result, 'expected': NAMES[cid], 'actual': actual, 'failures': [] if actual == [NAMES[cid]] else ['队友缺名'], 'screenshot': str(shot)})
            used = page.evaluate('JpNames.copy()')
            page.evaluate('JpNames.step(24)')
            actual = sorted({draw['text'] for draw in page.evaluate('JpNames.sample()')['drawn']})
            shot = args.out / 'abbacchio-copy-u.png'
            page.screenshot(path=str(shot))
            allies.append({'id': 'abbacchio-copy-u', 'expected': NAMES['mista'], 'actual': actual, 'failures': [] if used and actual == [NAMES['mista']] else ['复制必杀缺名'], 'screenshot': str(shot)})
            report['allies'] = allies
            print('队友和复制必杀', len(allies), '缺名', sum(bool(result['failures']) for result in allies), flush=True)
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
    if overview:
        sheet = Image.new('RGB', (640 * 4, 385 * ((len(overview) + 3) // 4)), '#211929')
        draw = ImageDraw.Draw(sheet)
        for i, (cid, picture) in enumerate(overview):
            x, y = i % 4 * 640, i // 4 * 385
            sheet.paste(picture.resize((640, 360), Image.Resampling.NEAREST), (x, y))
            draw.text((x + 10, y + 365), cid, fill='white')
        sheet.save(args.out.parent / ('overview-p5-baseline.png' if args.baseline else 'overview-p5.png'))
    report['ok'] = not report['errors'] and all(not result['failures'] for key in ['results', 'bosses', 'mechanisms', 'allies'] for result in report[key])
    (args.out / 'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    print('页面异常', report['errors'][:8], flush=True)
    return 0 if args.baseline or report['ok'] else 1


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--baseline', action='store_true')
    parser.add_argument('--gifs', action='store_true')
    raise SystemExit(run(parser.parse_args()))
