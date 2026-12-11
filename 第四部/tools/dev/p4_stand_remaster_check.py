"""核对获准替身的动作模式、逐帧绘制、显示倍率和旧逻辑尺寸；输出写入显式目录。"""
import functools
import http.server
import json
import sys
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2] / '游戏'
if len(sys.argv) != 2:
    raise SystemExit('用法：python -B p4_stand_remaster_check.py <仓库外输出目录>')
OUT = Path(sys.argv[1]).resolve()
if OUT.is_relative_to(ROOT.parent.parent) and not OUT.is_relative_to(ROOT.parent.parent / 'tools/_playtest'):
    raise SystemExit('仓库内测试输出必须写入 tools/_playtest')
OUT.mkdir(parents=True, exist_ok=True)

DRAW = """
() => {
  const rows = [];
  const spec = window.JOJO_STAND_REMASTER;
  for (const id of Object.keys(spec.aliases)) {
    const atlas = G.atlas(id), meta = G.D.chars[id], before = window.__standBase[id];
    const modules = new Set(['crazyd', 'cinderella', 'thehand', 'killerqueen', 'highway', 'heavensdoor', 'echoes3', 'starplat', 'aqua', 'enigma', 'rhcp', 'surface', 'boy2man']);
    const expectedSizes = { crazyd: 1, cinderella: 1, thehand: 1, killerqueen: 1, highway: 1, aqua: .8, enigma: .8, rhcp: 1.5,
      surface: .8, boy2man: .8, harvest: .4, cheaptrick: .6, pearljam: .6,
      straycat: .6, badcompany: .4, echoes1: .6, echoes2: .8 };
    const art = spec.aliases[id];
    const ratio = spec.stands[art].fixedRatio ?? 32 * expectedSizes[art] / 57;
    if (!ratio) throw Error('未批准的运行时编号：' + id);
    const must = ['idle', 'box_jab', 'box_cross', 'box_upper', 'box_finish', 'box_rush', 'u_intro', 'u_dash', 'u_rush', 'u_fin'];
    const missing = (modules.has(art) ? must : ['idle']).filter(name => !atlas.has(name));
    // 只换形象的替身不能通过别名重新取得近战模组动作。
    if (!modules.has(art)) for (const name of Object.keys(meta.animations)) {
      if (/^(box_|u_)/.test(name)) missing.push('禁止模组:' + name);
    }
    for (const [name, target] of Object.entries(JOJO_STAND_PREVIEW.actionAliases[art] || {})) {
      if (!atlas.has(name) || atlas.resolve(name).name !== target || atlas.resolve(name).fell) missing.push('别名:' + name);
    }
    if (before) {
      for (const field of ['top', 'k', 'bodyW', 'kind', 'heads']) {
        if (JSON.stringify(meta[field]) !== JSON.stringify(before[field])) missing.push('逻辑尺寸或旧头像:' + field);
      }
      for (const name of [...Object.keys(before.animations || {}), ...Object.keys(before.amap || {})]) {
        if (!atlas.has(name) || atlas.resolve(name).fell) missing.push('原动作:' + name);
      }
    }
    let drawn = 0, empty = [];
    for (const [name, anim] of Object.entries(meta.animations)) {
      if (name.startsWith('portrait')) continue;
      for (let frame = 0; frame < anim.frames; frame++) for (const flip of [false, true]) {
        // 测试会反复读回像素，明确使用读取画布以免产生性能警告。
        const canvas = G.mkCanvas(220, 160, true);
        atlas.draw(canvas.g, name, frame, 110, 130, { flip });
        const data = canvas.g.getImageData(0, 0, 220, 160).data;
        let any = false;
        for (let i = 3; i < data.length; i += 4) if (data[i]) { any = true; break; }
        if (!any) empty.push(`${name}:${frame}:${flip}`);
        drawn++;
        const pix = atlas.pix(name, frame, flip);
        if (!pix || !pix.u32.some(v => v >>> 24)) { empty.push(`pix:${name}:${frame}`); continue; }
        const old = JOJO_STAND_PREVIEW.legacy(id, name);
        if (!old && (pix.w !== Math.round(meta.cell[0] * ratio) || pix.h !== Math.round(meta.cell[1] * ratio))) {
          missing.push('特效采样尺寸:' + name);
        }
        // 对照实际绘制与独立源像素，只容许 Canvas 在精确采样边界两侧的浮点舍入。
        const actual = new Uint32Array(canvas.g.getImageData(110 - pix.ox, 130 - pix.oy, pix.w, pix.h).data.buffer);
        const resolved = atlas.resolve(name), raw = atlas._cellPix(resolved.a.row, frame, !!flip !== resolved.flip);
        const same = (a, b) => a === b || !(a >>> 24) && !(b >>> 24);
        if (!actual.every((v, i) => {
          if (same(v, pix.u32[i])) return true;
          if (old || ratio === 1) return false;
          const sx = (i % pix.w - pix.ox + .5) / ratio + raw.ox;
          const sy = (Math.floor(i / pix.w) - pix.oy + .5) / ratio + raw.oy;
          const candidates = [];
          for (const x of new Set([Math.floor(sx - 1e-6), Math.floor(sx + 1e-6)])) {
            for (const y of new Set([Math.floor(sy - 1e-6), Math.floor(sy + 1e-6)])) {
              candidates.push(x >= 0 && y >= 0 && x < raw.w && y < raw.h ? raw.u32[y * raw.w + x] : 0);
            }
          }
          return candidates.some(w => same(v, w)) && candidates.some(w => same(pix.u32[i], w));
        })) missing.push(`绘制与特效像素:${name}:${frame}:${flip}`);
      }
    }
    const registrationErrors = [], registration = spec.stands[spec.aliases[id]].registration;
    if (registration && id === spec.aliases[id]) {
      const actor = new G.Actor(registration.owner, 160, 120, registration.kit ? { kit: registration.kit } : { stand: id });
      if (actor.standId !== id || !actor.stand || actor.stand.id !== id) registrationErrors.push('owner-stand');
      if (registration.movePrefix) {
        const moves = Object.entries(G.MOVES).filter(([key]) => key.startsWith(registration.movePrefix));
        if (!moves.length || moves.some(([,move]) => move.stand !== 'cast')) registrationErrors.push('ability-visual');
      }
    }
    const canvas = G.mkCanvas(400, 300, true), bounds = pixels => {
      let minY = 999, maxY = -1;
      for (let y = 0; y < pixels.h; y++) for (let x = 0; x < pixels.w; x++) {
        if (pixels.u32[y * pixels.w + x] >>> 24) { minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
      }
      return { minY, maxY, height: maxY - minY + 1 };
    };
    atlas.draw(canvas.g, 'idle', 0, 200, 200);
    const rgba = canvas.g.getImageData(0, 0, 400, 300);
    const shown = bounds({ u32: new Uint32Array(rgba.data.buffer), w: 400, h: 300 });
    const fx = bounds(atlas.pix('idle', 0, false));
    const expectedHeight = Math.round(57 * ratio);
    // 名义身高按本体32×相对倍率取整；稀疏边缘可能被最近邻采样省去，以独立参考图逐像素验收实际显示。
    if (Math.abs(fx.height - shown.height) > 1) missing.push('特效显示高度');
    for (const flip of [false, true]) {
      const actual = G.mkCanvas(400, 300, true), expected = G.mkCanvas(400, 300, true);
      atlas.draw(actual.g, 'idle', 0, 200, 200, { flip });
      expected.g.translate(200, 200); expected.g.scale(flip ? -ratio : ratio, ratio);
      expected.g.drawImage(G.image(atlas.key), 0, 0, ...meta.cell, -meta.pivot[0], -meta.pivot[1], ...meta.cell);
      const a = actual.g.getImageData(0, 0, 400, 300).data, b = expected.g.getImageData(0, 0, 400, 300).data;
      if (!a.every((v, i) => v === b[i])) missing.push('倍率或脚底锚点:' + flip);
    }
    rows.push({ id, art, ratio, shown, fx, expectedHeight, missing, drawn, empty, registrationErrors, top: atlas.topPx(), image: atlas.key, ready: atlas.ready(), nativeScale: JOJO_STAND_PREVIEW.ratios()[id] });
  }
  return rows;
}
"""

SHEET = """
(ids) => {
  const canvas = G.mkCanvas(1400, ids.length * 120 + 10); canvas.id = 'review';
  canvas.style.cssText = 'position:absolute;left:0;top:0;z-index:99999';
  const g = canvas.g; g.fillStyle = '#2a2838'; g.fillRect(0, 0, canvas.width, canvas.height); g.font = '14px monospace';
  const names = ['idle', 'box_jab', 'box_cross', 'box_upper', 'box_finish', 'box_rush', 'u_intro', 'u_dash', 'u_rush', 'u_fin', 'block', 'hurt'];
  ids.forEach((id, r) => {
    const atlas = G.atlas(id);
    g.fillStyle = '#fff'; g.fillText(id, 4, r * 120 + 16);
    names.forEach((name, c) => {
      if (!atlas.has(name)) return;
      const frame = name === 'box_jab' || name === 'box_cross' || name === 'box_upper' || name === 'box_finish' ? 1 : 0;
      const x = 120 + c * 100, y = r * 120 + 100;
      g.fillStyle = '#aaa'; g.fillText(name, x - 30, y + 14);
      atlas.draw(g, name, Math.min(frame, atlas.frames(name) - 1), x, y, { scale: 1.8 });
    });
  });
  document.body.appendChild(canvas);
}
"""


def main():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *args):
            pass
    handler = functools.partial(Quiet, directory=str(ROOT))
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{server.server_address[1]}/index.html'
    errors, report = [], {}
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={'width': 1280, 'height': 720})
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        page.goto(url)
        page.wait_for_function('window.G && G.booted && G.ui.menu && G.ui.menu.t > .3', timeout=120000)
        has = page.evaluate('!!(window.JOJO_STAND_REMASTER && Object.keys(JOJO_STAND_REMASTER.aliases).length)')
        report['remastered'] = has
        assert has, '获准替身未加载'
        source = (ROOT / 'data/data_meta.js').read_text('utf-8')
        baseline = json.loads(source.split('=', 1)[1].strip().removesuffix(';'))['chars']
        page.evaluate('(value) => { window.__standBase = value; }', baseline)
        if has:
            ids = page.evaluate('Object.keys(JOJO_STAND_REMASTER.stands).sort()')
            assert ids == sorted('crazyd cinderella thehand killerqueen highway heavensdoor echoes3 starplat aqua rhcp surface enigma boy2man harvest cheaptrick pearljam straycat badcompany echoes1 echoes2'.split()), ids
            rows = page.evaluate(DRAW)
            report['rows'] = rows
            bad = [r for r in rows if r['missing'] or r['empty'] or r['registrationErrors'] or not r['ready'] or r['nativeScale'] != r['ratio']]
            assert not bad, json.dumps(bad, ensure_ascii=False)
            page.evaluate(SHEET, [r['id'] for r in rows])
            page.locator('#review').screenshot(path=str(OUT / 'stands-sheet.png'))
        page.screenshot(path=str(OUT / 'title.png'))
        browser.close()
    server.shutdown()
    report['errors'] = errors
    (OUT / 'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=1), 'utf-8')
    assert not errors, errors
    print('通过：', '替身 %d 个运行时编号' % len(report.get('rows', [])) if has else '没有新替身图，页面无错误')


if __name__ == '__main__':
    main()
