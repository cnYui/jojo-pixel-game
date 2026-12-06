// 原工程 源码\engine\fx.py 的像素特效移植（同名同参、纯时间函数）+ 场景辅助函数 + 特效实例系统 G.fx（包 2）
// 约定（技术约定 §4.6）：G.FX.name(P, …位置参数, kw)；P = G.px 像素会话 {u32, w, h}；坐标 = 世界画布坐标；
// Python 的关键字参数全部放进最后一个对象 kw（键名照 Python：colour、r_max、t_end …），默认值照抄原文件。
// 原片手绘感：火焰 / 光环 / 旋涡 / 速度线保留 floor(t·12) 抽帧，位置用连续时间。无血。
// fx.js 按顺序拆成 7 份，这是第 1 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).engine_fx || (window.JOJO_PARTS.engine_fx = { links: [] });

  const G = window.G;
  const px = G.px;
  const FX = {};
  G.FX = FX;

  // =================================================================== 基础
  const TAU = Math.PI * 2;
  const RAD = Math.PI / 180;
  const BAY = px.BAY;
  const pack = px.pack;
  const bay = (x, y) => BAY[((y & 3) << 2) | (x & 3)];

  // core.hash01（FNV 变体，非整数先 round(x·997)）；本地版本不走可变参数，热循环里不分配
  function mixh(h, x) {
    const v = Number.isInteger(x) ? x : Math.round(x * 997);
    h = (h ^ v) >>> 0;
    h = Math.imul(h, 16777619) >>> 0;
    h = (h ^ (h >>> 13)) >>> 0;
    h = Math.imul(h, 0x5BD1E995) >>> 0;
    return (h ^ (h >>> 15)) >>> 0;
  }
  function H(a, b, c, d, e) {
    let h = mixh(2166136261, a);
    if (b !== undefined) {
      h = mixh(h, b);
      if (c !== undefined) {
        h = mixh(h, c);
        if (d !== undefined) {
          h = mixh(h, d);
          if (e !== undefined) h = mixh(h, e);
        }
      }
    }
    return h / 4294967296;
  }
  FX._hash01 = H;

  // core.ease
  function ease(u, kind) {
    u = u < 0 ? 0 : u > 1 ? 1 : u;
    switch (kind) {
      case 'linear': return u;
      case 'in': return u * u;
      case 'out': return 1 - (1 - u) * (1 - u);
      case 'in3': return u * u * u;
      case 'out3': { const v = 1 - u; return 1 - v * v * v; }
      case 'back': { const s = 1.70158, v = u - 1; return v * v * ((s + 1) * v + s) + 1; }
      case 'bounce': {
        const n1 = 7.5625, d1 = 2.75;
        if (u < 1 / d1) return n1 * u * u;
        if (u < 2 / d1) { u -= 1.5 / d1; return n1 * u * u + 0.75; }
        if (u < 2.5 / d1) { u -= 2.25 / d1; return n1 * u * u + 0.9375; }
        u -= 2.625 / d1; return n1 * u * u + 0.984375;
      }
      case 'elastic':
        if (u === 0 || u === 1) return u;
        return Math.pow(2, -10 * u) * Math.sin((u * 10 - 0.75) * TAU / 3) + 1;
      case 'step': return u >= 1 ? 1 : 0;
      default: return u * u * (3 - 2 * u);                  // 'io'
    }
  }
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, u) => a + (b - a) * u;
  const prog = (t, t0, t1) => (t1 <= t0 ? (t >= t1 ? 1 : 0) : clamp((t - t0) / (t1 - t0)));
  const tr = Math.trunc;
  const rnd = Math.round;
  const fmod1 = v => v - Math.floor(v);                    // Python x % 1.0（结果非负）
  const EMPTY_SIG = [];
  // 世界路径随镜头移动时复用点容器，避免常驻弹道每帧制造临时数组。
  function offsetPoints(src, dst, cx, cy) {
    dst.length = src.length;
    for (let i = 0; i < src.length; i++) {
      const p = src[i];
      if (!Array.isArray(p)) { dst[i] = p; continue; }
      const q = Array.isArray(dst[i]) ? dst[i] : (dst[i] = []);
      if (Array.isArray(p[0])) offsetPoints(p, q, cx, cy);
      else {
        q.length = p.length;
        q[0] = p[0] - cx; q[1] = p[1] - cy;
        for (let j = 2; j < p.length; j++) q[j] = p[j];
      }
    }
    return dst;
  }
  const def = (v, d) => (v === undefined || v === null ? d : v);
  FX._ease = ease;

  // 颜色：一律转成打包整数 0xAABBGGRR
  const col = c => (typeof c === 'number' ? c >>> 0 : px.rgb(c));
  const cR = v => v & 255, cG = v => (v >>> 8) & 255, cB = v => (v >>> 16) & 255;
  const dark = (c, k = 0.5) => px.dark(c, k);
  const light = (c, k = 0.5) => px.light(c, k);
  const mix = (a, b, u) => px.mix(a, b, u);
  const WHITE = pack(255, 255, 255), BLACK = pack(0, 0, 0);

  // 调色板（暗 → 亮），同 fx.PALETTES / fx.IMPACT
  const PALETTES = {
    fire: ['#5a0c1c', '#b8182a', '#e8501a', '#ff9820', '#ffd840', '#fffbe0'],
    blue: ['#101848', '#2440b0', '#3c88f0', '#58d0f8', '#b8f4ff', '#ffffff'],
    green: ['#08381c', '#15803c', '#28c860', '#80f0a0', '#e0ffe8'],
    purple: ['#200838', '#5a2890', '#9a4ce0', '#d090ff', '#fbe8ff'],
    gold: ['#4a2a06', '#a86a10', '#e0a020', '#ffd83c', '#fff8c0'],
    ts_yellow: ['#12140a', '#343a1c', '#626a34', '#98a05a', '#cfd490', '#f6f6d0'],
    ts_blue: ['#0a0c20', '#1c2856', '#364e92', '#6484c4', '#a4c0ea', '#e6f0ff'],
    ts_gray: ['#101014', '#34343c', '#5c5c66', '#8a8a94', '#bebec6', '#f0f0f4'],
    ts_purple: ['#120a20', '#34205a', '#5e4094', '#9270c8', '#c8b0ec', '#f4ecff'],
    ts_green: ['#08140c', '#1a3a24', '#34684a', '#5e9a72', '#9cd0a8', '#e0f8e4'],
    // 红色魔术师的时停色调（擦身子弹时间 timestop_world(amount .35, tint 角色色)，规划 §3.5）：同 ts_blue 的明度阶梯换成暖红
    ts_red: ['#200c0a', '#561e1c', '#92402e', '#c46a48', '#eaaa84', '#fff0e6'],
    sepia:['#1e1208', '#42301a', '#6e5230', '#9c7a4c', '#c8a874', '#eedcae'],
  };
  const IMPACT = {
    bw: ['#000000', '#ffffff'],
    bw3: ['#000000', '#8a8a96', '#ffffff'],
    red: ['#16000a', '#d81c38', '#ffe8d8'],
    purple: ['#1c0832', '#8a34d0', '#ffe040'],
    yellow: ['#1a0c00', '#e09a18', '#fffbe0'],
    blue: ['#040a24', '#2c58e0', '#d8f4ff'],
    green: ['#021a0c', '#18b060', '#f0ffe0'],
  };
  FX.PALETTES = PALETTES;
  FX.IMPACT = IMPACT;
  const palCache = new Map();
  // 调色板名 / 颜色数组 → 打包色数组（缓存）
  function pal(p) {
    const key = typeof p === 'string' ? p : (Array.isArray(p) ? p.join(',') : String(p));
    let v = palCache.get(key);
    if (!v) {
      const src = typeof p === 'string' ? (PALETTES[p] || PALETTES.fire) : p;
      v = Uint32Array.from(src.map(col));
      palCache.set(key, v);
      if (palCache.size > 64) palCache.delete(palCache.keys().next().value);
    }
    return v;
  }
  const TS_TINT = { yellow: 'ts_yellow', blue: 'ts_blue', gray: 'ts_gray', grey: 'ts_gray', purple: 'ts_purple', green: 'ts_green', red: 'ts_red' };
  const tsPal = tint => (typeof tint === 'string' ? (TS_TINT[tint] || tint) : tint);

  const rmax = (P, cx, cy) => Math.hypot(Math.max(cx, P.w - cx), Math.max(cy, P.h - cy)) + 2;
  function dbgEv(type, data) { try { if (G.dbg && G.dbg.ev) G.dbg.ev(type, data); } catch (e) { /* 调试记录失败不影响画面 */ }
  }

  // 4 角像素星（fx._star_shape）
  function star(P, x, y, r, c, thin) {
    x = rnd(x); y = rnd(y); r = rnd(r);
    if (r <= 0) { px.dot(P, x, y, c); return; }
    px.line(P, x - r, y, x + r, y, c);
    px.line(P, x, y - r, x, y + r, c);
    if (!thin && r >= 3) {
      px.line(P, x - 1, y - 1, x + 1, y + 1, c);
      px.line(P, x - 1, y + 1, x + 1, y - 1, c);
      if (r >= 5) {
        px.line(P, x - r + 1, y - 1, x + r - 1, y - 1, c);
        px.line(P, x - r + 1, y + 1, x + r - 1, y + 1, c);
        px.line(P, x - 1, y - r + 1, x - 1, y + r - 1, c);
        px.line(P, x + 1, y - r + 1, x + 1, y + r - 1, c);
      }
    }
  }
  // 单点（fx._px：round + 抖动）
  const dotA = (P, x, y, c, a) => px.plot(P, x, y, c, a);

  // =================================================================== 纹理（fxtex）
  const texCache = new Map();
  // Mulberry32：JS 里复现不了 numpy 的随机数，兜底纹理用它（视觉等价）
  function rng32(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // fx._noise_tex 的同算法版本（可平铺 value noise，[0,1]）
  function genNoise(seed, w, h, cells, octaves) {
    const rand = rng32(1000 + seed);
    const out = new Float32Array(w * h);
    let amp = 1, tot = 0, n = cells;
    for (let o = 0; o < octaves; o++) {
      const g = new Float32Array(n * n);
      for (let i = 0; i < n * n; i++) g[i] = rand();
      for (let y = 0; y < h; y++) {
        const ys = y / h * n, y0 = Math.floor(ys);
        let fy = ys - y0; fy = fy * fy * (3 - 2 * fy);
        for (let x = 0; x < w; x++) {
          const xs = x / w * n, x0 = Math.floor(xs);
          let fx_ = xs - x0; fx_ = fx_ * fx_ * (3 - 2 * fx_);
          const a = g[(y0 % n) * n + (x0 % n)], b = g[(y0 % n) * n + ((x0 + 1) % n)];
          const c = g[((y0 + 1) % n) * n + (x0 % n)], d = g[((y0 + 1) % n) * n + ((x0 + 1) % n)];
          const top = a + (b - a) * fx_, bot = c + (d - c) * fx_;
          out[y * w + x] += amp * (top + (bot - top) * fy);
        }
      }
      tot += amp; amp *= 0.5; n *= 2;
    }
    let mn = Infinity, mxv = -Infinity;
    for (let i = 0; i < out.length; i++) { out[i] /= tot; if (out[i] < mn) mn = out[i]; if (out[i] > mxv) mxv = out[i]; }
    const k = 1 / Math.max(1e-6, mxv - mn);
    for (let i = 0; i < out.length; i++) out[i] = (out[i] - mn) * k;
    return out;
  }
  function imgReady(key) {
    const D = G.D;
    return !!(key && D && D.img && D.img[key] && G.pix);
  }
  // 64×64 噪声纹理（Float32Array，[y·64 + x]）：优先用构建好的 fx/noise<seed>，没有就用 JS 兜底
  function noiseTex(seed) {
    seed = ((seed % 4) + 4) % 4;
    let v = texCache.get('n' + seed);
    if (v) return v;
    const D = G.D, keys = D && D.fxtex && D.fxtex.noise;
    const key = keys && keys[seed];
    if (imgReady(key)) {
      const p = G.pix(key);
      if (p && p.w === 64 && p.h === 64) {
        v = new Float32Array(4096);
        for (let i = 0; i < 4096; i++) v[i] = (p.u32[i] & 255) / 255;
        texCache.set('n' + seed, v);
        return v;
      }
      // 图还没解码：先用兜底，下一帧再试
    }
    v = texCache.get('nf' + seed);
    if (!v) { v = genNoise(seed, 64, 64, 4, 3); texCache.set('nf' + seed, v); if (key) dbgEv('fx_tex_fallback', { tex: 'noise' + seed }); }
    if (!key) texCache.set('n' + seed, v);
    return v;
  }
  FX._noise_tex = noiseTex;

  // fx._fog_tex 同算法（H × 512 可平铺雾纹理）
  function fogTex(seed, Hh) {
    const key = 'fog' + seed + '|' + Hh;
    let v = texCache.get(key);
    if (v) return v;
    const rand = rng32(500 + seed), W2 = 512;
    v = new Float32Array(Hh * W2);
    let amp = 1, tot = 0;
    for (const [cy, cx] of [[5, 8], [9, 16], [18, 32]]) {
      const g = new Float32Array(cy * cx);
      for (let i = 0; i < g.length; i++) g[i] = rand();
      for (let y = 0; y < Hh; y++) {
        const ys = y / Hh * cy, y0 = Math.floor(ys);
        let fy = ys - y0; fy = fy * fy * (3 - 2 * fy);
        const ya = (y0 % cy) * cx, yb = Math.min(y0 + 1, cy - 1) * cx;
        for (let x = 0; x < W2; x++) {
          const xs = x / W2 * cx, x0 = Math.floor(xs);
          let fx_ = xs - x0; fx_ = fx_ * fx_ * (3 - 2 * fx_);
          const a = g[ya + (x0 % cx)], b = g[ya + ((x0 + 1) % cx)], c = g[yb + (x0 % cx)], d = g[yb + ((x0 + 1) % cx)];
          const top = a + (b - a) * fx_, bot = c + (d - c) * fx_;
          v[y * W2 + x] += amp * (top + (bot - top) * fy);
        }
      }
      tot += amp; amp *= 0.5;
    }
    let mn = Infinity, mxv = -Infinity;
    for (let i = 0; i < v.length; i++) { v[i] /= tot; if (v[i] < mn) mn = v[i]; if (v[i] > mxv) mxv = v[i]; }
    for (let i = 0; i < v.length; i++) v[i] = (v[i] - mn) / Math.max(1e-6, mxv - mn);
    texCache.set(key, v);
    return v;
  }

  // scipy.ndimage.gaussian_filter（mode 'reflect'、truncate 4.0）的一维版，可分离
  function gaussRows(src, w, h, sigma, axis) {
    const rad = Math.trunc(4 * sigma + 0.5), k = new Float64Array(2 * rad + 1);
    let s = 0;
    for (let i = -rad; i <= rad; i++) { k[i + rad] = Math.exp(-0.5 * i * i / (sigma * sigma)); s += k[i + rad]; }
    for (let i = 0; i < k.length; i++) k[i] /= s;
    const out = new Float32Array(w * h);
    const n = axis === 0 ? h : w;
    const refl = j => {                                     // 'reflect'：d c b a | a b c d | d c b a
      const p = 2 * n;
      j = ((j % p) + p) % p;
      return j < n ? j : p - 1 - j;
    };
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let acc = 0;
        for (let i = -rad; i <= rad; i++) {
          const v = axis === 0 ? src[refl(y + i) * w + x] : src[y * w + refl(x + i)];
          acc += v * k[i + rad];
        }
        out[y * w + x] = acc;
      }
    }
    return out;
  }
  // fx._ankh_field(S)：{ core, up, w, h, pad }；优先用构建好的 fx/ankh<S>（R = core、G = up），没有就在 JS 里算（含高斯）
  function ankhField(S) {
    S = Math.max(4, S | 0);
    const ck = 'ankh' + S;
    let v = texCache.get(ck);
    if (v) return v;
    const D = G.D, fxt = D && D.fxtex;
    const key = fxt && fxt.ankh && fxt.ankh[S];
    if (imgReady(key)) {
      const p = G.pix(key);
      if (p) {
        const k = (fxt.ankhScale && fxt.ankhScale[S]) || 1, n = p.w * p.h;
        const core = new Float32Array(n), up = new Float32Array(n);
        for (let i = 0; i < n; i++) { const c = p.u32[i]; core[i] = (c & 255) / 255 * k; up[i] = ((c >>> 8) & 255) / 255 * k; }
        const pad = fxt.ankhPad && fxt.ankhPad[S] != null ? fxt.ankhPad[S] : Math.max(6, tr(S * 0.3));
        v = { core, up, w: p.w, h: p.h, pad };
        texCache.set(ck, v);
        return v;
      }
      return computeAnkh(S, false);                         // 图还没解码：这一帧用算的，不缓存
    }
    return computeAnkh(S, true);
  }
  function computeAnkh(S, store) {
    const pad = Math.max(6, tr(S * 0.3)), w = tr(S * 0.9) + 2 * pad, h = S + 2 * pad;
    const m = new Float32Array(w * h), cx = w / 2, top = pad;
    const lx = S * 0.19, ly = S * 0.22, lcy = top + ly;
    const by0 = top + S * 0.44, by1 = top + S * 0.56, armw = S * 0.44;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const ex = (x + 0.5 - cx) / lx, ey = (y + 0.5 - lcy) / ly;
        const dd = Math.sqrt(ex * ex + ey * ey);
        const ring = Math.abs(dd - 0.84) * Math.min(lx, ly) < S * 0.062;
        const ax = Math.abs(x + 0.5 - cx), flare = (ax / armw) * S * 0.05;
        const bar = ax < armw && y + 0.5 > by0 - flare && y + 0.5 < by1 + flare;
        const sv = (y + 0.5 - by1) / (S * 0.44);
        const stem = y + 0.5 >= by0 && sv <= 1 && ax < S * (0.075 + 0.07 * clamp(sv));
        m[y * w + x] = ring || bar || stem ? 1 : 0;
      }
    }
    const sig = S * 0.018 + 0.7;
    let core = gaussRows(gaussRows(m, w, h, sig, 0), w, h, sig, 1);
    let mx = 1e-3;
    for (let i = 0; i < core.length; i++) if (core[i] > mx) mx = core[i];
    for (let i = 0; i < core.length; i++) core[i] /= mx;
    const up = new Float32Array(w * h), K = Math.max(3, tr(S * 0.3));
    for (let k = 1; k <= K; k++) {
      const wt = Math.pow(1 - k / (K + 1), 0.8);
      for (let y = 0; y < h - k; y++) for (let x = 0; x < w; x++) {
        const v = core[(y + k) * w + x] * wt;
        if (v > up[y * w + x]) up[y * w + x] = v;
      }
    }
    const v = { core, up, w, h, pad };
    if (store) texCache.set('ankh' + S, v);
    return v;
  }
  FX._ankh_field = ankhField;

  // =================================================================== 精灵（图集 id + 逻辑动作 + 帧）
  // sprite.PAL：程序兜底图（拳头、宝石、蝙蝠、人形）用
  const SPAL = {
    k: '#1a1020', K: '#000000', w: '#ffffff', W: '#efe6d2', '1': '#c4c4d4', '2': '#7c7c90', '3': '#4a4a5c',
    s: '#f6c49a', S: '#d8946c', d: '#9a5e3a', D: '#6e3e24', r: '#e0303c', R: '#901828', o: '#f5902a', O: '#b85c1c',
    y: '#ffd83c', Y: '#c89a20', g: '#3cc060', G: '#1e7a3c', l: '#9cef6a', c: '#48d8e8', C: '#1e8a9a', b: '#3c64dc',
    B: '#1e2860', u: '#9cc8ff', U: '#5a9ae6', p: '#9a4ce0', P: '#5a2890', v: '#7a70d8', V: '#4a3a9a', m: '#f058b4',
    M: '#a02878', h: '#8a5a34', H: '#5a361e', t: '#d8b878', T: '#a8844c', z: '#d8e0ec', Z: '#8a94a8', f: '#f08888',
    e: '#20182a',
  };
  // ASCII 网格 → {u32, w, h, ox, oy}（锚点默认在中心，同 fx._grid + 调用处的 −w/2、−h/2）
  function gridImg(g, pal2) {
    const lines = g.split('\n').map(s => s.trim()).filter(s => s.length);
    const w = Math.max(...lines.map(s => s.length)), h = lines.length;
    const u = new Uint32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < lines[y].length; x++) {
      const ch = lines[y][x];
      const v = (pal2 && pal2[ch] !== undefined) ? pal2[ch] : SPAL[ch];
      if (v) u[y * w + x] = col(v) | 0xff000000;
    }
    return { u32: u, w, h, ox: w / 2, oy: h / 2 };
  }
  function cropOpaque(p) {
    let x0 = p.w, y0 = p.h, x1 = -1, y1 = -1;
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (p.u32[y * p.w + x] >>> 24) {
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    if (x1 < 0) return null;
    const w = x1 - x0 + 1, h = y1 - y0 + 1, u = new Uint32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) u[y * w + x] = p.u32[(y + y0) * p.w + x + x0];
    return { u32: u, w, h, ox: w / 2, oy: h / 2, bx: x0, by: y0 };
  }
  function atlasOf(cid) {
    const D = G.D;
    if (!D || typeof cid !== 'string') return null;
    if (cid.indexOf('prop:') === 0) { const id = cid.slice(5); return D.props && D.props[id] && G.propAtlas ? G.propAtlas(id) : null; }
    if (cid.indexOf('scene:') === 0) { const id = cid.slice(6); return D.scene && D.scene[id] && G.propAtlas ? G.propAtlas(cid) : null; }
    return D.chars && D.chars[cid] && G.atlas ? G.atlas(cid) : null;
  }
  // 'starplat' + 'fist' / 'starplat.fist' / 'prop.knife' / 'prop:knife' / 'scene:s07_coin' → [cid, logical]
  function splitName(src, logical) {
    let cid = String(src), lg = logical;
    if (cid.indexOf(':') < 0) {
      const k = cid.indexOf('.');
      if (k > 0) { if (lg == null) lg = cid.slice(k + 1); cid = cid.slice(0, k); }
      if (cid === 'prop') { cid = 'prop:' + lg; lg = 'idle'; }
    }
    return [cid, lg == null ? 'idle' : lg];
  }
  const pixCache = new Map();
  // → {u32, w, h, ox, oy}（不翻转）| null。exact：要求图集里真有这个动作（不走回退）
  function sprPix(src, logical, frame, exact) {
    if (!src) return null;
    if (src.u32) return src;
    const [cid, lg] = splitName(src, logical);
    const key = cid + '|' + lg + '|' + (frame | 0) + (exact ? '|x' : '');
    const hit = pixCache.get(key);
    if (hit) return hit;
    const A = atlasOf(cid);
    if (!A || !A.pix) return null;
    if (exact && A.has && !A.has(lg)) return null;
    let p = null;
    try { p = A.pix(lg, frame | 0, false); } catch (e) { p = null; }
    if (!p || !p.u32) return null;
    const v = { u32: p.u32, w: p.w, h: p.h, ox: p.ox || 0, oy: p.oy || 0 };
    pixCache.set(key, v);
    if (pixCache.size > 400) pixCache.delete(pixCache.keys().next().value);
    return v;
  }

  Object.assign(P, {
    G, px, FX, TAU, RAD, BAY, pack, bay, H, ease, clamp, lerp, prog, tr, rnd, fmod1, EMPTY_SIG,
    offsetPoints, def, col, cR, cG, cB, dark, light, mix, WHITE, BLACK, IMPACT, pal, tsPal, rmax,
    dbgEv, star, dotA, noiseTex, fogTex, ankhField, gridImg, cropOpaque, atlasOf, splitName, sprPix,
  });
})();
