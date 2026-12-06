// fx.js 按顺序拆成 7 份，这是第 2 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).engine_fx || (window.JOJO_PARTS.engine_fx = { links: [] });
  const {
    G, px, FX, TAU, RAD, pack, bay, H, ease, tr, rnd, def, col, dark, light, mix, WHITE, BLACK,
    IMPACT, pal, rmax, star, dotA, gridImg, cropOpaque, atlasOf, splitName, sprPix,
  } = P;

  FX._sprPix = sprPix;
  const exists = (src, logical) => !!sprPix(src, logical, 0);

  // 精灵变体（outline → tint → flip → scale → rotate，同 sprite._variant），锚点 = pivot
  const sv = (p, o) => px.variant(p, 0, 0, p.w, p.h, Object.assign({ ax: p.ox, ay: p.oy }, o));

  // fx._figure：程序人形剪影（精灵缺失时兜底），锚点脚底中心
  const figCache = new Map();
  function figureImg(colour, w = 26, h = 44) {
    const c0 = col(colour === undefined ? [200, 160, 255] : colour);
    const key = c0 + '|' + w + '|' + h;
    let v = figCache.get(key);
    if (v) return v;
    const B = px.buffer(w, h);
    const k = pack(26, 16, 32) | 0, c = c0 | 0xff000000, l = light(c0, 0.45) | 0xff000000, cx = w >> 1, hr = Math.max(3, Math.floor(w / 5));
    px.box(B, cx - 5, h - 16, cx - 2, h - 1, k); px.box(B, cx + 1, h - 16, cx + 4, h - 1, k);
    px.box(B, cx - 4, h - 15, cx - 3, h - 2, c); px.box(B, cx + 2, h - 15, cx + 3, h - 2, c);
    px.poly(B, [[cx - 9, 2 * hr + 3], [cx + 9, 2 * hr + 3], [cx + 5, h - 15], [cx - 6, h - 15]], k);
    px.poly(B, [[cx - 8, 2 * hr + 4], [cx + 8, 2 * hr + 4], [cx + 4, h - 16], [cx - 5, h - 16]], c);
    px.line(B, cx - 6, 2 * hr + 6, cx - 3, h - 18, l);
    px.box(B, cx - 12, 2 * hr + 4, cx - 9, 2 * hr + 16, k); px.box(B, cx + 9, 2 * hr + 4, cx + 12, 2 * hr + 16, k);
    px.box(B, cx - 11, 2 * hr + 5, cx - 10, 2 * hr + 15, c); px.box(B, cx + 10, 2 * hr + 5, cx + 11, 2 * hr + 15, c);
    px.ellipse(B, cx - hr - 1, 0, cx + hr + 1, 2 * hr + 3, k, null);
    px.ellipse(B, cx - hr, 1, cx + hr, 2 * hr + 2, c, null);
    px.dot(B, cx - 2, hr + 1, WHITE); px.dot(B, cx + 2, hr + 1, WHITE);
    v = { u32: B.u32, w, h, ox: w / 2, oy: h };
    figCache.set(key, v);
    return v;
  }
  FX._figure = figureImg;
  // 精灵或兜底人形
  const sprOrFig = (src, logical, frame, colour) => sprPix(src, logical, frame) || figureImg(colour);

  // sprite.aura：剪影 4 邻域膨胀 grow 次、涂成 colour、平滑 alpha 贴在精灵后面，±1 px 抖动（先画光环再画精灵）
  function auraDraw(P, p, x, y, flip, scale, colour, t, alpha = 0.55, grow = 1) {
    if (alpha <= 0) return;
    const base = sv(p, { flip, scale });
    const v = px.variant(base, 0, 0, base.w, base.h, { grow, sil: colour, ax: base.ax, ay: base.ay });
    px.stamp(P, v, x + rnd(Math.sin(t * 23)), y + rnd(Math.cos(t * 17)), 1, alpha);
  }
  FX.aura = function (P, src, x, y, kw) {
    kw = kw || {};
    const p = sprPix(src, kw.logical, kw.frame | 0);
    if (!p) return;
    auraDraw(P, p, x, y, !!kw.flip, def(kw.scale, 1), def(kw.colour, '#c080ff'), def(kw.t, 0), def(kw.alpha, 0.55), def(kw.grow, 1));
  };
  // 精灵直接贴（sprite.draw：平滑 alpha）
  FX.sprite = function (P, src, x, y, kw) {
    kw = kw || {};
    const p = sprPix(src, kw.logical, kw.frame | 0);
    if (!p) return false;
    const o = { flip: !!kw.flip, scale: def(kw.scale, 1) };
    if (kw.tint) o.tint = kw.tint;
    if (kw.outline) o.outline = kw.outline;
    if (kw.rot) o.rotDeg = -kw.rot;                         // 原约定逆时针为正；px 顺时针为正
    px.stamp(P, sv(p, o), x, y, def(kw.dither, 1), def(kw.alpha, 1));
    return true;
  };

  // =================================================================== 基础
  // fx.shadow：脚下两级扁椭圆，对已有像素做乘法变暗
  FX.shadow = function (P, x, y, kw) {
    kw = kw || {};
    const w = Math.max(2, rnd(def(kw.w, 14))), alpha = def(kw.alpha, 0.35);
    const h = kw.h ? tr(kw.h) : Math.max(2, rnd(w * 0.28));
    const x0 = rnd(x - w / 2), y0 = rnd(y - h / 2), u = P.u32;
    const m1 = 1 - alpha, m2 = 1 - alpha * 0.55;
    for (let yy = Math.max(0, y0); yy < Math.min(P.h, y0 + h); yy++) {
      const ey = (yy - y0 + 0.5 - h / 2) / (h / 2);
      for (let xx = Math.max(0, x0); xx < Math.min(P.w, x0 + w); xx++) {
        const ex = (xx - x0 + 0.5 - w / 2) / (w / 2), d = ex * ex + ey * ey;
        if (d > 1) continue;
        const m = d <= 0.45 ? m1 : m2, i = yy * P.w + xx, v = u[i];
        u[i] = pack((v & 255) * m, ((v >>> 8) & 255) * m, ((v >>> 16) & 255) * m);
      }
    }
  };

  // fx.speedlines：漫画速度线，每秒重随机 fps 次；alpha < 1 直接带抖动画（与“先画层再整层抖动”结果一致）
  FX.speedlines = function (P, t, kw) {
    kw = kw || {};
    const alpha = def(kw.alpha, 1);
    if (alpha <= 0) return;
    const cx = def(kw.cx, P.w / 2), cy = def(kw.cy, P.h / 2), style = kw.style || 'radial', n = def(kw.n, 48);
    const c = col(def(kw.colour, 'white')), inner = def(kw.inner, 40), seed = def(kw.seed, 0), fps = def(kw.fps, 12);
    const wd0 = kw.width ? kw.width[0] : 1, wd1 = kw.width ? kw.width[1] : 5, band = kw.band || null;
    const k = Math.floor(t * fps);
    if (style === 'radial') {
      const Rr = rmax(P, cx, cy) + 6;
      for (let i = 0; i < n; i++) {
        if (H(seed, k, i, 9) < 0.12) continue;
        const a = TAU * (i + H(seed, k, i, 1) * 0.9) / n;
        const r0 = inner * (0.75 + 0.9 * H(seed, k, i, 2));
        const h3 = H(seed, k, i, 3), wd = wd0 + (wd1 - wd0) * h3 * h3;
        const ca = Math.cos(a), sa = Math.sin(a), hw = wd / 2 * Rr / 180;
        px.tri(P, cx + ca * r0, cy + sa * r0, cx + ca * Rr - sa * hw, cy + sa * Rr + ca * hw,
          cx + ca * Rr + sa * hw, cy + sa * Rr - ca * hw, c, alpha);
      }
      return;
    }
    const horiz = style === 'horizontal', span = horiz ? P.h : P.w, along = horiz ? P.w : P.h, centre = horiz ? cy : cx;
    for (let i = 0; i < n; i++) {
      let p = -2 + (span + 4) * H(seed, k, i, 1);
      if (band) p = band[0] + (band[1] - band[0]) * H(seed, k, i, 1);
      else if (inner && Math.abs(p - centre) < inner / 2) continue;
      const L = along * 0.12 + (along * 0.6 - along * 0.12) * H(seed, k, i, 2);
      const s = -L * 0.5 + (along + L * 0.5) * H(seed, k, i, 3);
      const th = wd0 + (wd1 - wd0) * Math.pow(H(seed, k, i, 4), 1.6);
      const flipEnd = H(seed, k, i, 5) < 0.5;
      if (horiz) {
        if (flipEnd) px.tri(P, s + L, p, s, p - th / 2, s, p + th / 2, c, alpha);
        else px.tri(P, s, p, s + L, p - th / 2, s + L, p + th / 2, c, alpha);
      } else if (flipEnd) px.tri(P, p, s + L, p - th / 2, s, p + th / 2, s, c, alpha);
      else px.tri(P, p, s, p - th / 2, s + L, p + th / 2, s + L, c, alpha);
    }
  };

  // fx.impact_frame：整幅高反差冲击帧。style：'invert' | IMPACT 名 | 2–3 色数组；阈值自适应（2 色中位数，3 色 38% / 72% 分位）
  let lumBuf = null;
  const hist = new Uint32Array(256);
  function pctl(n, q) {                                    // numpy.percentile（线性插值）在直方图上的版本
    const pos = (n - 1) * q, lo = Math.floor(pos), f = pos - lo;
    let acc = 0, vlo = -1, vhi = -1;
    for (let b = 0; b < 256; b++) {
      acc += hist[b];
      if (vlo < 0 && acc > lo) vlo = b;
      if (acc > lo + 1) { vhi = b; break; }
    }
    if (vhi < 0) vhi = vlo;
    return vlo + (vhi - vlo) * f;
  }
  FX.impact_frame = function (P, kw) {
    if (typeof kw === 'string' || Array.isArray(kw)) kw = { style: kw };
    kw = kw || {};
    const style = def(kw.style, 'invert');
    if (style === 'invert') { px.invert(P); return; }
    const pl = pal(typeof style === 'string' ? (IMPACT[style] || IMPACT.bw) : style), L = pl.length;
    const u = P.u32, n = u.length;
    if (!lumBuf || lumBuf.length !== n) lumBuf = new Float32Array(n);
    let t1, t2 = Infinity;
    if (kw.threshold != null) {
      if (L === 2) t1 = kw.threshold * 255; else { t1 = kw.threshold * 255 * 0.6; t2 = kw.threshold * 255 * 1.3; }
      for (let i = 0; i < n; i++) { const v = u[i]; lumBuf[i] = (v & 255) * 0.299 + ((v >>> 8) & 255) * 0.587 + ((v >>> 16) & 255) * 0.114; }
    } else {
      hist.fill(0);
      for (let i = 0; i < n; i++) {
        const v = u[i], l = (v & 255) * 0.299 + ((v >>> 8) & 255) * 0.587 + ((v >>> 16) & 255) * 0.114;
        lumBuf[i] = l; hist[l > 255 ? 255 : l | 0]++;
      }
      if (L === 2) t1 = pctl(n, 0.5); else { t1 = pctl(n, 0.38); t2 = pctl(n, 0.72); }
    }
    const a1 = t1 + 0.01, a2 = t2 + 0.01;
    const c0 = pl[0], c1 = pl[1], c2 = pl[L > 2 ? 2 : 1];
    for (let i = 0; i < n; i++) {
      const l = lumBuf[i];
      const idx = (l > a1 ? 1 : 0) + (L > 2 && l > a2 ? 1 : 0);
      u[i] = idx === 0 ? c0 : idx === 1 ? c1 : c2;
    }
  };

  // fx.hit_spark：打击点星爆（闪光帧 → 圆环 + 长刺 → 飞散碎线）
  const _angs = new Float64Array(8), _lens = new Float64Array(8);
  function spike(P, x, y, ang, rIn, rOut, wd, c) {
    const ca = Math.cos(ang), sa = Math.sin(ang), rm = rIn + (rOut - rIn) * 0.3;
    px.quad(P, x + ca * rIn, y + sa * rIn, x + ca * rm - sa * wd, y + sa * rm + ca * wd,
      x + ca * rOut, y + sa * rOut, x + ca * rm + sa * wd, y + sa * rm - ca * wd, c);
  }
  FX.hit_spark = function (P, x, y, t, t0, kw) {
    kw = kw || {};
    const dur = def(kw.dur, 0.2), dt = t - t0;
    if (dt < 0 || dt >= dur) return;
    const u = dt / dur, S = def(kw.size, 12), c = col(def(kw.colour, 'white')), acc = col(def(kw.accent, '#ffd83c'));
    const sd = def(kw.seed, 0) * 131 + tr(t0 * 97) + tr(x) * 7 + tr(y);
    const rot = H(sd, 7) * TAU;
    for (let i = 0; i < 8; i++) {
      _angs[i] = rot + TAU * i / 8 + (H(sd, i, 1) - 0.5) * 0.35;
      _lens[i] = (i % 2 === 0 ? 1.45 : 0.9) * (0.8 + 0.4 * H(sd, i, 2));
    }
    if (u < 0.22) {
      px.disc(P, x, y, S * 0.55, acc);
      px.disc(P, x, y, S * 0.42, c);
      for (let i = 0; i < 8; i++) spike(P, x, y, _angs[i], S * 0.3, S * _lens[i], i % 2 === 0 ? 3 : 2, c);
    } else if (u < 0.5) {
      const r = S * (0.5 + 0.35 * (u - 0.22) / 0.28);
      for (let i = 0; i < 8; i++) {
        spike(P, x, y, _angs[i], S * 0.45, S * _lens[i] * 1.15, i % 2 === 0 ? 2.2 : 1.4, acc);
        const ca = Math.cos(_angs[i]), sa = Math.sin(_angs[i]);
        px.line(P, x + ca * S * 0.5, y + sa * S * 0.5, x + ca * S * _lens[i] * 0.95, y + sa * S * _lens[i] * 0.95, c);
      }
      px.ellipse(P, x - r, y - r, x + r, y + r, null, c, S >= 10 ? 2 : 1);
      px.disc(P, x, y, Math.max(1, S * 0.14), c);
    } else {
      const v = (u - 0.5) / 0.5;
      for (let i = 0; i < 8; i++) {
        const ca = Math.cos(_angs[i]), sa = Math.sin(_angs[i]);
        const r0 = S * (0.8 + 0.6 * v) * _lens[i], r1 = r0 + S * 0.35 * (1 - v);
        px.line(P, x + ca * r0, y + sa * r0, x + ca * r1, y + sa * r1, i % 2 ? acc : c);
      }
      if (v < 0.5) {
        const r = S * 0.9;
        for (let j = 0; j < 16; j++) { const a = rot + TAU * j / 16; dotA(P, x + Math.cos(a) * r, y + Math.sin(a) * r, c, 0.7); }
      }
    }
  };

  // fx.shockwave：扩散像素环（squash < 1 = 地面环，> 1 = 竖椭圆盾），变细、抖动淡出；echo 内圈细环
  FX.shockwave = function (P, x, y, t, t0, kw) {
    kw = kw || {};
    const dur = def(kw.dur, 0.4), dt = t - t0;
    if (dt < 0 || dt >= dur) return;
    const u = dt / dur, r = Math.max(1, def(kw.r_max, 60) * ease(u, 'out3'));
    const wd = Math.max(1, def(kw.width, 2) * (1 - 0.6 * u)), fade = u < 0.55 ? 1 : 1 - (u - 0.55) / 0.45;
    const c = col(def(kw.colour, 'white')), sq = def(kw.squash, 1);
    px.ring(P, x, y, r, wd, c, fade, sq);
    if (def(kw.echo, true) && r > 6) px.ring(P, x, y, r * 0.72, 0.6, c, fade * 0.5, sq);
  };

  // =================================================================== 拳头 / 连打
  const FIST_GRID = `
....kkkkk..
..kkvvvvvk.
kkkvvvvvvvk
kyYkvkvkvvk
kyYkvvvvvvk
kyYkVkVkVvk
.kkkVVVVVk.
....kkkkk..`;
  const FIST_WORLD = FIST_GRID.replace(/v/g, 'y').replace(/V/g, 'Y').replace(/yYk/g, 'gGk');
  // 银色战车的刺剑残影（fist: 'thrust'，朝右的细剑尖；连打墙照样给残影和速度线）
  const THRUST_GRID = `
kkkkkkkkkkkk...
zwwwwwwwwwwwwkk
kZZZZZZZZZZZk..`;
  const fistCache = new Map();
  // 'starplat' = starplat 的 fist 动作第 0 帧（裁到不透明包围盒、锚点在中心）；缺图用 _FIST_GRID
  function fistImg(fist) {
    fist = fist || 'starplat';
    let v = fistCache.get(fist);
    if (v) return v;
    if (fist === 'thrust') { v = gridImg(THRUST_GRID); fistCache.set(fist, v); return v; }
    const [cid, lg] = splitName(fist, fist.indexOf('.') > 0 ? null : 'fist');
    const p = sprPix(cid, lg, 0, true);
    if (p) v = cropOpaque(p);
    if (!v) v = gridImg(/world/.test(fist) ? FIST_WORLD : FIST_GRID);
    v.ox = v.w / 2; v.oy = v.h / 2;
    if (p || !atlasOf(cid)) fistCache.set(fist, v);       // 图集在但图还没好：不缓存兜底
    return v;
  }
  FX._fist = fistImg;
  function rushColour(fist) {
    const D = G.D, cid = splitName(fist || 'starplat', 'fist')[0];
    const st = D && D.stands && D.stands[cid];
    if (st && st.ghost) return st.ghost;
    return /world/.test(String(fist)) ? '#fff2a0' : '#d8d0ff';
  }
  const _ritems = [];
  // fx.rush：ORA / MUDA 连打拳影墙。(x, y) = 替身胸口；[t0, t1] 内每秒 rate 个拳头，每个活 life 秒
  // 游戏加强（规划 §3.7 第 5 条）：kw.big（默认 0）比例的“近处”拳头（depth 大、后画）×2；kw.scale 整体倍数
  FX.rush = function (P, x, y, t, t0, t1, kw) {
    kw = kw || {};
    const life = def(kw.life, 0.3);
    if (t1 == null) t1 = Infinity;
    if (t < t0 || t > t1 + life) return;
    const dir = def(kw.direction, 1) < 0 ? -1 : 1, spread = def(kw.spread, 26), rate = def(kw.rate, 30), seed = def(kw.seed, 0);
    const reach = kw.reach != null ? kw.reach : spread * 0.75, fist = def(kw.fist, 'starplat'), sparks = def(kw.sparks, true);
    const big = def(kw.big, 0), sc0 = def(kw.scale, 1);
    const im = fistImg(fist), scol = col(def(kw.colour, rushColour(fist)));
    const iMin = Math.max(0, Math.floor((t - life - t0) * rate) - 1), iMax = Math.floor((Math.min(t, t1) - t0) * rate) + 1;
    let n = 0;
    for (let i = iMin; i <= iMax; i++) {
      const ts = t0 + (i + 0.6 * H(seed, i, 0)) / rate;
      if (ts > t || ts > t1) continue;
      const u = (t - ts) / life;
      if (u >= 1) continue;
      let it = _ritems[n];
      if (!it) it = _ritems[n] = { depth: 0, i: 0, u: 0, ox: 0, oy: 0 };
      it.depth = H(seed, i, 4); it.i = i; it.u = u;
      it.ox = spread * 0.55 * H(seed, i, 1);
      it.oy = spread * ((H(seed, i, 2) + H(seed, i, 3)) / 2 - 0.5) * 1.3;
      n++;
    }
    // 按深度排序（远的先画）：插入排序，n 一般 < 20
    for (let a = 1; a < n; a++) {
      const v = _ritems[a]; let b = a - 1;
      while (b >= 0 && (_ritems[b].depth > v.depth || (_ritems[b].depth === v.depth && _ritems[b].i > v.i))) { _ritems[b + 1] = _ritems[b]; b--; }
      _ritems[b + 1] = v;
    }
    const flip = dir < 0;
    for (let a = 0; a < n; a++) {
      const { depth, i, u, ox, oy } = _ritems[a];
      const sc = sc0 * (big > 0 && depth >= 1 - big ? 2 : 1);
      const fw = im.w * sc, fh = im.h * sc;
      const ext = ease(Math.min(1, u / 0.4), 'out'), back = Math.max(0, (u - 0.75) / 0.25), e = ext * (1 - 0.5 * back);
      const fx_ = x + dir * (ox + e * reach), fy = y + oy;
      if (u < 0.7) {                                        // 拳后速度线
        const L = 6 + 14 * (1 - u) + 6 * H(seed, i, 5), xb = fx_ - dir * fw * 0.4;
        for (let j = 0; j < 2; j++) {
          const yy = rnd(fy + (j === 0 ? -fh * 0.3 : fh * 0.25));
          for (let s = 0; s < tr(L); s++) dotA(P, xb - dir * s, yy, scol, (1 - s / L) * 0.9);
        }
      }
      if (ext > 0.25 && u < 0.75) {                         // 两层残影
        const gv = px.variant(im, 0, 0, im.w, im.h, { flip, scale: sc, sil: scol, ax: im.w / 2, ay: im.h / 2 });
        for (let q = 0; q < 2; q++) {
          const gk = q === 0 ? 0.55 : 0.3, ga = q === 0 ? 0.35 : 0.6;
          const ge = e - (1 - gk) * 0.5, gx = x + dir * (ox + Math.max(0, ge) * reach);
          px.stamp(P, gv, gx, fy, ga, 1);
        }
      }
      const o = { flip, scale: sc, ax: im.w / 2, ay: im.h / 2 };
      if (depth < 0.3) o.tint = { c: 'black', k: 0.3 };
      px.stamp(P, px.variant(im, 0, 0, im.w, im.h, o), fx_, fy, 1, 1);
      if (sparks && u > 0.38 && u < 0.62 && H(seed, i, 6) < 0.55) {
        const sx = fx_ + dir * (fw / 2 + 2), r = 2 + tr(H(seed, i, 7) * 2.5) * (sc > 1 ? 2 : 1);
        star(P, sx, fy, r, WHITE, false);
        px.dot(P, rnd(sx), rnd(fy), col('#ffd83c'));
      }
    }
  };

  // fx.afterimage（软件版，剧情用）：positions 旧 → 新 [[x, y] 或 [x, y, frame]]；真身由调用方最后画
  FX.afterimage = function (P, sprite_name, positions, kw) {
    kw = kw || {};
    const n = positions ? positions.length : 0;
    if (!n) return;
    const colour = kw.colour == null ? null : kw.colour, a0 = def(kw.alpha0, 0.3), a1 = def(kw.alpha1, 0.75);
    const tint = colour != null ? colour : 'white', am = colour != null ? def(kw.amt, 0.45) : 0.3;
    const flip = !!kw.flip, frame = kw.frame | 0;
    for (let k = 0; k < n; k++) {
      const pos = positions[k], f = pos.length > 2 ? pos[2] : frame;
      const a = a0 + (a1 - a0) * (k / Math.max(1, n - 1));
      const p = sprPix(sprite_name, kw.logical, f);
      let v;
      if (p) {
        const o = { flip, tint: { c: tint, k: am } };
        if (colour != null) o.outline = dark(tint, 0.55);
        v = sv(p, o);
      } else {
        const fig = figureImg();
        v = px.variant(fig, 0, 0, fig.w, fig.h, { flip, tint: { c: tint, k: am }, ax: fig.w / 2, ay: fig.h });
      }
      px.stamp(P, v, pos[0], pos[1], a, 1);
    }
  };

  // =================================================================== 粒子
  function colsOf(c) {
    if (Array.isArray(c) && c.length && typeof c[0] !== 'number') return pal(c);
    return pal([c]);
  }
  // fx.burst：通用解析粒子（angle 90 = 上）
  FX.burst = function (P, x, y, t, t0, kw) {
    kw = kw || {};
    const life = def(kw.life, 0.6), dt = t - t0;
    if (dt < 0 || dt > life) return;
    const n = def(kw.n, 20), speed = def(kw.speed, 60), cols = colsOf(def(kw.colours, ['white'])), gravity = def(kw.gravity, 120);
    const size = def(kw.size, 1), seed = def(kw.seed, 0), spread = def(kw.spread, 360), angle = def(kw.angle, 90);
    const drag = def(kw.drag, 0), fade = def(kw.fade, true);
    const s = drag > 0 ? (1 - Math.exp(-drag * dt)) / drag : dt;
    for (let i = 0; i < n; i++) {
      const lf = life * (0.55 + 0.45 * H(seed, i, 1));
      if (dt > lf) continue;
      const a = (angle + (H(seed, i, 2) - 0.5) * spread) * RAD, v = speed * (0.35 + 0.65 * H(seed, i, 3));
      const ppx = x + Math.cos(a) * v * s, ppy = y - Math.sin(a) * v * s + 0.5 * gravity * dt * dt;
      const c = cols[tr(H(seed, i, 4) * cols.length) % cols.length];
      const u = dt / lf;
      let sz = size;
      if (size > 1 && u > 0.6) sz = Math.max(1, size - 1);
      const al = (!fade || u < 0.6) ? 1 : 1 - (u - 0.6) / 0.4;
      if (sz <= 1) dotA(P, ppx, ppy, c, al);
      else {
        if (al < 1 && !(bay(tr(ppx), tr(ppy)) < al)) continue;
        px.rect(P, rnd(ppx - sz / 2), rnd(ppy - sz / 2), sz, sz, c);
      }
    }
  };

  // fx._puff：烟团（抖动外圈 → 底色混黑 22% → 主体 → 高光）
  function puff(P, x, y, r, c, al = 1, soft = true) {
    if (r < 0.8) { dotA(P, rnd(x), rnd(y), c, al); return; }
    if (soft) px.disc(P, x, y, r + 1, c, al * 0.45);
    px.disc(P, x, y, r, mix(c, BLACK, 0.22), al);
    px.disc(P, x - r * 0.12, y - r * 0.2, r * 0.82, c, al);
    if (r >= 2.5) px.disc(P, x - r * 0.32, y - r * 0.4, r * 0.4, light(c, 0.3), al);
  }
  FX._puff = puff;

  // fx.dust：落地 / 刹车 / 脚步的地面尘
  FX.dust = function (P, x, y, t, t0, kw) {
    kw = kw || {};
    const life = def(kw.life, 0.75), dt = t - t0;
    if (dt < 0 || dt > life) return;
    const n = def(kw.n, 10), seed = def(kw.seed, 0), c = col(def(kw.colour, '#d8c8a8')), speed = def(kw.speed, 55), size = def(kw.size, 1);
    const s = (1 - Math.exp(-4.5 * dt)) / 4.5;
    for (let i = 0; i < n; i++) {
      const lf = life * (0.6 + 0.4 * H(seed, i, 1));
      if (dt > lf) continue;
      const u = dt / lf, side = i % 2 === 0 ? -1 : 1, v = speed * (0.35 + 0.65 * H(seed, i, 2)) * size;
      const ppx = x + side * (v * s + 2 * H(seed, i, 3));
      const ppy = y - 1 - (3 + 9 * H(seed, i, 4)) * size * ease(u, 'out');
      const r = (1.5 + (2.5 + 3.5 * H(seed, i, 5)) * ease(u, 'out')) * size;
      puff(P, ppx, ppy, r, c, u < 0.4 ? 1 : 1 - (u - 0.4) / 0.6);
    }
    FX.burst(P, x, y - 1, t, t0, { n: Math.max(2, n >> 1), speed: 55 * size, life: life * 0.55, colours: [dark(c, 0.6)], gravity: 280, seed: seed + 77, spread: 130, angle: 90 });
  };

  const FIREBALL = ['#ffffff', '#fff6c0', '#ffe050', '#ffa820', '#f06418', '#c8202a', '#80182a', '#5a3040', '#4a4050'];

  Object.assign(P, {
    sv, figureImg, sprOrFig, auraDraw, puff, FIREBALL,
  });
})();
