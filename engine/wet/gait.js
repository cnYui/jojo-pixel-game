// Wet Pixels 试用：走路按“走过的像素”换图（支撑脚不滑），镜头和主角同一步取整（人物不再左右抖 1 像素）。
// 只在网址带 ?gait=1 时生效，正式入口的表现不变。图由 tools/art/wetpx/walk_jotaro.py 生成。
'use strict';
(() => {
  const G = window.G;
  const on = /[?&]gait=1(&|$)/.test(location.search);
  const specs = window.JOJO_GAIT || {};
  const sheets = new Map();
  const WALK = new Set(['walk', 'run']);

  function sheet(id) {
    if (!on || !specs[id]) return null;
    let s = sheets.get(id);
    if (!s) {
      const spec = specs[id], key = 'gait/' + id;
      G.D.img[key] = spec.image;
      const atlas = new G.Atlas(key, { image: key, cell: spec.cell, pivot: spec.pivot, top: spec.top,
        animations: { walk: { row: 0, frames: spec.frames, fps: 0, kind: 'static' } } }, 'char');
      atlas.img();
      s = { spec, atlas };
      sheets.set(id, s);
    }
    return s;
  }

  G.gait = {
    on,
    sheet,
    // 每个逻辑步、位置更新以后调用。横向按画面上实际移动的整数像素累计，脚才能和地面逐像素对齐。
    advance(a, dt) {
      if (!on) return;
      const rx = Math.round(a.x), px = a._gaitX ?? rx, py = a._gaitY ?? a.y;
      const dx = rx - px, dy = Math.abs(a.y - py);
      a._gaitX = rx; a._gaitY = a.y;
      if (!WALK.has(a.anim)) { a.gaitD = null; return; }
      if (a.gaitD == null) { a.gaitD = 6; a._gaitStill = 0; }     // 从双腿并拢的一张起步
      if (Math.abs(dx) > 12) return;                              // 瞬移不算走路
      if (dx) { a.gaitD += dx * a.facing; a._gaitStill = 0; return; }
      a._gaitStill += dt;
      if (dy > 1e-3) a.gaitD += dy * 1.4;                         // 上下换道
      else if (a._gaitStill > 0.1) a.gaitD += 64 * dt;            // 原地跑（卷动背景、顶着墙）仍按原速度迈步
    },
    draw(g, a, x, y, options, draw) {
      const s = sheet(a.cid);
      if (!s || a.gaitD == null || a.frozen != null || !s.atlas.ready()) return false;
      const n = s.spec.frames, f = ((Math.floor(a.gaitD / s.spec.pxPerFrame) % n) + n) % n;
      draw.call(s.atlas, g, 'walk', f, x, y, { ...options, scale: (options.scale || 1) / s.spec.scale });
      return true;
    },
    // 主角和镜头各自四舍五入会拍频出 1 像素来回抖；改成镜头 = 主角整数位置 − 带迟滞的整数间距
    camera(p, cam, lo, hi) {
      if (!on || !p || cam <= lo || cam >= hi) { this._off = null; return Math.round(cam); }
      const gap = p.x - cam;
      if (this._off == null || Math.abs(gap - this._off) > 0.8) this._off = Math.round(gap);
      return Math.max(Math.round(lo), Math.min(Math.round(hi), Math.round(p.x) - this._off));
    },
  };
})();
