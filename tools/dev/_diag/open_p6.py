"""临时诊断：云端反复打开第三到第六部，比较旧服务器和新服务器，记下卡住时的请求失败。用完即删。"""
import functools, sys, time
sys.path.insert(0, 'tools/dev/full')
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from urllib.parse import quote
from playwright.sync_api import sync_playwright
import game_server as g

class Old(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass
class OldS(ThreadingHTTPServer):
    def handle_error(self, *_): pass

def once(br, url, part):
    pg = br.new_page(viewport={'width': 960, 'height': 540}); ev = []; wait = {}
    pg.on('pageerror', lambda e: ev.append('页面错误 ' + str(e)[:160]))
    pg.on('requestfailed', lambda r: ev.append(f'请求失败 {r.failure} {r.url[-60:]}'))
    pg.on('request', lambda r: wait.__setitem__(r.url, 1)); pg.on('requestfinished', lambda r: wait.pop(r.url, None))
    s = time.time(); bad = None
    try:
        pg.goto(url + (quote(part + '/游戏/') if part else '') + 'index.html?autotest=1', wait_until='load', timeout=25000); a = time.time() - s
        pg.wait_for_function('()=>!!window.G?.booted', timeout=12000)
    except Exception as e:
        try: st = pg.evaluate("()=>document.getElementById('loading')?.textContent+' | '+document.readyState")
        except Exception as x: st = str(x)[:80]
        bad = f'{str(e)[:60]!r} 画面 {st!r} 事件 {ev[:5]} 未完成 {[u[-50:] for u in list(wait)[:5]]} 共{len(wait)}'
    pg.close(); return time.time() - s, bad, ev

with sync_playwright() as pw:
    for name, cls, h in (('旧', OldS, Old), ('新', g.GameServer, g.QuietHandler)):
        srv = cls(('127.0.0.1', 0), functools.partial(h, directory='.')); Thread(target=srv.serve_forever, daemon=True).start()
        url = f'http://127.0.0.1:{srv.server_port}/'; t0 = time.time(); n = 0; fails = []; slow = {}
        while time.time() - t0 < 150:
            br = pw.chromium.launch()
            for part in ('', '第四部', '第五部', '第六部', '第六部', '第六部'):
                dt, bad, ev = once(br, url, part); n += 1; slow.setdefault(part, []).append(dt)
                if bad or any('CONNECTION' in e for e in ev): fails.append((part or '第三部', round(dt, 1), bad or ev[:3]))
            br.close()
        print(name, '打开', n, '次，出问题', len(fails), {k or '第三部': (round(sorted(v)[len(v)//2], 2), round(max(v), 2)) for k, v in slow.items()}, flush=True)
        for f in fails[:8]: print('   ', f, flush=True)
        srv.shutdown()
