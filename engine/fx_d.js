// fx.js 按顺序拆成 7 份，这是第 4 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).engine_fx || (window.JOJO_PARTS.engine_fx = { links: [] });
  const {
    px, FX, TAU, RAD, BAY, pack, H, ease, clamp, lerp, prog, tr, rnd, fmod1, def, col, dark, light,
    mix, WHITE, BLACK, pal, tsPal, star, dotA, gridImg, sprPix, pmod,
  } = P;

  // fx.shooting_star：流星 (x0, y0) → (x1, y1)，拖尾结束后留 0.2 s
  FX.shooting_star = function (P, t, t0, x0, y0, x1, y1, kw) {
    kw = kw || {};
    const dur = def(kw.dur, 0.6), dt = t - t0;
    if (dt < 0 || dt > dur + 0.2) return;
    const u = Math.min(1, dt / dur), hx = lerp(x0, x1, u), hy = lerp(y0, y1, u), L = Math.hypot(x1 - x0, y1 - y0) || 1;
    const dx = (x1 - x0) / L, dy = (y1 - y0) / L, fade = dt <= dur ? 1 : 1 - (dt - dur) / 0.2;
    const c = col(def(kw.colour, 'white')), tc = col(def(kw.tail_colour, '#ffd870')), tail = def(kw.tail, 34), tc2 = mix(tc, '#ff7040', 0.5);
    const tl = Math.min(tail, L * u);
    for (let s = 0; s < tr(tl); s++) {
      const a = (1 - s / tail) * fade, cc = s < 4 ? c : (s < tail * 0.5 ? tc : tc2);
      dotA(P, hx - dx * s, hy - dy * s, cc, a);
      if (s < tail * 0.4) dotA(P, hx - dx * s - dy, hy - dy * s + dx, tc, a * 0.5);
    }
    if (dt <= dur) {
      star(P, hx, hy, 2 + tr(t * 24) % 2, c, true);
      px.dot(P, rnd(hx), rnd(hy), WHITE);
      for (let j = 0; j < 3; j++) {
        const s = 8 + j * 7;
        dotA(P, hx - dx * s + (H(tr(t0 * 10), j, tr(t * 12)) - 0.5) * 4, hy - dy * s + 2 + j, tc, 0.7);
      }
    }
  };

  // =================================================================== 水
  // fx.water_splash：落水（皇冠水花、水柱、压扁的水面涟漪），约 1.1 s
  FX.water_splash = function (P, x, y, t, t0, kw) {
    kw = kw || {};
    const dt = t - t0;
    if (dt < 0 || dt > 1.1) return;
    const size = def(kw.size, 1), seed = def(kw.seed, 0), cols = pal(def(kw.colours, ['#ffffff', '#b8ecff', '#5aa0e6']));
    FX.shockwave(P, x, y, t, t0 + 0.05, { dur: 0.8, r_max: 30 * size, colour: cols[1], width: 2, squash: 0.25, echo: false });
    FX.shockwave(P, x, y, t, t0 + 0.3, { dur: 0.8, r_max: 20 * size, colour: cols[0], width: 1, squash: 0.25, echo: false });
    if (dt < 0.7) {
      const u = dt / 0.7, hgt = 34 * size * Math.sin(Math.PI * Math.min(1, u * 1.2)), wdt = Math.max(1, 5 * size * (1 - 0.5 * u));
      for (let j = 0; j < tr(hgt); j++) {
        const yy = rnd(y - j), ww = wdt * (1 - 0.5 * j / Math.max(1, hgt));
        for (let xx = rnd(x - ww); xx <= rnd(x + ww); xx++) px.dot(P, xx, yy, j < hgt * 0.3 ? cols[2] : cols[1]);
        px.dot(P, rnd(x - ww * 0.3), yy, cols[0]);
      }
      px.disc(P, x, y - hgt, Math.max(1, 2 * size), cols[0]);
    }
    FX.burst(P, x, y - 2, t, t0, { n: tr(30 * size), speed: 130 * size, life: 1.0, colours: cols, gravity: 280, size: size >= 0.8 ? 2 : 1, seed, spread: 70, angle: 90 });
    FX.burst(P, x, y - 1, t, t0, { n: tr(16 * size), speed: 80 * size, life: 0.7, colours: [cols[0], cols[1]], gravity: 220, size: 1, seed: seed + 1, spread: 150, angle: 90 });
  };

  // fx.water_gush：破洞喷水（摆动的抛物线水流 + 水滴 + 落地溅点）；0.3 s 内起势，t1 停（null = 一直喷）
  FX.water_gush = function (P, x, y, t, t0, kw) {
    kw = kw || {};
    const t1 = kw.t1 == null ? null : kw.t1;
    if (t < t0 || (t1 != null && t > t1 + 0.6)) return;
    const dt = t - t0, dir = def(kw.direction, 1), strength = def(kw.strength, 1), ground = kw.ground == null ? null : kw.ground, seed = def(kw.seed, 0);
    const cols = pal(def(kw.colours, ['#ffffff', '#9ad8ff', '#3c8ad8', '#1e5aa8']));
    let ramp = ease(prog(dt, 0, 0.3), 'out');
    if (t1 != null && t > t1) ramp *= 1 - (t - t1) / 0.6;
    const v0 = 70 * strength * ramp + 10, g = 240, ts = Math.floor(t * 12) / 12;
    let land = null;
    for (let q = 0; q < 60; q++) {
      const s = q / 59, ppx = x + dir * v0 * s, ppy = y + 0.5 * g * s * s - 4 * s + Math.sin(ts * 20 - s * 18) * 1.2 * s;
      if (ground != null && ppy >= ground) { land = ppx; break; }
      if (ppx < -4 || ppx > P.w + 4 || ppy > P.h + 4) break;
      px.disc(P, ppx, ppy, 1.5 + 2 * s * strength, cols[2]);
    }
    const hk = tr(ts * 24) % 5;
    for (let q = 0; q < 60; q++) {
      const s = q / 59, ppx = x + dir * v0 * s, ppy = y + 0.5 * g * s * s - 4 * s + Math.sin(ts * 20 - s * 18) * 1.2 * s;
      if ((ground != null && ppy >= ground) || ppx < -4 || ppx > P.w + 4 || ppy > P.h + 4) break;
      px.dot(P, rnd(ppx), rnd(ppy - 1), cols[1]);
      if (tr(s * 60) % 5 === hk) px.dot(P, rnd(ppx), rnd(ppy - 1), cols[0]);
    }
    px.disc(P, x, y, 2, cols[0]);
    const rate = 40, ih = tr(dt * rate);
    for (let i = Math.max(0, ih - 40); i <= ih; i++) {
      const tsi = t0 + i / rate, e = t - tsi;
      if (e < 0 || e > 1 || (t1 != null && tsi > t1)) continue;
      const vx = dir * v0 * (0.7 + 0.6 * H(seed, i, 1)), vy = -20 - 40 * H(seed, i, 2);
      const ppx = x + vx * e, ppy = y + vy * e + 0.5 * g * e * e;
      if (ground != null && ppy > ground) continue;
      dotA(P, ppx, ppy, cols[tr(H(seed, i, 3) * 3)], 1);
    }
    if (ground != null && land != null) {
      const k = tr(t * 12);
      for (let j = 0; j < 8; j++) {
        const ang = (40 + 100 * H(seed, k, j, 1)) * RAD, rr = 2 + 6 * H(seed, k, j, 2);
        px.dot(P, rnd(land + Math.cos(ang) * rr), rnd(ground - Math.sin(ang) * rr), cols[j % 2]);
      }
    }
  };

  // =================================================================== 绿色法皇
  const GEM = {
    emerald: { k: '#0a4a2a', m: '#20d080', l: '#b8ffd8', d: '#0e9050' },
    ice: { k: '#1a3a6a', m: '#a0dcff', l: '#ffffff', d: '#5a9ae0' },
    ruby: { k: '#4a0a14', m: '#e0303c', l: '#ffc0c8', d: '#901828' },
  };
  const GEM_GRIDS = [`
.k.
kmk
.k.`, `
..k..
.klk.
kmmdk
.kdk.
..k..`, `
...k...
..klk..
.kllmk.
kmmmmdk
.kmddk.
..kdk..
...k...`];
  const gemCache = new Map();
  function gemImg(kind, sz) {
    const key = kind + sz;
    let v = gemCache.get(key);
    if (!v) { const p = GEM[kind] || GEM.emerald; v = gridImg(GEM_GRIDS[sz] || GEM_GRIDS[1], p); gemCache.set(key, v); }
    return v;
  }
  FX._gem_img = gemImg;
  // 单颗宝石（飞行道具用）：kw = { kind: 'emerald' | 'ice' | 'ruby', size: 0 | 1 | 2, vx, vy（给了速度就画一小段拖尾） }
  FX.gem = function (P, x, y, kw) {
    kw = kw || {};
    const kind = def(kw.kind, 'emerald'), p = GEM[kind] || GEM.emerald, im = gemImg(kind, def(kw.size, 1));
    const vx = kw.vx || 0, vy = kw.vy || 0, sp = Math.hypot(vx, vy);
    if (sp > 1) {
      const dx = vx / sp, dy = vy / sp, tr1 = col(p.m), tr2 = col(p.d), lt = light(tr1, 0.5);
      for (let s = 1; s < 10; s++) {
        const tx = x - dx * s * def(kw.trail, 16) / 10, ty = y - dy * s * def(kw.trail, 16) / 10;
        dotA(P, tx, ty, s < 3 ? lt : s < 6 ? tr1 : tr2, 1 - s / 10);
        if (s < 6) dotA(P, tx - dy, ty + dx, tr2, 0.8 - s / 7);
      }
    }
    px.stamp(P, px.variant(im, 0, 0, im.w, im.h, { ax: im.w / 2, ay: im.h / 2 }), x, y, def(kw.alpha, 1), 1);
  };

  // fx.emerald_splash：[t0, t1] 内从 (x0, y0) 依次射出 n 颗宝石，带弧度飞向 (x1, y1) ± spread，到达后小火花
  FX.emerald_splash = function (P, x0, y0, x1, y1, t, t0, t1, kw) {
    kw = kw || {};
    if (t < t0) return;
    const n = def(kw.n, 24), seed = def(kw.seed, 0), spread = def(kw.spread, 20), speed = def(kw.speed, 320), kind = def(kw.kind, 'emerald'), arc = def(kw.arc, 10);
    const p = GEM[kind] || GEM.emerald, trail = col(p.m), trail2 = col(p.d), lt = light(trail, 0.5);
    const L = Math.hypot(x1 - x0, y1 - y0), T = Math.max(0.12, L / speed);
    for (let i = 0; i < n; i++) {
      const ts = t0 + (t1 - t0) * (i + 0.8 * H(seed, i, 0)) / Math.max(1, n), e = t - ts;
      if (e < 0 || e > T + 0.12) continue;
      const sx = x0 + (H(seed, i, 1) - 0.5) * 6, sy = y0 + (H(seed, i, 2) - 0.5) * 6;
      const ex = x1 + (H(seed, i, 3) - 0.5) * 2 * spread, ey = y1 + (H(seed, i, 4) - 0.5) * 2 * spread;
      const u = Math.min(1, e / T), bend = (H(seed, i, 5) - 0.5) * 2 * arc, ll = Math.hypot(ex - sx, ey - sy) || 1;
      const nx = -(ey - sy) / ll, ny = (ex - sx) / ll;
      if (u < 1) {
        for (let s = 1; s < 13; s++) {
          const q = u - s * 0.015;
          if (q < 0) break;
          const b = Math.sin(Math.PI * q) * bend, tx = sx + (ex - sx) * q + nx * b, ty = sy + (ey - sy) * q + ny * b;
          dotA(P, tx, ty, s < 3 ? lt : (s < 7 ? trail : trail2), 1 - s / 13);
          if (s < 7) dotA(P, tx + ny, ty - nx, trail2, 0.8 - s / 9);
        }
        const b = Math.sin(Math.PI * u) * bend, im = gemImg(kind, H(seed, i, 6) < 0.45 ? 2 : 1);
        px.stamp(P, px.variant(im, 0, 0, im.w, im.h, { ax: im.w / 2, ay: im.h / 2 }), sx + (ex - sx) * u + nx * b, sy + (ey - sy) * u + ny * b, 1, 1);
      } else {
        FX.hit_spark(P, ex, ey, t, ts + T, { size: 5, colour: 'white', accent: p.m, seed: i, dur: 0.12 });
      }
    }
  };

  // fx._sag_curve → 采样点（整数）写进 out（Int32Array，[x0, y0, x1, y1, …]），返回点数
  let _curve = new Int32Array(2048);
  function sagCurve(ax, ay, bx, by, sag, wig, t, seed) {
    const L = Math.hypot(bx - ax, by - ay), n = Math.max(2, tr(L) + 1);
    if (_curve.length < n * 2) _curve = new Int32Array(n * 2 + 256);
    const Ln = L || 1, nx = -(by - ay) / Ln, ny = (bx - ax) / Ln;
    for (let i = 0; i < n; i++) {
      const s = i / (n - 1);
      let x = ax + (bx - ax) * s, y = ay + (by - ay) * s + sag * 4 * s * (1 - s);
      if (wig) { const ww = Math.sin(s * Math.PI * 3 + t * 4 + seed) * wig * Math.sin(Math.PI * s); x += nx * ww; y += ny * ww; }
      _curve[2 * i] = rnd(x); _curve[2 * i + 1] = rnd(y);
    }
    return n;
  }
  // fx.tendrils：法皇的发光丝线网。pts = 折线 [[x, y], …] 或线段对 [[[x0, y0], [x1, y1]], …]；grow 0..1 只画前一部分
  FX.tendrils = function (P, pts, t, kw) {
    kw = kw || {};
    const grow = def(kw.grow, 1);
    if (!pts || pts.length < 1 || grow <= 0) return;
    const pairs = Array.isArray(pts[0][0]);
    const nseg = pairs ? pts.length : pts.length - 1;
    const core = col(def(kw.colour, 'emerald')), dk = dark(core, 0.45), lt = light(core, 0.6);
    const glow = def(kw.glow, true), wiggle = def(kw.wiggle, 1), seed = def(kw.seed, 0), pulses = def(kw.pulses, true);
    for (let j = 0; j < nseg; j++) {
      const a = pairs ? pts[j][0] : pts[j], b = pairs ? pts[j][1] : pts[j + 1];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), sg = kw.sag == null ? L * 0.06 : kw.sag;
      const n = sagCurve(a[0], a[1], b[0], b[1], sg, wiggle, t, seed + j), m = Math.max(2, tr(n * clamp(grow)));
      const C = _curve;
      if (glow) {
        for (let i = 0; i < m; i++) {
          const x = C[2 * i], y = C[2 * i + 1];
          px.plot(P, x + 1, y, dk, 0.6); px.plot(P, x - 1, y, dk, 0.6); px.plot(P, x, y + 1, dk, 0.6); px.plot(P, x, y - 1, dk, 0.6);
        }
        for (let i = 0; i < m; i++) {
          const x = C[2 * i], y = C[2 * i + 1];
          px.plot(P, x + 2, y, dk, 0.22); px.plot(P, x - 2, y, dk, 0.22); px.plot(P, x, y + 2, dk, 0.22); px.plot(P, x, y - 2, dk, 0.22);
        }
      }
      for (let i = 0; i < m; i++) px.dot(P, C[2 * i], C[2 * i + 1], core);
      if (pulses && m > 6) {
        const nq = Math.max(1, tr(L / 40));
        for (let q = 0; q < nq; q++) {
          const u = fmod1(t * 1.2 + q / nq + H(seed, j, q)), k = tr(u * (m - 1));
          for (let s = Math.max(0, k - 2); s < Math.min(m, k + 3); s++) px.dot(P, C[2 * s], C[2 * s + 1], lt);
          px.dot(P, C[2 * k], C[2 * k + 1], WHITE);
        }
      }
    }
  };

  // =================================================================== 藤蔓
  const VINE_COLS = {
    purple: ['#2a0e44', '#8a44d8', '#d0a0ff', '#5a2890'],
    green: ['#0c2c16', '#34b058', '#a0f080', '#1e7a3c'],
    holly: ['#1a1030', '#3aa860', '#a8f090', '#8a44d8'],
    dark: ['#0a0a10', '#3a3a4a', '#7a7a90', '#2a2a3a'],
    fire: ['#5a0c1c', '#e8501a', '#ffd840', '#ff9820'],     // 红色束缚的火绳（规划 §5.1.2 MR_RED_BIND）
    hamon: ['#5a2a00', '#ffb020', '#fff6b0', '#ffe060'],    // s00 HAMON_VINE（波纹贯藤）
  };
  FX.VINE_COLS = VINE_COLS;
  let _vs = [new Int32Array(1024), new Int32Array(1024), new Int32Array(1024)];
  // fx.vines：带刺双股藤蔓沿弯曲路径在 [t0, t1] 内长出（之后轻轻摆）。colour：名字或 [描边, 主色, 高光, 刺]
  FX.vines = function (P, x0, y0, x1, y1, t, t0, t1, kw) {
    kw = kw || {};
    if (t < t0) return;
    const cs = pal(typeof kw.colour === 'string' || kw.colour == null ? (VINE_COLS[def(kw.colour, 'purple')] || VINE_COLS.purple) : kw.colour);
    const ko = cs[0], cm = cs[1], cl = cs[2], ct = cs[3];
    const thorns = def(kw.thorns, true), seed = def(kw.seed, 0), wiggle = def(kw.wiggle, 2), strands = Math.min(3, def(kw.strands, 2)), sway = def(kw.sway, true);
    const g = t1 > t0 ? ease(prog(t, t0, t1), 'out') : 1, L = Math.hypot(x1 - x0, y1 - y0);
    if (L < 1) return;
    const n = tr(L * 1.5) + 2, m = Math.max(2, tr(n * g));
    const dx = (x1 - x0) / L, dy = (y1 - y0) / L, nx = -dy, ny = dx;
    const bd = kw.bend == null ? (H(seed, 1) - 0.5) * 0.5 * L : kw.bend;
    const sw = sway && g >= 1 ? Math.sin(t * 2.2 + seed) * 1.2 : 0, freq = L / 14;
    if (_vs[0].length < m * 2) _vs = [0, 1, 2].map(() => new Int32Array(m * 2 + 256));
    for (let k = 0; k < strands; k++) {
      const S = _vs[k], ph = k * Math.PI + seed;
      for (let i = 0; i < m; i++) {
        const s = i / (n - 1), bx = x0 + (x1 - x0) * s + nx * (bd * 4 * s * (1 - s) + sw * s * s);
        const by = y0 + (y1 - y0) * s + ny * (bd * 4 * s * (1 - s) + sw * s * s), off = Math.sin(s * TAU * freq / 2 + ph) * wiggle;
        S[2 * i] = rnd(bx + nx * off); S[2 * i + 1] = rnd(by + ny * off);
      }
    }
    for (let k = 0; k < strands; k++) {                     // 描边（6 邻域）
      const S = _vs[k];
      for (let i = 0; i < m; i++) {
        const x = S[2 * i], y = S[2 * i + 1];
        px.dot(P, x + 1, y, ko); px.dot(P, x - 1, y, ko); px.dot(P, x, y + 1, ko); px.dot(P, x, y - 1, ko); px.dot(P, x + 1, y + 1, ko); px.dot(P, x - 1, y - 1, ko);
      }
    }
    if (thorns) {
      for (let k = 0; k < strands; k++) {
        const S = _vs[k];
        for (let j = 3 + k * 3; j < m - 2; j += 7) {
          const side = (Math.floor(j / 7) + k) % 2 === 0 ? 1 : -1;
          const tx = S[2 * j] + rnd(nx * side * 2), ty = S[2 * j + 1] + rnd(ny * side * 2);
          const tx2 = S[2 * j] + rnd(nx * side * 3 + dx), ty2 = S[2 * j + 1] + rnd(ny * side * 3 + dy);
          px.dot(P, tx, ty, ct); px.dot(P, tx2, ty2, ct);
          px.dot(P, tx2 + rnd(nx * side), ty2 + rnd(ny * side), ko);
        }
      }
    }
    for (let k = 0; k < strands; k++) {                     // 主色 + 高光
      const S = _vs[k], ox = k % 2 === 0 ? 1 : 0, oy = -1 + (k % 2 ? 1 : 0);
      for (let i = 0; i < m; i++) px.dot(P, S[2 * i], S[2 * i + 1], cm);
      for (let i = 0; i < m; i++) if (i % 4 < 2) px.dot(P, S[2 * i] + ox, S[2 * i + 1] + oy, cl);
    }
    if (g < 1) px.disc(P, _vs[0][2 * (m - 1)], _vs[0][2 * (m - 1) + 1], 1.5, cl);
  };

  // 扩展（游戏要，原片没有）：缠住一个人——几道藤 / 火绳 / 丝线从四周收紧、绕身交叉。(x, y) = 脚点；h = 身高
  // kw = { kind: 'vine' | 'fire' | 'tendril', colour, h: 30, w: 12, n: 3, seed, grow: 0.15 }；被缠住期间常驻
  FX.wrap = function (P, x, y, t, t0, kw) {
    kw = kw || {};
    if (t < t0) return;
    const kind = def(kw.kind, 'vine'), hh = def(kw.h, 30), w = def(kw.w, 12), n = def(kw.n, 3), seed = def(kw.seed, 0), grow = def(kw.grow, 0.15);
    const g = ease(prog(t - t0, 0, grow), 'out');
    for (let i = 0; i < n; i++) {
      const yy = y - hh * (0.25 + 0.55 * (i + 0.5) / n), side = i % 2 ? 1 : -1;
      const r0 = w * (1.8 - 0.8 * g);                      // 从外面收紧到贴身
      const ax = x - side * r0, ay = yy - 4 + 8 * H(seed, i, 1) * (1 - g), bx = x + side * w * 0.6, by = yy + 3;
      if (kind === 'tendril') FX.tendrils(P, [[ax, ay], [bx, by]], t, { colour: def(kw.colour, '#50e890'), wiggle: 0.6 + 1.4 * (1 - g), seed: seed + i });
      else {
        const colour = kw.colour || (kind === 'fire' ? 'fire' : 'purple');
        FX.vines(P, ax, ay, bx, by, t, t0, t0 + grow, { colour, thorns: kind !== 'fire', seed: seed + i * 7, wiggle: 1.2, strands: 2, bend: side * 3 });
      }
    }
    if (kind === 'fire') {                                  // 火绳上的火苗和余烬
      const ts = Math.floor(t * 12) / 12, cy = col('#ffd83c'), co = col('#ff9820');
      for (let j = 0; j < 5; j++) {
        const ph = fmod1(ts * 1.4 + H(seed, j, 3));
        dotA(P, x + (H(seed, j, 4) - 0.5) * w * 1.6, y - hh * (0.2 + 0.7 * H(seed, j, 5)) - ph * 8, ph < 0.5 ? cy : co, 1 - ph);
      }
    }
  };
  FX.firerope = (P, x, y, t, t0, kw) => FX.wrap(P, x, y, t, t0, Object.assign({ kind: 'fire', n: 4 }, kw || {}));

  // =================================================================== 奶油、飞刀
  // fx.void_sphere：虚空球（黑球 + 爬动的点状边 + 被吸进去的粒子）
  FX.void_sphere = function (P, x, y, r, t, kw) {
    kw = kw || {};
    px.disc(P, x, y, r + 1, col('#2a1a3a'));
    px.disc(P, x, y, r, BLACK);
    const ts = Math.floor(t * 12) / 12, nd = kw.dots || Math.max(8, tr(TAU * r / 3.2)), c1 = col(def(kw.rim, '#e8e0f0')), c2 = col(def(kw.rim2, '#7a6a9a'));
    const k12 = tr(ts * 12);
    for (let i = 0; i < nd; i++) {
      const ang = TAU * i / nd + ts * 1.6, rr = r + 1.5 + ((i + k12) % 3 === 0 ? 0.8 : 0);
      const ppx = x + Math.cos(ang) * rr, ppy = y + Math.sin(ang) * rr;
      if ((i + k12) % 4 === 0) px.disc(P, ppx, ppy, 1, c1); else px.dot(P, rnd(ppx), rnd(ppy), i % 2 ? c2 : c1);
    }
    const nh = Math.floor(nd / 2), k24 = tr(ts * 24), ci = col('#241a34');
    for (let i = 0; i < nh; i++) {
      const ang = -TAU * i / nh - ts * 1.1;
      if ((i + k24) % 3 === 0) px.dot(P, rnd(x + Math.cos(ang) * r * 0.8), rnd(y + Math.sin(ang) * r * 0.8), ci);
    }
    for (let j = 0; j < 6; j++) {
      const ph = fmod1(t * 1.5 + H(j, 7)), ang = TAU * H(j, 8), rr = r + 3 + (1 - ph) * r * 0.9;
      dotA(P, rnd(x + Math.cos(ang) * rr), rnd(y + Math.sin(ang) * rr), c2, 1 - ph * 0.5);
    }
  };

  // fx._knife_proc：程序飞刀（指向 ang，0 = 右、90 = 上）
  const knifeCache = new Map();
  function knifeProc(angq) {
    let v = knifeCache.get('p' + angq);
    if (v) return v;
    const size = 17, B = px.buffer(size, size), c = size >> 1, a = angq * RAD, ux = Math.cos(a), uy = -Math.sin(a);
    const Pt = s => [c + ux * s, c + uy * s], k = pack(26, 16, 32);
    let p0 = Pt(-6), p1 = Pt(7); px.line(B, p0[0], p0[1], p1[0], p1[1], k, 1, 3);
    p0 = Pt(-6); p1 = Pt(-2); px.line(B, p0[0], p0[1], p1[0], p1[1], col('#5a361e'));
    p0 = Pt(0); p1 = Pt(7); px.line(B, p0[0], p0[1], p1[0], p1[1], col('#c8d0e0'));
    p0 = Pt(8); px.dot(B, tr(p0[0]), tr(p0[1]), k);
    const gx = -uy, gy = ux;
    px.line(B, c - ux + gx * 2, c - uy + gy * 2, c - ux - gx * 2, c - uy - gy * 2, col('#c89a20'));
    p0 = Pt(3); px.dot(B, tr(p0[0]), tr(p0[1]), WHITE);
    v = { u32: B.u32, w: size, h: size };
    knifeCache.set('p' + angq, v);
    return v;
  }
  // fx.knives：items = [[x, y, 角度], …]（(x, y) = 刀中心）；飞行中刀尾 3 条速度线；frozen = 时停中静止 + 偶尔一像素闪光
  FX.knives = function (P, items, t, kw) {
    kw = kw || {};
    const frozen = !!kw.frozen, streak = def(kw.streak, 14), sc = col(def(kw.streak_colour, '#e8ecff'));
    const kp = sprPix('prop:knife', 'idle', 0);
    for (let j = 0; j < items.length; j++) {
      const x = items[j][0], y = items[j][1], ang = items[j][2], angq = pmod(rnd(ang / 5) * 5, 360);
      const a = ang * RAD, ux = Math.cos(a), uy = -Math.sin(a);
      if (!frozen && streak > 0) {
        const hl = kp ? kp.w / 2 : 7;
        for (let q = 0; q < 3; q++) {
          const off = q - 1, ln = streak * (off === 0 ? 1 : 0.6);
          for (let s = tr(hl); s < tr(hl + ln); s++) dotA(P, x - ux * s - uy * off * 1.5, y - uy * s + ux * off * 1.5, sc, 0.9 * (1 - (s - hl) / ln));
        }
      }
      if (kp) px.stamp(P, px.variant(kp, 0, 0, kp.w, kp.h, { rotDeg: -angq, ax: kp.w / 2, ay: kp.h / 2 }), x, y, 1, 1);
      else { const im = knifeProc(angq); px.stamp(P, px.variant(im, 0, 0, im.w, im.h, { ax: im.w / 2, ay: im.h / 2 }), x, y, 1, 1); }
      if (frozen && tr(t * 3 + j * 0.37) % 5 === 0) px.dot(P, rnd(x + ux * 3), rnd(y + uy * 3), WHITE);
    }
  };

  // =================================================================== 时停
  const lum8 = px.lum8;
  const stopLUT = tint => px.lumLUT(pal(tsPal(tint)), 0.5, 0.9);
  // fx.timestop_world：停止时间的画面（亮度映射到 6 色调色板 + 有序抖动）；amount < 1 抖动过渡
  FX.timestop_world = function (P, kw) {
    if (typeof kw === 'number') kw = { amount: kw };
    kw = kw || {};
    const amount = def(kw.amount, 1);
    if (amount <= 0) return;
    px.lummap(P, pal(tsPal(def(kw.tint, 'yellow'))), 0.5, 0.9, amount);
  };
  // fx._sphere_mix：d < R → inside 处理，否则 outside；模式 0 不动 / 1 反色 / 2 停止色 / 3 停止色再反色
  function sphereMix(P, R, cx, cy, inMode, outMode, rim, rimw, rim2, band, lut) {
    const d = px.dist(cx, cy, 1, P.w, P.h), u = P.u32, W = P.w, rimT = rimw / 2 + 0.2, rc = rim == null ? 0 : col(rim), r2 = rim2 == null ? 0 : col(rim2);
    for (let y = 0; y < P.h; y++) {
      const row = y * W, br = (y & 3) << 2;
      for (let x = 0; x < W; x++) {
        const i = row + x, v = u[i], dist = d[i], mode = dist < R ? inMode : outMode;
        let res = v;
        if (mode === 1) res = (v ^ 0x00ffffff) >>> 0;
        else if (mode === 2) res = lut[((br | (x & 3)) << 8) | lum8(v)];
        else if (mode === 3) res = (lut[((br | (x & 3)) << 8) | lum8(v)] ^ 0x00ffffff) >>> 0;
        if (band > 0 && dist >= R - band && dist < R) res = (v ^ 0x00ffffff) >>> 0;
        if (rim != null) {
          if (Math.abs(dist - R) < rimT) res = rc;
          if (rim2 != null && Math.abs(dist - (R + 4)) < 0.6 && BAY[br | (x & 3)] < 0.6) res = r2;
        }
        u[i] = res;
      }
    }
  }
  FX._sphere_mix = sphereMix;

  Object.assign(P, {
    stopLUT, sphereMix,
  });
})();
