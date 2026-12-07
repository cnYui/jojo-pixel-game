"""核对第三部动作模式、脚底倍率与特效读像素，并以正式训练场键盘截图验收。"""
import argparse
import json
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

from stands_check import ROOT, IMAGE_ONLY, MODULE_ACTIONS, BODY_REF, SIZE_SCALE, expected_aliases

sys.path.insert(0, str(ROOT / 'tools'))
import playtest


DRAW = r'''({ bodyRef, scales, imageOnly, moduleActions, original }) => {
  const rows = [];
  for (const [id, art] of Object.entries(JOJO_STAND_REMASTER.aliases)) {
    const atlas = G.atlas(id), meta = G.D.chars[id];
    const ratio = JOJO_STAND_REMASTER.stands[art].fixedRatio ?? bodyRef * scales[art] / 57;
    const old = original[id] || {}, imageMode = imageOnly.includes(art);
    const required = imageMode ? [...Object.keys(old.animations || {}), ...Object.keys(old.amap || {}),
      ...Object.keys(old.aliases || {})] : ['idle', ...moduleActions];
    // 真实键盘路线还会由 Actor 通用逻辑触发这些动作，目标行与原来的通用回退一致。
    required.push(...({ towergray: ['cmd'], highpriestess: ['hurt', 'walk'] }[art] || []));
    const missing = required.filter(name => !atlas.has(name));
    const modules = Object.keys(meta.animations).filter(name => /^(box_|u_)/.test(name));
    const failures = [], aliases = {};
    for (const [name, target] of Object.entries(meta.aliases)) {
      const r = atlas.resolve(name);
      if (r.fell || r.name !== target || !meta.animations[target]) failures.push('alias:' + name);
      aliases[name] = target;
    }
    if (imageMode && modules.length) failures.push('unexpected-modules');
    if (JOJO_STAND_PREVIEW.ratios()[id] !== ratio) failures.push('ratio');
    // top 是判定和站位的旧身高，显示缩放不得反写它。
    if (old.top != null && meta.top !== old.top) failures.push('logical-top');
    let drawn = 0;
    const names = new Set([...Object.keys(meta.animations), ...required, ...Object.keys(meta.aliases)]);
    for (const name of names) {
      const resolved = atlas.resolve(name), a = resolved.a;
      if (!Number.isInteger(a.frames) || a.frames < 1) failures.push('frames:' + name);
      for (let frame = 0; frame < a.frames; frame++) for (const flip of [false, true]) {
        const canvas = G.mkCanvas(800, 800), anchor = 400;
        atlas.draw(canvas.g, name, frame, anchor, anchor, { flip });
        const p = atlas.pix(name, frame, flip);
        if (!p || !p.u32.some(v => v >>> 24)) { failures.push('empty:' + name); continue; }
        const legacy = JOJO_STAND_PREVIEW.legacy(id, name);
        if (!legacy && (p.w !== Math.round(meta.cell[0] * ratio) || p.h !== Math.round(meta.cell[1] * ratio))) {
          failures.push('pixel-size:' + name);
        }
        // 独立读取 Canvas；仅放行分数倍率恰在原像素边界上的两种合法最近邻取样。
        // Canvas 的浮点变换会随屏幕坐标改变边界舍入，不能把该差异误判成锚点错位。
        const actual = new Uint32Array(canvas.g.getImageData(anchor - p.ox, anchor - p.oy, p.w, p.h).data.buffer);
        const raw = atlas._cellPix(a.row, frame, !!flip !== resolved.flip);
        const same = (v, w) => v === w || !(v >>> 24) && !(w >>> 24);
        if (!actual.every((v, i) => {
          if (same(v, p.u32[i])) return true;
          if (ratio === 1 || legacy) return false;
          const sx = (i % p.w - p.ox + .5) / ratio + raw.ox;
          const sy = (Math.floor(i / p.w) - p.oy + .5) / ratio + raw.oy;
          const candidates = [];
          for (const x of new Set([Math.floor(sx - 1e-6), Math.floor(sx + 1e-6)])) {
            for (const y of new Set([Math.floor(sy - 1e-6), Math.floor(sy + 1e-6)])) {
              candidates.push(x >= 0 && y >= 0 && x < raw.w && y < raw.h ? raw.u32[y * raw.w + x] : 0);
            }
          }
          return candidates.some(w => same(v, w)) && candidates.some(w => same(p.u32[i], w));
        })) {
          failures.push(`draw-pix:${name}:${frame}:${flip}`);
        }
        drawn++;
      }
    }
    rows.push({ id, art, ratio, nominalHeight: Math.round(57 * ratio), mode: imageMode ? '形象' : '模组',
      missing, failures, aliases, drawn, logicalTop: meta.top });
  }
  return rows;
}'''


def tap(page, key):
    page.keyboard.down(key)
    page.wait_for_timeout(40)
    page.keyboard.up(key)
    page.wait_for_timeout(100)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--reject-decode', action='store_true', help='注入一次塞特神 decode 拒绝，验证等待最终加载结果')
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    baseline = json.loads((ROOT / 'data/data_meta.js').read_text(encoding='utf-8').split('=', 1)[1].strip().removesuffix(';'))
    errors, checks, shots = [], [], []
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page(viewport={'width': 1280, 'height': 720})
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        if args.reject_decode:
            page.add_init_script('''
              const decode = HTMLImageElement.prototype.decode;
              window.injectedStandDecode = 0;
              HTMLImageElement.prototype.decode = function () {
                if (!injectedStandDecode && this.src === window.JOJO_STAND_REMASTER?.stands.seth.image) {
                  injectedStandDecode++;
                  return Promise.reject(new DOMException('验收注入一次 decode 拒绝', 'EncodingError'));
                }
                return decode.call(this);
              };
            ''')
        # 数据接入之前保留招式快照，防止画稿脚本意外改写普攻、大招、时间和范围。
        page.add_init_script('''
          Object.defineProperty(window, 'JOJO_STAND_REMASTER', { configurable: true,
            get() { return this.standSpec; }, set(value) {
              this.beforeStandMoves = JSON.stringify(G.MOVES);
              this.beforeStandKits = JSON.stringify(G.KITS, (k, v) => typeof v === 'function' ? v.toString() : v);
              this.standSpec = value;
            } });
          // 在美术接管层结束时取快照；后续爪击模块的合法招式登记不属于画稿改动。
          Object.defineProperty(window, 'JOJO_STAND_PREVIEW', { configurable: true,
            get() { return this.standPreview; }, set(value) {
              this.afterStandMoves = JSON.stringify(G.MOVES);
              this.afterStandKits = JSON.stringify(G.KITS, (k, v) => typeof v === 'function' ? v.toString() : v);
              this.standPreview = value;
            } });
        ''')
        try:
            page.goto(playtest.serve_pkg(str(ROOT)) + 'index.html?autotest=1')
            page.wait_for_function('() => G.booted && G.ui.menu?.t > .3', timeout=120000)
            if args.reject_decode:
                assert page.evaluate('() => injectedStandDecode === 1 && G.atlas("seth").ready()'), '未执行解码拒绝回归'
            page.evaluate('''() => {
              window.missingImageTraces = [];
              const set = G.dbg.missingImg, add = set.add;
              set.add = function (key) { missingImageTraces.push({key, stack: new Error().stack}); return add.call(this, key); };
            }''')
            checks = page.evaluate(DRAW, dict(bodyRef=BODY_REF, scales=SIZE_SCALE, imageOnly=sorted(IMAGE_ONLY),
                                             moduleActions=MODULE_ACTIONS, original=baseline['chars']))
            unchanged = page.evaluate('''() => beforeStandMoves === afterStandMoves &&
              beforeStandKits === afterStandKits''')
            assert unchanged, '接入脚本改动了招式或大招'
            bad = [r for r in checks if r['missing'] or r['failures'] or not r['drawn']]
            assert not bad, json.dumps(bad, ensure_ascii=False)
            for key in ('ArrowRight', 'ArrowRight', 'Enter'):
                tap(page, key)
            page.wait_for_function("() => document.body.classList.contains('practice-selection')")
            # 花京院训练场由正式菜单进入；移动、普攻、格挡和大招都走键盘。
            for _ in range(3):
                tap(page, 'ArrowRight')
            tap(page, 'Enter')
            page.wait_for_function("() => G.world.fight?.spec.practice === 'kakyoin' && !G.ui.blocking()")
            page.keyboard.down('ArrowRight')
            try:
                page.wait_for_function('() => Math.abs(G.world.player.x - G.world.fight.boss.x) <= 60')
            finally:
                page.keyboard.up('ArrowRight')
            page.keyboard.down('j')
            page.wait_for_function("() => G.world.player.stand.pose === 'cast' && G.world.player.atk")
            page.screenshot(path=str(args.out / 'keyboard-hiero-attack.png'))
            page.keyboard.up('j')
            page.wait_for_function('() => !G.world.player.atk')
            page.keyboard.down('l')
            page.wait_for_function("() => G.world.player.stand.pose === 'block'")
            page.keyboard.up('l')
            tap(page, 'u')
            page.wait_for_function("() => G.world.cine?.by === 'special-run' && !G.uifx.cut")
            page.screenshot(path=str(args.out / 'keyboard-hiero-special.png'))
            page.wait_for_function('() => !G.world.cine && !G.uifx.cut', timeout=15000)
            # 只给训练木桩替换显示用替身，血量、招式、判定和站位均沿用正式战斗。
            for art in ('lovers', 'towergray', 'judgement'):
                id = next(key for key, value in expected_aliases().items() if value == art)
                page.evaluate('''id => {
                  const e = G.world.fight.boss;
                  e.stand = new G.Stand(e, id); e.stand.summon({ sfx: false });
                  // 使用 Stand.act 原有的出招站位，避免极小替身在待机时被本体完全遮住。
                  e.stand.act('idle', { dur: 2 });
                }''', id)
                page.wait_for_timeout(450)
                bounds = page.evaluate('''() => {
                  const s = G.world.fight.boss.stand, c = G.mkCanvas(320, 180);
                  s.draw(c.g, G.cam.x, G.cam.y);
                  const data = c.g.getImageData(0, 0, 320, 180).data;
                  let x0=320, y0=180, x1=-1, y1=-1;
                  for(let y=0;y<180;y++)for(let x=0;x<320;x++)if(data[(y*320+x)*4+3]){
                    x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);
                  }
                  return { id:s.id,x0,y0,x1,y1,foot:s.owner.y-s.z-G.cam.y,
                    origin:s.origin(),ratio:JOJO_STAND_PREVIEW.ratios()[s.id] };
                }''')
                assert 0 < bounds['x0'] < bounds['x1'] < 319 and 0 < bounds['y0'] < bounds['y1'] < 179, bounds
                assert bounds['y1'] <= bounds['foot'] + 5, bounds
                page.screenshot(path=str(args.out / (art + '-battle.png')))
                shots.append(bounds)
            missing_images = page.evaluate('() => [...G.dbg.missingImg]')
            assert not missing_images, '存在缺图：' + repr(page.evaluate('() => ({ keys: [...G.dbg.missingImg], traces: missingImageTraces })'))
        except Exception as error:
            errors.append(str(error))
            page.screenshot(path=str(args.out / 'failure.png'))
        finally:
            browser.close()
    report = dict(ok=len(checks) == 19 and len(shots) == 3 and not errors, rows=checks, screenshots=shots,
                  decode_rejection=args.reject_decode, errors=errors)
    (args.out / 'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    for row in checks:
        print(row['id'], row['mode'], row['ratio'], row['drawn'], row['missing'], row['failures'][:3])
    print('通过' if report['ok'] else '失败', errors)
    return 0 if report['ok'] else 1


if __name__ == '__main__':
    raise SystemExit(main())
