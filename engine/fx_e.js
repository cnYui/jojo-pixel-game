// fx.js 按顺序拆成 7 份，这是第 5 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).engine_fx || (window.JOJO_PARTS.engine_fx = { links: [] });
  const {
    px, FX, TAU, RAD, BAY, pack, H, ease, clamp, prog, tr, rnd, fmod1, def, col, cR, cG, cB, dark,
    light, pal, tsPal, rmax, sv, sprOrFig, pmod, stopLUT, sphereMix,
  } = P;

  // fx.timestop：「ZA WARUDO」——反色球扩张 → 全屏反色 → 球收缩留下停止色调；返回停止程度 0..1。kw.t_end 给了就自动接 time_resume
  FX.timestop = function (P, t, t0, cx, cy, kw) {
    kw = kw || {};
    if (t < t0) return 0;
    const dur = def(kw.dur, 1), tint = def(kw.tint, 'yellow'), tEnd = kw.t_end == null ? null : kw.t_end, rd = def(kw.resume_dur, 0.6);
    if (tEnd != null && t >= tEnd) {
      FX.time_resume(P, t, tEnd, cx, cy, { dur: rd, tint });
      return 1 - prog(t, tEnd, tEnd + rd);
    }
    const u = (t - t0) / dur, pl = pal(tsPal(tint)), lightC = pl[pl.length - 2], Rm = rmax(P, cx, cy) + 4, lut = stopLUT(tint);
    if (u < 0.45) {
      if (kw.soft) sphereMix(P, Rm * ease(u / 0.45, 'out'), cx, cy, 2, 0, 'white', 2, lightC, 0, lut);   // 减少闪烁：球内直接停止色、不反色
      else sphereMix(P, Rm * ease(u / 0.45, 'out'), cx, cy, 1, 0, 'white', 2, lightC, 0, lut);
      return 0;
    }
    if (u < 0.55) { sphereMix(P, Rm + 10, cx, cy, kw.soft ? 2 : 1, 0, null, 2, null, 0, lut); return 0.2; }
    if (u < 1) { sphereMix(P, Rm * (1 - ease((u - 0.55) / 0.45, 'in')), cx, cy, kw.soft ? 2 : 3, 2, lightC, 2, null, 0, lut); return 0.5 + 0.5 * (u - 0.55) / 0.45; }
    px.lummap(P, pl, 0.5, 0.9, 1);
    return 1;
  };
  // fx.time_resume：颜色从 (cx, cy) 涟漪般恢复（球外仍是停止色，1 px 白边，边内 7 px 反色带）
  FX.time_resume = function (P, t, t0, cx, cy, kw) {
    kw = kw || {};
    const dur = def(kw.dur, 0.6);
    if (t < t0 || t >= t0 + dur) return;
    const tint = def(kw.tint, 'yellow'), R = (rmax(P, cx, cy) + 10) * ease((t - t0) / dur, 'in');
    sphereMix(P, R, cx, cy, 0, 2, 'white', 1, null, 7, stopLUT(tint));
  };

  // fx.clock：钟面（hour:minute 指针；cracked 0..1 长裂纹）
  FX.clock = function (P, x, y, r, hour, minute, kw) {
    kw = kw || {};
    const k = col('#1a1020'), rim = def(kw.rim, '#c89a20');
    px.disc(P, x, y, r + 1, k); px.disc(P, x, y, r, col(rim));
    px.disc(P, x - 1, y - 1, Math.max(1, r - 2), light(rim, 0.3));
    px.disc(P, x, y, Math.max(1, r - 2), dark(rim, 0.7));
    px.disc(P, x, y, Math.max(1, r - 3), col(def(kw.face, '#efe6d2')));
    const xi = rnd(x), yi = rnd(y);
    if (def(kw.numerals, true)) {
      for (let i = 0; i < 12; i++) {
        const ang = TAU * i / 12 - Math.PI / 2, ppx = rnd(x + Math.cos(ang) * (r - 4.5)), ppy = rnd(y + Math.sin(ang) * (r - 4.5));
        if (i % 3 === 0 && r >= 9) { px.dot(P, ppx, ppy, k); px.dot(P, ppx + rnd(-Math.cos(ang)), ppy + rnd(-Math.sin(ang)), k); }
        else px.dot(P, ppx, ppy, col('#6a5a50'));
      }
    }
    const ha = TAU * ((hour % 12) + minute / 60) / 12 - Math.PI / 2, ma = TAU * (minute / 60) - Math.PI / 2;
    px.line(P, xi, yi, xi + Math.cos(ha) * r * 0.45, yi + Math.sin(ha) * r * 0.45, k, 1, r >= 10 ? 2 : 1);
    px.line(P, xi, yi, xi + Math.cos(ma) * r * 0.72, yi + Math.sin(ma) * r * 0.72, k);
    px.dot(P, xi, yi, col('#c83030'));
    const cracked = def(kw.cracked, 0);
    if (cracked > 0) crackDraw(P, x + r * 0.2, y - r * 0.15, clamp(cracked), r * 1.1, def(kw.seed, 0), '#1a1020', null, [x, y, r - 2]);
  };

  // =================================================================== 发光、滤镜
  // fx.glow：抖动径向光（量化，不模糊）；add = 加法提亮
  FX.glow = function (P, x, y, r, colour, kw) {
    kw = kw || {};
    const alpha = def(kw.alpha, 0.6), add = !!kw.add, levels = def(kw.levels, 3), power = def(kw.power, 1.3);
    if (r <= 0 || alpha <= 0) return;
    const x0 = Math.max(0, tr(x - r)), y0 = Math.max(0, tr(y - r)), x1 = Math.min(P.w, tr(x + r + 1)), y1 = Math.min(P.h, tr(y + r + 1));
    if (x1 <= x0 || y1 <= y0) return;
    const c = col(colour), cr = cR(c), cg = cG(c), cb = cB(c), u = P.u32, ir = 1 / r;
    for (let yy = y0; yy < y1; yy++) {
      const dy = yy - y;
      for (let xx = x0; xx < x1; xx++) {
        const dx = xx - x, d = 1 - Math.sqrt(dx * dx + dy * dy) * ir;
        if (d <= 0) continue;
        px.qblendI(u, yy * P.w + xx, xx, yy, cr, cg, cb, Math.pow(d, power) * alpha, levels, add);
      }
    }
  };

  // fx.light_beam：斜光柱 + 浮尘
  FX.light_beam = function (P, x0, x1, top, bottom, t, kw) {
    kw = kw || {};
    const c = col(def(kw.colour, '#fff4c0')), slant = def(kw.slant, 0.45), alpha = def(kw.alpha, 0.5), motes = def(kw.motes, 18), seed = def(kw.seed, 0), spread = def(kw.spread, 0.25);
    top = tr(top); bottom = tr(bottom);
    const ya = Math.max(0, top), yb = Math.min(P.h, bottom);
    if (yb <= ya) return;
    const cr = cR(c), cg = cG(c), cb = cB(c), u = P.u32;
    for (let yy = ya; yy < yb; yy++) {
      const dy = yy - top, left = x0 + dy * (slant - spread * 0.5), right = x1 + dy * (slant + spread * 0.5);
      const wdt = Math.max(1, right - left), vert = 1 - 0.75 * dy / Math.max(1, bottom - top);
      const xa = Math.max(0, Math.floor(left) - 1), xb = Math.min(P.w, Math.ceil(right) + 1);
      for (let xx = xa; xx < xb; xx++) {
        const uu = (xx - left) / wdt, edge = clamp(Math.min(uu, 1 - uu) * wdt / 5);
        if (edge <= 0) continue;
        const shim = 0.8 + 0.2 * Math.sin((xx - dy * slant) * 0.35 + t * 1.5);
        px.qblendI(u, yy * P.w + xx, xx, yy, cr, cg, cb, clamp(edge * vert * shim * alpha), 3, false);
      }
    }
    const mc = light(c, 0.5);
    for (let i = 0; i < motes; i++) {
      const v = H(seed, i, 1), yv = top + (bottom - top) * fmod1(v + t * 0.03 * (0.5 + H(seed, i, 2)));
      const dyv = yv - top, l_ = x0 + dyv * (slant - spread * 0.5), r_ = x1 + dyv * (slant + spread * 0.5);
      const xv = l_ + (r_ - l_) * (0.1 + 0.8 * H(seed, i, 3)) + Math.sin(t * 0.8 + i) * 3;
      if (Math.sin(t * 2 + i * 1.3) > -0.3) px.dot(P, rnd(xv), rnd(yv), mc);
    }
  };

  // fx.vignette：抖动暗角
  const vigCache = new Map();
  function vigField(W, Hh) {
    const key = W + 'x' + Hh;
    let f = vigCache.get(key);
    if (f) return f;
    f = new Float32Array(W * Hh);
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
      const dx = (x + 0.5 - W / 2) / (W / 2), dy = (y + 0.5 - Hh / 2) / (Hh / 2);
      f[y * W + x] = Math.sqrt(dx * dx * 0.85 + dy * dy);
    }
    vigCache.set(key, f);
    return f;
  }
  FX.vignette = function (P, kw) {
    if (typeof kw === 'number') kw = { amount: kw };
    kw = kw || {};
    const amount = def(kw.amount, 0.6);
    if (amount <= 0) return;
    const c = col(def(kw.colour, 'black')), inner = def(kw.inner, 0.65), f = vigField(P.w, P.h), u = P.u32;
    const cr = cR(c), cg = cG(c), cb = cB(c), k = 1 / (1.35 - inner);
    for (let y = 0; y < P.h; y++) for (let x = 0; x < P.w; x++) {
      const i = y * P.w + x, d = (f[i] - inner) * k;
      if (d <= 0) continue;
      px.qblendI(u, i, x, y, cr, cg, cb, Math.pow(d > 1 ? 1 : d, 1.2) * amount, 3, false);
    }
  };

  // fx._row_shift / heat_haze / underwater_wobble / caustic_light
  let _row = new Uint32Array(512);
  function rowShift(P, y0, y1, shiftOf) {
    y0 = Math.max(0, tr(y0)); y1 = Math.min(P.h, tr(y1));
    if (_row.length < P.w) _row = new Uint32Array(P.w);
    const u = P.u32, W = P.w;
    for (let y = y0; y < y1; y++) {
      const sh = shiftOf(y);
      if (!sh) continue;
      const row = y * W;
      for (let x = 0; x < W; x++) _row[x] = u[row + x];
      for (let x = 0; x < W; x++) { let sx = x - sh; sx = sx < 0 ? 0 : sx > W - 1 ? W - 1 : sx; u[row + x] = _row[sx]; }
    }
  }
  FX.heat_haze = function (P, t, y0, y1, kw) {
    kw = kw || {};
    const amp = def(kw.amp, 1), ts = Math.floor(t * def(kw.fps, 12)) / def(kw.fps, 12);
    rowShift(P, y0, y1, y => rnd(amp * Math.sin(y * 0.45 + ts * 9) * (0.6 + 0.4 * Math.sin(y * 0.13 - ts * 3))));
  };
  FX.underwater_wobble = function (P, t, kw) {
    kw = kw || {};
    const amp = def(kw.amp, 1), ts = Math.floor(t * def(kw.fps, 12)) / def(kw.fps, 12);
    rowShift(P, 0, P.h, y => rnd(amp * Math.sin(y * 0.12 + ts * 3.1) + amp * 0.6 * Math.sin(y * 0.31 - ts * 4.7)));
    if (kw.caustics) FX.caustic_light(P, t, { y0: 0, y1: P.h * 0.45, colour: def(kw.colour, '#a8f0ff') });
  };
  FX.caustic_light = function (P, t, kw) {
    kw = kw || {};
    const y0 = Math.max(0, tr(def(kw.y0, 0))), y1 = Math.min(P.h, tr(def(kw.y1, P.h / 2)));
    if (y1 <= y0) return;
    const c = col(def(kw.colour, '#a8f0ff')), alpha = def(kw.alpha, 0.55), fps = def(kw.fps, 12), ts = Math.floor(t * fps) / fps;
    const cr = cR(c), cg = cG(c), cb = cB(c), u = P.u32;
    for (let yy = y0; yy < y1; yy++) {
      const fade = 1 - (yy - y0) / Math.max(1, y1 - y0);
      for (let xx = 0; xx < P.w; xx++) {
        const wx = xx * 0.11 + Math.sin(yy * 0.19 + ts * 1.7) * 1.3, wy = yy * 0.17 + Math.sin(xx * 0.07 - ts * 1.3) * 1.3;
        const net = clamp(1 - Math.min(Math.abs(Math.sin(wx + ts * 0.9)), Math.abs(Math.sin(wy - ts * 0.7))) * 5);
        if (net > 0) px.qblendI(u, yy * P.w + xx, xx, yy, cr, cg, cb, net * fade * alpha, 2, false);
      }
    }
  };

  // =================================================================== 碎裂、裂纹
  // 精灵 → Voronoi 碎片（缓存）
  const pieceCache = new Map();
  function voronoiPieces(v, pieces, seed) {
    const xsA = [], ysA = [];
    let bx0 = v.w, bx1 = 0, by0 = v.h, by1 = 0, sx = 0, sy = 0;
    for (let y = 0; y < v.h; y++) for (let x = 0; x < v.w; x++) if (v.u32[y * v.w + x] >>> 24) {
      xsA.push(x); ysA.push(y); sx += x; sy += y;
      if (x < bx0) bx0 = x; if (x + 1 > bx1) bx1 = x + 1; if (y < by0) by0 = y; if (y + 1 > by1) by1 = y + 1;
    }
    const N = xsA.length;
    if (!N) return { ps: [], cx: v.w / 2, cy: v.h / 2 };
    const sxp = new Float64Array(pieces), syp = new Float64Array(pieces);
    for (let i = 0; i < pieces; i++) { sxp[i] = bx0 + H(seed, i, 1) * (bx1 - bx0); syp[i] = by0 + H(seed, i, 2) * (by1 - by0); }
    const lab = new Int32Array(N);
    for (let p = 0; p < N; p++) {
      let best = 0, bd = Infinity;
      for (let i = 0; i < pieces; i++) { const dx = xsA[p] - sxp[i], dy = ysA[p] - syp[i], d = dx * dx + dy * dy; if (d < bd) { bd = d; best = i; } }
      lab[p] = best;
    }
    const ps = [];
    for (let j = 0; j < pieces; j++) {
      let cnt = 0, x0 = 1e9, y0 = 1e9, mx = 0, my = 0;
      for (let p = 0; p < N; p++) if (lab[p] === j) { cnt++; mx += xsA[p]; my += ysA[p]; if (xsA[p] < x0) x0 = xsA[p]; if (ysA[p] < y0) y0 = ysA[p]; }
      if (!cnt) continue;
      const xs = new Int16Array(cnt), ys = new Int16Array(cnt), cs = new Uint32Array(cnt);
      let q = 0;
      for (let p = 0; p < N; p++) if (lab[p] === j) { xs[q] = xsA[p] - x0; ys[q] = ysA[p] - y0; cs[q] = v.u32[ysA[p] * v.w + xsA[p]]; q++; }
      ps.push({ xs, ys, cs, x0, y0, pcx: mx / cnt, pcy: my / cnt });
    }
    return { ps, cx: sx / N, cy: sy / N };
  }
  function tintCol(c, mode, k, tr_, tg, tb) {             // sprite._apply_tint 的单像素版
    let r = c & 255, g = (c >>> 8) & 255, b = (c >>> 16) & 255;
    if (mode === 1) { r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; }
    else if (mode === 2) { r *= 1 - k; g *= 1 - k; b *= 1 - k; }
    else { r = r * (1 - k) + tr_ * k; g = g * (1 - k) + tg * k; b = b * (1 - k) + tb * k; }
    return pack(r | 0, g | 0, b | 0);
  }
  // fx.shatter：精灵按 Voronoi 切成 pieces 块炸开、下落、抖动淡出；src = 图集 id（+ kw.logical）/ 'cid.logical' / pix 对象
  FX.shatter = function (P, src, x, y, t, t0, kw) {
    kw = kw || {};
    const dur = def(kw.dur, 1.2), dt = t - t0;
    if (dt < 0 || dt >= dur) return;
    const pieces = def(kw.pieces, 40), seed = def(kw.seed, 0), frame = kw.frame | 0, flip = !!kw.flip, scale = def(kw.scale, 1);
    const force = def(kw.force, 1), gravity = def(kw.gravity, 150), tintTo = kw.tint_to == null ? null : kw.tint_to;
    const key = (src && src.u32 ? 'pix' + (src.w + 'x' + src.h) : String(src)) + '|' + (kw.logical || '') + '|' + frame + '|' + flip + '|' + scale + '|' + pieces + '|' + seed;
    let pc = pieceCache.get(key);
    if (!pc) {
      const p = sprOrFig(src, kw.logical, frame, kw.colour);
      const v = sv(p, { flip, scale });
      pc = voronoiPieces(v, pieces, seed);
      pc.ax = v.ax; pc.ay = v.ay;
      pieceCache.set(key, pc);
      if (pieceCache.size > 64) pieceCache.delete(pieceCache.keys().next().value);
    }
    let cxm = pc.cx, cym = pc.cy;
    if (kw.origin) { cxm = kw.origin[0]; cym = kw.origin[1]; }
    const u = dt / dur, bx = x - pc.ax, by = y - pc.ay, u32 = P.u32, W = P.w;
    let tm = 0, tk = 0, tcr = 0, tcg = 0, tcb = 0;
    if (tintTo != null) {
      tk = clamp(u * 1.6);
      if (tintTo === 'white') tm = 1; else if (tintTo === 'black' || tintTo === 'silhouette') tm = 2;
      else { tm = 3; const c = col(tintTo); tcr = cR(c); tcg = cG(c); tcb = cB(c); }
    }
    const al = u < 0.55 ? 1 : 1 - (u - 0.55) / 0.45, flash = dt < 0.07;
    for (let j = 0; j < pc.ps.length; j++) {
      const pe = pc.ps[j], delay = 0.06 * H(seed, j, 3), e = Math.max(0, dt - delay);
      let ox, oy;
      if (flash) { ox = (pe.pcx - cxm) * 0.08; oy = (pe.pcy - cym) * 0.08; }
      else {
        const vx = (pe.pcx - cxm) * 2.2 * force + (H(seed, j, 4) - 0.5) * 40 * force;
        const vy = (pe.pcy - cym) * 1.2 * force - (30 + 40 * H(seed, j, 5)) * force;
        ox = vx * e; oy = vy * e + 0.5 * gravity * e * e;
      }
      const X0 = rnd(bx + pe.x0 + ox), Y0 = rnd(by + pe.y0 + oy);
      for (let q = 0; q < pe.cs.length; q++) {
        const X = X0 + pe.xs[q], Y = Y0 + pe.ys[q];
        if (X < 0 || Y < 0 || X >= W || Y >= P.h) continue;
        if (al < 0.999 && !(BAY[((Y & 3) << 2) | (X & 3)] < al)) continue;
        let c = pe.cs[q];
        if (flash) c = tintCol(c, 1, 0.5, 0, 0, 0);
        else if (tm) c = tintCol(c, tm, tk, tcr, tcg, tcb);
        u32[Y * W + X] = c | 0xff000000;
      }
    }
  };

  // fx._crack_paths / _crack_draw / crack：锯齿主裂纹 + 分叉，dur 秒内长出，之后保持
  const crackCache = new Map();
  function crackPaths(size, seed, branches = 6) {
    const key = size.toFixed(1) + '|' + seed + '|' + branches;
    let paths = crackCache.get(key);
    if (paths) return paths;
    paths = [];
    for (let b = 0; b < branches; b++) {
      const ang = TAU * (b + 0.6 * H(seed, b, 1)) / branches, L = size * (0.55 + 0.45 * H(seed, b, 2));
      const pts = [[0, 0]];
      let ppx = 0, ppy = 0, acc = 0, q = 0;
      while (acc < L) {
        const seg = 2.5 + 3 * H(seed, b, q, 3), a = ang + (H(seed, b, q, 4) - 0.5) * 1.1;
        ppx += Math.cos(a) * seg; ppy += Math.sin(a) * seg; acc += seg; pts.push([ppx, ppy]); q++;
      }
      paths.push([pts, 0]);
      if (pts.length > 3) {
        const k = 1 + tr(H(seed, b, 5) * (pts.length - 2));
        let sx = pts[k][0], sy = pts[k][1];
        const a2 = ang + (H(seed, b, 6) < 0.5 ? 0.7 : -0.7), sub = [[sx, sy]];
        for (let q2 = 0; q2 < 2 + tr(H(seed, b, 7) * 2); q2++) {
          const seg = 2 + 2.5 * H(seed, b, q2, 8), a = a2 + (H(seed, b, q2, 9) - 0.5) * 0.9;
          sx += Math.cos(a) * seg; sy += Math.sin(a) * seg; sub.push([sx, sy]);
        }
        paths.push([sub, k / Math.max(1, pts.length - 1)]);
      }
    }
    crackCache.set(key, paths);
    if (crackCache.size > 128) crackCache.delete(crackCache.keys().next().value);
    return paths;
  }
  function crackDraw(P, x, y, g, size, seed, colour, hi, clip) {
    const paths = crackPaths(Math.round(size * 10) / 10, seed), c = col(colour), hic = hi ? col(hi) : null;
    for (let pi = 0; pi < paths.length; pi++) {
      const pts = paths[pi][0], start = paths[pi][1];
      if (g <= start) continue;
      const gg = start < 1 ? (g - start) / (1 - start) : 1, n = pts.length, m = gg * (n - 1), k = tr(m);
      let seg = [];
      for (let i = 0; i <= Math.min(k, n - 1); i++) seg.push([x + pts[i][0], y + pts[i][1]]);
      if (k < n - 1) { const f = m - k; seg.push([x + pts[k][0] + (pts[k + 1][0] - pts[k][0]) * f, y + pts[k][1] + (pts[k + 1][1] - pts[k][1]) * f]); }
      if (clip) {
        const s2 = [];
        for (const p of seg) { if ((p[0] - clip[0]) ** 2 + (p[1] - clip[1]) ** 2 <= clip[2] * clip[2]) s2.push(p); else break; }
        seg = s2;
      }
      if (seg.length < 2) continue;
      if (hic != null) px.lines(P, seg.map(p => [p[0] + 1, p[1] + 1]), hic);
      px.lines(P, seg, c);
    }
  }
  FX.crack = function (P, x, y, t, t0, kw) {
    kw = kw || {};
    if (t < t0) return;
    crackDraw(P, x, y, ease(prog(t, t0, t0 + def(kw.dur, 0.25)), 'out'), def(kw.size, 30), def(kw.seed, 0), def(kw.colour, '#1a1020'), kw.hi || null, null);
  };

  // =================================================================== 转场
  // fx.iris：圆形转场（0 开、1 关）
  FX.iris = function (P, amount, kw) {
    kw = kw || {};
    if (amount <= 0) return;
    const c = col(def(kw.colour, 'black'));
    if (amount >= 1) { P.u32.fill(c); return; }
    const cx = def(kw.cx, P.w / 2), cy = def(kw.cy, P.h / 2), R = rmax(P, cx, cy) * (1 - amount), d = px.dist(cx, cy, 1, P.w, P.h), u = P.u32;
    for (let i = 0; i < u.length; i++) if (d[i] > R) u[i] = c;
  };
  // fx.diamond_wipe：复古菱形扫屏（0 开、1 盖满）
  const diaCache = new Map();
  FX.diamond_wipe = function (P, amount, kw) {
    kw = kw || {};
    if (amount <= 0) return;
    const c = col(def(kw.colour, 'black'));
    if (amount >= 1) { P.u32.fill(c); return; }
    const cell = def(kw.cell, 20), key = cell + '|' + P.w + 'x' + P.h;
    let f = diaCache.get(key);
    if (!f) {
      const man = new Float32Array(P.w * P.h), diag = new Float32Array(P.w * P.h), den = Math.floor(P.w / cell) + Math.floor(P.h / cell);
      for (let y = 0; y < P.h; y++) for (let x = 0; x < P.w; x++) {
        const lx = (x % cell) + 0.5 - cell / 2, ly = (y % cell) + 0.5 - cell / 2;
        man[y * P.w + x] = (Math.abs(lx) + Math.abs(ly)) / cell;
        diag[y * P.w + x] = (Math.floor(x / cell) + Math.floor(y / cell)) / den;
      }
      f = { man, diag };
      diaCache.set(key, f);
    }
    const rev = !!kw.reverse, u = P.u32;
    for (let i = 0; i < u.length; i++) {
      const dg = rev ? 1 - f.diag[i] : f.diag[i];
      if (f.man[i] < clamp(amount * 1.7 - dg * 0.7)) u[i] = c;
    }
  };
  // fx.slash_wipe：斜切转场 + 2 px 亮边（0 开、1 盖满；reverse 从右往左）
  FX.slash_wipe = function (P, amount, kw) {
    kw = kw || {};
    if (amount <= 0) return;
    const ta = Math.tan(def(kw.angle, 20) * RAD), span = P.w + P.h * Math.abs(ta) + 8, pos = -P.h * Math.abs(ta) - 4 + span * amount;
    const c = col(def(kw.colour, 'black')), edge = kw.edge === undefined ? 'white' : kw.edge, ec = edge ? col(edge) : 0, rev = !!kw.reverse, u = P.u32;
    for (let y = 0; y < P.h; y++) {
      const off = (P.h - y) * ta, row = y * P.w;
      for (let x = 0; x < P.w; x++) {
        const val = (rev ? P.w - 1 - x : x) + off;
        if (val < pos) u[row + x] = c;
        else if (edge && val < pos + 2) u[row + x] = ec;
      }
    }
  };
  // fx.sepia：褐色定格（6 级调色板 + 抖动）
  FX.sepia = function (P, kw) {
    if (typeof kw === 'number') kw = { amount: kw };
    kw = kw || {};
    const amount = def(kw.amount, 1);
    if (amount <= 0) return;
    px.lummap(P, pal('sepia'), def(kw.strength, 0.5), 0.95, amount);
  };

  // =================================================================== 风格化背景（铺满画布）
  const menCache = [];
  // fx.menace_bg：JoJo 威压旋涡背景（2–4 色，螺旋臂慢转，12 fps）；同一个 12 fps 步内直接复用上次结果
  FX.menace_bg = function (P, t, kw) {
    kw = kw || {};
    const fps = def(kw.fps, 12), ts = Math.floor(t * fps) / fps, cs = pal(def(kw.colours, ['#402060', '#200830']));
    const cx = def(kw.cx, P.w / 2), cy = def(kw.cy, P.h / 2), arms = def(kw.arms, 3), twist = def(kw.twist, 0.09), speed = def(kw.speed, 1.6);
    const key = ts + '|' + cs.join(',') + '|' + rnd(cx) + '|' + rnd(cy) + '|' + arms + '|' + twist + '|' + speed + '|' + P.w + 'x' + P.h;
    for (let i = 0; i < menCache.length; i++) if (menCache[i].key === key) { P.u32.set(menCache[i].buf); return; }
    const ang = px.angle(cx, cy, P.w, P.h), dist = px.dist(cx, cy, 1, P.w, P.h), n = cs.length, u = P.u32;
    for (let y = 0; y < P.h; y++) {
      const br = (y & 3) << 2, row = y * P.w;
      for (let x = 0; x < P.w; x++) {
        const i = row + x;
        let v = Math.sin(ang[i] * arms + dist[i] * twist - ts * speed) * 0.5 + 0.5;
        v = 0.75 * v + 0.25 * (Math.sin(dist[i] * 0.05 - ts * 1.1) * 0.5 + 0.5);
        let q = Math.floor(v * n + (BAY[br | (x & 3)] - 0.5) * 0.35);
        u[i] = cs[q < 0 ? 0 : q > n - 1 ? n - 1 : q];
      }
    }
    let slot = menCache.find(m => m.buf.length === u.length && m.used < 0);
    if (!slot) {
      if (menCache.length < 3) { slot = { key: '', buf: new Uint32Array(u.length), used: 0 }; menCache.push(slot); }
      else { slot = menCache.reduce((a, b) => (a.used <= b.used ? a : b)); if (slot.buf.length !== u.length) slot.buf = new Uint32Array(u.length); }
    }
    slot.key = key; slot.used = performance.now(); slot.buf.set(u);
  };
  // fx.radial_burst_bg：旋转放射条纹（点名卡、VS 卡、切入）；spin = 圈 / 秒，连续时间、无抖动
  FX.radial_burst_bg = function (P, t, kw) {
    kw = kw || {};
    const cx = def(kw.cx, P.w / 2), cy = def(kw.cy, P.h / 2), cs = pal(def(kw.colours, ['#f0c040', '#e07020'])), n = def(kw.n, 16), spin = def(kw.spin, 0.2);
    const ang = px.angle(cx, cy, P.w, P.h), k = cs.length, u = P.u32, off = t * spin;
    for (let i = 0; i < u.length; i++) u[i] = cs[pmod(Math.floor((ang[i] / TAU + off) * n), k)];
  };
})();
