"""在真浏览器里验新配乐：四部每首都能加载播放、切歌不丢、循环接缝和源音频对得上。

接缝的查法：用游戏自己算出的循环点，在 OfflineAudioContext 里循环播放，截下跨接缝的一小段，
和解码后的“曲尾 + 曲头”逐样本比。循环点错几十个样本就会听到“咔”或空拍，这里会直接报出来。
"""
import sys

sys.dont_write_bytecode = True
from functools import partial
from http.server import ThreadingHTTPServer
from threading import Thread

from playwright.sync_api import sync_playwright
from test_enemy_ultimate import ROOT, QuietHandler, open_game

EXPECT = {'': 13, '第四部': 6, '第五部': 7, '第六部': 6}      # 第六部的标题曲是另一首流式曲，不在这里验

SEAM = """async (name) => {
  const m = G.D.audio.music[name];
  await G.audio.music(name, { fade: .02 });
  const t0 = performance.now();
  while (G.audio.current()?.name !== name) {
    if (performance.now() - t0 > 15000) throw Error('没播起来 ' + name);
    await new Promise(r => setTimeout(r, 30));
  }
  const info = G.audio.info(name);
  const text = await (await fetch(m.file)).text();
  const b64 = /"([A-Za-z0-9+\\/=]{1000,})"/.exec(text)[1];
  const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  const dec = new OfflineAudioContext(2, 1, 44100);
  const buf = await dec.decodeAudioData(bytes.buffer);
  const lp = G.audio.loopPoints(buf, m), half = 4410;
  const ctx = new OfflineAudioContext(2, half * 2, 44100);
  const src = ctx.createBufferSource();
  src.buffer = buf; src.loop = true; src.loopStart = lp.s; src.loopEnd = lp.e;
  src.connect(ctx.destination);
  src.start(0, lp.e - half / 44100);
  const out = (await ctx.startRendering()).getChannelData(0), raw = buf.getChannelData(0);
  const s = Math.round(lp.s * 44100), e = Math.round(lp.e * 44100);
  let err = 0, peak = 0;
  for (let i = 0; i < half; i++) {
    err = Math.max(err, Math.abs(out[i] - raw[e - half + i]), Math.abs(out[half + i] - raw[s + i]));
    peak = Math.max(peak, Math.abs(out[i]), Math.abs(out[half + i]));
  }
  const diffs = [];
  for (let i = 1; i < half * 2; i++) diffs.push(Math.abs(out[i] - out[i - 1]));
  const jump = Math.abs(out[half] - out[half - 1]);
  return { name, sec: +info.duration.toFixed(2), len: e - s, samples: m.samples, err, peak, jump, maxStep: Math.max(...diffs),
    gap: Math.max(...out.slice(half - 220, half + 220).map(Math.abs)) < 1e-4 };
}"""


def verify(browser, url, part):
    page, errors = open_game(browser, url, part)
    bad_http = []
    page.on('response', lambda r: bad_http.append(f'{r.status} {r.url}') if r.status >= 400 else None)
    page.keyboard.press('ArrowDown')
    page.evaluate('G.audio.unlock()')
    page.evaluate("""() => { window.evs = []; const old = G.dbg.ev;
      G.dbg.ev = function (k, d) { if (/^music_(missing|fail)/.test(k)) evs.push([k, d]); return old && old.apply(this, arguments); }; }""")
    names = page.evaluate("Object.keys(G.D.audio.music).filter(k => !G.D.audio.music[k].stream && k !== 'title_song')")
    assert len(names) == EXPECT[part], (part, names)
    for name in names:
        r = page.evaluate(SEAM, name)
        assert r['len'] == r['samples'], r
        assert r['err'] < 1e-3 and not r['gap'], r                 # 循环播放的样本 = 曲尾接曲头，没有空拍
        assert r['jump'] <= max(0.06, r['maxStep']), r
        print(' ', name.ljust(13), r['sec'], '秒  接缝误差', f"{r['err']:.1e}", ' 接缝跳变', round(r['jump'], 4), ' 附近最大', round(r['maxStep'], 4), flush=True)
    # 连着切歌：最后一首必须是正在放的那首，前面的淡出后不留
    last = page.evaluate("""async (names) => { for (const n of names) G.audio.music(n, { fade: .05 });
      await new Promise(r => setTimeout(r, 1500)); return [G.audio.name, G.audio.current()?.name]; }""", names)
    assert last == [names[-1]] * 2, last
    evs = page.evaluate('evs')
    assert not evs and not errors and not bad_http, (evs, errors, bad_http)
    print(part or '第三部', len(names), '首通过', flush=True)
    page.close()


def main():
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=str(ROOT)))
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            for part in sys.argv[1:] or EXPECT:
                verify(browser, f'http://127.0.0.1:{server.server_port}/', '' if part == '第三部' else part)
            browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
