// UI 特效卡：名牌 / 替身卡 / 地点卡 / 篇章卡 / 大标题 / 拟声字 / 威压 / 换队长卡 / VS 卡 / 必杀切入 / 面板 / 坠毁章 / 眼部条带 / 念写照片 / 回忆小窗 / TBC（七部共用）
'use strict';
(function () {
  const G = window.G, task = G.runPromise || (f => new Promise(f));
  const part = () => Number(typeof document !== 'undefined' && document.documentElement?.dataset?.part) || (G.P5 ? 5 : G.P4 ? 4 : 3);
  const UW = 640, UH = 360, WW = 320, WH = 180;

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
  const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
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
    const c = [16, 8, 0].map(s => Math.round(((pa >> s) & 255) * (1 - k) + ((pb >> s) & 255) * k));
    return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
  }
  function imgOf(meta) {
    if (!meta) return null;
    const im = G.image(meta.image);
    return G.ready(im) ? im : null;
  }
  function blit(g, im, x, y, o = {}) {
    if (!im) return;
    const w = im.naturalWidth || im.width, h = im.naturalHeight || im.height;
    const sx = (o.scale != null ? o.scale : 1) * (o.sx != null ? o.sx : 1);
    const sy = (o.scale != null ? o.scale : 1) * (o.sy != null ? o.sy : 1);
    if (sx <= 0.01 || sy <= 0.01) return;
    g.save(); g.imageSmoothingEnabled = false;
    if (o.alpha != null) g.globalAlpha *= clamp01(o.alpha);
    const dw = Math.max(1, Math.round(w * sx)), dh = Math.max(1, Math.round(h * sy));
    if (o.rot) {
      g.translate(Math.round(x), Math.round(y)); g.rotate(o.rot * Math.PI / 180);
      g.drawImage(im, o.anchor === 'tl' ? 0 : -Math.round(dw / 2), o.anchor === 'tl' ? 0 : -Math.round(dh / 2), dw, dh);
    } else if (o.anchor === 'tl') g.drawImage(im, Math.round(x), Math.round(y), dw, dh);
    else g.drawImage(im, Math.round(x - dw / 2), Math.round(y - dh / 2), dw, dh);
    g.restore();
  }
  function headOf(cid, expr) {
    const D = G.D || {};
    if (!G.head) return null;
    if (cid && !(D.chars && D.chars[cid])) {
      for (const k in (D.chars || {})) {
        const c = D.chars[k];
        if (c.headAlias && c.headAlias[cid]) { expr = cid; cid = k; break; }
      }
    }
    if (!cid || !(D.chars && D.chars[cid])) return null;
    if (G.p5Portraits?.has?.(cid, 'dialogue')) return G.p5Portraits.compact(cid);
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
  function portraitOf3(cid, pose) {
    const image = G.qPortrait?.(cid, pose);
    return G.ready(image) ? { imgs: [image], w: image.naturalWidth, h: image.naturalHeight, density: image.naturalHeight / 32 } : null;
  }
  async function loadFigure4(cid, usage, enabled = true) {
    if (!enabled) return null;
    const pixel = await G.pixelCutins?.load(cid, usage);
    if (!pixel) await G.loadRemasteredPortrait?.(cid, usage);
    return pixel;
  }
  async function portraitFor5(cid, role, o = {}) {
    if (o.portrait === false) return {};
    const pixel = await G.pixelCutins?.load(cid, role, o);
    const portrait = pixel ? null : await G.p5Portraits?.load(cid, role === 'vs' ? 'vs' : 'ultimate');
    return { pixel, portrait };
  }

  const silCache = new Map();
  function silhouette(im, color) {
    const key = im.src.length + ':' + im.src.slice(-24) + color;
    let c = silCache.get(key);
    if (c) return c;
    c = G.mkCanvas(im.naturalWidth, im.naturalHeight, true);
    c.g.drawImage(im, 0, 0); c.g.globalCompositeOperation = 'source-in';
    c.g.fillStyle = color; c.g.fillRect(0, 0, c.width, c.height);
    silCache.set(key, c);
    if (silCache.size > 64) silCache.delete(silCache.keys().next().value);
    return c;
  }
  function drawHead(g, hd, f, x, y, s, o = {}) {
    if (!hd) return;
    const im = hd.imgs[Math.min(f, hd.imgs.length - 1)] || hd.imgs[0];
    if (!G.ready(im)) return;
    g.save(); g.imageSmoothingEnabled = false;
    if (o.alpha != null) g.globalAlpha *= o.alpha;
    const w = hd.w * s, h = hd.h * s, p3 = part() === 3;
    if (o.flip) { g.translate(Math.round(x) + w, Math.round(y)); g.scale(-1, 1); x = 0; y = 0; }
    if (o.outline) {
      const sil = silhouette(im, o.outline), d = o.ow || Math.max(1, Math.round(s / 3));
      for (const [dx, dy] of [[-d, 0], [d, 0], [0, -d], [0, d]]) {
        if (p3) g.drawImage(sil, Math.round(x) + dx, Math.round(y) + dy, w, h);
        else g.drawImage(sil, 0, 0, hd.w, hd.h, Math.round(x) + dx, Math.round(y) + dy, w, h);
      }
    }
    if (p3) g.drawImage(im, Math.round(x), Math.round(y), w, h);
    else g.drawImage(im, 0, 0, hd.w, hd.h, Math.round(x), Math.round(y), w, h);
    g.restore();
  }
  function w2u(x, y, z = 0) {
    if (G.cam && G.cam.w2u) {
      const r = G.cam.w2u(x, y, z);
      if (Array.isArray(r)) return { x: r[0], y: r[1] };
      if (r) return { x: r.x, y: r.y };
    }
    return { x: (x - ((G.cam && G.cam.x) || 0)) * 2, y: (y - z - ((G.cam && G.cam.y) || 0)) * 2 };
  }
  const isActor = a => a && (typeof a.headY === 'function' || (a.cid !== undefined && a.team !== undefined));
  const actorHead = a => w2u(a.x, typeof a.headY === 'function' ? a.headY() : a.y - (a.z || 0) - (a.top || 40) * (a.scale || 1), 0);
  function fx(name, ...args) { const fn = G.FX && G.FX[name]; if (typeof fn !== 'function') return false; fn(...args); return true; }
  function withPx(g, fn) { if (!G.px || G.px.cur) return false; const P = G.px.begin(g); try { fn(P); } finally { G.px.end(); } return true; }

  let offA = null, offB = null;
  const offCanvas = () => (offA || (offA = G.mkCanvas(WW, WH, true)));
  const offCanvas2 = () => (offB || (offB = G.mkCanvas(WW, WH, true)));
  function visualScope(ui, channel) {
    const run = G.runId, world = G.world, fight = world?.fight, attempt = fight?.attempt, epoch = ui.epoch || 0;
    const serial = (ui.visualSerial[channel] || 0) + 1;
    ui.visualSerial[channel] = serial;
    return () => run === G.runId && world === G.world && fight === G.world?.fight && attempt === G.world?.fight?.attempt
      && epoch === (ui.epoch || 0) && ui.visualSerial[channel] === serial;
  }
  function resetCtx(g) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.imageSmoothingEnabled = false; }
  function slashEdge(y, amount, angle = 22) {
    const ta = Math.tan(angle * Math.PI / 180), span = WW + WH * Math.abs(ta) + 8;
    return -WH * Math.abs(ta) - 4 + span * amount - (WH - y) * ta;
  }
  function drawWorldUnder(wg) {
    const W = G.world;
    wg.fillStyle = '#000'; wg.fillRect(0, 0, WW, WH);
    if (!W || typeof W.draw !== 'function' || !W.stage) return;
    const ins = W.insert; W.insert = null;
    try { W.draw(wg); } finally { W.insert = ins; resetCtx(wg); }
  }
  function setInsert(obj) {
    const W = G.world; if (!W) return null;
    obj.prev = W.insert || null; obj.t0 = G.clk.ui; obj.clock = 'ui'; obj.uifx = true;
    W.insert = obj; return obj;
  }
  function clearInsert(obj) {
    const W = G.world;
    if (!W || !obj || W.insert !== obj) return;
    W.insert = obj.prev && obj.prev !== obj ? obj.prev : null;
    G.fx?.killTag?.('insert');
  }
  const standOf = cid => G.D?.heroes?.[cid]?.stand || null;
  const standMeta = id => G.D?.stands?.[id] || null;
  const atlasOf = cid => (cid && G.atlas && G.D?.chars?.[cid]) ? G.atlas(cid) : null;
  const atlasHas = (A, name) => !!(A && A.has && A.has(name));
  const atlasFrame = (A, name, t) => (A && A.frameAt) ? A.frameAt(name, t) : 0;

  G.uifx = {
    cards: [], titles: [], words: [], menaces: [], panels: [], misc: [],
    chapter: null, vsCur: null, cut: null, ecut: null, eye: null,
    tagKey: null, tagT: 0, epoch: 0, visualSerial: {},

    blocking() { return !!this.chapter; },
    clear() {
      G.battleScore?.stopEnding();
      this.epoch = (this.epoch || 0) + 1;
      for (const scene of [this.vsCur, this.cut, this.ecut]) scene?.res?.();
      if (G.jpFx) G.jpFx.currentSkill = null;
      if (this.vsCur) clearInsert(this.vsCur.ins);
      if (this.cut) clearInsert(this.cut.ins);
      if (this.eye) clearInsert(this.eye.ins);
      this.cards = []; this.titles = []; this.words = []; this.menaces = []; this.panels = []; this.misc = [];
      this.chapter = null; this.vsCur = null; this.cut = null; this.ecut = null; this.eye = null;
      this.tagKey = null; this.tagT = 0;
    },

    nameCard(cid, o = {}) {
      const m = (UI().namecards || {})[cid];
      if (!m) { G.dbg?.missingImg?.add('ui/namecard/' + cid); return; }
      this.cards = this.cards.filter(c => c.kind !== 'name');
      this.cards.push({ kind: 'name', m, t: 0, dur: o.dur || 2.6, x: o.x != null ? o.x : (m.x != null ? m.x : 24), y: o.y != null ? o.y : (m.y != null ? m.y : 264) });
    },
    standCard(id, o = {}) {
      const m = (UI().standcards || {})[id];
      if (!m) { G.dbg?.missingImg?.add('ui/standcard/' + id); return; }
      const side = o.side || m.side || 'right';
      this.cards = this.cards.filter(c => !(c.kind === 'stand' && c.side === side));
      this.cards.push({ kind: 'stand', m, side, t: 0, dur: o.dur || 2.6, x: o.x != null ? o.x : (side === 'right' ? UW - m.w - 16 : 16), y: o.y != null ? o.y : (m.y != null ? m.y : 40) });
      if (o.sfx) snd(o.sfx);
    },
    location(key, o = {}) {
      const m = (UI().locations || {})[key];
      if (!m) { G.dbg?.missingImg?.add('ui/location/' + key); return; }
      this.cards = this.cards.filter(c => c.kind !== 'loc');
      const y0 = m.y != null ? m.y : 24, crowd = !!(G.party && G.party.members && G.party.members.length >= 2);
      this.cards.push({ kind: 'loc', m, t: 0, dur: o.dur || 3.0, x: o.x != null ? o.x : (m.x != null ? m.x : 24), y: o.y != null ? o.y : (crowd ? Math.max(y0, 92) : y0) });
    },
    leaderCard(actor) {
      if (!actor) return;
      this.cards = this.cards.filter(c => c.kind !== 'leader');
      this.cards.push({ kind: 'leader', a: actor, t: 0, dur: 0.6 });
    },
    chapterCard(key, o = {}) {
      return task(res => {
        const m = (UI().chapters || {})[key];
        if (!m) G.dbg?.missingImg?.add('ui/chapter/' + key);
        this.chapter = { key, m, t: 0, dur: o.dur || 2.8, res, title: o.title, sub: o.sub };
        if (G.audio && G.audio.cue) G.audio.cue('sting_reveal'); else snd('sting_reveal');
      });
    },
    title(key, o = {}) {
      if (part() === 3 && key === 'roadroller') G.jpFx?.showSkill?.({ title: key }, { cid: 'dio' });
      return task(res => {
        const m = (UI().titles || {})[key];
        if (!m) G.dbg?.missingImg?.add('ui/title/' + key);
        const pop = o.pop != null ? o.pop : 0.25, dur = o.dur != null ? o.dur : 1.6;
        this.titles.push({ key, m, t: 0, pop, dur, total: pop + dur + 0.2, x: o.x != null ? o.x : 320, y: o.y != null ? o.y : 180, res, text: o.text || key });
        if (o.sfx) snd(o.sfx);
      });
    },
    sfx(word, at, o = {}) {
      word = G.jpFx?.text(word) || word;
      const m = (UI().sfx || {})[word];
      if (!m) G.dbg?.missingImg?.add('ui/sfx/' + word);
      const w = {
        word, m, t: 0, dur: o.dur != null ? o.dur : 0.7, pop: o.pop != null ? o.pop : 0.12,
        jitter: o.jitter != null ? o.jitter : 1.5, drift: o.drift || [0, 0], rot: o.rot || 0,
        scale: o.scale != null ? o.scale : (o.size ? o.size / ((m && m.size) || 40) : 1),
        dx: o.dx || 0, dy: o.dy || 0, seed: (this.words.length * 7 + Math.floor(G.clk.ui * 13)) % 997,
      };
      if (isActor(at)) {
        if (o.follow) w.actor = at;
        else { w.wx = at.x; w.wy = typeof at.headY === 'function' ? at.headY() : at.y - (at.z || 0) - (at.top || 40); w.wz = 0; }
        w.dy -= 14;
      } else if (at && at.wx != null) { w.wx = at.wx; w.wy = at.wy; w.wz = at.wz || 0; }
      else if (at && at.x != null) { w.ux = at.x; w.uy = at.y; }
      else { w.ux = 320; w.uy = 150; }
      if (!Array.isArray(w.drift)) w.drift = [w.drift.x || 0, w.drift.y || 0];
      this.words.push(w);
      G.jpFx?.placed(w, at, o, this.words);
      if (this.words.length > 48) this.words.shift();
      return w;
    },
    menacing(o = {}) {
      const h = Object.assign({ x: 520, y: 180, char: 'ゴ', n: 4, spread: 90, seed: 0, dur: Infinity }, o, { t: 0, stopT: null });
      h.stop = () => { if (h.stopT == null) h.stopT = h.t; };
      this.menaces.push(h);
      return h;
    },

    async vs(o = {}) {
      const key = o.key;
      if (o.attempt > 0 || o.skip) { this.vsTag(key); return; }
      const P = part(), valid = visualScope(this, 'vs');
      const en = Object.assign({ anim: 'idle', scale: 3, n: 1 }, typeof o.enemy === 'string' ? { cid: o.enemy } : o.enemy);
      let heroPixel = null, enemyPixel = null, heroPortrait = null, enemyPortrait = null;
      if (P === 3) {
        const epId = en.portrait || en.cid;
        [heroPixel, enemyPixel] = await Promise.all([G.pixelCutins?.load(o.hero, 'vs'), G.pixelCutins?.load(en.cid, 'vs', en.stand)]);
        if (!valid()) return;
        await Promise.all([!heroPixel && G.loadQPortrait?.(o.hero), !enemyPixel && G.loadQPortrait?.(epId)]);
      } else if (P === 4) {
        [heroPixel, enemyPixel] = await task((res, rej) => Promise.all([loadFigure4(o.hero, 'vs'), loadFigure4(en.cid, 'vs', en.n === 1)]).then(res, rej));
      } else {
        const [ha, ea] = await Promise.all([
          portraitFor5(o.hero, 'vs', { stand: o.heroStand || G.world?.player?.standId }),
          en.n === 1 ? portraitFor5(en.portrait || en.cid, 'vs', { stand: en.stand }) : {},
        ]);
        heroPixel = ha.pixel; heroPortrait = ha.portrait; enemyPixel = ea.pixel; enemyPortrait = ea.portrait;
      }
      if (!valid()) return;
      return task(res => {
        const meta = (UI().vs || {})[key] || {}, colours = o.colours || meta.colours || ['#5a6a80', '#2a3040'];
        const v = {
          key, meta, colours, hero: o.hero, enemy: en, valid, heroPixel, enemyPixel, heroPortrait, enemyPortrait,
          t: 0, pre: 0.26, res, phase: 'pre', seed: (hash(key ? key.length : 0, 3) * 97) | 0,
        };
        const angry = hasHead(o.hero, 'angry') ? 'angry' : 'normal';
        if (P === 3) {
          const epId = en.portrait || en.cid;
          v.hd = portraitOf3(o.hero, 'versus') || headOf(o.hero, angry);
          v.enemyHd = portraitOf3(epId, 'versus') || headOf(epId, 'normal');
        } else if (P === 4) {
          v.hd = G.remasteredPortrait?.(o.hero, 'vs') || headOf(o.hero, angry);
          v.enemyHead = en.n === 1 && G.remasteredPortrait?.(en.cid, 'vs');
        } else {
          v.hd = v.heroPixel ? null : v.heroPortrait || headOf(o.hero, angry);
        }
        let hit = 0.26;
        if (G.audio && G.audio.cue) { const c = G.audio.cue('sting_reveal', { vol: 0.5 }); if (c && c.hitIn != null) hit = c.hitIn; }
        else snd('sting_reveal', { vol: 0.5 });
        v.pre = Math.min(0.4, Math.max(0.05, hit));
        if (this.vsCur) { clearInsert(this.vsCur.ins); this.vsCur.res?.(); }
        this.vsCur = v;
        return () => { clearInsert(v.ins); if (this.vsCur === v && v.phase !== 'exit') this.vsCur = null; };
      });
    },
    vsTag(key) { if (!key) { this.tagKey = null; return; } this.tagKey = key; this.tagT = 0; },

    async cutin(o = {}) {
      if (o.enemy) return this.enemyCutin(o);
      const P = part(), valid = visualScope(this, 'cutin');
      if (!o.skillText && G.jpFx && (P === 3 || P === 4)) o = { ...o, skillText: G.jpFx.skill(o, G.world?.player) };
      const cid = o.cid, pcid = typeof o.portrait === 'string' ? o.portrait : cid, stand = o.stand || standOf(cid);
      let pixel = null, portrait = null;
      if (P === 3) {
        pixel = o.portrait === false ? null : await G.pixelCutins?.load(cid || pcid, 'cutin', stand);
        if (!valid()) return;
        if (!pixel && o.portrait !== false) await G.loadQPortrait?.(pcid);
      } else if (P === 4) {
        pixel = await task((res, rej) => loadFigure4(pcid, 'cutin', o.portrait !== false).then(res, rej));
      } else {
        const art = await portraitFor5(pcid, 'cutin', o);
        pixel = art.pixel; portrait = art.portrait;
      }
      if (!valid()) return;
      return task(res => {
        const sm = standMeta(stand) || {}, hero = G.D?.heroes?.[cid] || {};
        const cols = o.colours || hero.burst || [mix(sm.aura || '#8060ff', '#000000', 0.6), mix(sm.aura || '#8060ff', '#000000', 0.25)];
        const c = { o, cid, stand, sm, cols, pixel, portrait, valid, t: 0, dur: o.dur || 0.92, res, bg: o.bg || 'radial', title: o.title, seed: (cid || '').length + 5 };
        const expr = o.expr || (hasHead(cid, 'angry') ? 'angry' : 'normal');
        if (P === 3) c.hd = o.portrait === false ? null : portraitOf3(pcid, 'cutin') || headOf(pcid, expr);
        else if (P === 4) c.hd = o.portrait === false ? null : G.remasteredPortrait?.(pcid, 'cutin') || headOf(pcid, expr);
        else c.hd = o.portrait === false || pixel ? null : portrait || headOf(pcid, expr);
        c.A = (P !== 3 && P !== 4 && pixel) ? null : atlasOf(stand);
        c.edge = sm.card || '#ffffff';
        if (this.cut) this.finishCut(this.cut);
        c.ins = setInsert({ pixelExact: P === 3 && !!pixel, draw: wg => { if (valid()) this.drawCutinWorld(wg, c); else drawWorldUnder(wg); } });
        if (G.audio && G.audio.cue) G.audio.cue('super_start'); else snd('super_start');
        G.audio?.duck?.(0.4);
        this.cut = c;
        return () => { clearInsert(c.ins); if (this.cut === c) this.cut = null; };
      });
    },
    async enemyCutin(o) {
      const P = part();
      if (!o.skillText && G.jpFx && (P === 3 || P === 4)) o = { ...o, skillText: G.jpFx.skill(o, P === 3 ? { cid: o.cid || o.portrait } : undefined) };
      const valid = visualScope(this, 'enemy'), pcid = o.portrait || o.cid, stand = o.stand || standOf(o.cid || pcid);
      let pixel = null, portrait = null;
      if (P === 3) {
        pixel = await G.pixelCutins?.load(o.cid || pcid, 'cutin', stand);
        if (!valid()) return;
        if (!pixel) await Promise.all([G.loadQPortrait?.(pcid), G.loadQPortrait?.(o.stand)]);
      } else if (P === 4) {
        pixel = await task((res, rej) => loadFigure4(pcid, 'cutin').then(res, rej));
      } else {
        const art = await portraitFor5(pcid, 'cutin', o);
        pixel = art.pixel; portrait = art.portrait;
      }
      if (!valid()) return;
      return task(res => {
        const sm = standMeta(P === 3 ? stand : o.stand) || {}, base = sm.card || '#e04060';
        const cols = o.colours || [mix(base, '#000000', 0.35), mix(base, '#000000', 0.75)];
        const e = { o, cols, pixel, portrait, valid, edge: P === 3 ? (sm.card || '#fff') : base, t: 0, dur: o.dur || 0.6, res, title: o.title, seed: 11 };
        if (P === 3) { e.hd = portraitOf3(pcid, 'cutin') || headOf(pcid, o.expr); e.standHd = headOf(stand, 'normal'); }
        else if (P === 4) e.hd = G.remasteredPortrait?.(pcid, 'cutin') || headOf(pcid, o.expr);
        else e.hd = pixel ? null : portrait || headOf(pcid, o.expr);
        snd('sting_shock', { vol: 0.8 }); G.shake?.(3, 0.3);
        if (this.ecut) { const r = this.ecut.res; this.ecut = null; r(); }
        this.ecut = e;
        return () => { if (this.ecut === e) this.ecut = null; };
      });
    },

    panel(id, o = {}) {
      const m = (UI().panels || {})[id];
      if (!m) G.dbg?.missingImg?.add('ui/panel/' + id);
      const p = { kind: 'panel', id, m, t: 0, dur: o.dur != null ? o.dur : Infinity, pop: o.pop != null ? o.pop : 0.2, x: o.x, y: o.y, closeT: null, fade: 0.2 };
      p.close = (fade = 0.2) => { if (p.closeT == null) { p.closeT = p.t; p.fade = Math.max(0.01, fade); } };
      this.panels.push(p); return p;
    },
    memoryPanel(o = {}) {
      const p = { kind: 'memory', cid: o.cid || 'jgeil', t: 0, dur: o.dur != null ? o.dur : Infinity, x: o.x != null ? o.x : 16, y: o.y != null ? o.y : 20, closeT: null, fade: 0.2, eyes: o.eyes || null };
      p.close = (fade = 0.2) => { if (p.closeT == null) { p.closeT = p.t; p.fade = Math.max(0.01, fade); } };
      p.base = this.buildMemory(p);
      this.panels.push(p); return p;
    },
    crashRecord(from, to, o = {}) { return task(res => { this.misc.push({ kind: 'crash', from, to, t: 0, hold: o.hold != null ? o.hold : 2, res, dinged: false }); }); },
    eyeStrip(cid, o = {}) {
      const open = portrait => task(res => {
        const e = { cid, portrait, t: 0, dur: o.dur != null ? o.dur : 0.4, word: o.word || null, res, worded: false };
        e.hd = portrait || headOf(cid, hasHead(cid, 'angry') ? 'angry' : 'normal');
        e.ins = setInsert({ draw: wg => this.drawEyeWorld(wg, e) });
        snd('glint', { vol: 0.7 }); G.shake?.(2, 0.15);
        if (this.eye) { clearInsert(this.eye.ins); this.eye.res(); }
        this.eye = e;
      });
      if (!G.p5Portraits?.load) return open(null);
      const run = G.runId;
      return G.p5Portraits.load(cid, 'cinematic').then(p => run === G.runId ? open(p) : undefined);
    },
    photo(o = {}) {
      return task(res => {
        this.misc = this.misc.filter(m => m.kind !== 'photo');
        this.misc.push({ kind: 'photo', o, t: 0, hold: o.hold != null ? o.hold : 1.2, res, frames: o.frames || [0, 1, 2] });
        snd('camera_shutter', { vol: 0.8 });
      });
    },
    tbc(o = {}) {
      return task(res => {
        this.endingRun = G.runId;
        G.battleScore?.prepareEnding();
        this.misc = this.misc.filter(m => m.kind !== 'tbc');
        this.misc.push({ kind: 'tbc', t: 0, hit: 1.607, hold: o.hold != null ? o.hold : 2.0, res, resolved: false, sepia: -1 });
      });
    },
    tbcOff() { G.battleScore?.stopEnding(); this.misc = this.misc.filter(m => m.kind !== 'tbc'); },

    update(dt) {
      for (const key of ['vsCur', 'cut', 'ecut']) {
        const scene = this[key];
        if (scene?.valid && !scene.valid()) { clearInsert(scene.ins); this[key] = null; scene.res?.(); }
      }
      for (const c of this.cards) c.t += dt;
      this.cards = this.cards.filter(c => c.t < c.dur);
      if (this.tagKey) this.tagT += dt;
      for (const tt of this.titles) tt.t += dt;
      for (const tt of this.titles) if (tt.t >= tt.total && tt.res) { const r = tt.res; tt.res = null; r(); }
      this.titles = this.titles.filter(tt => tt.t < tt.total);
      for (const w of this.words) w.t += dt;
      this.words = this.words.filter(w => w.t < w.dur);
      for (const h of this.menaces) h.t += dt;
      this.menaces = this.menaces.filter(h => (h.stopT == null || h.t - h.stopT < 0.2) && h.t < h.dur + 0.2);
      for (const p of this.panels) p.t += dt;
      this.panels = this.panels.filter(p => (p.closeT == null || p.t - p.closeT < p.fade) && p.t < p.dur + 0.2);
      if (this.chapter) { const c = this.chapter; c.t += dt; if (c.t >= c.dur) { this.chapter = null; c.res(); } }
      this.updateVs(dt);
      if (this.cut) { this.cut.t += dt; if (this.cut.t >= this.cut.dur) this.finishCut(this.cut); }
      if (this.ecut) { const e = this.ecut; e.t += dt; if (e.t >= e.dur) { this.ecut = null; e.res(); } }
      if (this.eye) {
        const e = this.eye; e.t += dt;
        if (e.word && !e.worded && e.t >= 0.05) { e.worded = true; this.sfx(e.word, { x: 520, y: 176 }, { rot: -6, dur: Math.max(0.3, e.dur) }); }
        if (e.t >= e.dur) { this.eye = null; clearInsert(e.ins); e.res(); }
      }
      for (const m of this.misc) this.updateMisc(m, dt);
      this.misc = this.misc.filter(m => !m.dead);
    },
    finishCut(c) { clearInsert(c.ins); if (this.cut === c) this.cut = null; c.res(); },
    updateVs(dt) {
      const v = this.vsCur; if (!v) return;
      if (v.valid && !v.valid()) { clearInsert(v.ins); this.vsCur = null; v.res?.(); return; }
      v.t += dt;
      const u = v.t - v.pre;
      if (v.phase === 'pre') {
        if (!v.whoosh && v.t >= v.pre - 0.12) { v.whoosh = true; snd('whoosh', { vol: 0.45 }); }
        if (u >= 0) {
          v.phase = 'slam';
          v.ins = setInsert({ pixelExact: part() === 3 && !!(v.heroPixel || v.enemyPixel), draw: wg => { if (!v.valid || v.valid()) this.drawVsWorld(wg, v); else drawWorldUnder(wg); } });
          snd('punch', { vol: 0.75, seed: 0 }); G.flash?.(0.06, 0.5); G.shake?.(4, 0.25);
        }
      } else if (v.phase === 'slam' && u >= 0.93) {
        v.phase = 'exit'; clearInsert(v.ins); this.vsTag(v.key);
        const r = v.res; v.res = null; r?.();
      } else if (v.phase === 'exit' && u >= 0.93 + 0.12) this.vsCur = null;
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
        const a = clamp01((m.t - (m.hit - 0.6)) / 0.2);
        if (G.post?.filter && a > 0 && a !== m.sepia) { m.sepia = a; G.post.filter('sepia', a); }
        if (!m.frozen && m.t >= m.hit) { m.frozen = true; G.battleScore?.playEnding(); G.shake?.(1.5, 0.12); }
        if (!m.resolved && m.t >= m.hit + m.hold) { m.resolved = true; m.res(); }
      }
    },

    draw(g) {
      g.imageSmoothingEnabled = false;
      this.drawTag(g);
      const portraitScene = part() === 4 && (this.vsCur || this.cut || this.ecut);
      for (const c of this.cards) { if (portraitScene && c.kind === 'stand') continue; this.drawCardItem(g, c); }
      for (const h of this.menaces) this.drawMenace(g, h);
      for (const w of this.words) this.drawWord(g, w);
      for (const p of this.panels) (p.kind === 'memory' ? this.drawMemory(g, p) : this.drawPanel(g, p));
      for (const m of this.misc) this.drawMisc(g, m);
      for (const tt of this.titles) this.drawTitle(g, tt);
      if (this.ecut && (!this.ecut.valid || this.ecut.valid())) this.drawEnemyCut(g, this.ecut);
      if (this.vsCur && (!this.vsCur.valid || this.vsCur.valid())) this.drawVsUI(g, this.vsCur);
      if (this.cut) this.drawCutUI(g, this.cut);
      if (part() === 3) G.jpFx?.drawCurrentSkill?.(g);
    },
    drawCard(g) {
      const c = this.chapter; if (!c) return;
      g.save(); g.globalAlpha = clamp01(Math.min(c.t / 0.35, (c.dur - c.t) / 0.35));
      const im = imgOf(c.m);
      if (im) g.drawImage(im, 0, 0, UW, UH);
      else {
        g.fillStyle = '#140820'; g.fillRect(0, 0, UW, UH);
        const ch = (G.CHAPTERS || []).find(x => x && x.key === c.key) || null;
        const title = c.title || (ch && ch.title) || c.key, sub = c.sub || (ch && ch.sub) || '';
        f16().draw(g, title, UW / 2, UH / 2 - (sub ? 16 : 8), '#ffe040', { align: 'center', outline: '#000' });
        if (sub) f12().draw(g, sub, UW / 2, UH / 2 + 8, '#f0e2ff', { align: 'center', outline: '#000' });
      }
      g.restore();
    },
    drawTag(g) {
      if (!this.tagKey || (G.hud?.on && G.world?.combat)) return;
      const v = (UI().vs || {})[this.tagKey], im = v && imgOf(v.tag);
      if (!im) return;
      g.drawImage(im, Math.round(lerp(-v.tag.w - 4, 8, ez(clamp01(this.tagT / 0.16), 'out3'))), 8);
    },
    drawCardItem(g, c) {
      if (c.kind === 'leader') { this.drawLeader(g, c); return; }
      const im = imgOf(c.m); if (!im) return;
      let slide, fadeT, off;
      if (c.kind === 'loc') { slide = ez(prog(c.t, 0, 0.35), 'out3'); fadeT = 0.3; off = Math.round((1 - slide) * -300); }
      else if (c.kind === 'stand') { slide = ez(prog(c.t, 0, 0.3), 'out3'); fadeT = 0.25; off = Math.round((1 - slide) * (c.m.w + 40)) * (c.side === 'right' ? 1 : -1); }
      else { slide = ez(prog(c.t, 0, 0.3), 'out3'); fadeT = 0.25; off = Math.round((1 - slide) * -200); }
      g.save(); g.globalAlpha = clamp01((c.dur - c.t) / fadeT); g.drawImage(im, c.x + off, c.y); g.restore();
    },
    drawLeader(g, c) {
      const a = c.a, cid = a.cid, hero = G.D?.heroes?.[cid] || {}, sm = standMeta(a.standId || hero.stand) || {};
      const col = sm.aura || '#ffd83c', name = (G.NAMES && G.NAMES[cid]) || hero.short || a.name || cid;
      const x = Math.round(lerp(-240, 8, ez(prog(c.t, 0, 0.1), 'out3'))), y = 44;
      const F = f16(), w = Math.max(F.width(name), f12().width('『' + (sm.cn || '') + '』')) + 70;
      g.save(); g.globalAlpha = clamp01((c.dur - c.t) / 0.15);
      g.fillStyle = 'rgba(0,0,0,0.55)'; g.beginPath(); g.moveTo(x + 4, y + 4); g.lineTo(x + w + 4, y + 4); g.lineTo(x + w - 8, y + 44); g.lineTo(x - 8, y + 44); g.fill();
      g.fillStyle = '#140a28'; g.beginPath(); g.moveTo(x + 10, y); g.lineTo(x + w, y); g.lineTo(x + w - 12, y + 40); g.lineTo(x - 2, y + 40); g.fill();
      g.fillStyle = col; g.fillRect(x + 6, y, w - 6, 2); g.fillRect(x - 2, y + 38, w - 10, 2);
      const hd = headOf(cid, 'normal');
      if (hd) {
        if (part() === 3 && G.drawPortrait) G.drawPortrait(g, hd.imgs[0], x + 8, y + 4, 32);
        else { g.save(); g.beginPath(); g.rect(x + 8, y + 4, 32, 32); g.clip(); drawHead(g, hd, 0, x + 8, y + 4, 1); g.restore(); }
      }
      F.draw(g, name, x + 48, y + 4, '#fff', { outline: '#000' });
      f12().draw(g, '『' + (sm.cn || '') + '』', x + 46, y + 23, col, { outline: '#000' });
      if (c.t < 0.12) { g.globalAlpha = (0.12 - c.t) / 0.12 * 0.7; g.fillStyle = '#fff'; g.fillRect(x - 2, y, w, 40); }
      g.restore();
    },
    drawMenace(g, h) {
      const im = imgOf((UI().menace || {})[h.char]);
      let x0 = h.x, y0 = h.y;
      if (h.actor) { const p = actorHead(h.actor); x0 = p.x + (h.dx != null ? h.dx : 56); y0 = p.y + (h.dy != null ? h.dy : 30); }
      const t = h.t, n = h.n, endA = h.stopT != null ? clamp01(1 - (t - h.stopT) / 0.2) : (h.dur !== Infinity ? clamp01((h.dur + 0.2 - t) / 0.2) : 1);
      for (let i = 0; i < n; i++) {
        const ph = hash(h.seed, i), appear = i * 0.12;
        if (t < appear) continue;
        const u = ((t - appear) * 0.35 + ph) % 1;
        const xx = x0 + (i - (n - 1) / 2) * h.spread / Math.max(1, n - 1) * 1.6 + Math.sin((t + ph) * 5) * 3;
        const yy = y0 + (0.5 - u) * 60 + (i % 2) * 18;
        const a = Math.min(1, prog(t, appear, appear + 0.15)) * (1 - Math.max(0, (u - 0.8) / 0.2)) * endA;
        const sc = (1 + 0.08 * Math.sin((t + ph) * 11)) * (h.scale || 1);
        if (im) blit(g, im, xx, yy, { alpha: a, scale: sc, rot: -(-8 + 16 * ph) });
        else f16().draw(g, h.char, xx, yy - 8, '#aa3cdc', { align: 'center', outline: '#1a0022' });
      }
    },
    drawWord(g, w) {
      const p = w.actor ? actorHead(w.actor) : w.wx != null ? w2u(w.wx, w.wy, w.wz) : { x: w.ux, y: w.uy };
      const sc = (w.pop ? 1.6 - 0.6 * ez(prog(w.t, 0, w.pop), 'out') : 1) * w.scale, k = Math.floor(G.clk.ui * 24);
      const jx = (hash(k, w.seed, 1) * 2 - 1) * w.jitter, jy = (hash(k, w.seed, 2) * 2 - 1) * w.jitter, a = clamp01((w.dur - w.t) / 0.12);
      const x = p.x + w.dx + jx + w.drift[0] * w.t, y = p.y + w.dy + jy + w.drift[1] * w.t;
      const im = w.m?.text ? null : imgOf(w.m);
      if (im) blit(g, im, x, y, { alpha: a, scale: sc, rot: -w.rot });
      else blit(g, f16().bake(w.m?.text || w.word, '#fff', { outline: '#000' }), x, y, { alpha: a, scale: 2 * sc, rot: -w.rot });
    },
    drawTitle(g, tt) {
      const sc = tt.pop ? ez(prog(tt.t, 0, tt.pop), 'back') : 1;
      if (sc <= 0.02) return;
      const a = clamp01((tt.total - tt.t) / 0.2), im = imgOf(tt.m);
      if (im) blit(g, im, tt.x, tt.y, { alpha: a, scale: Math.max(0.05, sc) });
      else blit(g, f16().bake(tt.text, '#ffe040', { outline: '#2a0a3a' }), tt.x, tt.y, { alpha: a, scale: 3 * Math.max(0.05, sc) });
    },
    drawPanel(g, p) {
      const im = imgOf(p.m); if (!im) return;
      const w = p.m.w || im.naturalWidth, h = p.m.h || im.naturalHeight;
      const x = p.x != null ? p.x : Math.round((UW - w) / 2), y = p.y != null ? p.y : Math.round((UH - h) / 2);
      const sc = p.pop ? ez(prog(p.t, 0, p.pop), 'back') : 1;
      let a = Math.min(1, p.t / 0.08);
      if (p.closeT != null) a *= clamp01(1 - (p.t - p.closeT) / p.fade);
      if (p.dur !== Infinity) a *= clamp01((p.dur + 0.2 - p.t) / 0.2);
      blit(g, im, x + w / 2, y + h / 2, { alpha: a, scale: Math.max(0.05, sc) });
    },

    buildMemory(p) {
      const pw = 118, ph = 84, sk = 12, c = G.mkCanvas(pw, ph, true), id = c.g.createImageData(pw, ph);
      const stops = [[26, 6, 16], [90, 12, 28], [160, 24, 40], [58, 6, 16]];
      const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => v / 16 + 1 / 32);
      const bands = 8, mask = new Uint8Array(pw * ph);
      for (let y = 0; y < ph; y++) {
        const q = ((y + 0.5) / ph) * (bands - 1), b = Math.floor(q) + ((q - Math.floor(q)) > BAY[(y & 3) << 2] ? 1 : 0);
        const uu = Math.min(1, b / (bands - 1)) * (stops.length - 1), i0 = Math.min(stops.length - 2, Math.floor(uu)), f = uu - i0;
        const col = [0, 1, 2].map(k => Math.round(stops[i0][k] * (1 - f) + stops[i0 + 1][k] * f));
        const xl = sk * (1 - y / (ph - 1)), xr = pw - 1 - sk * (y / (ph - 1));
        for (let x = 0; x < pw; x++) {
          if (x < xl || x > xr) continue;
          const i = (y * pw + x) * 4;
          id.data[i] = col[0]; id.data[i + 1] = col[1]; id.data[i + 2] = col[2]; id.data[i + 3] = 255; mask[y * pw + x] = 1;
        }
      }
      const A = atlasOf(p.cid), sp = A?.pix ? A.pix('idle', 0, false) : null;
      if (sp && sp.u32) {
        const ox = Math.round(pw / 2 - sp.ox + 4), oy = Math.round(ph - 2 - sp.oy);
        for (let yy = 0; yy < sp.h; yy++) for (let xx = 0; xx < sp.w; xx++) {
          const v = sp.u32[yy * sp.w + xx]; if (!(v >>> 24)) continue;
          const X = ox + xx, Y = oy + yy;
          if (X < 0 || Y < 0 || X >= pw || Y >= ph || !mask[Y * pw + X]) continue;
          const r = v & 255, gg = (v >>> 8) & 255, b = (v >>> 16) & 255, skin = yy >= 19 && r > 200 && gg > 150 && b < 170, i = (Y * pw + X) * 4;
          id.data[i] = skin ? 236 : 20; id.data[i + 1] = skin ? 120 : 4; id.data[i + 2] = skin ? 132 : 8;
        }
        p.eyeY = p.eyes ? null : Math.max(4, oy + Math.round(sp.oy - (G.D?.chars?.[p.cid]?.top || 40)) + 9);
      }
      const put = (x, y) => { if (x >= 0 && y >= 0 && x < pw && y < ph) { const i = (y * pw + x) * 4; id.data[i] = id.data[i + 1] = id.data[i + 2] = id.data[i + 3] = 255; } };
      for (let x = sk; x < pw; x++) put(x, 0);
      for (let x = 0; x < pw - sk; x++) put(x, ph - 1);
      for (let y = 0; y < ph; y++) { put(Math.round(sk * (1 - y / (ph - 1))), y); put(Math.round(pw - 1 - sk * (y / (ph - 1))), y); }
      c.g.putImageData(id, 0, 0); p.mask = mask; p.pw = pw; p.ph = ph; return c;
    },
    drawMemory(g, p) {
      const u = prog(p.t, 0, 0.25); let a = u;
      if (p.closeT != null) a *= clamp01(1 - (p.t - p.closeT) / p.fade);
      if (a <= 0) return;
      const x = p.x - Math.round((1 - ez(u, 'out3')) * 60), y = p.y, k = Math.floor(p.t * 14);
      g.save(); g.globalAlpha = a; g.drawImage(p.base, 0, 0, p.pw, p.ph, x, y, p.pw * 2, p.ph * 2);
      g.fillStyle = 'rgb(200,120,140)';
      for (let i = 0; i < 26; i++) {
        const rx = (hash(i, 5) * (p.pw + 30) + k * 7) % (p.pw + 30) - 15, ry = (hash(i, 6) * p.ph + k * 13 * (0.8 + 0.4 * hash(i, 7))) % p.ph;
        for (let s = 0; s < 5; s++) {
          const px = Math.floor(rx - s * 0.4), py = Math.floor(ry + s);
          if (px >= 0 && py >= 0 && px < p.pw && py < p.ph && p.mask[py * p.pw + px]) g.fillRect(x + px * 2, y + py * 2, 2, 2);
        }
      }
      if (Math.floor(p.t * 5) % 3) {
        g.fillStyle = 'rgb(255,60,60)';
        const ey = p.eyeY != null ? p.eyeY : p.ph - 44;
        for (const [ex, eyy] of (p.eyes || [[p.pw / 2 + 6, ey], [p.pw / 2 + 9, ey]])) g.fillRect(x + Math.round(ex) * 2, y + Math.round(eyy) * 2, 2, 2);
      }
      g.restore();
    },

    drawMisc(g, m) { if (m.kind === 'crash') this.drawCrash(g, m); else if (m.kind === 'photo') this.drawPhoto(g, m); else if (m.kind === 'tbc') this.drawTbc(g, m); },
    drawCrash(g, m) {
      const cr = UI().crash; if (!cr || !cr.plate) return;
      const pim = imgOf(cr.plate); if (!pim) return;
      const pw = cr.plate.w, ph = cr.plate.h, xs = UW - pw - 18, ys = UH - ph - 18;
      const fadeA = clamp01((0.47 + m.hold + 0.2 - m.t) / 0.2), x = Math.round(lerp(UW + 8, xs, ez(prog(m.t, 0, 0.2), 'out3'))), y = ys;
      g.save(); g.globalAlpha = fadeA; g.drawImage(pim, x, y);
      const slot = cr.plate.slot || [pw - (cr.dw || 24) - 14, Math.round((ph - (cr.dh || 26)) / 2), cr.dw || 24, cr.dh || 26];
      const sx = x + slot[0], sy = y + slot[1], sw = slot[2], sh = slot[3];
      const dig = n => { const key = (cr.digits || [])[n]; return key ? G.image(key) : null; };
      const oldIm = dig(m.from), newIm = dig(m.to);
      if (m.t < 0.47) {
        if (oldIm && G.ready(oldIm)) g.drawImage(oldIm, sx, sy);
        if (m.t >= 0.2) {
          g.fillStyle = '#e02030';
          for (let i = 0, L = Math.round((sw + 6) * prog(m.t, 0.2, 0.35)); i < L; i++) g.fillRect(sx - 3 + i, sy + sh - 4 - Math.round(i * (sh - 8) / (sw + 6)), 2, 2);
        }
      }
      if (m.t >= 0.35 && newIm && G.ready(newIm)) {
        const u = prog(m.t, 0.35, 0.47);
        blit(g, newIm, sx + sw / 2, sy + sh / 2 + Math.round((1 - u) * -10), { scale: 1.8 - 0.8 * ez(u, 'out'), alpha: Math.min(1, u * 3) });
        if (m.t < 0.55) { g.globalAlpha = fadeA * (1 - prog(m.t, 0.47, 0.55)); g.fillStyle = '#fff'; g.fillRect(sx - 2, sy - 2, sw + 4, sh + 4); }
      }
      g.restore();
    },
    drawPhoto(g, m) {
      const o = m.o, D = G.D || {};
      let im = null, fw = 16, fh = 20, nfr = 1;
      if (o.image) { im = G.image(o.image); if (G.ready(im)) { fw = im.naturalWidth; fh = im.naturalHeight; } }
      else if (D.props?.photo) { const pm = D.props.photo; im = G.image(pm.image); fw = pm.size[0]; fh = pm.size[1]; nfr = pm.frames || 1; }
      const dev = m.t - 0.25, fi = dev < 0.4 ? 0 : dev < 0.8 ? 1 : 2;
      const frame = Math.min(nfr - 1, m.frames[Math.min(m.frames.length - 1, fi)] || 0);
      const sc = Math.max(1, Math.floor(Math.min(120 / fw, 140 / fh))), pwid = fw * sc, phei = fh * sc, bx = 10, btop = 10, bbot = 30;
      const W2 = pwid + bx * 2, H2 = phei + btop + bbot, k = ez(prog(m.t, 0, 0.25), 'out3'), fade = clamp01((0.25 + 0.8 + m.hold + 0.2 - m.t) / 0.2);
      g.save(); g.globalAlpha = fade; g.translate(Math.round(UW / 2), Math.round(lerp(UH + H2, UH / 2 - 6, k)));
      g.rotate(lerp(-14, -3, k) * Math.PI / 180); g.imageSmoothingEnabled = false;
      g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(-W2 / 2 + 6, -H2 / 2 + 6, W2, H2);
      g.fillStyle = '#f4f0e6'; g.fillRect(-W2 / 2, -H2 / 2, W2, H2);
      g.fillStyle = '#d8d0c0'; g.fillRect(-W2 / 2, H2 / 2 - 2, W2, 2);
      const px0 = -W2 / 2 + bx, py0 = -H2 / 2 + btop;
      g.fillStyle = '#201828'; g.fillRect(px0, py0, pwid, phei);
      if (G.ready(im)) g.drawImage(im, o.image ? 0 : frame * fw, 0, fw, fh, px0, py0, pwid, phei);
      if (dev >= 0.8 && o.arrow && Math.floor(G.clk.ui * 4) % 4 !== 3) {
        const ax = px0 + o.arrow.x * sc, ay = py0 + o.arrow.y * sc, ang = -(o.arrow.angle || 0) * Math.PI / 180;
        const L = 26, ca = Math.cos(ang), sa = Math.sin(ang), tip = [ax, ay], tail = [ax - ca * L, ay - sa * L];
        for (const [col, wd] of [['#2a0008', 7], ['#ff3040', 4]]) {
          g.fillStyle = col;
          for (let i = 0; i <= 24; i++) g.fillRect(Math.round(lerp(tail[0], tip[0] - ca * 8, i / 24) - wd / 2), Math.round(lerp(tail[1], tip[1] - sa * 8, i / 24) - wd / 2), wd, wd);
          for (let r = 0; r < 12; r++) {
            const hx = tip[0] - ca * r, hy = tip[1] - sa * r, hw = r * 0.75 + wd / 2 - 2;
            g.fillRect(Math.round(hx - sa * hw - 1), Math.round(hy + ca * hw - 1), 3, 3);
            g.fillRect(Math.round(hx + sa * hw - 1), Math.round(hy - ca * hw - 1), 3, 3);
            g.fillRect(Math.round(hx - 1), Math.round(hy - 1), 3, 3);
          }
        }
      }
      if (dev >= 0.8 && dev < 0.95) { g.globalAlpha = fade * (1 - (dev - 0.8) / 0.15); g.fillStyle = '#fff'; g.fillRect(px0, py0, pwid, phei); }
      g.restore();
    },
    drawTbc(g, m) {
      const tb = UI().tbc, im = imgOf(tb), s0 = m.hit - 0.4;
      if (m.t < s0) return;
      const w = tb ? tb.w : 236, h = tb ? tb.h : 44, fx_ = UW - w - 18, fy = UH - h - 18, off = (1 - ez(prog(m.t, s0, m.hit), 'back')) * (w + 30);
      if (im) g.drawImage(im, Math.round(fx_ + off), fy);
      else f16().draw(g, 'To Be Continued', fx_ + off + w / 2, fy + 14, '#d8bc5c', { align: 'center', outline: '#24160a' });
    },

    drawVsWorld(wg, v) {
      if (v.valid && !v.valid()) return;
      const u = Math.max(0, v.t - v.pre), P = part();
      resetCtx(wg);
      wg.fillStyle = v.colours[1] || '#000'; wg.fillRect(0, 0, WW, WH);
      withPx(wg, Px => {
        fx('radial_burst_bg', Px, u, { cx: 160, cy: 96, colours: v.colours, n: 18, spin: 0.6 });
        fx('speedlines', Px, u, { cx: 160, cy: 96, style: 'radial', n: 36, colour: 'white', inner: 70, alpha: 0.4, seed: v.seed });
        G.px.poly?.(Px, [[0, 70], [320, 52], [320, 120], [0, 138]], [22, 10, 36]);
        if (G.px.line) { G.px.line(Px, 0, 69, 320, 51, '#ffffff', 1, 2); G.px.line(Px, 0, 139, 320, 121, '#ffffff', 1, 2); }
      });
      const s = ez(prog(u, 0, 0.09), 'out3'), en = v.enemy;
      const A = (P !== 3 && P !== 4 && (v.enemyPortrait || v.enemyPixel)) ? null : atlasOf(en.cid);
      if (v.enemyPixel) {
        if (P === 3) G.pixelCutins.draw(wg, v.enemyPixel, lerp(390, 248, s), 22, true);
        else if (P === 4) G.pixelCutins.draw(wg, v.enemyPixel, lerp(350, 240, s) - v.enemyPixel.w / 2, 173 - v.enemyPixel.h, true);
        else G.pixelCutins.draw(wg, v.enemyPixel, lerp(348, 244, s) - v.enemyPixel.w / 2, 91 - v.enemyPixel.h / 2, true);
      } else if (P === 3 && v.enemyHd) {
        const pt = v.enemyHd, sc = 3 / (pt.density || 1);
        drawHead(wg, pt, 0, lerp(350, 262, s) - pt.w * sc / 2, 96 - pt.h * sc / 2, sc, { outline: '#ffffff', ow: 1 });
      } else if (P === 4 && v.enemyHead) {
        const hd = v.enemyHead;
        drawHead(wg, hd, 0, lerp(350, 253, s) - hd.w / 2, 173 - hd.h, 1, { outline: '#ffffff', ow: 1 });
      } else if (v.enemyPortrait) {
        const hd = v.enemyPortrait;
        drawHead(wg, hd, 0, Math.round(lerp(348, 244, s) - hd.w / 2), 91 - Math.round(hd.h / 2), 1, { flip: true, outline: '#ffffff', ow: 1 });
      } else if (A) {
        const meta = G.D.chars[en.cid], centre = meta && meta.pivot && meta.cell && meta.pivot[1] < meta.cell[1] * 0.75;
        const baseY = en.y != null ? en.y : (centre ? 96 : 176), fr = en.frame != null ? en.frame : atlasFrame(A, en.anim, u);
        const gap = (meta ? meta.cell[0] : 40) * en.scale * 0.55;
        for (let i = 0; i < en.n; i++) A.draw(wg, en.anim, fr, Math.round(lerp(350, 262, s) - (i - (en.n - 1) / 2) * gap), baseY, { scale: en.scale, flip: true, outline: '#ffffff' });
      }
      if (v.heroPixel) {
        if (P === 3) G.pixelCutins.draw(wg, v.heroPixel, lerp(-70, 72, s), 22);
        else if (P === 4) G.pixelCutins.draw(wg, v.heroPixel, lerp(-24, 80, s) - v.heroPixel.w / 2, 173 - v.heroPixel.h);
        else G.pixelCutins.draw(wg, v.heroPixel, lerp(-24, 76, s) - v.heroPixel.w / 2, 91 - v.heroPixel.h / 2);
      } else if (v.hd) {
        const fr = u < 0.33 ? Math.floor(u * 10) % 2 : 0;
        if (P === 3) {
          const sc = 3 / (v.hd.density || 1);
          drawHead(wg, v.hd, fr, Math.round(lerp(-24, 56, s) - v.hd.w * sc / 2), 96 - Math.round(v.hd.h * sc / 2), sc, { outline: '#ffffff', ow: 1 });
        } else if (P === 4) {
          const cp = v.hd.remastered, sc = cp ? 1 : 3;
          drawHead(wg, v.hd, fr, lerp(-24, cp ? 67 : 56, s) - v.hd.w * sc / 2, cp ? 173 - v.hd.h : 96 - Math.round(v.hd.h * 1.5), sc, { outline: '#ffffff', ow: 1 });
        } else {
          const cx = v.heroPortrait ? 76 : 56, cy = v.heroPortrait ? 91 : 96, sc = v.heroPortrait ? 1 : 3;
          drawHead(wg, v.hd, fr, Math.round(lerp(-24, cx, s) - v.hd.w * sc / 2), cy - Math.round(v.hd.h * sc / 2), sc, { outline: '#ffffff', ow: 1 });
        }
      }
    },
    drawVsUI(g, v) {
      if (v.valid && !v.valid()) return;
      const u = v.t - v.pre;
      if (v.phase === 'pre') {
        const h = Math.round(ez(clamp01(v.t / v.pre), 'in') * 70);
        g.fillStyle = '#000'; g.fillRect(0, 0, UW, h); g.fillRect(0, UH - h, UW, h); return;
      }
      if (part() === 4 && v.phase === 'slam' && (v.heroPixel || v.enemyPixel)) {
        const cv = offCanvas2(); this.drawVsWorld(cv.g, v); g.imageSmoothingEnabled = false; g.drawImage(cv, 0, 0, UW, UH);
      }
      const m = v.meta, sh = u < 0.25 ? Math.round((hash(Math.floor(G.clk.ui * 30), 7) * 2 - 1) * (1 - u / 0.25) * 6) : 0;
      if (v.phase === 'slam') {
        const sc = ez(prog(u, 0, 0.09), 'back'), sc2 = ez(prog(u, 0.03, 0.12), 'back'), mark = UI().vs?.mark;
        if (sc > 0.05 && imgOf(mark)) blit(g, imgOf(mark), 322 + sh, 142, { scale: Math.max(0.05, sc) });
        if (sc2 > 0.05) {
          const name = imgOf(m.name);
          if (name) blit(g, name, 322 + sh, 200, { scale: Math.max(0.05, sc2) });
          else if (v.enemy.name) f16().draw(g, v.enemy.name, 322 + sh, 191, '#fff4cf', { align: 'center', outline: '#24132c' });
          if (imgOf(m.en)) blit(g, imgOf(m.en), 322 + sh, 230, { alpha: clamp01(sc2) });
        }
        if (u < 0.05) { g.fillStyle = 'rgba(255,255,255,' + (0.5 * (1 - u / 0.05)).toFixed(3) + ')'; g.fillRect(0, 0, UW, UH); }
      } else this.slashBandUI(g, prog(u, 0.93, 1.05), v.colours[0] || '#5a6a80');
    },
    slashBandUI(g, k, col) {
      const ta = Math.tan(22 * Math.PI / 180), span = UW + UH * ta + 160, pos = -UH * ta - 80 + span * k;
      for (let y = 0; y < UH; y += 2) {
        const e = pos - (UH - y) * ta;
        g.fillStyle = col; g.fillRect(Math.round(e - 70), y, 70, 2);
        g.fillStyle = '#fff'; g.fillRect(Math.round(e), y, 4, 2);
      }
    },

    renderCutin(c, t) {
      const cv = offCanvas(), g = cv.g, P = part();
      resetCtx(g);
      g.fillStyle = c.cols[c.cols.length - 1] || '#000'; g.fillRect(0, 0, WW, WH);
      withPx(g, Px => {
        if (c.bg === 'menace') fx('menace_bg', Px, t, { colours: c.cols, cx: 160, cy: 90, speed: 2.4 });
        else fx('radial_burst_bg', Px, t, { cx: 160, cy: 90, colours: c.cols, n: 18, spin: 0.9 });
        fx('speedlines', Px, t, { cx: 160, cy: 88, style: 'radial', n: 40, inner: 62, colour: 'white', alpha: 0.55, seed: c.seed });
      });
      const jx = Math.round(wob(t, 1.4, 13)), jy = Math.round(wob(t, 1, 17, 0.3));
      if (c.pixel) {
        if (P === 3) G.pixelCutins.draw(g, c.pixel, 160 + jx, 8 + jy);
        else G.pixelCutins.draw(g, c.pixel, (WW - c.pixel.w) / 2 + jx, (P === 4 ? 8 : 12) + jy);
        return cv;
      }
      const A = c.A, sm = c.sm || {};
      if (A && sm.kind !== 'vine') {
        const aura = { color: sm.aura || '#c080ff', alpha: 0.55, grow: 2, jitter: true, t };
        if (atlasHas(A, 'portrait')) A.draw(g, 'portrait', atlasFrame(A, 'portrait', t), 238 + jx, 182 + jy, { scale: 4, flip: true, aura });
        else A.draw(g, 'idle', atlasFrame(A, 'idle', t), 244 + jx, 232 + jy, { scale: 3, flip: true, aura });
      } else if (sm.kind === 'vine') {
        withPx(g, Px => { for (let i = 0; i < 4; i++) fx('vines', Px, 330, 30 + i * 36, 170 + i * 6, 60 + i * 24, t, 0, 0.3, { colour: 'purple', strands: 2, seed: i }); });
      }
      if (c.hd) {
        const fr = c.hd.imgs.length > 1 ? 1 : 0;
        const sc = P === 3 ? 4 / (c.hd.density || 1) : (c.hd.remastered || c.portrait) ? 1 : 4;
        drawHead(g, c.hd, fr, 20 - jx, (c.portrait ? 22 : 26) + jy, sc, { outline: '#ffffff', ow: 2 });
      }
      return cv;
    },
    drawCutinWorld(wg, c) {
      if (c.valid && !c.valid()) return;
      const t = c.t, cv = this.renderCutin(c, t), inK = clamp01(t / 0.12), outK = clamp01((t - (c.dur - 0.12)) / 0.12);
      if (inK >= 1 && outK <= 0) { wg.drawImage(cv, 0, 0); return; }
      drawWorldUnder(wg);
      const edge = c.edge || '#fff';
      for (let y = 0; y < WH; y++) {
        let xa = outK <= 0 ? 0 : Math.round(slashEdge(y, outK)), xb = outK <= 0 ? Math.round(slashEdge(y, inK)) : WW;
        xa = Math.max(0, xa); xb = Math.min(WW, xb);
        if (xb > xa) wg.drawImage(cv, xa, y, xb - xa, 1, xa, y, xb - xa, 1);
        const ex = outK <= 0 ? xb : xa;
        if (ex > -2 && ex < WW + 2) { wg.fillStyle = edge; wg.fillRect(ex - 1, y, 3, 1); wg.fillStyle = '#fff'; wg.fillRect(ex, y, 1, 1); }
      }
    },
    drawCutUI(g, c) {
      if (c.valid && !c.valid()) return;
      const t = c.t, P = part();
      if (P === 4 && c.pixel) {
        const cv = offCanvas2(); resetCtx(cv.g); this.drawCutinWorld(cv.g, c); g.imageSmoothingEnabled = false; g.drawImage(cv, 0, 0, UW, UH);
      }
      if (c.o.skillText) {
        if (P === 3 && G.jpFx?.drawSkill) { G.jpFx.drawSkill(g, c); return; }
        if (t < .12) return;
        const font = P === 4 ? (G.jpFx?.font(f16(), c.o.skillText) || f16()) : f16();
        const word = font.bake(c.o.skillText, '#fff2cb', { outline: '#25132c' });
        const scale = P === 4 ? Math.min(2, 600 / word.width) : 2;
        g.save(); g.globalAlpha = clamp01((c.dur - t) / .12);
        g.fillStyle = '#231428'; g.fillRect(0, 273, 640, 60);
        g.fillStyle = c.edge; g.fillRect(0, 273, 640, 2);
        g.drawImage(word, Math.round(320 - word.width * scale / 2), P === 4 ? Math.round(303 - word.height * scale / 2) : 287, word.width * scale, word.height * scale);
        g.restore(); return;
      }
      const m = c.title ? (UI().specials || {})[c.title] : null;
      if (c.title && !m && !c.noted) { c.noted = true; G.dbg?.missingImg?.add('ui/special/' + c.title); }
      const im = imgOf(m);
      if (!im || t < 0.12) return;
      const outA = clamp01((c.dur - t) / 0.12), sc = ez(prog(t, 0.14, 0.32), 'back'), cy = 304;
      g.save(); g.globalAlpha = outA; g.fillStyle = 'rgba(8,4,18,0.82)';
      g.beginPath(); g.moveTo(0, cy - 30); g.lineTo(UW, cy - 44); g.lineTo(UW, cy + 22); g.lineTo(0, cy + 36); g.fill();
      g.fillStyle = c.edge || '#fff';
      for (let x = 0; x < UW; x += 2) { g.fillRect(x, Math.round(cy - 30 - x * 14 / UW) - 2, 2, 2); g.fillRect(x, Math.round(cy + 36 - x * 14 / UW), 2, 2); }
      g.restore();
      if (sc > 0.05) blit(g, im, 320 + Math.round(wob(t, 1.5, 13)), cy - 4, { scale: Math.max(0.05, sc), alpha: outA });
    },

    drawEnemyCut(g, e) {
      if (e.valid && !e.valid()) return;
      const t = e.t, P = part(), cv = offCanvas2(), cg = cv.g;
      resetCtx(cg);
      cg.fillStyle = e.cols[e.cols.length - 1]; cg.fillRect(0, 0, WW, WH);
      withPx(cg, Px => {
        fx('radial_burst_bg', Px, t, { cx: 160, cy: 90, colours: e.cols, n: 18, spin: 0.9 });
        fx('speedlines', Px, t, { cx: 160, cy: 90, style: 'radial', n: 40, inner: 60, colour: 'white', alpha: 0.55, seed: e.seed });
      });
      const jx = Math.round(wob(t, 1.4, 13)), jy = Math.round(wob(t, 1, 17, 0.3));
      if (e.pixel) {
        if (P === 3) G.pixelCutins.draw(cg, e.pixel, 160 + jx, 8 + jy, true);
        else G.pixelCutins.draw(cg, e.pixel, (WW - e.pixel.w) / 2 + jx, (P === 4 ? 8 : 12) + jy, true);
      } else if (e.hd) {
        const sc = P === 3 ? 4 / (e.hd.density || 1) : (e.hd.remastered || e.portrait) ? 1 : 4;
        const cx = (P === 3 && e.standHd) ? 83 : 160, fr = e.hd.imgs.length > 1 ? Math.floor(t * 8) % 2 : 0;
        drawHead(cg, e.hd, fr, cx - Math.round(e.hd.w * sc / 2) + jx, 90 - Math.round(e.hd.h * sc / 2) + jy, sc, { outline: '#ffffff', ow: 2 });
      }
      if (P === 3 && !e.pixel && e.standHd) {
        const sc = 4 / (e.standHd.density || 1);
        drawHead(cg, e.standHd, 0, 238 - e.standHd.w * sc / 2 - jx, 90 - e.standHd.h * sc / 2 + jy, sc, { outline: '#ffffff', ow: 2 });
      }
      const inK = clamp01(t / 0.08), outK = clamp01((t - (e.dur - 0.08)) / 0.08);
      const upper = e.pixel ? (P === 3 ? 3 : P === 4 ? 4 : 8) : 44, lower = e.pixel ? 178 : 150, slope = e.pixel ? (P === 3 ? 2 : 4) : 14;
      const top = x => upper - slope * x / WW, bot = x => lower - slope * x / WW;
      for (let y = Math.floor(upper - slope); y <= lower; y++) {
        let xa = Math.max(0, Math.ceil((upper - y) * WW / slope)), xb = Math.min(WW, Math.floor((lower - y) * WW / slope) + 1);
        if (outK <= 0) { if (P !== 4 || inK < 1 || !e.pixel) xb = Math.min(xb, Math.round(slashEdge(y, inK))); }
        else xa = Math.max(xa, Math.round(slashEdge(y, outK)));
        if (xb > xa) g.drawImage(cv, xa, y, xb - xa, 1, xa * 2, y * 2, (xb - xa) * 2, 2);
      }
      const xr = outK <= 0 ? WW * inK + 60 : WW, xl = outK <= 0 ? 0 : WW * outK;
      g.fillStyle = '#fff';
      for (let x = Math.max(0, Math.floor(xl)); x < Math.min(WW, xr); x++) {
        g.fillRect(x * 2, Math.round(top(x)) * 2 - 2, 2, 2);
        g.fillRect(x * 2, Math.round(bot(x)) * 2 + 2, 2, 2);
      }
      if (P === 4 ? (e.pixel && e.o.skillText) : e.o.skillText) {
        this.drawCutUI(g, P === 4 ? { ...e, pixel: null, edge: e.cols[0] } : e);
        return;
      }
      const m = e.title ? (UI().titles || {})[e.title] : null;
      if (e.title && !m && !e.noted) { e.noted = true; G.dbg?.missingImg?.add('ui/title/' + e.title); }
      const im = imgOf(m);
      if (im && t > 0.08) blit(g, im, 320 + Math.round(wob(t, 1.5, 13)), 262, { scale: Math.max(0.05, ez(prog(t, 0.08, 0.22), 'back')), alpha: clamp01((e.dur - t) / 0.08) });
    },

    drawEyeWorld(wg, e) {
      const t = e.t, b0 = 54, b1 = 120;
      resetCtx(wg);
      wg.fillStyle = '#000'; wg.fillRect(0, 0, WW, WH);
      withPx(wg, P => {
        const cols = [[42, 32, 64], [74, 58, 106], [42, 32, 64]];
        for (let y = b0; y < b1; y++) {
          const u = (y - b0) / (b1 - b0), k = u < 0.5 ? u * 2 : (1 - u) * 2;
          const c = [0, 1, 2].map(i => Math.round(cols[0][i] + (cols[1][i] - cols[0][i]) * Math.round(k * 5) / 5));
          G.px.rect?.(P, 0, y, WW, 1, c);
        }
        fx('speedlines', P, t, { cx: 160, cy: 86, style: 'horizontal', n: 26, inner: 0, colour: '#8a7ab0', band: [b0, b1], alpha: 0.8 });
      });
      if (e.portrait) drawHead(wg, e.portrait, 0, 160 - Math.round(e.portrait.w / 2), 87 - Math.round(e.portrait.h / 2), 1);
      else if (e.hd) drawHead(wg, e.hd, e.hd.imgs.length > 1 ? 1 : 0, 160 - e.hd.w * 3, 87 - Math.round(e.hd.h * 13 / 32) * 6, 6);
      wg.fillStyle = '#000'; wg.fillRect(0, 0, WW, b0); wg.fillRect(0, b1 + 1, WW, WH - b1 - 1);
      wg.fillStyle = '#fff'; wg.fillRect(0, b0 - 1, WW, 1); wg.fillRect(0, b1, WW, 1);
      withPx(wg, P => {
        fx('glint', P, 172, 87, t, 0.05, { size: 9, dur: 0.45, accent: '#5cf0d0' });
        fx('glint', P, 212, 87, t, 0.09, { size: 7, dur: 0.4, accent: '#5cf0d0' });
      });
    },
  };
})();
