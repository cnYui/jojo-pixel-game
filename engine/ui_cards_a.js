// UI 层的“特效”：名牌 / 替身卡 / 地点卡 / 篇章卡 / 大标题 / 拟声字 / ゴゴゴ / 换队长卡 / VS 卡 / 必杀切入 / 面板 / 坠毁章 /
// 眼部条带 / 念写照片 / 回忆小窗 / To Be Continued（技术约定 §4.10.2；动画照 源码\engine\text.py，VS 照 s10 slam，切入照 s18 portrait_cut）
// ui_cards.js 按顺序拆成 4 份，这是第 1 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).engine_ui_cards || (window.JOJO_PARTS.engine_ui_cards = { links: [] });

  const G = window.G;
  const task = G.runPromise || (f => new Promise(f));
  const UW = 640, UH = 360, WW = 320, WH = 180;

  // ---------------------------------------------------------------- 小工具
  function ez(u, k = 'io') {
    u = u < 0 ? 0 : u > 1 ? 1 : u;
    switch (k) {
      case 'linear': return u;
      case 'in': return u * u;
      case 'out': return 1 - (1 - u) * (1 - u);
      case 'in3': return u * u * u;
      case 'out3': return 1 - (1 - u) * (1 - u) * (1 - u);
      case 'back': { const s = 1.70158, v = u - 1; return v * v * ((s + 1) * v + s) + 1; }
      default: return u * u * (3 - 2 * u);
    }
  }
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const lerp = (a, b, u) => a + (b - a) * u;
  const prog = (t, t0, t1) => (t1 <= t0 ? (t >= t1 ? 1 : 0) : clamp01((t - t0) / (t1 - t0)));
  const snd = (name, o) => (name && G.audio && G.audio.sfx ? G.audio.sfx(name, o) : null);
  const UI = () => (G.D && G.D.ui) || {};
  const f16 = () => { if (!G.f16 && G.initFonts) G.initFonts(); return G.f16; };
  const f12 = () => { if (!G.f12 && G.initFonts) G.initFonts(); return G.f12; };
  function hash(...xs) {
    if (G.hash01) return G.hash01(...xs);
    let h = 2166136261;
    for (const x of xs) {
      const v = Number.isInteger(x) ? x : Math.round(x * 997);
      h = Math.imul((h ^ v) >>> 0, 16777619) >>> 0; h = (h ^ (h >>> 13)) >>> 0;
      h = Math.imul(h, 0x5BD1E995) >>> 0; h = (h ^ (h >>> 15)) >>> 0;
    }
    return h / 4294967296;
  }
  const wob = (t, amp, freq, ph = 0) => amp * Math.sin(2 * Math.PI * (freq * t + ph));
  function mix(a, b, k) {
    if (G.mixHex) return G.mixHex(a, b, k);
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    const c = [16, 8, 0].map((s) => Math.round(((pa >> s) & 255) * (1 - k) + ((pb >> s) & 255) * k));
    return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
  }
  function imgOf(meta) {
    if (!meta) return null;
    const im = G.image(meta.image);
    return G.ready(im) ? im : null;
  }
  // 最近邻贴图：o = { alpha, scale, sx, sy（非等比）, rot（度）, anchor: 'c' | 'tl' }
  function blit(g, im, x, y, o = {}) {
    if (!im) return;
    const w = im.naturalWidth || im.width, h = im.naturalHeight || im.height;
    const sx = (o.scale != null ? o.scale : 1) * (o.sx != null ? o.sx : 1);
    const sy = (o.scale != null ? o.scale : 1) * (o.sy != null ? o.sy : 1);
    if (sx <= 0.01 || sy <= 0.01) return;
    g.save();
    g.imageSmoothingEnabled = false;
    if (o.alpha != null) g.globalAlpha *= clamp01(o.alpha);
    const dw = Math.max(1, Math.round(w * sx)), dh = Math.max(1, Math.round(h * sy));
    if (o.rot) {
      g.translate(Math.round(x), Math.round(y));
      g.rotate(o.rot * Math.PI / 180);
      g.drawImage(im, o.anchor === 'tl' ? 0 : -Math.round(dw / 2), o.anchor === 'tl' ? 0 : -Math.round(dh / 2), dw, dh);
    } else if (o.anchor === 'tl') g.drawImage(im, Math.round(x), Math.round(y), dw, dh);
    else g.drawImage(im, Math.round(x - dw / 2), Math.round(y - dh / 2), dw, dh);
    g.restore();
  }
  // 头像（三种表情写法、场景头像名都认）：→ { imgs, w, h } | null
  function headOf(cid, expr) {
    const D = G.D || {};
    if (!G.head) return null;
    if (cid && !(D.chars && D.chars[cid])) {      // 直接给了场景头像名（'s04_kak_evil'）
      for (const k in (D.chars || {})) {
        const c = D.chars[k];
        if (c.headAlias && c.headAlias[cid]) { expr = cid; cid = k; break; }
      }
    }
    if (!cid || !(D.chars && D.chars[cid])) return null;
    const ch = D.chars[cid];
    if (expr && !(ch.heads && (ch.heads[expr] || (ch.headAlias && ch.headAlias[expr])))) expr = null;
    const h = G.head(cid, expr || 'normal');
    if (!h) return null;
    const imgs = (Array.isArray(h) ? h : [h]).filter(Boolean);
    if (!imgs.length) return null;
    const sz = G.headSize ? G.headSize(cid, expr || 'normal') : null;
    return { imgs, w: sz ? sz[0] : imgs[0].naturalWidth || 32, h: sz ? sz[1] : imgs[0].naturalHeight || 32 };
  }
  function hasHead(cid, expr) {
    const c = G.D && G.D.chars && G.D.chars[cid];
    return !!(c && c.heads && (c.heads[expr] || (c.headAlias && c.headAlias[expr] && c.heads[c.headAlias[expr]])));
  }
  function portraitOf(cid, pose) {
    const image = G.qPortrait?.(cid, pose);
    return G.ready(image) ? { imgs: [image], w: image.naturalWidth, h: image.naturalHeight, density: image.naturalHeight / 32 } : null;
  }
  // 白色剪影（描边用）缓存
  const silCache = new Map();
  function silhouette(im, color) {
    const key = im.src.length + ':' + im.src.slice(-24) + color;
    let c = silCache.get(key);
    if (c) return c;
    c = G.mkCanvas(im.naturalWidth, im.naturalHeight, true);
    c.g.drawImage(im, 0, 0);
    c.g.globalCompositeOperation = 'source-in';
    c.g.fillStyle = color; c.g.fillRect(0, 0, c.width, c.height);
    silCache.set(key, c);
    if (silCache.size > 64) silCache.delete(silCache.keys().next().value);
    return c;
  }
  // 头像贴图（帧 f、缩放 s、可带 1 个“世界像素”的描边）
  function drawHead(g, hd, f, x, y, s, o = {}) {
    if (!hd) return;
    const im = hd.imgs[Math.min(f, hd.imgs.length - 1)] || hd.imgs[0];
    if (!G.ready(im)) return;
    g.save();
    g.imageSmoothingEnabled = false;
    if (o.alpha != null) g.globalAlpha *= o.alpha;
    const w = hd.w * s, h = hd.h * s;
    if (o.flip) { g.translate(Math.round(x) + w, Math.round(y)); g.scale(-1, 1); x = 0; y = 0; }
    if (o.outline) {
      const sil = silhouette(im, o.outline), d = o.ow || Math.max(1, Math.round(s / 3));
      for (const [dx, dy] of [[-d, 0], [d, 0], [0, -d], [0, d]]) g.drawImage(sil, 0, 0, hd.w, hd.h, Math.round(x) + dx, Math.round(y) + dy, w, h);
    }
    g.drawImage(im, 0, 0, hd.w, hd.h, Math.round(x), Math.round(y), w, h);
    g.restore();
  }
  // 世界 → UI（G.cam.w2u 返回数组或对象都认）
  function w2u(x, y, z = 0) {
    if (G.cam && G.cam.w2u) {
      const r = G.cam.w2u(x, y, z);
      if (Array.isArray(r)) return { x: r[0], y: r[1] };
      if (r) return { x: r.x, y: r.y };
    }
    const cx = (G.cam && G.cam.x) || 0, cy = (G.cam && G.cam.y) || 0;
    return { x: (x - cx) * 2, y: (y - z - cy) * 2 };
  }
  const isActor = (a) => a && (typeof a.headY === 'function' || (a.cid !== undefined && a.team !== undefined));
  function actorHead(a) {
    const hy = typeof a.headY === 'function' ? a.headY() : a.y - (a.z || 0) - (a.top || 40) * (a.scale || 1);
    return w2u(a.x, hy, 0);
  }
  function fx(name, ...args) {
    const f = G.FX && G.FX[name];
    if (typeof f !== 'function') return false;
    f(...args);
    return true;
  }
  function withPx(g, fn) {
    if (!G.px || G.px.cur) return false;
    const P = G.px.begin(g);
    try { fn(P); } finally { G.px.end(); }
    return true;
  }
  let offA = null, offB = null;
  const offCanvas = () => (offA || (offA = G.mkCanvas(WW, WH, true)));
  const offCanvas2 = () => (offB || (offB = G.mkCanvas(WW, WH, true)));
  function resetCtx(g) {
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.imageSmoothingEnabled = false;
  }
  // 斜切（fx.slash_wipe 的几何）：第 y 行的切口 x
  function slashEdge(y, amount, angle = 22) {
    const ta = Math.tan(angle * Math.PI / 180);
    const span = WW + WH * Math.abs(ta) + 8;
    const pos = -WH * Math.abs(ta) - 4 + span * amount;
    return pos - (WH - y) * ta;
  }
  // 插入画面里要把“下面的世界”也画出来（斜切进 / 出时）：临时摘掉 insert 调 world.draw
  function drawWorldUnder(wg) {
    const W = G.world;
    wg.fillStyle = '#000'; wg.fillRect(0, 0, WW, WH);
    if (!W || typeof W.draw !== 'function' || !W.stage) return;
    const ins = W.insert;
    W.insert = null;
    try { W.draw(wg); } finally { W.insert = ins; resetCtx(wg); }
  }
  function setInsert(obj) {
    const W = G.world;
    if (!W) return null;
    obj.prev = W.insert || null;
    obj.t0 = G.clk.ui; obj.clock = 'ui'; obj.uifx = true;
    W.insert = obj;
    return obj;
  }
  function clearInsert(obj) {
    const W = G.world;
    if (W && obj && W.insert === obj) W.insert = obj.prev && obj.prev !== obj ? obj.prev : null;
    if (G.fx && G.fx.killTag) G.fx.killTag('insert');
  }
  function standOf(cid) {
    const D = G.D || {};
    return (D.heroes && D.heroes[cid] && D.heroes[cid].stand) || null;
  }
  function standMeta(id) { return (G.D && G.D.stands && G.D.stands[id]) || null; }
  function atlasOf(cid) {
    if (!cid || !G.atlas) return null;
    if (!(G.D && G.D.chars && G.D.chars[cid])) return null;
    return G.atlas(cid);
  }
  function atlasHas(A, name) { return !!(A && (A.has ? A.has(name) : false)); }
  function atlasFrame(A, name, t) {
    if (!A) return 0;
    if (A.frameAt) return A.frameAt(name, t);
    return 0;
  }
  // 抖动的 4 角小星（UI 像素 ×2）
  function star(g, x, y, s, col) {
    x = Math.round(x); y = Math.round(y);
    g.fillStyle = col;
    g.fillRect(x - s * 2, y, s * 4 + 2, 2); g.fillRect(x, y - s * 2, 2, s * 4 + 2);
    g.fillStyle = '#fff'; g.fillRect(x, y, 2, 2);
  }

  Object.assign(P, {
    G, task, UW, UH, WW, WH, ez, clamp01, lerp, prog, snd, UI, f16, f12, hash, wob, mix, imgOf, blit,
    headOf, hasHead, portraitOf, drawHead, w2u, isActor, actorHead, fx, withPx, offCanvas,
    offCanvas2, resetCtx, slashEdge, drawWorldUnder, setInsert, clearInsert, standOf, standMeta,
    atlasOf, atlasHas, atlasFrame,
  });
})();
