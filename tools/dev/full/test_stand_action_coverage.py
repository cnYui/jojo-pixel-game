"""核对三部接管替身的调用动作与真实行；允许的静止替代须逐项登记。"""
import argparse
import functools
import http.server
import json
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


def run(part, out):
    game = ROOT if part == 3 else ROOT / ('第四部' if part == 4 else '第五部') / '游戏'
    sources = [dict(path=str(p.relative_to(game)), text=p.read_text(encoding='utf-8'))
               for folder in ('src', 'story', 'engine') for p in (game / folder).rglob('*.js')]
    out.mkdir(parents=True, exist_ok=True)
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0),
        functools.partial(QuietHandler, directory=str(game)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    errors = []
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch()
            page = browser.new_page()
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('console', lambda m: errors.append(m.text) if m.type in ('warning', 'error') else None)
            # 在接管前保留独立合同，避免修复与检查读取同一份新行表而一起漏项。
            script = (game / 'engine/stand-remaster.js').read_text(encoding='utf-8')
            page.route('**/engine/stand-remaster.js*', lambda r: r.fulfill(
                content_type='application/javascript', body='window.__standActionBase = JSON.parse(JSON.stringify(G.D.chars));\n' + script))
            page.goto(f'http://127.0.0.1:{server.server_port}/index.html?autotest=1')
            page.wait_for_function('() => window.G?.booted && G.ui.menu?.t>.3', timeout=90000)
            report = page.evaluate((Path(__file__).with_name('stand_action_coverage.js')).read_text(encoding='utf-8'),
                                   dict(sources=sources, part=part))
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
    report['errors'] = errors
    # 奶油已有独立腿部行，不能再接受拳击别名，即使别名本身能正常解析。
    leg_actions = [r for r in report['results'] if r['art'] == 'cream' and r['action'] in ('kick', 'stomp')]
    for row in leg_actions:
        row['legRowRestored'] = row['resolved'] == row['action'] and row['frames'] == 4 and row['row'] == (
            11 if row['action'] == 'kick' else 12)
    report['failures'] = [r for r in report['results'] if not r['real'] or r['fell'] or not r['idleAllowed']
                          or r.get('sequenceRestored') is False or r.get('legRowRestored') is False]
    if part == 3 and {r['action'] for r in leg_actions} != {'kick', 'stomp'}:
        report['unresolved'].append(dict(id='cream', reason='缺少独立踢踩动作检查'))
    report['ok'] = not errors and not report['failures'] and not report['unresolved']
    (out / f'p{part}-action-coverage.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    for row in report['failures']:
        print(f"失败 {row['id']} {row['action']} -> {row['resolved']} ({','.join(row['sources'])})", flush=True)
    print(f"P{part}: {len(report['ids'])} ids, {len(report['results'])} actions, {len(report['failures'])} failures, errors={errors}", flush=True)
    return report['ok']


def main(default_part=3):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--part', type=int, choices=(3, 4, 5), default=default_part)
    args = parser.parse_args()
    return 0 if run(args.part, args.out) else 1


if __name__ == '__main__':
    raise SystemExit(main())
