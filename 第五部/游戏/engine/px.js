// px.js 按顺序拆成 2 份，这是第 2 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).engine_px || (window.JOJO_PARTS.engine_px = { links: [] });
  const {
    G, px, TAU, BAY, SW, SH, pack,
  } = P;

  // ------------------------------------------------------------------ 混色
  // fx._qblend 单像素版：q = floor(clip(A)·levels + bayer)/levels
  px.qblend = function (P, x, y, col, A, levels = 3, add = false) {
    if (x < 0 || y < 0 || x >= P.w || y >= P.h) return;
    const cv = typeof col === 'number' ? col : px.rgb(col);
    qblendI(P.u32, y * P.w + x, x, y, cv & 255, (cv >>> 8) & 255, (cv >>> 16) & 255, A, levels, add);
  };
  function qblendI(u, i, x, y, cr, cg, cb, A, levels, add) {
    if (A <= 0) return;
    let q = Math.floor((A > 1 ? 1 : A) * levels + BAY[((y & 3) << 2) | (x & 3)]) / levels;
    if (q <= 0) return;
    if (q > 1) q = 1;
    const v = u[i];
    let r = v & 255, g = (v >>> 8) & 255, b = (v >>> 16) & 255;
    if (add) { r += cr * q; g += cg * q; b += cb * q; } else { r += (cr - r) * q; g += (cg - g) * q; b += (cb - b) * q; }
    u[i] = pack(r > 255 ? 255 : r | 0, g > 255 ? 255 : g | 0, b > 255 ? 255 : b | 0);
  }
  px.qblendI = qblendI;
  // 平滑混色（Image.blend / 平滑 alpha）：dst + (c − dst)·k
  px.blendI = function (u, i, cr, cg, cb, k) {
    const v = u[i], r = v & 255, g = (v >>> 8) & 255, b = (v >>> 16) & 255;
    u[i] = pack(r + (cr - r) * k + 0.5, g + (cg - g) * k + 0.5, b + (cb - b) * k + 0.5);
  };

  // ------------------------------------------------------------------ 精灵变体（outline → tint → flip → scale → rotate，同 sprite._variant）
  const idMap = new WeakMap();
  let idSeq = 1;
  const srcId = o => { let v = idMap.get(o); if (!v) { v = idSeq++; idMap.set(o, v); } return v; };
  const varCache = new Map();
  const VAR_MAX = 600;
  function tintKey(t) {
    if (!t) return '';
    if (typeof t === 'string') return t;
    return (typeof t.c === 'number' ? t.c : String(t.c)) + ':' + (Math.round((t.k == null ? 1 : t.k) * 1000) / 1000);
  }
  // 取出区域 → {u32, w, h, ax, ay}（ax/ay = 锚点在区域里的位置）
  function crop(src, sx, sy, sw, sh) {
    const out = new Uint32Array(sw * sh), s = src.u32, SWd = src.w;
    for (let y = 0; y < sh; y++) {
      const yy = sy + y;
      if (yy < 0 || yy >= src.h) continue;
      for (let x = 0; x < sw; x++) {
        const xx = sx + x;
        if (xx >= 0 && xx < SWd) out[y * sw + x] = s[yy * SWd + xx];
      }
    }
    return out;
  }
  function doOutline(u, w, h, col) {
    const W2 = w + 2, H2 = h + 2, out = new Uint32Array(W2 * H2);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[(y + 1) * W2 + x + 1] = u[y * w + x];
    const c = col;
    for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) {
      const i = y * W2 + x;
      if (out[i] >>> 24) continue;
      const l = x > 0 && (out[i - 1] >>> 24) && !isRing(out, i - 1), r = x < W2 - 1 && (out[i + 1] >>> 24) && !isRing(out, i + 1);
      const t = y > 0 && (out[i - W2] >>> 24) && !isRing(out, i - W2), b = y < H2 - 1 && (out[i + W2] >>> 24) && !isRing(out, i + W2);
      if (l || r || t || b) out[i] = (c & 0x00ffffff) | 0x01000000;   // 先标记（alpha 1），免得新描边被当成本体
    }
    for (let i = 0; i < out.length; i++) if ((out[i] >>> 24) === 1) out[i] = (c | 0xff000000) >>> 0;
    return out;
  }
  const isRing = (u, i) => (u[i] >>> 24) === 1;
  function doTint(u, tint) {
    let mode = tint, k = 1, cr = 255, cg = 255, cb = 255;
    if (typeof tint === 'object') { mode = tint.c; k = tint.k == null ? 1 : tint.k; }
    if (k <= 0) return;
    if (mode !== 'white' && mode !== 'black' && mode !== 'silhouette' && mode !== 'gray' && mode !== 'invert') {
      const v = px.rgb(mode); cr = v & 255; cg = (v >>> 8) & 255; cb = (v >>> 16) & 255; mode = 'col';
    }
    for (let i = 0; i < u.length; i++) {
      const v = u[i]; if (!(v >>> 24)) continue;
      let r = v & 255, g = (v >>> 8) & 255, b = (v >>> 16) & 255;
      if (mode === 'white') { r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; }
      else if (mode === 'black' || mode === 'silhouette') { r *= 1 - k; g *= 1 - k; b *= 1 - k; }
      else if (mode === 'gray') { const l = r * 0.299 + g * 0.587 + b * 0.114; r = r * (1 - k) + l * k; g = g * (1 - k) + l * k; b = b * (1 - k) + l * k; }
      else if (mode === 'invert') { r = r * (1 - k) + (255 - r) * k; g = g * (1 - k) + (255 - g) * k; b = b * (1 - k) + (255 - b) * k; }
      else { r = r * (1 - k) + cr * k; g = g * (1 - k) + cg * k; b = b * (1 - k) + cb * k; }
      // np.clip(...).astype(uint8)：截断
      u[i] = ((v & 0xff000000) | ((b > 255 ? 255 : b < 0 ? 0 : b | 0) << 16) | ((g > 255 ? 255 : g < 0 ? 0 : g | 0) << 8) | (r > 255 ? 255 : r < 0 ? 0 : r | 0)) >>> 0;
    }
  }
  function doRotate(u, w, h, ax, ay, deg) {
    // deg：顺时针为正（Canvas 约定）；绕图中心旋转并扩大画布（PIL rotate(expand=True) 的做法）
    const th = deg * Math.PI / 180, cs = Math.cos(th), sn = Math.sin(th);
    const cx = w / 2, cy = h / 2;
    const cw = Math.abs(w * cs) + Math.abs(h * sn), ch = Math.abs(w * sn) + Math.abs(h * cs);
    const W2 = Math.ceil(cw - 1e-6), H2 = Math.ceil(ch - 1e-6);
    const out = new Uint32Array(W2 * H2), ncx = W2 / 2, ncy = H2 / 2;
    for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) {
      const dx = x + 0.5 - ncx, dy = y + 0.5 - ncy;
      const sx = Math.floor(dx * cs + dy * sn + cx), sy = Math.floor(-dx * sn + dy * cs + cy);
      if (sx >= 0 && sy >= 0 && sx < w && sy < h) out[y * W2 + x] = u[sy * w + sx];
    }
    const dx = ax - cx, dy = ay - cy;
    return { u32: out, w: W2, h: H2, ax: ncx + dx * cs - dy * sn, ay: ncy + dx * sn + dy * cs };
  }
  function doScale(u, w, h, s) {
    const W2 = Math.max(1, Math.round(w * s)), H2 = Math.max(1, Math.round(h * s)), out = new Uint32Array(W2 * H2);
    for (let y = 0; y < H2; y++) {
      const sy = Math.min(h - 1, Math.floor((y + 0.5) * h / H2));
      for (let x = 0; x < W2; x++) out[y * W2 + x] = u[sy * w + Math.min(w - 1, Math.floor((x + 0.5) * w / W2))];
    }
    return { u32: out, w: W2, h: H2 };
  }
  function dilate(u, w, h, grow) {
    let m = new Uint8Array(w * h);
    for (let i = 0; i < u.length; i++) m[i] = (u[i] >>> 24) ? 1 : 0;
    for (let g = 0; g < grow; g++) {
      const n = m.slice();
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (m[i]) continue;
        if ((x > 0 && m[i - 1]) || (x < w - 1 && m[i + 1]) || (y > 0 && m[i - w]) || (y < h - 1 && m[i + w])) n[i] = 1;
      }
      m = n;
    }
    return m;
  }
  px.dilate = dilate;
  // 变体：o = { flip, scale, rotDeg, tint, sil, outline, grow, ax, ay }
  function variant(src, sx, sy, sw, sh, o) {
    const flip = !!o.flip, scale = o.scale || 1, rot = o.rotDeg ? Math.round(o.rotDeg / 5) * 5 % 360 : 0;
    const tk = tintKey(o.tint), sil = o.sil == null ? '' : px.rgb(o.sil), ol = o.outline == null ? '' : px.rgb(o.outline);
    const grow = o.grow | 0, ax0 = o.ax || 0, ay0 = o.ay || 0;
    const key = srcId(src) + '|' + sx + ',' + sy + ',' + sw + ',' + sh + '|' + (flip ? 1 : 0) + '|' + scale + '|' + rot + '|' + tk +
      '|' + sil + '|' + ol + '|' + grow + '|' + ax0 + ',' + ay0;
    let v = varCache.get(key);
    if (v) { varCache.delete(key); varCache.set(key, v); return v; }
    let u = crop(src, sx, sy, sw, sh), w = sw, h = sh, ax = ax0, ay = ay0;
    if (grow > 0) {                        // sprite.aura：剪影 4 邻域膨胀（画布四周加 grow）
      const W2 = w + 2 * grow, H2 = h + 2 * grow, big = new Uint32Array(W2 * H2);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) big[(y + grow) * W2 + x + grow] = u[y * w + x];
      const m = dilate(big, W2, H2, grow);
      for (let i = 0; i < big.length; i++) big[i] = m[i] ? 0xffffffff : 0;
      u = big; w = W2; h = H2; ax += grow; ay += grow;
    }
    if (ol !== '') { u = doOutline(u, w, h, ol); w += 2; h += 2; ax += 1; ay += 1; }
    if (tk) doTint(u, o.tint);
    if (sil !== '') { const c = (sil | 0xff000000) >>> 0; for (let i = 0; i < u.length; i++) if (u[i] >>> 24) u[i] = c; }
    if (flip) {
      const out = new Uint32Array(w * h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[y * w + (w - 1 - x)] = u[y * w + x];
      u = out; ax = w - ax;
    }
    if (scale !== 1) { const r = doScale(u, w, h, scale); u = r.u32; ax *= r.w / w; ay *= r.h / h; w = r.w; h = r.h; }
    if (rot) { const r = doRotate(u, w, h, ax, ay, rot); u = r.u32; w = r.w; h = r.h; ax = r.ax; ay = r.ay; }
    v = { u32: u, w, h, ax, ay };
    varCache.set(key, v);
    if (varCache.size > VAR_MAX) varCache.delete(varCache.keys().next().value);
    return v;
  }
  px.variant = variant;

  // 把变体 v 的锚点放到 (x, y) 贴上；alpha = 抖动透明，opacity = 平滑透明（替身 0.92、光环 0.55）
  function stamp(P, v, x, y, alpha = 1, opacity = 1) {
    if (alpha <= 0 || opacity <= 0) return;
    const ox = Math.round(x - v.ax), oy = Math.round(y - v.ay);
    let x0 = 0, y0 = 0, x1 = v.w, y1 = v.h;
    if (ox + x0 < 0) x0 = -ox;
    if (oy + y0 < 0) y0 = -oy;
    if (ox + x1 > P.w) x1 = P.w - ox;
    if (oy + y1 > P.h) y1 = P.h - oy;
    if (x1 <= x0 || y1 <= y0) return;
    const s = v.u32, u = P.u32, W = P.w, sw = v.w;
    for (let yy = y0; yy < y1; yy++) {
      const Y = oy + yy, row = Y * W, br = (Y & 3) << 2, srow = yy * sw;
      for (let xx = x0; xx < x1; xx++) {
        const c = s[srow + xx], ca = c >>> 24;
        if (!ca) continue;
        const X = ox + xx;
        if (alpha < 1 && !(BAY[br | (X & 3)] < alpha)) continue;
        const k = opacity * (ca / 255);
        if (k >= 0.999) u[row + X] = c | 0xff000000;
        else {
          const d = u[row + X], dr = d & 255, dg = (d >>> 8) & 255, db = (d >>> 16) & 255;
          u[row + X] = pack(dr + ((c & 255) - dr) * k + 0.5, dg + (((c >>> 8) & 255) - dg) * k + 0.5, db + (((c >>> 16) & 255) - db) * k + 0.5);
        }
      }
    }
  }
  px.stamp = stamp;

  // 软件贴图：src = {u32, w, h}（G.pix / Atlas.pix 的结果）；(dx, dy) = 区域左上角（有 o.ax/o.ay 时 = 该锚点减去 ax/ay）
  // o = { flip, scale, rotDeg（顺时针，5° 量化缓存）, alpha（抖动）, opacity（平滑，扩展）, tint: {c, k} | 'white', sil, outline, grow, ax, ay }
  px.blit = function (P, src, sx, sy, sw, sh, dx, dy, o = {}) {
    if (!src || !src.u32) return;
    sx = sx | 0; sy = sy | 0;
    sw = sw == null ? src.w : sw | 0; sh = sh == null ? src.h : sh | 0;
    const v = variant(src, sx, sy, sw, sh, o);
    stamp(P, v, dx + (o.ax || 0), dy + (o.ay || 0), o.alpha == null ? 1 : o.alpha, o.opacity == null ? 1 : o.opacity);
  };
  // 从角色图集取帧按 pivot 贴到 (x, y)（Atlas.pix；cid 可写 'scene:xxx' / 'prop:xxx'）
  px.framePix = function (cid, logical, frame, flip) {
    let A = null;
    if (typeof cid === 'string' && cid.indexOf('prop:') === 0) A = G.propAtlas ? G.propAtlas(cid.slice(5)) : null;
    else if (typeof cid === 'string' && cid.indexOf('scene:') === 0) A = G.propAtlas ? G.propAtlas(cid) : null;
    else A = G.atlas ? G.atlas(cid) : null;
    if (!A || !A.pix) return null;
    const p = A.pix(logical, frame | 0, false);
    return p && p.u32 ? p : null;
  };
  px.blitFrame = function (P, cid, logical, frame, x, y, o = {}) {
    const p = px.framePix(cid, logical, frame);
    if (!p) return false;
    const v = variant(p, 0, 0, p.w, p.h, Object.assign({}, o, { ax: p.ox || 0, ay: p.oy || 0 }));
    stamp(P, v, x, y, o.alpha == null ? 1 : o.alpha, o.opacity == null ? 1 : o.opacity);
    return true;
  };

  // ------------------------------------------------------------------ 全屏滤镜
  const lutCache = new Map();
  // 调色板（打包色数组）→ LUT[bayer 16][lum 256] 直接给输出色
  function lumLUT(pal, strength, gamma) {
    const key = pal.join(',') + '|' + strength + '|' + gamma;
    let L = lutCache.get(key);
    if (L) return L;
    L = new Uint32Array(16 * 256);
    const n = pal.length;
    for (let b = 0; b < 16; b++) for (let l = 0; l < 256; l++) {
      let lum = l / 255;
      if (gamma !== 1) lum = Math.pow(lum, gamma);
      let k = Math.floor(lum * (n - 1) + 0.5 + (BAY[b] - 0.5) * strength);
      if (k < 0) k = 0; else if (k > n - 1) k = n - 1;
      L[b * 256 + l] = pal[k];
    }
    lutCache.set(key, L);
    if (lutCache.size > 48) lutCache.delete(lutCache.keys().next().value);
    return L;
  }
  px.lumLUT = lumLUT;
  const lum8 = v => ((299 * (v & 255) + 587 * ((v >>> 8) & 255) + 114 * ((v >>> 16) & 255) + 500) / 1000) | 0;
  px.lum8 = lum8;
  // fx._lummap：pal = 颜色数组（暗→亮）；amount < 1 时只换 bayer < amount 的像素；box = [x0,y0,x1,y1]
  px.lummap = function (P, pal, strength = 0.5, gamma = 0.9, amount = 1, box = null) {
    if (amount <= 0) return;
    const pp = pal.map(c => px.rgb(c));
    const L = lumLUT(pp, strength, gamma), u = P.u32, W = P.w;
    let x0 = 0, y0 = 0, x1 = P.w, y1 = P.h;
    if (box) { x0 = Math.max(0, box[0] | 0); y0 = Math.max(0, box[1] | 0); x1 = Math.min(P.w, box[2] | 0); y1 = Math.min(P.h, box[3] | 0); }
    for (let y = y0; y < y1; y++) {
      const row = y * W, br = (y & 3) << 2;
      for (let x = x0; x < x1; x++) {
        const b = br | (x & 3);
        if (amount < 1 && !(BAY[b] < amount)) continue;
        const v = u[row + x];
        u[row + x] = L[(b << 8) | lum8(v)];
      }
    }
  };
  px.invert = function (P, box = null) {
    const u = P.u32, W = P.w;
    let x0 = 0, y0 = 0, x1 = P.w, y1 = P.h;
    if (box) { x0 = Math.max(0, box[0] | 0); y0 = Math.max(0, box[1] | 0); x1 = Math.min(P.w, box[2] | 0); y1 = Math.min(P.h, box[3] | 0); }
    for (let y = y0; y < y1; y++) for (let x = x0, i = y * W + x0; x < x1; x++, i++) u[i] = (u[i] ^ 0x00ffffff) >>> 0;
  };
  // core.filt_gray（平滑，可带 tint）
  px.gray = function (P, amount = 1, tint = null) {
    if (amount <= 0) return;
    const u = P.u32, tv = tint == null ? null : px.rgb(tint);
    const tr = tv == null ? 1 : (tv & 255) / 255, tg = tv == null ? 1 : ((tv >>> 8) & 255) / 255, tb = tv == null ? 1 : ((tv >>> 16) & 255) / 255;
    for (let i = 0; i < u.length; i++) {
      const v = u[i], r = v & 255, g = (v >>> 8) & 255, b = (v >>> 16) & 255, l = r * 0.299 + g * 0.587 + b * 0.114;
      u[i] = pack(r * (1 - amount) + l * tr * amount, g * (1 - amount) + l * tg * amount, b * (1 - amount) + l * tb * amount);
    }
  };
  // core.filt_tint（平滑混向 c）
  px.tint = function (P, c, amount) {
    if (amount <= 0) return;
    const cv = px.rgb(c), cr = cv & 255, cg = (cv >>> 8) & 255, cb = (cv >>> 16) & 255, u = P.u32, k = Math.min(1, amount);
    for (let i = 0; i < u.length; i++) {
      const v = u[i], r = v & 255, g = (v >>> 8) & 255, b = (v >>> 16) & 255;
      u[i] = pack(r * (1 - k) + cr * k, g * (1 - k) + cg * k, b * (1 - k) + cb * k);
    }
  };

  // ------------------------------------------------------------------ 距离 / 角度场（按中心缓存）
  const fieldCache = new Map();
  function cachePut(key, v) {
    fieldCache.set(key, v);
    if (fieldCache.size > 24) fieldCache.delete(fieldCache.keys().next().value);
    return v;
  }
  // w / h 默认世界画布尺寸；给离屏缓冲用时传它的尺寸
  px.dist = function (cx, cy, sq = 1, w = 0, h = 0) {
    cx = Math.round(cx); cy = Math.round(cy);
    const W = w || SW(), H = h || SH(), key = 'd' + W + 'x' + H + '|' + cx + '|' + cy + '|' + sq;
    let f = fieldCache.get(key);
    if (f) { fieldCache.delete(key); fieldCache.set(key, f); return f; }
    f = new Float32Array(W * H);
    for (let y = 0; y < H; y++) { const dy = (y - cy) / sq; for (let x = 0; x < W; x++) { const dx = x - cx; f[y * W + x] = Math.sqrt(dx * dx + dy * dy); } }
    return cachePut(key, f);
  };
  px.angle = function (cx, cy, w = 0, h = 0) {
    cx = Math.round(cx); cy = Math.round(cy);
    const W = w || SW(), H = h || SH(), key = 'a' + W + 'x' + H + '|' + cx + '|' + cy;
    let f = fieldCache.get(key);
    if (f) { fieldCache.delete(key); fieldCache.set(key, f); return f; }
    f = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) f[y * W + x] = Math.atan2(y - cy, x - cx);
    return cachePut(key, f);
  };
  // 中心到最远角的距离 + 2（fx._rmax）
  px.rmax = (cx, cy, w = 0, h = 0) => Math.hypot(Math.max(cx, (w || SW()) - cx), Math.max(cy, (h || SH()) - cy)) + 2;
  px.TAU = TAU;
})();
