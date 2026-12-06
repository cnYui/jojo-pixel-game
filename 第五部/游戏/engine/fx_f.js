// fx.js 按顺序拆成 7 份，这是第 6 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).engine_fx || (window.JOJO_PARTS.engine_fx = { links: [] });
  const {
    G, px, FX, RAD, BAY, pack, H, ease, clamp, prog, tr, rnd, fmod1, def, col, cR, cG, cB, dark,
    light, mix, WHITE, noiseTex, gridImg, sprPix, sv, figureImg, sprOrFig, auraDraw,
  } = P;

  // =================================================================== 替身
  // fx.stand_summon：替身从本体升起（rise px），前 55% 30 Hz 隔帧消失、白化渐回原色、上升能量线；之后照常画（alpha + 光环）
  FX.stand_summon = function (P, cid, logical, x, y, t, t0, kw) {
    kw = kw || {};
    if (t < t0) return;
    const flip = !!kw.flip, frame = kw.frame | 0, dur = def(kw.dur, 0.35), ac = def(kw.aura_colour, '#c080ff'), alpha = def(kw.alpha, 0.92);
    const rise = def(kw.rise, 12), scale = def(kw.scale, 1), u = (t - t0) / dur, p = sprPix(cid, logical, frame);
    if (u < 1) {
      const yy = y + rise * (1 - ease(u, 'out')), vis = Math.floor((t - t0) * 30) % 2 === 0 || u > 0.55;
      if (p) auraDraw(P, p, x, yy, flip, scale, ac, t, 0.7 * u);
      if (vis) {
        let v;
        if (p) v = sv(p, { flip, scale, tint: { c: 'white', k: Math.round((1 - u) * 100) / 100 } });
        else { const fg = figureImg(ac); v = px.variant(fg, 0, 0, fg.w, fg.h, { flip, tint: { c: 'white', k: Math.round((1 - u) * 100) / 100 }, ax: fg.w / 2, ay: fg.h }); }
        px.stamp(P, v, x, yy, alpha * Math.min(1, 0.25 + u), 1);
      }
      summonLines(P, x, y, u, t0, ac);
      return;
    }
    if (p) { auraDraw(P, p, x, y, flip, scale, ac, t); px.stamp(P, sv(p, { flip, scale }), x, y, 1, alpha); }
    else { const fg = figureImg(ac); px.stamp(P, px.variant(fg, 0, 0, fg.w, fg.h, { flip, ax: fg.w / 2, ay: fg.h }), x, y, 1, alpha); }
  };
  function summonLines(P, x, y, u, t0, ac) {
    const a = col(ac), l = light(a, 0.6), k = tr(t0 * 10);
    for (let j = 0; j < 8; j++) {
      const sx = x + (H(j, 3, k) - 0.5) * 30, ph = fmod1(u * 1.6 + H(j, 4)), sy = y - 4 - ph * 44, L = 4 + tr(6 * H(j, 5));
      px.line(P, sx, sy, sx, sy + L, j % 2 ? l : a);
    }
  }
  // stand_summon 里那 8 条上升能量线（拆出来单独用；stand.js 召唤时 spawn）
  FX.summon_lines = function (P, x, y, t, t0, kw) {
    kw = kw || {};
    const dur = def(kw.dur, 0.35);
    if (t < t0 || t - t0 >= dur) return;
    summonLines(P, x, y, (t - t0) / dur, t0, def(kw.colour, def(kw.aura_colour, '#c080ff')));
  };
  // s07 stand_out：替身白化 + 抖动溶解退场（替身收回、被控制的友方“胜负已分”）
  FX.stand_out = function (P, cid, logical, x, y, t, t0, kw) {
    kw = kw || {};
    const u = prog(t, t0, t0 + def(kw.dur, 0.25));
    if (u >= 1) return;
    const p = sprOrFig(cid, logical, kw.frame | 0, kw.colour);
    px.stamp(P, sv(p, { flip: !!kw.flip, scale: def(kw.scale, 1), tint: { c: 'white', k: Math.round(u * 80) / 100 } }), x, y, 0.92 * (1 - u), 1);
  };

  // fx._aura_fields：剪影膨胀 grow 次 + 向上拖尾 K 级（缓存）
  const auraFieldCache = new Map();
  function auraFields(p, cacheKey, flip, scale, grow, K) {
    const key = cacheKey + '|' + flip + '|' + scale + '|' + grow + '|' + K;
    let F = auraFieldCache.get(key);
    if (F) return F;
    const v = sv(p, { flip, scale }), pad = grow + K + 2, W2 = v.w + 2 * (grow + 2), H2 = v.h + pad + grow + 2;
    let m = new Uint8Array(W2 * H2);
    for (let y = 0; y < v.h; y++) for (let x = 0; x < v.w; x++) if (v.u32[y * v.w + x] >>> 24) m[(y + pad) * W2 + x + grow + 2] = 1;
    for (let g = 0; g < grow; g++) {
      const n = m.slice();
      for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) {
        const i = y * W2 + x;
        if (m[i]) continue;
        if ((y > 0 && m[i - W2]) || (y < H2 - 1 && m[i + W2]) || (x > 0 && m[i - 1]) || (x < W2 - 1 && m[i + 1])) n[i] = 1;
      }
      m = n;
    }
    const mf = new Float32Array(W2 * H2), up = new Float32Array(W2 * H2);
    for (let i = 0; i < mf.length; i++) mf[i] = m[i];
    for (let k = 1; k <= K; k++) {
      const wt = 1 - k / (K + 1);
      for (let y = 0; y < H2 - k; y++) for (let x = 0; x < W2; x++) {
        const val = mf[(y + k) * W2 + x] * wt;
        if (val > up[y * W2 + x]) up[y * W2 + x] = val;
      }
    }
    F = { mf, up, w: W2, h: H2, ax: v.ax + grow + 2, ay: v.ay + pad };
    auraFieldCache.set(key, F);
    if (auraFieldCache.size > 96) auraFieldCache.delete(auraFieldCache.keys().next().value);
    return F;
  }
  // 热场 → 打包色写进 dst（dst = 像素会话 / 缓存画布的 u32）；(ox, oy) = 场左上角在 dst 里的位置；(bx, by) = Bayer 坐标原点
  function auraPaint(dst, dw, dh, F, ox, oy, bx, by, t, kw) {
    const fps = def(kw.fps, 12), ts = Math.floor(t * fps) / fps, seed = def(kw.seed, 0), intensity = def(kw.intensity, 1);
    const tex = noiseTex((seed + 2) % 4), c = col(def(kw.colour, '#c080ff'));
    const p0 = dark(c, 0.55), p1 = c, p2 = light(c, 0.55);
    for (let yy = 0; yy < F.h; yy++) {
      const Y = oy + yy;
      if (Y < 0 || Y >= dh) continue;
      const ry = (Math.floor(yy * 1.6 + ts * 70) & 63) * 64, br = ((by + yy) & 3) << 2;
      for (let xx = 0; xx < F.w; xx++) {
        const X = ox + xx;
        if (X < 0 || X >= dw) continue;
        const i = yy * F.w + xx, mf = F.mf[i], up = F.up[i];
        if (!mf && !up) continue;
        const n = tex[ry + (Math.floor(xx * 3.1 + seed * 7) & 63)];
        const a = mf * (0.55 + 0.5 * n), b = up * (0.2 + 1.2 * n), heat = (a > b ? a : b) * intensity;
        const lvl = Math.floor(heat * 3.4 + (BAY[br | ((bx + xx) & 3)] - 0.5) * 0.9);
        if (lvl >= 1) dst[Y * dw + X] = lvl === 1 ? p0 : lvl === 2 ? p1 : p2;
      }
    }
  }
  // fx.aura_flame（像素会话版，剧情插入画面用）：src = 图集 id（+ kw.logical）/ 'cid.logical'；精灵之前、同锚点调用
  FX.aura_flame = function (P, src, x, y, t, kw) {
    kw = kw || {};
    const frame = kw.frame | 0, flip = !!kw.flip, scale = def(kw.scale, 1), grow = def(kw.grow, 3) | 0, K = def(kw.height, 14) | 0;
    const p = sprOrFig(src, kw.logical, frame, null);
    const F = auraFields(p, src && src.u32 ? 'pix' + p.w + 'x' + p.h : String(src) + '|' + (kw.logical || '') + '|' + frame, flip, scale, grow, K);
    const ox = rnd(x - F.ax), oy = rnd(y - F.ay);
    auraPaint(P.u32, P.w, P.h, F, ox, oy, ox, oy, t, kw);
  };
  FX.aura_wisps = function (P, x, y, t, kw) {
    kw = kw || {};
    FX.aura_flame(P, kw.src || null, x, y, t, kw);
  };

  // =================================================================== 蝙蝠
  const BAT_UP = `
k...........k
kk.........kk
kPk.......kPk
.kPkk.k.kkPk.
..kkkkkkkkk..
....krkrk....
.....kkk.....`;
  const BAT_DN = `
.....k.k.....
....kkkkk....
..kkkrkrkkk..
.kPkkkkkkkPk.
kPk.......kPk
kk.........kk
k...........k`;
  let batImgs = null;
  FX.bats = function (P, t, t0, x, y, kw) {
    kw = kw || {};
    const dur = def(kw.dur, 2.2), dt = t - t0;
    if (dt < 0 || dt > dur) return;
    const n = def(kw.n, 12), seed = def(kw.seed, 0), speed = def(kw.speed, 110), spread = def(kw.spread, 150), angle = def(kw.angle, 90);
    const spr = sprPix('prop:bat', 'idle', 0);
    if (!spr && !batImgs) batImgs = [gridImg(BAT_UP, { P: '#7a5a9a', r: '#ff3040' }), gridImg(BAT_DN, { P: '#7a5a9a', r: '#ff3040' })];
    for (let i = 0; i < n; i++) {
      const e = dt - 0.35 * H(seed, i, 1);
      if (e < 0) continue;
      const a = (angle + (H(seed, i, 2) - 0.5) * spread) * RAD, v = speed * (0.6 + 0.7 * H(seed, i, 3)), dist = v * e + 40 * e * e;
      const fl = Math.sin(e * 9 + i) * 5, sx = (H(seed, i, 10) - 0.5) * 12, sy = (H(seed, i, 11) - 0.5) * 6;
      const ppx = x + sx + Math.cos(a) * dist + Math.sin(a) * fl, ppy = y + sy - Math.sin(a) * dist + Math.cos(a) * fl * 0.5;
      if (ppx < -20 || ppx > P.w + 20 || ppy < -20 || ppy > P.h + 20) continue;
      const f = tr(t * 14 + H(seed, i, 4) * 2) % 2;
      const im = spr ? (sprPix('prop:bat', 'idle', f) || spr) : batImgs[f];
      const big = !spr && H(seed, i, 9) < 0.2 ? 2 : 1;
      px.stamp(P, px.variant(im, 0, 0, im.w, im.h, { flip: Math.cos(a) < 0, scale: big, ax: im.w / 2, ay: im.h / 2 }), ppx, ppy, 1, 1);
    }
  };

  // =================================================================== 场景辅助函数（原片场景文件里的，去掉下划线）
  const FIRE_COLS = [pack(150, 24, 24), pack(230, 80, 20), pack(255, 170, 40), pack(255, 240, 150), pack(255, 255, 235)];
  // s07 fireball：4 层同心椭圆（纵向 ×0.85）；heat 0..1 冷却偏红；lift > 0 每层提亮（小火块不能看着像血）
  FX.fireball = function (P, x, y, r, kw) {
    kw = kw || {};
    const heat = def(kw.heat, 1), lift = def(kw.lift, 0), a = def(kw.alpha, 1);
    x = rnd(x); y = rnd(y);
    const LV = [1, 0.72, 0.45, 0.22];
    for (let k = 0; k < 4; k++) {
      const ci = tr(clamp(k + lift - (1 - heat) * 2.5, 0, 4)), rr = r * LV[k];
      if (rr < 0.6) continue;
      px.ellipse(P, x - rr, y - rr * 0.85, x + rr, y + rr * 0.85, FIRE_COLS[ci], null, 1, a);
    }
  };
  // s07 fire_jet：从 x0 到 x1 的横向火焰洪流（每 3.5 px 一个 fireball，14 fps 抖动）；x1 < x0 时向左
  FX.fire_jet = function (P, x0, x1, y, t, kw) {
    kw = kw || {};
    const seed = def(kw.seed, 0), thick = def(kw.thick, 1), span = Math.abs(x1 - x0);
    if (span <= 1) return;
    const k = tr(t * 14), n = Math.max(2, tr(span / 3.5)), dir = x1 >= x0 ? 1 : -1, sc = pack(255, 220, 90);
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1), xx = x0 + (x1 - x0) * u, wob = Math.sin(u * 9 + t * 22 + seed) * 2;
      const r = (4.5 + 2 * H(i, k, seed)) * thick * (0.75 + 0.45 * u);
      FX.fireball(P, xx, y + wob, r, { heat: 0.9 + 0.1 * H(i, k, 3) });
    }
    for (let j = 0; j < 6; j++) {
      const ph = fmod1(t * 3 + H(j, seed, 7)), sx = x0 + (x1 - x0) * H(j, seed, 8) + dir * ph * 10, sy = y - 6 - ph * 10 * (j % 2 ? 1 : -1);
      const lo = Math.min(x0, x1) - (dir < 0 ? 6 : 0), hi = Math.max(x0, x1) + (dir > 0 ? 6 : 0);
      if (sx >= lo && sx <= hi) px.dot(P, rnd(sx), rnd(sy), sc);
    }
  };
  // s07 fire_chunks：被剑切碎的火团飞散（0.55 s，保持橙黄）；kw.direction 扩展：−1 往左飘
  FX.fire_chunks = function (P, x, y, t, t0, kw) {
    kw = kw || {};
    const dt = t - t0;
    if (dt < 0 || dt > 0.55) return;
    const seed = def(kw.seed, 0), n = def(kw.n, 6), speed = def(kw.speed, 90), dir = def(kw.direction, 1);
    for (let i = 0; i < n; i++) {
      const up = i % 2 === 0 ? 1 : -1, a = (25 + 40 * H(seed, i, 1)) * RAD * up, v = speed * (0.6 + 0.6 * H(seed, i, 2));
      const ppx = x + dir * (Math.cos(a) * v * dt * 0.8 + 6 * dt), ppy = y - Math.sin(a) * v * dt + 60 * dt * dt;
      const r = (3.5 + 2 * H(seed, i, 3)) * (1 - dt / 0.55);
      if (r > 0.6) FX.fireball(P, ppx, ppy, r, { heat: 1 - 0.4 * dt / 0.55, lift: 1 });
    }
  };
  // s07 slash_arc：银色战车剑光（9 点弧线覆盖 120°，白 → #9cc8ff，前半 2 px）。flip 默认 true（原片：弧往左）；朝右出剑传 flip: false
  FX.slash_arc = function (P, x, y, t, t0, kw) {
    kw = kw || {};
    const dur = def(kw.dur, 0.1), u = prog(t, t0, t0 + dur);
    if (t < t0 || u >= 1) return;
    const size = def(kw.size, 12), seed = def(kw.seed, 0), fl = def(kw.flip, true) ? -1 : 1, ang0 = -60 + 40 * H(seed, 1);
    const pts = [];
    for (let k = 0; k < 9; k++) { const a = (ang0 + 120 * k / 8) * RAD; pts.push([x + Math.cos(a) * size * 0.45 * fl, y - Math.sin(a) * size]); }
    px.lines(P, pts, mix('white', '#9cc8ff', u), 1, u < 0.5 ? 2 : 1);
  };
  // s07 dim_bg：压暗 + 冷色（替身亮相的聚光），平滑混色，最多 0.9
  FX.dim_bg = function (P, a, kw) {
    kw = kw || {};
    if (a <= 0.01) return;
    const c = col(def(kw.col, def(kw.colour, '#140c30'))), k = Math.round(Math.min(a, 0.9) * 100) / 100, cr = cR(c), cg = cG(c), cb = cB(c), u = P.u32;
    for (let i = 0; i < u.length; i++) {
      const v = u[i], r = v & 255, g = (v >>> 8) & 255, b = (v >>> 16) & 255;
      u[i] = pack(r + k * (cr - r), g + k * (cg - g), b + k * (cb - b));
    }
  };
  // s07 blade_ext / coin_on_blade：把 chariot.thrust 帧 1（剑朝左）的剑身加长，硬币串在剑上
  const BLADE_HI = pack(255, 255, 255), BLADE_LO = pack(140, 150, 172), BLADE_OL = pack(26, 16, 32);
  FX.blade_ext = function (P, X, Y) {
    const by = Y - 35;
    px.line(P, X - 69, by - 1, X - 52, by - 1, BLADE_OL);
    px.line(P, X - 70, by, X - 52, by, BLADE_HI);
    px.line(P, X - 68, by + 1, X - 52, by + 1, BLADE_LO);
    px.dot(P, X - 71, by, BLADE_OL);
  };
  FX.coin_on_blade = function (P, X, Y, i) {
    const by = Y - 35, cx = X - 64 + 6 * i, f = i % 2 === 0 ? 1 : 3;
    if (!FX.sprite(P, 'prop:coin', cx, by, { frame: f })) { px.disc(P, cx, by, 3, col('#c89a20')); px.disc(P, cx, by, 2, col('#ffd83c')); }
    px.line(P, cx - 2, by, cx + 1, by, BLADE_HI);
  };
  // s04 _ora_bg：欧拉漫画格底（紫三色放射 n 22 spin .35 + 径向速度线 n 40 inner 34）
  FX.ora_bg = function (P, t, cx, cy) {
    FX.radial_burst_bg(P, t, { cx, cy, colours: ['#5a2aa0', '#34146a', '#46208a'], n: 22, spin: 0.35 });
    FX.speedlines(P, t, { cx, cy, style: 'radial', n: 40, colour: '#d8c8ff', inner: 34, alpha: 0.55, seed: 8, fps: 16 });
  };
  // s02 _cap_shadow：承太郎压帽——帽檐阴影把眼睛那一条（pose 帧 1 的 x 12–27、y 14–18，相对锚点 −6..9 / −38..−34）
  // 压暗到 28%，青色瞳孔 (44,196,168) 改成发光的 (140,255,235)。画在 jotaro.pose 帧 1 上，同锚点；kw = { scale: 3, amount: 1, fade: 0.1 }
  const capCache = new Map();
  FX.cap_shadow = function (P, x, y, t, t0, kw) {
    kw = kw || {};
    if (t < t0) return;
    const scale = def(kw.scale, 3), amount = def(kw.amount, 1) * clamp((t - t0) / def(kw.fade, 0.1));
    if (amount <= 0) return;
    const p = sprPix('jotaro', 'pose', 1);
    if (!p) return;
    let ov = capCache.get(p);
    if (!ov) {
      const u = new Uint32Array(p.w * p.h), x0 = rnd(p.ox) - 6, x1 = rnd(p.ox) + 9, y0 = rnd(p.oy) - 38, y1 = rnd(p.oy) - 34;
      for (let yy = Math.max(0, y0); yy < Math.min(p.h, y1); yy++) for (let xx = Math.max(0, x0); xx < Math.min(p.w, x1); xx++) {
        const c = p.u32[yy * p.w + xx];
        if (!(c >>> 24)) continue;
        const r = c & 255, g = (c >>> 8) & 255, b = (c >>> 16) & 255;
        u[yy * p.w + xx] = (r === 44 && g === 196 && b === 168) ? pack(140, 255, 235)
          : pack(r * 0.28 + 40 * 0.25, g * 0.28 + 16 * 0.25, b * 0.28 + 70 * 0.25);
      }
      ov = { u32: u, w: p.w, h: p.h, ox: p.ox, oy: p.oy };
      capCache.set(p, ov);
    }
    px.stamp(P, sv(ov, { flip: !!kw.flip, scale }), x, y, amount, 1);
  };
  // s18 clash_sparks：对拳接触点每秒 rate 个 hit_spark（±10 / ±14，size 7–12）
  FX.clash_sparks = function (P, t, t0, t1, cx, cy, kw) {
    kw = kw || {};
    const seed = def(kw.seed, 0), rate = def(kw.rate, 11);
    if (t1 == null) t1 = Infinity;
    const k1 = tr((Math.min(t, t1) - t0) * rate);
    for (let k = Math.max(0, k1 - 3); k <= k1; k++) {
      const ts = t0 + k / rate;
      if (ts > t || ts > t1) continue;
      FX.hit_spark(P, cx - 10 + 20 * H(seed, k, 1), cy - 14 + 28 * H(seed, k, 2), t, ts, { size: 7 + tr(5 * H(seed, k, 3)), seed: k, accent: def(kw.accent, '#ffd83c') });
    }
  };

  // =================================================================== 新增（原片没有，游戏要）
  // 地面危险区预警（W3）：红框 + 抖动填充 16 Hz 明暗闪；dur 给了就从中心往外“灌满”提示命中时刻
  // kw = { colour: '#ff3048', dur, shape: 'rect' | 'ellipse', fill: true }
  FX.zone_warn = function (P, x0, y0, x1, y1, t, t0, kw) {
    kw = kw || {};
    const dt = t - t0, dur = kw.dur == null ? null : kw.dur;
    if (dt < 0 || (dur != null && dt > dur)) return;
    const c = col(def(kw.colour, '#ff3048')), lc = light(c, 0.55), on = Math.floor(dt * 16) % 2 === 0;
    const ell = kw.shape === 'ellipse', cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = Math.abs(x1 - x0) / 2, ry = Math.abs(y1 - y0) / 2;
    const p = dur ? clamp(dt / dur) : 1;
    if (def(kw.fill, true)) {
      const fa = on ? 0.32 : 0.18;
      if (ell) px.ellipse(P, cx - rx, cy - ry, cx + rx, cy + ry, c, null, 1, fa);
      else px.box(P, x0, y0, x1, y1, c, fa);
      if (dur) {                                            // 灌满：内层随时间扩到整个区域，越接近越亮
        const kx = rx * p, ky = ry * p, ia = 0.25 + 0.45 * p;
        if (ell) px.ellipse(P, cx - kx, cy - ky, cx + kx, cy + ky, lc, null, 1, ia);
        else px.box(P, cx - kx, cy - ky, cx + kx, cy + ky, lc, ia);
      }
    }
    const oc = on ? lc : c;
    if (ell) px.ellipse(P, cx - rx, cy - ry, cx + rx, cy + ry, null, oc, 1);
    else {
      px.line(P, x0, y0, x1, y0, oc); px.line(P, x0, y1, x1, y1, oc); px.line(P, x0, y0, x0, y1, oc); px.line(P, x1, y0, x1, y1, oc);
      const L = Math.max(2, Math.min(5, Math.min(rx, ry)));    // 四角加亮
      for (const [ax, ay, sx, sy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) {
        px.line(P, ax, ay, ax + sx * L, ay, WHITE); px.line(P, ax, ay, ax, ay + sy * L, WHITE);
      }
    }
  };
  // 弹道预警（W4）：pts = [[x0, y0], [x1, y1]] 直线或 [[x0, y0], [cx, cy], [x1, y1]] 二次贝塞尔；从起点画向终点（grow 秒内长满）
  // 2 px 红色虚线（段 4、空 3），16 Hz 明暗闪，终点 3 px 小叉；kw = { colour: '#ff3048', grow: 0.15, dur }
  let _wl = new Float64Array(1024);
  FX.warn_line = function (P, pts, t, t0, kw) {
    kw = kw || {};
    const dt = t - t0, dur = kw.dur == null ? null : kw.dur;
    if (dt < 0 || (dur != null && dt > dur) || !pts || pts.length < 2) return;
    const c = col(def(kw.colour, '#ff3048')), on = Math.floor(dt * 16) % 2 === 0, cc = on ? light(c, 0.35) : c;
    const a = pts[0], b = pts[pts.length - 1], q = pts.length > 2 ? pts[1] : null;
    const est = q ? Math.hypot(q[0] - a[0], q[1] - a[1]) + Math.hypot(b[0] - q[0], b[1] - q[1]) : Math.hypot(b[0] - a[0], b[1] - a[1]);
    const N = Math.max(2, Math.min(500, Math.ceil(est * 1.5)));
    if (_wl.length < (N + 1) * 3) _wl = new Float64Array((N + 1) * 3 + 64);
    let s = 0;
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      let x, y;
      if (q) { const v = 1 - u; x = v * v * a[0] + 2 * v * u * q[0] + u * u * b[0]; y = v * v * a[1] + 2 * v * u * q[1] + u * u * b[1]; }
      else { x = a[0] + (b[0] - a[0]) * u; y = a[1] + (b[1] - a[1]) * u; }
      if (i > 0) s += Math.hypot(x - _wl[3 * i - 3], y - _wl[3 * i - 2]);
      _wl[3 * i] = x; _wl[3 * i + 1] = y; _wl[3 * i + 2] = s;
    }
    const total = s, vis = total * clamp(dt / Math.max(1e-3, def(kw.grow, 0.15)));
    for (let i = 0; i <= N; i++) {
      const si = _wl[3 * i + 2];
      if (si > vis) break;
      if (si % 7 >= 4) continue;
      px.rect(P, rnd(_wl[3 * i] - 0.5), rnd(_wl[3 * i + 1] - 0.5), 2, 2, cc);
    }
    if (vis >= total - 0.01) {
      const ex = rnd(b[0]), ey = rnd(b[1]);
      px.line(P, ex - 1, ey - 1, ex + 1, ey + 1, WHITE); px.line(P, ex - 1, ey + 1, ex + 1, ey - 1, WHITE);
      px.dot(P, ex - 2, ey - 2, cc); px.dot(P, ex + 2, ey - 2, cc); px.dot(P, ex - 2, ey + 2, cc); px.dot(P, ex + 2, ey + 2, cc);
    }
  };

  // 世界地图路线（bg_asia.draw_route 的画线部分；城市名由 UI 层画）。stops = 城市名 / [x, y]（世界地图画布坐标）
  // 城市坐标：kw.cities → G.D.bg.world_map.anchors（cities 或直接按名字）→ 原工程 CITIES。返回 { pos, u, arrived, dir }
  const CITIES = { 东京: [298, 44], 香港: [248, 86], 新加坡: [227, 152], 加尔各答: [195, 85], 瓦拉纳西: [180, 76], 卡拉奇: [138, 78], 阿拉伯沙漠: [88, 84], 红海: [56, 75], 阿斯旺: [46, 81], 卢克索: [45, 73], 开罗: [40, 61] };
  FX.CITIES = CITIES;
  const VEH = {
    plane: [`
....kk......
....kwk.....
kk..kwwk....
kwkkkwwwkkk.
kwwwwwwwwwbk
.kkkkwwwkkk.
....kwwk....
....kkk.....`, { k: [30, 24, 40], w: [246, 246, 250], b: [110, 170, 230] }],
    ship: [`
....kk......
....krk.....
..kkkkkkk...
..kwwbwwk...
kkkkkkkkkkkk
krrrrrrrrrrk
.kRRRRRRRRk.
..kkkkkkkk..`, { k: [30, 24, 40], w: [246, 246, 250], b: [110, 170, 230], r: [60, 70, 120], R: [40, 44, 80] }],
    train: [`
.kk.........
.kk..kkkkkk.
kkkkkkbbwbbk
kggggkbbwbbk
kggggggggggk
kGGGGGGGGGGk
.kkk.kk.kkk.
.kwk....kwk.`, { k: [30, 24, 40], g: [70, 150, 90], G: [40, 100, 60], b: [130, 190, 230], w: [240, 240, 240] }],
    car: [`
............
...kkkkk....
..kbbkbbk...
kkkkkkkkkkk.
kyyyyyyyyyyk
kYYYYYYYYYYk
.kkk....kkk.
.kwk....kwk.`, { k: [30, 24, 40], y: [236, 180, 60], Y: [180, 120, 40], b: [130, 190, 230], w: [200, 200, 200] }],
    sub: [`
.....kk.....
....kyyk....
..kkkyykkk..
.kyyyyyyyybk
kyyyykyykyyk
kYYYYYYYYYYk
.kkkkkkkkkk.`, { k: [30, 24, 40], y: [236, 200, 60], Y: [180, 140, 40], b: [130, 190, 230] }],
  };
  VEH.boat = VEH.ship; VEH.heli = VEH.plane;
  const vehCache = new Map();
  function vehIcon(vehicle) {
    let v = vehCache.get(vehicle);
    if (v) return v;
    v = sprPix('prop:map_' + vehicle, 'idle', 0);
    if (!v) { const d = VEH[vehicle] || VEH.plane; v = gridImg(d[0], d[1]); }
    v = { u32: v.u32, w: v.w, h: v.h, ox: v.w / 2, oy: v.h / 2 };
    vehCache.set(vehicle, v);
    return v;
  }
  function stopXY(s, kw) {
    if (Array.isArray(s)) return [+s[0], +s[1]];
    const c = kw.cities && kw.cities[s];
    if (c) return [+c[0], +c[1]];
    const an = G.D && G.D.bg && G.D.bg.world_map && G.D.bg.world_map.anchors;
    const a = an && ((an.cities && an.cities[s]) || an[s]);
    if (a && (Array.isArray(a) || a.x != null)) return Array.isArray(a) ? [+a[0], +a[1]] : [+a.x, +a.y];
    return (CITIES[s] || [160, 90]).slice();
  }

  Object.assign(P, {
    auraFields, auraPaint, vehIcon, stopXY,
  });
})();
