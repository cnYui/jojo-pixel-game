// fx.js 按顺序拆成 7 份，这是第 3 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).engine_fx || (window.JOJO_PARTS.engine_fx = { links: [] });
  const {
    px, FX, TAU, RAD, BAY, pack, H, ease, clamp, prog, tr, rnd, fmod1, def, col, cR, cG, cB, light,
    mix, WHITE, BLACK, pal, star, dotA, noiseTex, fogTex, ankhField, puff, FIREBALL,
  } = P;

  // fx.explosion：白闪 → 翻滚火球（白 → 黄 → 橙 → 红 → 烟）+ 上升烟团 + 碎屑火花 + 冲击环，约 2.2 s
  FX.explosion = function (P, x, y, t, t0, kw) {
    kw = kw || {};
    const dt = t - t0;
    if (dt < 0 || dt > 2.2) return;
    const S = def(kw.size, 40), seed = def(kw.seed, 0), sm = col(def(kw.smoke_colour, '#5c5666')), smb = col('#908a9a');
    for (let i = 0; i < 12; i++) {
      const ts = 0.22 + 0.3 * H(seed, i, 20), lf = 1.3 + 0.6 * H(seed, i, 21), e = dt - ts;
      if (e < 0 || e > lf) continue;
      const u = e / lf, ang = TAU * H(seed, i, 22), rr = S * 0.3 * Math.sqrt(H(seed, i, 23));
      const ppx = x + Math.cos(ang) * rr + (H(seed, i, 24) - 0.5) * S * 0.5 * u;
      const ppy = y + Math.sin(ang) * rr * 0.5 - S * (0.35 + 0.9 * H(seed, i, 25)) * ease(u, 'out');
      const r = S * (0.13 + 0.1 * H(seed, i, 26)) * (0.7 + 0.9 * ease(u, 'out'));
      puff(P, ppx, ppy, r, mix(sm, smb, 0.35 * H(seed, i, 27)), u < 0.45 ? 1 : 1 - (u - 0.45) / 0.55);
    }
    if (dt < 1) {
      const nb = 13, rise = S * 0.3 * ease(dt, 'in'), fb = pal(FIREBALL), nn = fb.length - 1;
      const ramp = k => fb[tr(clamp(k, 0, nn))];
      for (let i = 0; i < nb; i++) {
        const ang = TAU * (i / nb + 0.1 * H(seed, i, 1));
        const rr = S * 0.34 * (0.25 + 0.75 * H(seed, i, 2)) * (0.45 + 0.7 * ease(clamp(dt / 0.35), 'out'));
        const ppx = x + Math.cos(ang) * rr, ppy = y + Math.sin(ang) * rr * 0.75 - rise * (0.6 + 0.8 * H(seed, i, 5));
        const grow = ease(clamp(dt / 0.12), 'out'), shrink = 1 - clamp((dt - 0.5) / 0.5);
        const r = S * (0.19 + 0.12 * H(seed, i, 3)) * grow * (0.35 + 0.65 * shrink);
        if (r < 0.8) continue;
        const age = dt * 6 + H(seed, i, 4);
        px.disc(P, ppx, ppy, r, ramp(age + 1.5));
        px.disc(P, ppx - r * 0.1, ppy - r * 0.15, r * 0.76, ramp(age + 0.5));
        px.disc(P, ppx - r * 0.25, ppy - r * 0.3, r * 0.4, ramp(age - 0.5));
      }
    }
    if (dt < 0.09) {
      const k = dt / 0.09;
      px.disc(P, x, y, S * (0.42 + 0.4 * k), col('#ffe050'));
      px.disc(P, x, y, S * (0.34 + 0.34 * k), WHITE);
    }
    if (def(kw.ring, true)) FX.shockwave(P, x, y, t, t0, { dur: 0.38, r_max: S * 1.4, colour: '#fff4b0', width: 3 });
    if (def(kw.debris, true)) {
      FX.burst(P, x, y, t, t0 + 0.07, { n: 16, speed: S * 3.2, life: 1.1, colours: ['#2a2030', '#5a4a40'], gravity: 240, size: 2, seed: seed + 5, spread: 200, angle: 90 });
      FX.burst(P, x, y, t, t0, { n: 26, speed: S * 4.2, life: 0.65, colours: ['#ffe050', '#ffffff', '#ffa820'], gravity: 90, size: 1, seed: seed + 9, drag: 2.5 });
    }
  };

  // fx.smoke：上升、变大、抖动淡出的烟团（一次性 / loop 连续）
  FX.smoke = function (P, x, y, t, t0, kw) {
    kw = kw || {};
    const life = def(kw.life, 1.6), t1 = kw.t1 == null ? null : kw.t1;
    if (t < t0 || (t1 != null && t > t1 + life)) return;
    const n = def(kw.n, 8), seed = def(kw.seed, 0), c = col(def(kw.colour, '#8a8a98')), rise = def(kw.rise, 30);
    const spread = def(kw.spread, 10), size = def(kw.size, 5), loop = !!kw.loop, wind = def(kw.wind, 0);
    let j0 = 0, j1 = n - 1, interval = 0;
    if (loop) { interval = life / n; const jh = Math.floor((t - t0) / interval); j0 = Math.max(0, jh - n - 1); j1 = jh; }
    for (let j = j0; j <= j1; j++) {
      let ts;
      if (loop) { ts = t0 + j * interval; if (t1 != null && ts > t1) continue; } else ts = t0 + 0.3 * H(seed, j, 1);
      const e = t - ts, lf = life * (0.7 + 0.3 * H(seed, j, 2));
      if (e < 0 || e > lf) continue;
      const u = e / lf;
      const ppx = x + (H(seed, j, 3) - 0.5) * spread * (0.4 + u) + wind * e + Math.sin(e * 3 + j) * 1.5;
      const ppy = y - rise * ease(u, 'out') * (0.7 + 0.6 * H(seed, j, 4));
      const r = size * (0.35 + 0.9 * ease(u, 'out')) * (0.7 + 0.5 * H(seed, j, 5));
      puff(P, ppx, ppy, r, mix(c, WHITE, 0.12 * H(seed, j, 6)), u < 0.35 ? 1 : 1 - (u - 0.35) / 0.65);
    }
  };

  // =================================================================== 火
  // fx.fire：泪滴形火舌的并集，底部中心在 (x, y)，高约 1.35h；12 fps 抽帧
  FX.fire = function (P, x, y, t, kw) {
    kw = kw || {};
    const w = def(kw.w, 16), h = def(kw.h, 24), intensity = def(kw.intensity, 1), seed = def(kw.seed, 0);
    const pl = pal(def(kw.palette, 'fire')), L = pl.length, fps = def(kw.fps, 12);
    const ts = Math.floor(t * fps) / fps, k12 = Math.floor(t * fps), top = y - h * 1.35;
    const x0 = Math.max(0, tr(x - w * 0.7 - 1)), y0 = Math.max(0, tr(top)), x1 = Math.min(P.w, tr(x + w * 0.7 + 2)), y1 = Math.min(P.h, tr(y + 1));
    if (x1 <= x0 || y1 <= y0) return;
    const nt = w < 22 ? 3 : 5, tex = noiseTex(seed % 4), u32 = P.u32, Wd = P.w;
    // 每条火舌的常量
    const tj = fireTongues;
    for (let j = 0; j < nt; j++) {
      const c = (j - (nt - 1) / 2) / Math.max(1, (nt - 1) / 2), centre = 1 - Math.abs(c);
      const T = tj[j];
      T.hj = h * (0.55 + 0.45 * centre) * (0.82 + 0.3 * H(seed, j, k12)) * intensity;
      T.rj = w / 2 * (0.52 + 0.36 * centre);
      T.cxj = x + c * w * 0.27;
      T.sway = (Math.sin(ts * 6.1 + j * 1.7 + seed) * 0.6 + (H(seed, j, k12, 2) - 0.5) * 0.8) * T.rj * 0.9;
      T.cw = 0.8 + 0.2 * centre;
    }
    for (let yy = y0; yy < y1; yy++) {
      const ry = (Math.floor(yy * 3 + ts * 90 + seed * 11) & 63) * 64;
      const vb = (y - (yy + 0.5)) / h, base = clamp(0.18 - vb, 0, 1) * 1.2;
      const row = yy * Wd, br = (yy & 3) << 2;
      for (let j = 0; j < nt; j++) {                        // 行常量
        const T = tj[j], v = (y - (yy + 0.5)) / Math.max(1, T.hj), vc = clamp(v);
        T.v = v; T.cxv = T.cxj + T.sway * vc * vc;
        T.hw = T.rj * Math.pow(clamp(1 - v), 0.75) * Math.sqrt(clamp(v * 5 + 0.35));
        T.f2 = 1 - 0.35 * vc;
        T.ok = v >= -0.02 && v <= 1 && T.hw > 0.3;
      }
      for (let xx = x0; xx < x1; xx++) {
        let heat = -1;
        for (let j = 0; j < nt; j++) {
          const T = tj[j];
          const f = T.ok ? (1 - Math.abs(xx + 0.5 - T.cxv) / Math.max(T.hw, 0.3)) * T.f2 : -1;
          const hv = f * T.cw;
          if (hv > heat) heat = hv;
        }
        heat += (tex[ry + (Math.floor(xx * 3 + seed * 23) & 63)] - 0.5) * 0.35;
        if (heat > 0) heat += base;
        const lvl = Math.floor(heat * (L + 1) + (BAY[br | (xx & 3)] - 0.5) * 0.9);
        if (lvl >= 1) u32[row + xx] = pl[lvl - 1 > L - 1 ? L - 1 : lvl - 1];
      }
    }
    if (def(kw.embers, true)) {
      const ne = Math.max(2, tr(w / 5 * intensity));
      for (let j = 0; j < ne; j++) {
        const per = 0.8 + 0.5 * H(seed, j, 1), ph = fmod1(ts / per + H(seed, j, 2));
        const ex = x + (H(seed, j, 3) - 0.5) * w * 0.8 + Math.sin((ts + j) * 5) * 2, ey = y - h * (0.5 + 0.9 * ph);
        dotA(P, ex, ey, pl[Math.min(L - 1, ph < 0.5 ? 3 : 2)], 1 - ph);
      }
    }
  };
  const fireTongues = [0, 1, 2, 3, 4].map(() => ({ hj: 0, rj: 0, cxj: 0, sway: 0, cw: 0, v: 0, cxv: 0, hw: 0, f2: 0, ok: false }));

  // fx.fire_ankh：红色魔术师「十字火焰风暴」燃烧的安卡十字（高 size，中心 (x, y)）；grow 秒内回弹弹出
  FX.fire_ankh = function (P, x, y, t, t0, kw) {
    kw = kw || {};
    const t1 = kw.t1 == null ? null : kw.t1;
    if (t < t0 || (t1 != null && t >= t1)) return;
    const dt = t - t0, size = def(kw.size, 40), seed = def(kw.seed, 0), grow = def(kw.grow, 0.25);
    const F = ankhField(tr(size)), core = F.core, up = F.up, fw = F.w, fh = F.h;
    const ts = Math.floor(t * 12) / 12, tex = noiseTex((seed + 1) % 4);
    const s = grow > 0 ? ease(prog(dt, 0, grow), 'back') : 1;
    const pl = pal(def(kw.palette, 'fire')), L = pl.length;
    const ox = rnd(x - fw * s / 2), oy = rnd(y - fh * s / 2);
    FX.glow(P, x, y, size * 0.7 * Math.max(s, 0.3), '#ff7a20', { alpha: 0.4 });
    if (s < 0.999 && s <= 0.05) return;
    const nw = s < 0.999 ? Math.max(1, tr(fw * s)) : fw, nh = s < 0.999 ? Math.max(1, tr(fh * s)) : fh;
    const u32 = P.u32, Wd = P.w;
    for (let r = 0; r < nh; r++) {
      const Y = oy + r;
      if (Y < 0 || Y >= P.h) continue;
      const yy = s < 0.999 ? Math.min(fh - 1, tr(r / s)) : r;
      const ry = (Math.floor(yy * 2.2 + ts * 110) & 63) * 64, ry2 = (Math.floor(yy * 1.1 + ts * 40 + 13) & 63) * 64;
      const by = ((oy + yy) & 3) << 2;
      for (let q = 0; q < nw; q++) {
        const X = ox + q;
        if (X < 0 || X >= Wd) continue;
        const xx = s < 0.999 ? Math.min(fw - 1, tr(q / s)) : q;
        const rx = Math.floor(xx * 2.6 + seed * 9) & 63;
        const n1 = tex[ry + rx], n2 = tex[ry2 + rx], i = yy * fw + xx;
        const a = core[i] * (0.92 + 0.16 * (n2 - 0.5)), b = up[i] * (0.3 + 1.3 * n1) * 0.9;
        const heat = a > b ? a : b;
        const lvl = Math.floor(heat * (L + 0.5) + (BAY[by | ((ox + xx) & 3)] - 0.5) * 0.8);
        if (lvl >= 1) u32[Y * Wd + X] = pl[lvl - 1 > L - 1 ? L - 1 : lvl - 1];
      }
    }
    FX.burst(P, x, y, t, t0, { n: 24, speed: size * 2.2, life: 0.7, colours: ['#ffd83c', '#ff9820', '#ffffff'], gravity: -30, seed: seed + 3, drag: 2 });
    const cy = col('#ffd83c'), co = col('#ff9820');
    for (let j = 0; j < 6; j++) {
      const per = 0.6 + 0.4 * H(seed, j, 11), ph = fmod1(dt / per + H(seed, j, 12));
      dotA(P, x + (H(seed, j, 13) - 0.5) * size * 0.8, y - size * 0.3 - size * 0.6 * ph, ph < 0.5 ? cy : co, 1 - ph);
    }
  };

  // =================================================================== 闪光、魔法
  // fx.sparkles：一群闪烁四角星（连续）
  FX.sparkles = function (P, x, y, t, kw) {
    kw = kw || {};
    const n = def(kw.n, 6), radius = def(kw.radius, 12), c = col(def(kw.colour, 'yellow')), seed = def(kw.seed, 0);
    const period = def(kw.period, 0.8), size = def(kw.size, 3);
    for (let i = 0; i < n; i++) {
      const ph = H(seed, i, 1), per = period * (0.7 + 0.6 * H(seed, i, 2)), cyc = t / per + ph, cc = Math.floor(cyc), f = cyc - cc;
      const ang = TAU * H(seed, i, cc, 3), rr = radius * Math.sqrt(H(seed, i, cc, 4));
      const ppx = x + Math.cos(ang) * rr, ppy = y + Math.sin(ang) * rr, s = Math.sin(Math.PI * f), st = rnd(s * size);
      if (s < 0.12) continue;
      const xi = rnd(ppx), yi = rnd(ppy);
      if (st <= 0) px.dot(P, xi, yi, c);
      else {
        star(P, ppx, ppy, st + (st >= 2 ? 1 : 0), c, true);
        px.dot(P, xi, yi, WHITE);
        if (st >= 2) { px.dot(P, xi - 1, yi, WHITE); px.dot(P, xi + 1, yi, WHITE); px.dot(P, xi, yi - 1, WHITE); px.dot(P, xi, yi + 1, WHITE); }
      }
    }
  };

  // fx.glint：一次性星光（眼睛、剑尖、胎记）
  FX.glint = function (P, x, y, t, t0, kw) {
    kw = kw || {};
    const dur = def(kw.dur, 0.45), dt = t - t0;
    if (dt < 0 || dt >= dur) return;
    const u = dt / dur, s = u < 0.8 ? Math.sin(Math.PI * Math.min(1, u * 1.25)) : (1 - u) / 0.2 * 0.35;
    const r = Math.max(0, rnd(def(kw.size, 6) * s)), c = col(def(kw.colour, 'white')), acc = col(def(kw.accent, '#ffd83c'));
    x = rnd(x); y = rnd(y);
    if (r >= 1) {
      px.line(P, x - r - 1, y, x + r + 1, y, acc); px.line(P, x, y - r - 1, x, y + r + 1, acc);
      px.line(P, x - r, y, x + r, y, c); px.line(P, x, y - r, x, y + r, c);
      const q = Math.max(1, Math.floor(r / 3));
      px.line(P, x - q, y - q, x + q, y + q, c); px.line(P, x - q, y + q, x + q, y - q, c);
      if (r >= 3) px.box(P, x - 1, y - 1, x + 1, y + 1, c);
    } else px.dot(P, x, y, c);
  };

  // fx._bolt_points：中点位移折线（闪电、波纹共用）→ 扁平数组 [x0, y0, x1, y1, …]
  function boltPoints(x0, y0, x1, y1, seed, k, depth = 5, disp = 0.28) {
    let pts = [x0, y0, x1, y1];
    let amp = Math.hypot(x1 - x0, y1 - y0) * disp;
    for (let lev = 0; lev < depth; lev++) {
      const nw = [pts[0], pts[1]], m = pts.length / 2;
      for (let i = 0; i < m - 1; i++) {
        const ax = pts[2 * i], ay = pts[2 * i + 1], bx = pts[2 * i + 2], by = pts[2 * i + 3];
        const mx = (ax + bx) / 2, my = (ay + by) / 2, sl = Math.hypot(bx - ax, by - ay) || 1;
        const nx = -(by - ay) / sl, ny = (bx - ax) / sl, o = (H(seed, k, lev, i) - 0.5) * 2 * amp;
        nw.push(mx + nx * o, my + ny * o, bx, by);
      }
      pts = nw; amp *= 0.5;
    }
    return pts;
  }
  FX._bolt_points = boltPoints;

  // fx.hamon：波纹——金色电流 + 橙色抖动光晕 + 目标点同心波纹 + 星光（连续，fps 重随机）
  FX.hamon = function (P, x0, y0, x1, y1, t, kw) {
    kw = kw || {};
    const seed = def(kw.seed, 0), colour = def(kw.colour, '#ffd83c'), fps = def(kw.fps, 16), strands = def(kw.strands, 2);
    const k = tr(t * fps), gold = col(colour), lt = light(gold, 0.7), orange = col('#ff9a20');
    const L = Math.hypot(x1 - x0, y1 - y0);
    if (L >= 2) {
      const paths = [];
      for (let s = 0; s < strands; s++) {
        const pts = boltPoints(x0, y0, x1, y1, seed + 31 * s, k, 4, 0.14 + 0.06 * s);
        paths.push(pts);
        px.lines(P, pts, orange, 0.5, 3);
      }
      for (let s = 0; s < paths.length; s++) px.lines(P, paths[s], s === 0 ? lt : gold);
      for (let j = 0; j < 4; j++) {
        const q = H(seed, k, j, 1), ppx = x0 + (x1 - x0) * q, ppy = y0 + (y1 - y0) * q, a = H(seed, k, j, 2) * TAU;
        const p2x = ppx + Math.cos(a) * 4, p2y = ppy + Math.sin(a) * 4;
        px.line(P, ppx, ppy, p2x, p2y, gold);
        px.line(P, p2x, p2y, p2x + Math.cos(a + 1.2) * 3, p2y + Math.sin(a + 1.2) * 3, gold);
      }
    }
    if (def(kw.ripples, true)) {
      for (let ri = 0; ri < 3; ri++) {
        const ph = fmod1(t / 0.45 + ri / 3), r = 3 + ph * 16;
        const c = ph < 0.3 ? lt : ph < 0.65 ? gold : orange;
        if (ph > 0.85 && k % 2) continue;
        px.ellipse(P, x1 - r, y1 - r * 0.8, x1 + r, y1 + r * 0.8, null, c, 1);
      }
      FX.sparkles(P, x1, y1, t, { n: 5, radius: 12, colour, seed: seed + 1, period: 0.35, size: 2 });
    }
    FX.glint(P, x1, y1, t - Math.floor(t / 0.3) * 0.3, 0, { size: 3, dur: 0.3 });
  };

  // fx.lightning：锯齿闪电 + 分叉 + 抖动光晕（fps 0 = 静止形状）
  FX.lightning = function (P, x0, y0, x1, y1, t, kw) {
    kw = kw || {};
    const seed = def(kw.seed, 0), fps = def(kw.fps, 12), branches = def(kw.branches, 3), width = def(kw.width, 1);
    const k = fps ? tr(t * fps) : 0, gcol = col(def(kw.glow_colour, '#9cc8ff')), c = col(def(kw.colour, 'white'));
    const pts = boltPoints(x0, y0, x1, y1, seed, k);
    px.lines(P, pts, gcol, 0.55, width + 2);
    const segs = [pts], m = pts.length / 2;
    for (let b = 0; b < branches; b++) {
      const i = tr(m * (0.2 + 0.6 * H(seed, k, b, 1))), bx = pts[2 * i], by = pts[2 * i + 1];
      const L = Math.hypot(x1 - x0, y1 - y0) * (0.2 + 0.25 * H(seed, k, b, 2));
      const base = Math.atan2(y1 - y0, x1 - x0) + (H(seed, k, b, 3) - 0.5) * 1.6;
      const bp = boltPoints(bx, by, bx + Math.cos(base) * L, by + Math.sin(base) * L, seed + 7 + b, k, 4);
      px.lines(P, bp, gcol, 0.55, width + 1);
      segs.push(bp);
    }
    for (let j = 0; j < segs.length; j++) px.lines(P, segs[j], c, 1, j === 0 ? width : 1);
  };

  // =================================================================== 天气 / 氛围
  const pmod = (a, m) => ((a % m) + m) % m;                 // Python 取模（结果非负）

  // fx.rain：斜雨（每 3 根 1 根远层）；ground 给了就加 12 fps 溅点
  FX.rain = function (P, t, kw) {
    kw = kw || {};
    const n = def(kw.n, 120), angle = def(kw.angle, 12), speed = def(kw.speed, 260), seed = def(kw.seed, 0);
    const c = col(def(kw.colour, '#a8b8e8')), length = def(kw.length, 7), ground = kw.ground == null ? null : kw.ground, layers = def(kw.layers, true);
    const far = mix(c, pack(20, 24, 48), 0.5), ta = Math.tan(angle * RAD), Hh = P.h + 40;
    const sn = Math.sin(angle * RAD), cs = Math.cos(angle * RAD);
    for (let i = 0; i < n; i++) {
      const near = i % 3 !== 0 || !layers;
      const spd = speed * (near ? 1 : 0.6) * (0.85 + 0.3 * H(seed, i, 1)), ln = length * (near ? 1 : 0.6);
      const yv = pmod(H(seed, i, 2) * Hh + spd * t, Hh) - 20;
      const x0 = H(seed, i, 3) * (P.w + P.h * Math.abs(ta) + 20) - (ta > 0 ? P.h * ta : 0) - 10, xv = x0 + yv * ta;
      px.line(P, xv, yv, xv - ln * sn, yv - ln * cs, near ? c : far);
    }
    if (ground != null) {
      const k = tr(t * 12);
      for (let j = 0; j < Math.floor(n / 6); j++) {
        const sx = H(seed, k, j, 5) * P.w, gy = ground + tr(H(seed, k, j, 6) * 6);
        px.dot(P, tr(sx - 1), tr(gy - 1), c); px.dot(P, tr(sx + 1), tr(gy - 1), c); px.dot(P, tr(sx), tr(gy), far);
      }
    }
  };

  // fx.sand_wind：风沙（3 条抖动沙幕 + n 根沙粒横线）；region = [y0, y1]
  FX.sand_wind = function (P, t, kw) {
    kw = kw || {};
    const n = def(kw.n, 80), seed = def(kw.seed, 0), cols = pal(def(kw.colours, ['#f0c878', '#d8a050', '#fbe0a0'])), speed = def(kw.speed, 180);
    const dir = def(kw.direction, 1), region = kw.region || [0, P.h], y0r = region[0], y1r = region[1];
    const xr = kw.xrange || [0, P.w];                       // 扩展：只在横向一段里画（伊奇连打的“前方带”）
    if (def(kw.sheets, true)) {
      const u = P.u32;
      for (let s = 0; s < 3; s++) {
        const cy = y0r + (y1r - y0r) * (0.3 + 0.25 * s) + Math.sin(t * 0.7 + s) * 6, hh = 6 + 3 * s;
        const ya = Math.max(0, tr(cy - hh)), yb = Math.min(P.h, tr(cy + hh));
        const c = cols[s % cols.length], cr = cR(c), cg = cG(c), cb = cB(c);
        for (let yy = ya; yy < yb; yy++) {
          const v = Math.pow(clamp(1 - Math.abs(yy - cy) / hh), 0.7);
          for (let xx = Math.max(0, xr[0] | 0); xx < Math.min(P.w, xr[1] | 0); xx++) {
            const ph = (xx - dir * t * speed * (0.5 + 0.2 * s)) * 0.03 + s * 3;
            const wav = 0.5 + 0.5 * Math.sin(ph + 0.6 * Math.sin(ph * 0.37 + yy * 0.2));
            px.qblendI(u, yy * P.w + xx, xx, yy, cr, cg, cb, v * wav * 0.6, 3, false);
          }
        }
      }
    }
    const span = P.w + 60;
    for (let i = 0; i < n; i++) {
      const spd = speed * (0.6 + 0.8 * H(seed, i, 1));
      let xv = pmod(H(seed, i, 2) * span + dir * spd * t, span) - 30;
      if (dir < 0) xv = P.w - xv;
      if (xv < xr[0] - 8 || xv > xr[1] + 8) continue;
      const yv = y0r + H(seed, i, 3) * (y1r - y0r) + Math.sin(t * 4 + i) * 3, ln = 2 + tr(H(seed, i, 4) * 7);
      px.line(P, xv, yv, xv - dir * ln, yv, cols[i % cols.length]);
    }
  };

  const PETAL_SHAPES = [['.10.', '1002', '.02.'], ['..1', '.10', '102', '22.'], ['1.', '02', '.2'], ['1..', '010', '.022']];
  // fx.petals：樱花瓣（4 种翻转姿势，7 fps），斜向飘落、左右摆，循环
  FX.petals = function (P, t, kw) {
    kw = kw || {};
    const n = def(kw.n, 24), seed = def(kw.seed, 0), wind = kw.wind || [26, 20], cols = pal(def(kw.colours, ['#ffa8c8', '#ffe4ee', '#d86c98']));
    const sx = P.w + 20, sy = P.h + 20;
    for (let i = 0; i < n; i++) {
      const spx = wind[0] * (0.6 + 0.8 * H(seed, i, 1)), spy = wind[1] * (0.6 + 0.8 * H(seed, i, 2));
      const ppx = pmod(H(seed, i, 3) * sx + spx * t + Math.sin(t * 2.3 + i) * 6, sx) - 10;
      const ppy = pmod(H(seed, i, 4) * sy + spy * t, sy) - 10;
      const st = pmod(tr(t * 7 + H(seed, i, 5) * 4), 4), xi = rnd(ppx), yi = rnd(ppy), sh = PETAL_SHAPES[st];
      for (let yy = 0; yy < sh.length; yy++) for (let xx = 0; xx < sh[yy].length; xx++) {
        const ch = sh[yy][xx];
        if (ch !== '.') px.dot(P, xi + xx, yi + yy, cols[+ch]);
      }
    }
  };

  // fx.bubbles：盒内上升的气泡
  FX.bubbles = function (P, t, x0, y0, x1, y1, kw) {
    kw = kw || {};
    const n = def(kw.n, 20), seed = def(kw.seed, 0), c = col(def(kw.colour, '#b8ecff')), speed = def(kw.speed, 30), hgt = Math.max(1, y1 - y0);
    for (let i = 0; i < n; i++) {
      const spd = speed * (0.5 + H(seed, i, 1)), yv = y1 - fmod1(H(seed, i, 2) + t * spd / hgt) * hgt;
      const xv = x0 + H(seed, i, 3) * (x1 - x0) + Math.sin(t * 3 + i * 1.7) * 2, r = tr(H(seed, i, 4) * H(seed, i, 4) * 3.2);
      const xi = rnd(xv), yi = rnd(yv);
      if (r === 0) px.dot(P, xi, yi, c);
      else if (r === 1) { px.dot(P, xi - 1, yi, c); px.dot(P, xi + 1, yi, c); px.dot(P, xi, yi - 1, c); px.dot(P, xi, yi + 1, c); }
      else { px.ellipse(P, xi - r, yi - r, xi + r, yi + r, null, c, 1); px.dot(P, xi - r + 1, yi - r + 1, WHITE); }
    }
  };

  // fx.fog：漂移雾带（两层可平铺纹理不同速滚动，量化抖动半透明）
  FX.fog = function (P, t, kw) {
    kw = kw || {};
    const density = def(kw.density, 0.6), c = col(def(kw.colour, '#c8c8d8')), seed = def(kw.seed, 0), speed = def(kw.speed, 8);
    const region = kw.region || [0, P.h], levels = def(kw.levels, 3), maxA = def(kw.max_alpha, 0.85);
    const y0 = Math.max(0, tr(region[0])), y1 = Math.min(P.h, tr(region[1]));
    if (y1 <= y0 || density <= 0) return;
    const tex = fogTex(seed % 4, P.h), tex2 = fogTex((seed + 1) % 4, P.h), o1 = tr(t * speed), o2 = tr(t * speed * 1.9) + 200;
    const hh = y1 - y0, cr = cR(c), cg = cG(c), cb = cB(c), u = P.u32;
    for (let yy = y0; yy < y1; yy++) {
      const r = yy - y0, edge = clamp(Math.min(r + 1, hh - r) / Math.max(1, hh * 0.18));
      for (let xx = 0; xx < P.w; xx++) {
        const f = 0.6 * tex[yy * 512 + ((xx + o1) & 511)] + 0.4 * tex2[yy * 512 + ((xx + o2) & 511)];
        const A = clamp((f - (1 - density)) * 2.2) * edge * maxA;
        if (A > 0) px.qblendI(u, yy * P.w + xx, xx, yy, cr, cg, cb, A, levels, false);
      }
    }
  };

  // fx.stars：星空（暗点、亮点、少数眨眼十字星）
  FX.stars = function (P, t, kw) {
    kw = kw || {};
    const n = def(kw.n, 80), seed = def(kw.seed, 0), twinkle = def(kw.twinkle, true), rg = kw.region || [0, 0, P.w, P.h];
    const dim = col('#7078a8'), mid = col('#c0c8f0'), warm = col('#fff0c0'), dimd = mix(dim, BLACK, 0.5), k = tr(t * 8);
    for (let i = 0; i < n; i++) {
      const ppx = rnd(rg[0] + H(seed, i, 1) * (rg[2] - rg[0])), ppy = rnd(rg[1] + H(seed, i, 2) * (rg[3] - rg[1])), kind = H(seed, i, 3);
      let on = true;
      if (twinkle && H(seed, i, 4) < 0.35) on = H(seed, i, Math.floor(k / 2) + tr(H(seed, i, 5) * 7), 6) > 0.3;
      if (kind < 0.62) px.dot(P, ppx, ppy, on ? dim : dimd);
      else if (kind < 0.9) px.dot(P, ppx, ppy, on ? (i % 3 ? mid : warm) : dim);
      else {
        const ph = fmod1(t * 0.9 + H(seed, i, 7)), r = 1 + (twinkle && ph < 0.5 ? 1 : 0);
        px.dot(P, ppx, ppy, WHITE);
        px.dot(P, ppx - r, ppy, mid); px.dot(P, ppx + r, ppy, mid); px.dot(P, ppx, ppy - r, mid); px.dot(P, ppx, ppy + r, mid);
        if (r > 1) { px.dot(P, ppx - 1, ppy, WHITE); px.dot(P, ppx + 1, ppy, WHITE); px.dot(P, ppx, ppy - 1, WHITE); px.dot(P, ppx, ppy + 1, WHITE); }
      }
    }
  };

  Object.assign(P, {
    pmod,
  });
})();
