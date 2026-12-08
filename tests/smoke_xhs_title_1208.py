"""从最终 ZIP 启动标题页，用小工具 mock 验证实际播放、循环参数及控制台。"""
import argparse
import functools
import http.server
import json
from pathlib import Path
import sys
import threading
import zipfile

from playwright.sync_api import sync_playwright

sys.dont_write_bytecode = True
# 沿用 xhs-paid-1208/smoke.py 的小工具接口；只模拟宿主，不替换音频引擎。
MOCK = """
window.__calls=[];window.__store={};
const rec=(n)=>(o)=>{window.__calls.push([n,o&&o.type||o&&o.key||null]);return Promise.resolve({errMsg:n+':ok'})};
window.xhs={launchOptions:{miniToolEnv:{buildVersion:'9560000'}},miniTool:{
 vibrateShort:rec('vibrateShort'),vibrateLong:rec('vibrateLong'),rewardAuthor:rec('rewardAuthor'),
 setCloseRetentionEnabled:rec('setCloseRetentionEnabled'),setKeepScreenOn:rec('setKeepScreenOn'),
 setStorage:(o)=>{window.__store[o.key]=o.data;window.__calls.push(['setStorage',o.key]);return Promise.resolve({errMsg:'setStorage:ok'})},
 getStorage:(o)=>{window.__calls.push(['getStorage',o.key]);return Promise.resolve({errMsg:'getStorage:ok',data:window.__store[o.key]||''})},
 removeStorage:(o)=>Promise.resolve({errMsg:'removeStorage:ok'}),
 getStorageInfo:()=>Promise.resolve({errMsg:'getStorageInfo:ok',keys:Object.keys(window.__store)}),
 getLaunchOptions:()=>Promise.resolve({miniToolEnv:{buildVersion:'9560000'}})}};
window.__audioSources=[];
const originalCreate=AudioContext.prototype.createBufferSource;
AudioContext.prototype.createBufferSource=function(){const n=originalCreate.call(this);window.__audioSources.push(n);return n;};
"""


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def copyfile(self, source, output):
        try:
            super().copyfile(source, output)
        except ConnectionError:
            pass


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, default=Path('D:/CodeWorkSpace/xhs-paid-1208/out-w6'))
    parser.add_argument('--variant', action='append', choices=['demo', 'full'])
    args = parser.parse_args()
    root = args.out.resolve() / 'smoke'
    root.mkdir(parents=True, exist_ok=True)
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=str(root)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    results = []
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                for part in ('p3', 'p4', 'p5'):
                    for variant in args.variant or ['demo', 'full']:
                        name = '%s-xhs-%s' % (part, variant)
                        with zipfile.ZipFile(args.out / (name + '.zip')) as package:
                            package.extractall(root / name)
                        context = browser.new_context(viewport={'width': 812, 'height': 375}, has_touch=True, is_mobile=True)
                        context.add_init_script(MOCK)
                        page = context.new_page()
                        errors = []
                        page.on('console', lambda message: errors.append(message.text) if message.type == 'error' else None)
                        page.on('pageerror', lambda error: errors.append('PAGEERR ' + str(error)))
                        result = dict(part=part, variant=variant, errors=errors, ok=False)
                        try:
                            page.goto('http://127.0.0.1:%d/%s/index.html' % (server.server_port, name), wait_until='commit')
                            page.wait_for_function('window.G && G.audio && G.D && G.D.audio.music.title_song', timeout=30000)
                            # 点击菜单外空白只解锁音频，不能按 Enter 离开标题场景。
                            page.mouse.click(4, 4)
                            page.wait_for_function('G.audio.current() && G.audio.current().name === "title_song"', timeout=15000)
                            page.wait_for_timeout(2000)
                            state = page.evaluate('''async () => {
                              const m=G.D.audio.music.title_song, info=G.audio.info('title_song');
                              const source=window.__audioSources.find(n=>n.buffer && Math.abs(n.buffer.duration-m.sec)<.05 && n.loop);
                              const analyser=G.audio.ctx.createAnalyser();analyser.fftSize=2048;G.audio.musicOut.connect(analyser);
                              await new Promise(resolve=>setTimeout(resolve,150));
                              const data=new Float32Array(2048);analyser.getFloatTimeDomainData(data);
                              G.audio.musicOut.disconnect(analyser);
                              return {current:G.audio.current(),info,metadata:m,context:G.audio.ctx.state,
                                variant:window.XHS_VARIANT,loop:source && {enabled:source.loop,start:source.loopStart,end:source.loopEnd},
                                rms:Math.sqrt(data.reduce((sum,v)=>sum+v*v,0)/data.length)};
                            }''')
                            result.update(state)
                            result['ok'] = (not errors and state['current']['name'] == 'title_song' and
                                            state['current']['kind'] == 'buf' and state['context'] == 'running' and
                                            state['variant'] == variant and state['rms'] > 0.0001 and
                                            bool(state['loop']) and state['loop']['enabled'] and
                                            abs(state['info']['duration'] - state['metadata']['sec']) < 0.001)
                            page.screenshot(path=str(root / (name + '.png')))
                        except Exception as error:
                            result['exception'] = str(error)
                        finally:
                            results.append(result)
                            print(json.dumps(result, ensure_ascii=False), flush=True)
                            context.close()
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()
    (args.out / 'title-smoke.json').write_text(json.dumps(results, ensure_ascii=False, indent=2), 'utf-8')
    return int(not results or any(not result['ok'] for result in results))


if __name__ == '__main__':
    sys.exit(main())
