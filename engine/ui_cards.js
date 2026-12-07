// UI 层的“特效”：名牌 / 替身卡 / 地点卡 / 篇章卡 / 大标题 / 拟声字 / ゴゴゴ / 换队长卡 / VS 卡 / 必杀切入 / 面板 / 坠毁章 /
// 眼部条带 / 念写照片 / 回忆小窗 / To Be Continued（技术约定 §4.10.2；动画照 源码\engine\text.py，VS 照 s10 slam，切入照 s18 portrait_cut）
'use strict';
(function () {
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

  // ================================================================ G.uifx
  const uifx = (G.uifx = {
    cards: [],       // 名牌 / 替身卡 / 地点卡 / 换队长卡
    titles: [],      // 大字
    words: [],       // 拟声字
    menaces: [],     // ゴゴゴ
    panels: [],      // 面板 / 回忆小窗
    misc: [],        // 照片 / 坠毁章 / TBC
    chapter: null,   // 篇章卡（阻塞）
    vsCur: null, cut: null, ecut: null, eye: null,
    tagKey: null, tagT: 0,

    blocking() { return !!this.chapter; },
    clear() {
      if (G.jpFx) G.jpFx.currentSkill = null;
      if (this.vsCur) clearInsert(this.vsCur.ins);
      if (this.cut) clearInsert(this.cut.ins);
      if (this.eye) clearInsert(this.eye.ins);
      this.cards = []; this.titles = []; this.words = []; this.menaces = []; this.panels = []; this.misc = [];
      this.chapter = null; this.vsCur = null; this.cut = null; this.ecut = null; this.eye = null;
      this.tagKey = null; this.tagT = 0;
    },

    // ------------------------------------------------------------ 名牌 / 替身卡 / 地点卡
    nameCard(cid, o = {}) {
      const m = (UI().namecards || {})[cid];
      if (!m) { if (G.dbg && G.dbg.missingImg) G.dbg.missingImg.add('ui/namecard/' + cid); return; }
      this.cards = this.cards.filter((c) => !(c.kind === 'name'));
      this.cards.push({ kind: 'name', m, t: 0, dur: o.dur || 2.6, x: o.x != null ? o.x : (m.x != null ? m.x : 24), y: o.y != null ? o.y : (m.y != null ? m.y : 264) });
    },
    standCard(id, o = {}) {
      const m = (UI().standcards || {})[id];
      if (!m) { if (G.dbg && G.dbg.missingImg) G.dbg.missingImg.add('ui/standcard/' + id); return; }
      const side = o.side || m.side || 'right';
      this.cards = this.cards.filter((c) => !(c.kind === 'stand' && c.side === side));
      const x = o.x != null ? o.x : (side === 'right' ? UW - m.w - 16 : 16);
      this.cards.push({ kind: 'stand', m, side, t: 0, dur: o.dur || 2.6, x, y: o.y != null ? o.y : (m.y != null ? m.y : 40) });
      if (o.sfx) snd(o.sfx);
    },
    location(key, o = {}) {
      const m = (UI().locations || {})[key];
      if (!m) { if (G.dbg && G.dbg.missingImg) G.dbg.missingImg.add('ui/location/' + key); return; }
      this.cards = this.cards.filter((c) => c.kind !== 'loc');
      // 队伍 ≥ 2 人时左上角有探索头像条（y 6–40）和换队长小卡（y 44–88）：默认位置挪到它们下面（y 92），不再压在头像上
      const y0 = m.y != null ? m.y : 24, crowd = !!(G.party && G.party.members && G.party.members.length >= 2);
      this.cards.push({ kind: 'loc', m, t: 0, dur: o.dur || 3.0, x: o.x != null ? o.x : (m.x != null ? m.x : 24), y: o.y != null ? o.y : (crowd ? Math.max(y0, 92) : y0) });
    },
    leaderCard(actor) {
      if (!actor) return;
      this.cards = this.cards.filter((c) => c.kind !== 'leader');
      this.cards.push({ kind: 'leader', a: actor, t: 0, dur: 0.6 });
    },

    // ------------------------------------------------------------ 篇章卡（阻塞，期间暂停键无效：G.ui.blocking() 为真）
    chapterCard(key, o = {}) {
      return task((res) => {
        const m = (UI().chapters || {})[key];
        if (!m && G.dbg && G.dbg.missingImg) G.dbg.missingImg.add('ui/chapter/' + key);
        this.chapter = { key, m, t: 0, dur: o.dur || 2.8, res };
        if (G.audio && G.audio.cue) G.audio.cue('sting_reveal'); else snd('sting_reveal');
      });
    },

    // ------------------------------------------------------------ 大字（中心对齐，back 弹出）
    title(key, o = {}) {
      // 压路机走独立演出，沿用名条且不增加任何等待或锁定。
      if (key === 'roadroller') G.jpFx?.showSkill({title:key}, {cid:'dio'});
      return task((res) => {
        const m = (UI().titles || {})[key];
        if (!m && G.dbg && G.dbg.missingImg) G.dbg.missingImg.add('ui/title/' + key);
        const pop = o.pop != null ? o.pop : 0.25, dur = o.dur != null ? o.dur : 1.6;
        this.titles.push({ key, m, t: 0, pop, dur, total: pop + dur + 0.2, x: o.x != null ? o.x : 320, y: o.y != null ? o.y : 180, res, text: o.text || key });
        if (o.sfx) snd(o.sfx);
      });
    },

    // ------------------------------------------------------------ 拟声字：at = Actor（头顶）/ {wx, wy, wz}（世界）/ {x, y}（UI）
    sfx(word, at, o = {}) {
      word = G.jpFx?.text(word) || word;
      const m = (UI().sfx || {})[word];
      if (!m && G.dbg && G.dbg.missingImg) G.dbg.missingImg.add('ui/sfx/' + word);
      const w = { word, m, t: 0, dur: o.dur != null ? o.dur : 0.7, pop: o.pop != null ? o.pop : 0.12,
        jitter: o.jitter != null ? o.jitter : 1.5, drift: o.drift || [0, 0], rot: o.rot || 0,
        scale: o.scale != null ? o.scale : (o.size ? o.size / ((m && m.size) || 40) : 1),
        dx: o.dx || 0, dy: o.dy || 0, seed: (this.words.length * 7 + Math.floor(G.clk.ui * 13)) % 997 };
      if (isActor(at)) {
        if (o.follow) w.actor = at;
        else {
          const hy = typeof at.headY === 'function' ? at.headY() : at.y - (at.z || 0) - (at.top || 40);
          w.wx = at.x; w.wy = hy; w.wz = 0;
        }
        w.dy -= 14;
      } else if (at && at.wx != null) { w.wx = at.wx; w.wy = at.wy; w.wz = at.wz || 0; }
      else if (at && at.x != null) { w.ux = at.x; w.uy = at.y; }
      else { w.ux = 320; w.uy = 150; }
      if (Array.isArray(w.drift) === false) w.drift = [w.drift.x || 0, w.drift.y || 0];
      this.words.push(w);
      G.jpFx?.placed(w, at, o, this.words);
      if (this.words.length > 48) this.words.shift();
      return w;
    },

    // ------------------------------------------------------------ ゴゴゴ（text.menacing 的公式）
    menacing(o = {}) {
      const h = Object.assign({ x: 520, y: 180, char: 'ゴ', n: 4, spread: 90, seed: 0, dur: Infinity }, o, { t: 0, stopT: null });
      h.stop = () => { if (h.stopT == null) h.stopT = h.t; };
      this.menaces.push(h);
      return h;
    },

    // ------------------------------------------------------------ VS 卡（规划 §4.1 = s10 slam）
    async vs(o = {}) {
      const key = o.key;
      if (o.attempt > 0 || o.skip) { this.vsTag(key); return Promise.resolve(); }
      const enemyId = typeof o.enemy === 'string' ? o.enemy : o.enemy?.cid;
      const enemyPortraitId = o.enemy?.portrait || enemyId;
      await Promise.all([G.loadQPortrait?.(o.hero), G.loadQPortrait?.(enemyPortraitId)]);
      return task((res) => {
        const meta = (UI().vs || {})[key] || {};
        const colours = o.colours || meta.colours || ['#5a6a80', '#2a3040'];
        let en = o.enemy;
        if (typeof en === 'string') en = { cid: en };
        en = Object.assign({ anim: 'idle', scale: 3, n: 1 }, en || {});
        const v = { key, meta, colours, hero: o.hero, enemy: en, t: 0, pre: 0.26, res, phase: 'pre', seed: (hash(key ? key.length : 0, 3) * 97) | 0 };
        v.hd = portraitOf(o.hero, 'versus') || headOf(o.hero, hasHead(o.hero, 'angry') ? 'angry' : 'normal');
        v.enemyHd = portraitOf(enemyPortraitId, 'versus');
        let hit = 0.26;
        if (G.audio && G.audio.cue) { const c = G.audio.cue('sting_reveal', { vol: 0.5 }); if (c && c.hitIn != null) hit = c.hitIn; }
        else snd('sting_reveal', { vol: 0.5 });
        v.pre = Math.min(0.4, Math.max(0.05, hit));
        this.vsCur = v;
      });
    },
    vsTag(key) {
      if (!key) { this.tagKey = null; return; }
      this.tagKey = key; this.tagT = 0;
    },

    // ------------------------------------------------------------ 必杀切入（玩家 0.92 s / 敌人 W6 0.6 s）
    async cutin(o = {}) {
      if (o.enemy) return this.enemyCutin(o);
      if(!o.skillText && G.jpFx) o={...o,skillText:G.jpFx.skill(o, G.world.player)};
      const portraitId = typeof o.portrait === 'string' ? o.portrait : o.cid;
      const stand = o.stand || standOf(o.cid);
      if (o.portrait !== false) await G.loadQPortrait?.(portraitId);
      return task((res) => {
        const cid = o.cid;
        const sm = standMeta(stand) || {};
        const hero = (G.D && G.D.heroes && G.D.heroes[cid]) || {};
        const cols = o.colours || hero.burst || [mix(sm.aura || '#8060ff', '#000000', 0.6), mix(sm.aura || '#8060ff', '#000000', 0.25)];
        const c = { o, cid, stand, sm, cols, t: 0, dur: o.dur || 0.92, res, bg: o.bg || 'radial', title: o.title, seed: (cid || '').length + 5 };
        c.hd = o.portrait === false ? null : portraitOf(portraitId, 'cutin') || headOf(portraitId, o.expr || (hasHead(cid, 'angry') ? 'angry' : 'normal'));
        c.A = atlasOf(stand);
        c.edge = sm.card || '#ffffff';
        c.ins = setInsert({ draw: (wg) => this.drawCutinWorld(wg, c) });
        if (G.audio && G.audio.cue) G.audio.cue('super_start'); else snd('super_start');
        if (G.audio && G.audio.duck) G.audio.duck(0.4);
        if (this.cut) this.finishCut(this.cut);
        this.cut = c;
      });
    },
    async enemyCutin(o) {
      // 敌方 W6 同样取招式表，避免只有旧标题图而漏掉统一日文名条。
      if (!o.skillText && G.jpFx) o = {...o, skillText:G.jpFx.skill(o, {cid:o.cid || o.portrait})};
      const portraitId = o.portrait || o.cid;
      // 本体和替身正面图各自按需加载，不能因本体包已到而继续显示替身旧头像。
      await Promise.all([G.loadQPortrait?.(portraitId), G.loadQPortrait?.(o.stand)]);
      return task((res) => {
        const sm = standMeta(o.stand) || {};
        const base = sm.card || '#e04060';
        const cols = o.colours || [mix(base, '#000000', 0.35), mix(base, '#000000', 0.75)];
        const e = { o, cols, t: 0, dur: o.dur || 0.6, res, title: o.title, seed: 11 };
        e.hd = portraitOf(portraitId, 'cutin') || headOf(portraitId, o.expr);
        e.standHd = headOf(o.stand, 'normal');
        snd('sting_shock', { vol: 0.8 });
        if (G.shake) G.shake(3, 0.3);
        if (this.ecut) { const r = this.ecut.res; this.ecut = null; r(); }
        this.ecut = e;
      });
    },

    // ------------------------------------------------------------ 面板（纸巾特写等）
    panel(id, o = {}) {
      const m = (UI().panels || {})[id];
      if (!m && G.dbg && G.dbg.missingImg) G.dbg.missingImg.add('ui/panel/' + id);
      const p = { kind: 'panel', id, m, t: 0, dur: o.dur != null ? o.dur : Infinity, pop: o.pop != null ? o.pop : 0.2, x: o.x, y: o.y, closeT: null, fade: 0.2 };
      p.close = (fade = 0.2) => { if (p.closeT == null) { p.closeT = p.t; p.fade = Math.max(0.01, fade); } };
      this.panels.push(p);
      return p;
    },
    // 回忆小窗（s07 _memory_panel）：红色渐变 + 染黑剪影 + 雨丝 + 闪红眼
    memoryPanel(o = {}) {
      // dur：面板队列按 p.t < p.dur + 0.2 过滤，不写 dur（undefined）时第一帧就被丢掉，回忆小窗从来没显示过；直到 close() 才收
      const p = { kind: 'memory', cid: o.cid || 'jgeil', t: 0, dur: o.dur != null ? o.dur : Infinity, x: o.x != null ? o.x : 16, y: o.y != null ? o.y : 20, closeT: null, fade: 0.2, eyes: o.eyes || null };
      p.close = (fade = 0.2) => { if (p.closeT == null) { p.closeT = p.t; p.fade = Math.max(0.01, fade); } };
      p.base = this.buildMemory(p);
      this.panels.push(p);
      return p;
    },

    // ------------------------------------------------------------ 坠毁章（规划 §2.3）
    crashRecord(from, to, o = {}) {
      return task((res) => {
        this.misc.push({ kind: 'crash', from, to, t: 0, hold: o.hold != null ? o.hold : 2, res, dinged: false });
      });
    },
    // ------------------------------------------------------------ 眼部条带（s18 shot_D）
    eyeStrip(cid, o = {}) {
      return task((res) => {
        const e = { cid, t: 0, dur: o.dur != null ? o.dur : 0.4, word: o.word || null, res, worded: false };
        e.hd = headOf(cid, hasHead(cid, 'angry') ? 'angry' : 'normal');
        e.ins = setInsert({ draw: (wg) => this.drawEyeWorld(wg, e) });
        snd('glint', { vol: 0.7 });
        if (G.shake) G.shake(2, 0.15);
        if (this.eye) { clearInsert(this.eye.ins); this.eye.res(); }
        this.eye = e;
      });
    },
    // ------------------------------------------------------------ 念写照片（规划 §3.1 乔瑟夫）
    photo(o = {}) {
      return task((res) => {
        this.misc = this.misc.filter((m) => m.kind !== 'photo');
        this.misc.push({ kind: 'photo', o, t: 0, hold: o.hold != null ? o.hold : 1.2, res, frames: o.frames || [0, 1, 2] });
        snd('camera_shutter', { vol: 0.8 });
      });
    },
    // ------------------------------------------------------------ To Be Continued（褐色 + 徽章，终音 hit 时正好定格）
    tbc(o = {}) {
      return task((res) => {
        let hit = 1.607;
        if (G.audio && G.audio.cue) { const c = G.audio.cue('tbc'); if (c && c.hitIn != null) hit = c.hitIn; }
        else snd('tbc');
        this.misc = this.misc.filter((m) => m.kind !== 'tbc');
        this.misc.push({ kind: 'tbc', t: 0, hit: Math.max(0.6, hit), hold: o.hold != null ? o.hold : 2.0, res, resolved: false, sepia: -1 });
      });
    },
    tbcOff() { this.misc = this.misc.filter((m) => m.kind !== 'tbc'); },

    // ================================================================ 每帧（ui 时钟）
    update(dt) {
      for (const c of this.cards) c.t += dt;
      this.cards = this.cards.filter((c) => c.t < c.dur);
      if (this.tagKey) this.tagT += dt;
      for (const tt of this.titles) tt.t += dt;
      for (const tt of this.titles) if (tt.t >= tt.total && tt.res) { const r = tt.res; tt.res = null; r(); }
      this.titles = this.titles.filter((tt) => tt.t < tt.total);
      for (const w of this.words) w.t += dt;
      this.words = this.words.filter((w) => w.t < w.dur);
      for (const h of this.menaces) h.t += dt;
      this.menaces = this.menaces.filter((h) => (h.stopT == null || h.t - h.stopT < 0.2) && h.t < h.dur + 0.2);
      for (const p of this.panels) p.t += dt;
      this.panels = this.panels.filter((p) => (p.closeT == null || p.t - p.closeT < p.fade) && p.t < p.dur + 0.2);
      if (this.chapter) {
        const c = this.chapter;
        c.t += dt;
        if (c.t >= c.dur) { this.chapter = null; c.res(); }
      }
      this.updateVs(dt);
      if (this.cut) { this.cut.t += dt; if (this.cut.t >= this.cut.dur) this.finishCut(this.cut); }
      if (this.ecut) { const e = this.ecut; e.t += dt; if (e.t >= e.dur) { this.ecut = null; e.res(); } }
      if (this.eye) {
        const e = this.eye;
        e.t += dt;
        if (e.word && !e.worded && e.t >= 0.05) { e.worded = true; this.sfx(e.word, { x: 520, y: 176 }, { rot: -6, dur: Math.max(0.3, e.dur) }); }
        if (e.t >= e.dur) { this.eye = null; clearInsert(e.ins); e.res(); }
      }
      for (const m of this.misc) this.updateMisc(m, dt);
      this.misc = this.misc.filter((m) => !m.dead);
    },
    finishCut(c) {
      clearInsert(c.ins);
      if (this.cut === c) this.cut = null;
      c.res();
    },
    updateVs(dt) {
      const v = this.vsCur;
      if (!v) return;
      v.t += dt;
      const u = v.t - v.pre;            // 冲击开始后的秒数
      if (v.phase === 'pre') {
        if (!v.whoosh && v.t >= v.pre - 0.12) { v.whoosh = true; snd('whoosh', { vol: 0.45 }); }
        if (u >= 0) {
          v.phase = 'slam';
          v.ins = setInsert({ draw: (wg) => this.drawVsWorld(wg, v) });
          snd('punch', { vol: 0.75, seed: 0 });
          if (G.flash) G.flash(0.06, 0.5);
          if (G.shake) G.shake(4, 0.25);
        }
      } else if (v.phase === 'slam' && u >= 0.93) {
        v.phase = 'exit';
        clearInsert(v.ins);
        this.vsTag(v.key);
        const r = v.res; v.res = null; r();
      } else if (v.phase === 'exit' && u >= 0.93 + 0.12) {
        this.vsCur = null;
      }
    },
    updateMisc(m, dt) {
      m.t += dt;
      if (m.kind === 'crash') {
        if (!m.dinged && m.t >= 0.35) { m.dinged = true; snd('ding', { vol: 0.8 }); snd('pop', { vol: 0.6 }); }
        if (m.t >= 0.47 + m.hold + 0.2) { m.dead = true; m.res(); }
      } else if (m.kind === 'photo') {
        if (!m.devSnd && m.t >= 1.05) { m.devSnd = true; snd('sparkle', { vol: 0.5 }); }
        if (m.t >= 0.25 + 0.8 + m.hold + 0.2) { m.dead = true; m.res(); }
      } else if (m.kind === 'tbc') {
        const s0 = m.hit - 0.6;
        const a = clamp01((m.t - s0) / 0.2);
        if (G.post && G.post.filter && a > 0 && a !== m.sepia) { m.sepia = a; G.post.filter('sepia', a); }
        if (!m.frozen && m.t >= m.hit) { m.frozen = true; if (G.shake) G.shake(1.5, 0.12); }
        if (!m.resolved && m.t >= m.hit + m.hold) { m.resolved = true; m.res(); }
      }
    },

    // ================================================================ 画（G.ui.draw 里，HUD 之上、提示 / 对话之下）
    draw(g) {
      g.imageSmoothingEnabled = false;
      this.drawTag(g);
      for (const c of this.cards) this.drawCardItem(g, c);
      for (const h of this.menaces) this.drawMenace(g, h);
      for (const w of this.words) this.drawWord(g, w);
      for (const p of this.panels) (p.kind === 'memory' ? this.drawMemory(g, p) : this.drawPanel(g, p));
      for (const m of this.misc) this.drawMisc(g, m);
      for (const tt of this.titles) this.drawTitle(g, tt);
      if (this.ecut) this.drawEnemyCut(g, this.ecut);
      if (this.vsCur) this.drawVsUI(g, this.vsCur);
      if (this.cut) this.drawCutUI(g, this.cut);
      G.jpFx?.drawCurrentSkill(g);
    },
    drawCard(g) {
      const c = this.chapter;
      if (!c) return;
      const a = clamp01(Math.min(c.t / 0.35, (c.dur - c.t) / 0.35));
      g.save();
      g.globalAlpha = a;
      const im = imgOf(c.m);
      if (im) g.drawImage(im, 0, 0, UW, UH);
      else {      // 缺图兜底：黑底 + 宋体字
        g.fillStyle = '#140820'; g.fillRect(0, 0, UW, UH);
        const ch = (G.D && G.D.chapters) || null;
        f16().draw(g, c.key, UW / 2, UH / 2 - 8, '#ffe040', { align: 'center', outline: '#000' });
        void ch;
      }
      g.restore();
    },

    drawTag(g) {
      if (!this.tagKey) return;
      const v = (UI().vs || {})[this.tagKey];
      const im = v && imgOf(v.tag);
      if (!im) return;
      const k = ez(clamp01(this.tagT / 0.16), 'out3');
      g.drawImage(im, Math.round(lerp(-v.tag.w - 4, 8, k)), 8);
    },
    // ================================================================ 眼部条带：世界层（插入画面）
    drawEyeWorld(wg, e) {
      const t = e.t;
      resetCtx(wg);
      wg.fillStyle = '#000'; wg.fillRect(0, 0, WW, WH);
      const b0 = 54, b1 = 120;
      withPx(wg, (P) => {
        const cols = [[42, 32, 64], [74, 58, 106], [42, 32, 64]];
        for (let y = b0; y < b1; y++) {
          const u = (y - b0) / (b1 - b0), k = u < 0.5 ? u * 2 : (1 - u) * 2;
          const c = [0, 1, 2].map((i) => Math.round(cols[0][i] + (cols[1][i] - cols[0][i]) * Math.round(k * 5) / 5));
          if (G.px.rect) G.px.rect(P, 0, y, WW, 1, c);
        }
        fx('speedlines', P, t, { cx: 160, cy: 86, style: 'horizontal', n: 26, inner: 0, colour: '#8a7ab0', band: [b0, b1], alpha: 0.8 });
      });
      if (e.hd) drawHead(wg, e.hd, e.hd.imgs.length > 1 ? 1 : 0, 160 - e.hd.w * 3, 87 - Math.round(e.hd.h * 13 / 32) * 6, 6);
      wg.fillStyle = '#000'; wg.fillRect(0, 0, WW, b0); wg.fillRect(0, b1 + 1, WW, WH - b1 - 1);
      wg.fillStyle = '#fff'; wg.fillRect(0, b0 - 1, WW, 1); wg.fillRect(0, b1, WW, 1);
      withPx(wg, (P) => {
        fx('glint', P, 172, 87, t, 0.05, { size: 9, dur: 0.45, accent: '#5cf0d0' });
        fx('glint', P, 212, 87, t, 0.09, { size: 7, dur: 0.4, accent: '#5cf0d0' });
      });
    },
  });
  Object.assign(uifx, G.jpFx.cardDrawers({UW,UH,WW,WH,ez,clamp01,lerp,prog,snd,UI,f16,f12,hash,wob,mix,imgOf,blit,headOf,hasHead,portraitOf,silhouette,drawHead,w2u,isActor,actorHead,fx,withPx,offCanvas,offCanvas2,resetCtx,slashEdge,drawWorldUnder,setInsert,clearInsert,standOf,standMeta,atlasOf,atlasHas,atlasFrame,star}));
})();
