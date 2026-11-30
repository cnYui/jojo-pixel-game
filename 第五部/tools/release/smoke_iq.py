"""核对 233 原生横屏、触屏区域与两个小应用的竖屏容器适配。"""

import argparse
import functools
import http.server
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

from run_full_campaign import HERE, Handler, IQ_SDK


SAFE = """() => {
  const root = document.documentElement.style;
  Object.entries({left: 24, right: 24, top: 8, bottom: 12}).forEach(([edge, size]) => {
    root.setProperty(`--safe-area-inset-${edge}`, `${size}px`);
  });
  dispatchEvent(new Event('resize'));
}"""

GEOMETRY = """() => {
  const c = G.screen.getBoundingClientRect();
  const bounds = el => {
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el, '::after');
    const inset = edge => Number.parseFloat(cs[edge]) || 0;
    return {left:r.left + inset('left'), top:r.top + inset('top'),
      right:r.right - inset('right'), bottom:r.bottom - inset('bottom')};
  };
  return {view:[innerWidth, innerHeight], scroll:[scrollX, scrollY],
    canvas:[c.left, c.top, c.right, c.bottom], rot:G.rot, mode:G.scene?.name,
    gap:[document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight],
    suspended: G.suspended, hint: getComputedStyle(document.getElementById('tc-rotate')).display,
    btns: Object.fromEntries([...document.querySelectorAll('.tc-btn, #tc-pause')].map(el => [el.dataset.key, bounds(el)]))};
}"""


def run_context(browser, base, platform, label, width, height, mode, *, verify, mocked=False, safe=False):
    mobile = mode != 'keyboard'
    ctx = browser.new_context(viewport={'width': width, 'height': height}, has_touch=mobile, is_mobile=mobile)
    pg = ctx.new_page()
    errors = []
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.on('requestfailed', lambda e: errors.append(e.url))
    pg.on('response', lambda e: errors.append(f'{e.status} {e.url}') if e.status >= 400 else None)
    pg.add_init_script("window.__csp = []; document.addEventListener('securitypolicyviolation', e => __csp.push(e.violatedDirective + ' ' + e.blockedURI));")
    pg.route('**/*', lambda route: route.continue_() if route.request.url.startswith(base) else route.fulfill(content_type='application/javascript', body=''))
    if platform == 'iqiyi':
        sdk_mock = "window.__iqcalls = []; window.iqiyi = {nativeCallback(...a){__iqcalls.push(a.slice(0,3)); a[3]({},null);}};" if mocked else ''
        pg.route(IQ_SDK, lambda route: route.fulfill(content_type='application/javascript', body=sdk_mock))
    url = base + 'index.html' + ('?touch=0' if not mobile else '?rot=1' if platform == '233' else '')
    pg.goto(url)
    pg.wait_for_function('() => window.G?.booted', timeout=30000)
    if mode != 'portrait-hint':
        pg.wait_for_function('() => G.ui.menu?.t > .25', timeout=20000)
    if safe:
        pg.evaluate(SAFE)
    state = pg.evaluate(GEOMETRY)
    assert state['view'] == [width, height] and state['scroll'] == [0, 0] and state['gap'] == [0, 0], state
    x0, y0, x1, y1 = state['canvas']
    assert x0 >= -1 and y0 >= -1 and x1 <= width + 1 and y1 <= height + 1, state
    if mode == 'portrait-hint':
        assert not state['rot'] and state['suspended'] and state['hint'] == 'flex', state
    else:
        assert state['rot'] == (height > width) and not state['suspended'] and state['hint'] == 'none', state
        if mode == 'keyboard':
            pg.keyboard.press('Enter')
        else:
            # 横排标题隐藏了 E 钮：按游戏自己的指针换算找已选中菜单项的触区中心，直接点它确认
            pt = pg.evaluate('''() => { const m = G.ui.menu; if (!m || !m.hit) return null;
              let sx = 0, sy = 0, n = 0;
              for (let y = 0; y < innerHeight; y += 3) for (let x = 0; x < innerWidth; x += 3) {
                if (m.hit(G.toUI({ clientX: x, clientY: y }), m) === m.idx) { sx += x; sy += y; n++; } }
              return n ? { x: sx / n, y: sy / n } : null; }''')
            if pt:
                pg.touchscreen.tap(pt['x'], pt['y'])
            else:
                pg.locator('[data-key="ok"]').tap()
        pg.wait_for_function('() => G.curChapter === 0', timeout=15000)
        pg.wait_for_function('() => G.audio.unlocked', timeout=10000)
        if platform == '233' and mobile:
            for key, box in state['btns'].items():
                assert box['right'] - box['left'] >= 44 and box['bottom'] - box['top'] >= 44, (key, box)
                if safe:
                    assert box['left'] >= 23.5 and box['right'] <= width - 23.5 and box['top'] >= 7.5 and box['bottom'] <= height - 11.5, (key, box)
    if mocked:
        assert pg.evaluate('window.__iqcalls') == [['Device', 'setScreenOrientation', {'orientation': 'landscape'}]]
    chapters = pg.evaluate('() => G.CHAPTERS.filter(c => typeof c.run === "function").map(c => c.key)')
    assert chapters == ['prologue', *[f'ch{i}' for i in range(1, 9)], 'final'], chapters
    assert not errors and not pg.evaluate('window.__csp'), (errors, pg.evaluate('window.__csp'))
    pg.screenshot(path=verify / platform / f'{label}.png')
    print(f'PASS {platform} {label} {width}×{height}', flush=True)
    ctx.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--verify', type=Path, default=HERE / 'verify')
    verify = parser.parse_args().verify
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        for platform in ('iqiyi',):
            dist = verify / platform / 'dist'
            handler = functools.partial(Handler, directory=str(dist))
            with http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler) as server:
                threading.Thread(target=server.serve_forever, daemon=True).start()
                base = f'http://127.0.0.1:{server.server_port}/'
                if platform == '233':
                    for width, height in ((640, 360), (720, 360), (812, 375)):
                        run_context(browser, base, platform, f'landscape_{width}', width, height, 'touch', verify=verify, safe=True)
                    run_context(browser, base, platform, 'landscape_pc', 1280, 720, 'keyboard', verify=verify)
                    run_context(browser, base, platform, 'portrait_hint', 390, 844, 'portrait-hint', verify=verify)
                else:
                    run_context(browser, base, platform, 'portrait_touch', 390, 844, 'touch', verify=verify)
                    run_context(browser, base, platform, 'landscape_pc', 1280, 720, 'keyboard', verify=verify, mocked=platform == 'iqiyi')
                server.shutdown()
        browser.close()
