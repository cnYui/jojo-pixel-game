// 世界层软件光栅（包 2）：像素会话、屏幕对齐 Bayer 4×4 抖动、点线面圆（照 PIL 的取整规则）、贴精灵（翻转/缩放/旋转/染色/剪影/描边）、亮度映射
// px.js 按顺序拆成 2 份，这是第 1 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).engine_px || (window.JOJO_PARTS.engine_px = { links: [] });

  const G = window.G;
  const px = {};
  G.px = px;

  // ------------------------------------------------------------------ 常量
  const TAU = Math.PI * 2;
  const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => v / 16 + 1 / 32);
  px.BAY = BAY;
  px.bay = (x, y) => BAY[((y & 3) << 2) | (x & 3)];
  const SW = () => (G.W || 320), SH = () => (G.H || 180);

  // core.py 的颜色表（包 1 的 G.C 有就用它，没有用这一份）
  const C0 = {
    black: [0, 0, 0], ink: [26, 16, 32], white: [255, 255, 255], cream: [239, 230, 210],
    night0: [8, 6, 22], night1: [20, 16, 52], night2: [40, 30, 90], night3: [70, 50, 130],
    dusk0: [60, 20, 70], dusk1: [150, 40, 90], dusk2: [240, 110, 80], dusk3: [255, 190, 90],
    sky0: [60, 120, 220], sky1: [110, 170, 240], sky2: [180, 220, 255],
    sea0: [10, 40, 90], sea1: [20, 80, 150], sea2: [60, 140, 200],
    sand0: [180, 110, 50], sand1: [225, 160, 80], sand2: [250, 210, 130],
    grass0: [30, 90, 50], grass1: [60, 150, 70],
    stone0: [60, 55, 70], stone1: [110, 100, 115], stone2: [170, 160, 165],
    red: [224, 48, 60], dred: [144, 24, 40], orange: [245, 144, 42],
    yellow: [255, 216, 60], gold: [200, 154, 32], green: [60, 192, 96],
    dgreen: [30, 122, 60], emerald: [40, 230, 140], cyan: [72, 216, 232],
    blue: [60, 100, 220], navy: [30, 40, 96], purple: [154, 76, 224],
    dpurple: [90, 40, 144], magenta: [240, 88, 180], pink: [255, 150, 200],
    menace: [170, 60, 220],
  };

  // ------------------------------------------------------------------ 颜色
  // 打包格式 0xAABBGGRR（小端 Uint32 视图），alpha 恒 255
  const pack = (r, g, b) => ((0xff000000 | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255)) >>> 0);
  px.pack = pack;
  const colCache = new Map();
  function parseHex(s) {
    let h = s.charAt(0) === '#' ? s.slice(1) : s;
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    const n = parseInt(h.slice(0, 6), 16);
    if (!(n >= 0)) return null;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  // c：'#rrggbb' / '#rgb' / [r,g,b] / G.C 的名字 / 已打包的整数 → [r,g,b]
  function rgbArr(c) {
    if (c == null) return [255, 255, 255];
    if (typeof c === 'number') return [c & 255, (c >>> 8) & 255, (c >>> 16) & 255];
    if (Array.isArray(c) || ArrayBuffer.isView(c)) return [c[0] | 0, c[1] | 0, c[2] | 0];
    if (typeof c === 'string') {
      const tab = G.C || C0;
      const v = tab[c] || C0[c];
      if (v) return [v[0], v[1], v[2]];
      const a = parseHex(c);
      if (a) return a;
    }
    return [255, 0, 255];
  }
  px.rgbArr = rgbArr;
  px.rgb = function (c) {
    if (typeof c === 'number') return c >>> 0;
    if (typeof c === 'string') {
      let v = colCache.get(c);
      if (v === undefined) { const a = rgbArr(c); v = pack(a[0], a[1], a[2]); colCache.set(c, v); }
      return v;
    }
    const a = rgbArr(c);
    return pack(a[0], a[1], a[2]);
  };
  px.unpack = v => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
  // fx.py 的 _light / _dark（int 截断）、core.py 的 mix（四舍五入）
  px.light = (c, k = 0.5) => {
    const v = px.rgb(c), r = v & 255, g = (v >>> 8) & 255, b = (v >>> 16) & 255;
    return pack((r + (255 - r) * k) | 0, (g + (255 - g) * k) | 0, (b + (255 - b) * k) | 0);
  };
  px.dark = (c, k = 0.5) => {
    const v = px.rgb(c);
    return pack(((v & 255) * k) | 0, (((v >>> 8) & 255) * k) | 0, (((v >>> 16) & 255) * k) | 0);
  };
  px.mix = (c1, c2, u) => {
    const a = px.rgb(c1), b = px.rgb(c2);
    u = u < 0 ? 0 : u > 1 ? 1 : u;
    const ar = a & 255, ag = (a >>> 8) & 255, ab = (a >>> 16) & 255;
    return pack(Math.round(ar + ((b & 255) - ar) * u), Math.round(ag + (((b >>> 8) & 255) - ag) * u),
      Math.round(ab + (((b >>> 16) & 255) - ab) * u));
  };

  // ------------------------------------------------------------------ 会话
  px.cur = null;
  px.begin = function (ctx) {
    if (px.cur) throw new Error('G.px.begin: pixel session already open');
    const c = ctx.canvas, w = c.width, h = c.height;
    // 整幅读回在安卓 WebView 上要等 GPU，很贵：到第一次真的碰像素时才读，一帧没人画像素就既不读也不写回
    let img = null, u32 = null;
    const load = () => { if (!img) { img = ctx.getImageData(0, 0, w, h); u32 = new Uint32Array(img.data.buffer); } };
    const P = { w, h, ctx, get u32() { load(); return u32; }, get img() { load(); return img; }, get dirty() { return img !== null; } };
    px.cur = P;
    return P;
  };
  px.end = function () {
    const P = px.cur;
    if (!P) return;
    px.cur = null;
    if (P.dirty) P.ctx.putImageData(P.img, 0, 0);
  };
  // 离屏缓冲当会话用（测试、缓存计算）：{u32, w, h}
  px.buffer = (w, h) => ({ u32: new Uint32Array(w * h), w, h });

  // ------------------------------------------------------------------ 取整（照 Pillow Draw.c）
  const RUP = f => (f >= 0 ? Math.floor(f + 0.5) : -Math.floor(-f + 0.5));   // ROUND_UP
  const RDN = f => (f >= 0 ? Math.ceil(f - 0.5) : -Math.ceil(-f - 0.5));     // ROUND_DOWN
  px.RUP = RUP; px.RDN = RDN;

  // ------------------------------------------------------------------ 点、矩形
  function plot(P, x, y, c, a = 1) {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= P.w || y >= P.h) return;
    if (a < 1 && !(BAY[((y & 3) << 2) | (x & 3)] < a)) return;
    P.u32[y * P.w + x] = c;
  }
  // 整数坐标点（调用方已取整），c 已打包
  function dot(P, x, y, c) {
    if (x < 0 || y < 0 || x >= P.w || y >= P.h) return;
    P.u32[y * P.w + x] = c;
  }
  px.plot = (P, x, y, c, a = 1) => plot(P, x, y, typeof c === 'number' ? c : px.rgb(c), a);
  px.dot = dot;
  // [x, x+w) × [y, y+h)
  px.rect = function (P, x, y, w, h, c, a = 1) {
    c = typeof c === 'number' ? c : px.rgb(c);
    let x0 = Math.round(x), y0 = Math.round(y), x1 = x0 + Math.round(w), y1 = y0 + Math.round(h);
    if (x0 < 0) x0 = 0; if (y0 < 0) y0 = 0; if (x1 > P.w) x1 = P.w; if (y1 > P.h) y1 = P.h;
    const u = P.u32, W = P.w;
    for (let yy = y0; yy < y1; yy++) {
      const row = yy * W, br = (yy & 3) << 2;
      if (a >= 1) for (let xx = x0; xx < x1; xx++) u[row + xx] = c;
      else for (let xx = x0; xx < x1; xx++) if (BAY[br | (xx & 3)] < a) u[row + xx] = c;
    }
  };
  // PIL rectangle((x0,y0,x1,y1))：两端都包含
  px.box = (P, x0, y0, x1, y1, c, a = 1) => px.rect(P, Math.round(x0), Math.round(y0),
    Math.round(x1) - Math.round(x0) + 1, Math.round(y1) - Math.round(y0) + 1, c, a);
  function hline(P, x0, x1, y, c, a) {
    if (y < 0 || y >= P.h) return;
    if (x0 < 0) x0 = 0;
    if (x1 >= P.w) x1 = P.w - 1;
    const u = P.u32, row = y * P.w, br = (y & 3) << 2;
    if (a >= 1) for (let x = x0; x <= x1; x++) u[row + x] = c;
    else for (let x = x0; x <= x1; x++) if (BAY[br | (x & 3)] < a) u[row + x] = c;
  }
  px.hline = hline;

  // ------------------------------------------------------------------ 线
  // Bresenham（端点按 PIL 的 (int) 截断）
  function line1(P, x0, y0, x1, y1, c, a) {
    x0 = Math.trunc(x0); y0 = Math.trunc(y0); x1 = Math.trunc(x1); y1 = Math.trunc(y1);
    const W = P.w, Hh = P.h, u = P.u32;
    let dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    // 完全在画面外的长线快速跳过
    if ((x0 < 0 && x1 < 0) || (y0 < 0 && y1 < 0) || (x0 >= W && x1 >= W) || (y0 >= Hh && y1 >= Hh)) return;
    for (let guard = 0; guard < 4096; guard++) {
      if (x0 >= 0 && y0 >= 0 && x0 < W && y0 < Hh && (a >= 1 || BAY[((y0 & 3) << 2) | (x0 & 3)] < a)) u[y0 * W + x0] = c;
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
  // PIL ImagingDrawWideLine：宽线 = 一个四边形
  const _wq = new Float64Array(8);
  function lineWide(P, x0, y0, x1, y1, c, a, width) {
    x0 = Math.trunc(x0); y0 = Math.trunc(y0); x1 = Math.trunc(x1); y1 = Math.trunc(y1);
    const dx = x1 - x0, dy = y1 - y0;
    if (dx === 0 && dy === 0) { plot(P, x0, y0, c, a); return; }
    const big = Math.hypot(dx, dy), small = (width - 1) / 2;
    const rmax = RUP(small) / big, rmin = RDN(small) / big;
    const dxmin = RDN(rmin * dy), dxmax = RDN(rmax * dy), dymin = RDN(rmin * dx), dymax = RDN(rmax * dx);
    _wq[0] = x0 - dxmin; _wq[1] = y0 + dymax; _wq[2] = x1 - dxmin; _wq[3] = y1 + dymax;
    _wq[4] = x1 + dxmax; _wq[5] = y1 - dymin; _wq[6] = x0 + dxmax; _wq[7] = y0 - dymin;
    fillPoly(P, _wq, 4, c, a, false);
  }
  px.line = function (P, x0, y0, x1, y1, c, a = 1, width = 1) {
    c = typeof c === 'number' ? c : px.rgb(c);
    if (width > 1) lineWide(P, x0, y0, x1, y1, c, a, Math.round(width));
    else line1(P, x0, y0, x1, y1, c, a);
  };
  // 折线：pts = [[x,y],…] 或扁平 [x0,y0,x1,y1,…]（PIL d.line(pts) 逐段画）
  px.lines = function (P, pts, c, a = 1, width = 1) {
    c = typeof c === 'number' ? c : px.rgb(c);
    const flat = typeof pts[0] === 'number';
    const n = flat ? pts.length >> 1 : pts.length;
    for (let i = 0; i < n - 1; i++) {
      const ax = flat ? pts[2 * i] : pts[i][0], ay = flat ? pts[2 * i + 1] : pts[i][1];
      const bx = flat ? pts[2 * i + 2] : pts[i + 1][0], by = flat ? pts[2 * i + 3] : pts[i + 1][1];
      if (width > 1) lineWide(P, ax, ay, bx, by, c, a, Math.round(width));
      else line1(P, ax, ay, bx, by, c, a);
    }
  };

  // ------------------------------------------------------------------ 多边形（照 Pillow polygon_generic）
  const _ex0 = new Float64Array(64), _ey0 = new Float64Array(64), _edx = new Float64Array(64);
  const _eymin = new Int32Array(64), _eymax = new Int32Array(64);
  const _xx = new Float64Array(160);
  const _vx = new Int32Array(64), _vy = new Int32Array(64);
  // flat：扁平坐标数组；n：顶点数；round：顶点是否先取整（Pillow 会取整，内部宽线已是整数）
  function fillPoly(P, flat, n, c, a, round = true) {
    if (n < 2 || n > 60) return;
    for (let i = 0; i < n; i++) {
      _vx[i] = round ? RUP(flat[2 * i]) : flat[2 * i];
      _vy[i] = round ? RUP(flat[2 * i + 1]) : flat[2 * i + 1];
    }
    let ne = 0, ymin = 1 << 30, ymax = -(1 << 30);
    for (let i = 0; i < n; i++) {
      const j = i + 1 < n ? i + 1 : 0;
      if (j === 0 && n > 1 && _vx[i] === _vx[0] && _vy[i] === _vy[0]) continue;
      const x0 = _vx[i], y0 = _vy[i], x1 = _vx[j], y1 = _vy[j];
      const emin = y0 < y1 ? y0 : y1, emax = y0 < y1 ? y1 : y0;
      if (emin < ymin) ymin = emin;
      if (emax > ymax) ymax = emax;
      if (y0 === y1) { hline(P, x0 < x1 ? x0 : x1, x0 < x1 ? x1 : x0, y0, c, a); continue; }
      _ex0[ne] = x0; _ey0[ne] = y0; _edx[ne] = (x1 - x0) / (y1 - y0); _eymin[ne] = emin; _eymax[ne] = emax; ne++;
    }
    if (ymin < 0) ymin = 0;
    if (ymax > P.h - 1) ymax = P.h - 1;
    for (let y = ymin; y <= ymax; y++) {
      let k = 0;
      for (let i = 0; i < ne; i++) {
        if (y >= _eymin[i] && y <= _eymax[i]) {
          _xx[k++] = (y - _ey0[i]) * _edx[i] + _ex0[i];
          if (y === _eymax[i] && y < ymax) { _xx[k] = _xx[k - 1]; k++; }
        }
      }
      // 插入排序（k 很小）
      for (let i = 1; i < k; i++) {
        const v = _xx[i]; let j = i - 1;
        while (j >= 0 && _xx[j] > v) { _xx[j + 1] = _xx[j]; j--; }
        _xx[j + 1] = v;
      }
      for (let i = 1; i < k; i += 2) {
        const xs = RUP(_xx[i - 1]), xe = RDN(_xx[i]);
        if (xe < xs) continue;
        hline(P, xs, xe, y, c, a);
      }
    }
  }
  const _pf = new Float64Array(128);
  px.poly = function (P, pts, c, a = 1) {
    c = typeof c === 'number' ? c : px.rgb(c);
    const flat = typeof pts[0] === 'number';
    const n = Math.min(60, flat ? pts.length >> 1 : pts.length);
    for (let i = 0; i < n; i++) {
      _pf[2 * i] = flat ? pts[2 * i] : pts[i][0];
      _pf[2 * i + 1] = flat ? pts[2 * i + 1] : pts[i][1];
    }
    fillPoly(P, _pf, n, c, a, true);
  };
  px.tri = function (P, x0, y0, x1, y1, x2, y2, c, a = 1) {
    c = typeof c === 'number' ? c : px.rgb(c);
    _pf[0] = x0; _pf[1] = y0; _pf[2] = x1; _pf[3] = y1; _pf[4] = x2; _pf[5] = y2;
    fillPoly(P, _pf, 3, c, a, true);
  };
  px.quad = function (P, x0, y0, x1, y1, x2, y2, x3, y3, c, a = 1) {
    c = typeof c === 'number' ? c : px.rgb(c);
    _pf[0] = x0; _pf[1] = y0; _pf[2] = x1; _pf[3] = y1; _pf[4] = x2; _pf[5] = y2; _pf[6] = x3; _pf[7] = y3;
    fillPoly(P, _pf, 4, c, a, true);
  };
  px.fillPoly = fillPoly;

  // ------------------------------------------------------------------ 圆、环、椭圆
  // fx._disc_np：dx² + (dy/sq)² ≤ r² + 0.6r，圆心先取整
  px.disc = function (P, cx, cy, r, c, a = 1, sq = 1) {
    if (!(r > 0)) return;
    c = typeof c === 'number' ? c : px.rgb(c);
    cx = Math.round(cx); cy = Math.round(cy);
    const ry = r * sq;
    let x0 = Math.trunc(cx - r - 1), y0 = Math.trunc(cy - ry - 1), x1 = Math.trunc(cx + r + 2), y1 = Math.trunc(cy + ry + 2);
    if (x0 < 0) x0 = 0; if (y0 < 0) y0 = 0; if (x1 > P.w) x1 = P.w; if (y1 > P.h) y1 = P.h;
    if (x1 <= x0 || y1 <= y0) return;
    const lim = r * r + r * 0.6, isq = 1 / Math.max(sq, 1e-3), u = P.u32, W = P.w;
    for (let y = y0; y < y1; y++) {
      const dy = (y - cy) * isq, dy2 = dy * dy, row = y * W, br = (y & 3) << 2;
      for (let x = x0; x < x1; x++) {
        const dx = x - cx;
        if (dx * dx + dy2 <= lim && (a >= 1 || BAY[br | (x & 3)] < a)) u[row + x] = c;
      }
    }
  };
  // 环：|dist − r| ≤ wd/2 + 0.3（shockwave 同款），圆心先取整
  px.ring = function (P, cx, cy, r, wd, c, a = 1, sq = 1) {
    c = typeof c === 'number' ? c : px.rgb(c);
    cx = Math.round(cx); cy = Math.round(cy);
    const sqv = Math.max(sq, 0.05);
    let x0 = Math.trunc(cx - r - wd - 2), y0 = Math.trunc(cy - (r + wd) * sqv - 2);
    let x1 = Math.trunc(cx + r + wd + 3), y1 = Math.trunc(cy + (r + wd) * sqv + 3);
    if (x0 < 0) x0 = 0; if (y0 < 0) y0 = 0; if (x1 > P.w) x1 = P.w; if (y1 > P.h) y1 = P.h;
    const tol = wd / 2 + 0.3, u = P.u32, W = P.w;
    for (let y = y0; y < y1; y++) {
      const dy = (y - cy) / sqv, dy2 = dy * dy, row = y * W, br = (y & 3) << 2;
      for (let x = x0; x < x1; x++) {
        const dx = x - cx, d = Math.sqrt(dx * dx + dy2);
        if (Math.abs(d - r) <= tol && (a >= 1 || BAY[br | (x & 3)] < a)) u[row + x] = c;
      }
    }
  };
  // PIL ellipse((x0,y0,x1,y1), fill, outline, width)：外框两端包含
  px.ellipse = function (P, x0, y0, x1, y1, fill, outline, width = 1, a = 1) {
    if (x1 < x0 || y1 < y0) return;
    const fc = fill == null ? null : (typeof fill === 'number' ? fill : px.rgb(fill));
    const oc = outline == null ? null : (typeof outline === 'number' ? outline : px.rgb(outline));
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const ra = (x1 - x0) / 2 + 0.5, rb = (y1 - y0) / 2 + 0.5;
    const ia = ra - width, ib = rb - width;
    let bx0 = Math.floor(x0), by0 = Math.floor(y0), bx1 = Math.ceil(x1), by1 = Math.ceil(y1);
    if (bx0 < 0) bx0 = 0; if (by0 < 0) by0 = 0; if (bx1 > P.w - 1) bx1 = P.w - 1; if (by1 > P.h - 1) by1 = P.h - 1;
    const u = P.u32, W = P.w;
    for (let y = by0; y <= by1; y++) {
      const ny = (y - cy) / rb, ny2 = ny * ny, iy = ib > 0 ? (y - cy) / ib : 0, iy2 = iy * iy, br = (y & 3) << 2;
      for (let x = bx0; x <= bx1; x++) {
        const nx = (x - cx) / ra;
        if (nx * nx + ny2 > 1) continue;
        if (a < 1 && !(BAY[br | (x & 3)] < a)) continue;
        let inner = false;
        if (ia > 0 && ib > 0) { const jx = (x - cx) / ia; inner = jx * jx + iy2 <= 1; }
        if (oc != null && !inner) u[y * W + x] = oc;
        else if (fc != null) u[y * W + x] = fc;
      }
    }
  };

  Object.assign(P, {
    G, px, TAU, BAY, SW, SH, pack,
  });
})();
