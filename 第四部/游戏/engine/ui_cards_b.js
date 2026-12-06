// ui_cards.js 按顺序拆成 4 份，这是第 2 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).engine_ui_cards || (window.JOJO_PARTS.engine_ui_cards = { links: [] });
  const {
    G, task, UW, snd, UI, hash, mix, headOf, hasHead, isActor, setInsert, clearInsert, standOf,
    standMeta, atlasOf,
  } = P;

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
      const enemy = typeof o.enemy === 'string' ? { cid: o.enemy } : o.enemy;
      const loading = [G.loadRemasteredPortrait(o.hero, 'vs'),
        (enemy?.n ?? 1) === 1 && G.loadRemasteredPortrait(enemy?.cid, 'vs')];
      if (loading.some(Boolean)) await task((res, rej) => { Promise.all(loading).then(res, rej); });
      return task((res) => {
        const meta = (UI().vs || {})[key] || {};
        const colours = o.colours || meta.colours || ['#5a6a80', '#2a3040'];
        let en = o.enemy;
        if (typeof en === 'string') en = { cid: en };
        en = Object.assign({ anim: 'idle', scale: 3, n: 1 }, en || {});
        const v = { key, meta, colours, hero: o.hero, enemy: en, t: 0, pre: 0.26, res, phase: 'pre', seed: (hash(key ? key.length : 0, 3) * 97) | 0 };
        v.hd = G.remasteredPortrait?.(o.hero, 'vs') || headOf(o.hero, hasHead(o.hero, 'angry') ? 'angry' : 'normal');
        v.enemyHead = en.n === 1 && G.remasteredPortrait?.(en.cid, 'vs');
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
      const pcid = typeof o.portrait === 'string' ? o.portrait : o.cid;
      const loading = o.portrait !== false && G.loadRemasteredPortrait(pcid, 'cutin');
      if (loading) await task((res, rej) => { loading.then(res, rej); });
      return task((res) => {
        const cid = o.cid;
        const stand = o.stand || standOf(cid);
        const sm = standMeta(stand) || {};
        const hero = (G.D && G.D.heroes && G.D.heroes[cid]) || {};
        const cols = o.colours || hero.burst || [mix(sm.aura || '#8060ff', '#000000', 0.6), mix(sm.aura || '#8060ff', '#000000', 0.25)];
        const c = { o, cid, stand, sm, cols, t: 0, dur: o.dur || 0.92, res, bg: o.bg || 'radial', title: o.title, seed: (cid || '').length + 5 };
        c.hd = o.portrait === false ? null : G.remasteredPortrait?.(pcid, 'cutin')
          || headOf(pcid, o.expr || (hasHead(cid, 'angry') ? 'angry' : 'normal'));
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
      const cid = o.portrait || o.cid;
      const loading = G.loadRemasteredPortrait(cid, 'cutin');
      if (loading) await task((res, rej) => { loading.then(res, rej); });
      return task((res) => {
        const sm = standMeta(o.stand) || {};
        const base = sm.card || '#e04060';
        const cols = o.colours || [mix(base, '#000000', 0.35), mix(base, '#000000', 0.75)];
        const e = { o, cols, t: 0, dur: o.dur || 0.6, res, title: o.title, seed: 11 };
        e.hd = G.remasteredPortrait?.(cid, 'cutin') || headOf(cid, o.expr);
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
  });

  Object.assign(P, {
    uifx,
  });
})();
