// 游戏内 UI（UI 层 640×360，版式照原工程 text.py）：对话 / 选项 / 旁白 / 提示 / 系统框 / 菜单 / 7 种 QTE / 插入层 / 黑边（技术约定 §4.10.1）
// ui.js 按顺序拆成 3 份，这是第 1 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).engine_ui || (window.JOJO_PARTS.engine_ui = { links: [] });

  const G = window.G;
  const task = G.runPromise || (f => new Promise(f));
  const UW = 640, UH = 360;
  const CPS = 18;              // 对话打字速度（字 / 秒）
  const NARR_CPS = 14.4;       // 旁白打字速度
  const POP = 0.12;            // 对话框弹出 / 推进延迟
  const BOX_X0 = 20, BOX_X1 = 620, BOX_H = 80, BOX_Y_BOTTOM = 272, BOX_Y_TOP = 12;
  const SEL = 'rgba(255,211,74,0.18)';
  const GOLD = '#ffd34a';

  // ---------------------------------------------------------------- 小工具
  // 和 源码\engine\core.py ease() 同一套公式（本地一份，免得依赖别人的别名）
  function ez(u, k = 'io') {
    u = u < 0 ? 0 : u > 1 ? 1 : u;
    switch (k) {
      case 'linear': return u;
      case 'in': return u * u;
      case 'out': return 1 - (1 - u) * (1 - u);
      case 'in3': return u * u * u;
      case 'out3': return 1 - (1 - u) * (1 - u) * (1 - u);
      case 'back': { const s = 1.70158, v = u - 1; return v * v * ((s + 1) * v + s) + 1; }
      case 'step': return u >= 1 ? 1 : 0;
      default: return u * u * (3 - 2 * u);
    }
  }
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const f16 = () => { if (!G.f16 && G.initFonts) G.initFonts(); return G.f16; };
  const f12 = () => { if (!G.f12 && G.initFonts) G.initFonts(); return G.f12; };
  const snd = (name, o) => (name && G.audio && G.audio.sfx ? G.audio.sfx(name, o) : null);
  const tsafe = () => { const T = G.touch; return T && T.on && T.safe ? T.safe : null; };
  const W = () => G.world || null;
  const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => v / 16 + 1 / 32);

  function nameOf(who) {
    if (!who) return '';
    const D = G.D || {};
    if (G.NAMES && G.NAMES[who]) return G.NAMES[who];
    if (D.heroes && D.heroes[who]) return D.heroes[who].short || D.heroes[who].cn;
    if (D.speakers && D.speakers[who]) return D.speakers[who].short;
    if (D.chars && D.chars[who]) return D.chars[who].name;
    return String(who);
  }
  function colorOf(who) {
    const D = G.D || {};
    if (who && D.heroes && D.heroes[who] && D.heroes[who].nameColor) return D.heroes[who].nameColor;
    if (who && D.speakers && D.speakers[who] && D.speakers[who].nameColor) return D.speakers[who].nameColor;
    return '#555566';
  }
  // 头像：G.head 返回 [第 0 帧, 第 1 帧?]；尺寸优先 G.headSize（非 32×32 的场景头像按它排版）
  function headOf(cid, expr) {
    if (!cid || !G.head || !(G.D && G.D.chars && G.D.chars[cid])) return null;
    const h = G.head(cid, expr || 'normal');
    if (!h) return null;
    const arr = Array.isArray(h) ? h.filter(Boolean) : [h];
    if (!arr.length) return null;
    let sz = G.headSize ? G.headSize(cid, expr || 'normal') : null;
    if (!sz) { const im = arr[0]; sz = [im.naturalWidth || im.width || 32, im.naturalHeight || im.height || 32]; }
    return { imgs: arr, w: sz[0], h: sz[1] };
  }
  function dialoguePortraitId(who, o) {
    if (o.portrait === false || !who) return null;
    return typeof o.portrait === 'string' ? o.portrait : who;
  }

  // 道具 / 场景专用图的帧（横向帧条），按 pivot 画到 (x, y)；meta 可以是 GAME_DATA.props / scene 里的条目
  function sheet(g, meta, frame, x, y, scale = 1, o = {}) {
    if (typeof meta === 'string') {
      const D = G.D || {};
      meta = meta.startsWith('scene:') ? (D.scene || {})[meta.slice(6)] : (D.props || {})[meta.replace(/^prop:/, '')];
    }
    if (!meta) return false;
    const im = G.image(meta.image);
    if (!G.ready(im)) return false;
    const [w, h] = meta.size || [im.naturalWidth, im.naturalHeight];
    const n = meta.frames || 1;
    const f = Math.max(0, Math.min(n - 1, frame | 0));
    const pv = o.anchor === 'tl' ? [0, 0] : (meta.pivot || [w / 2, h]);
    const flip = !!o.flip;
    const dx = Math.round(x - (flip ? w - pv[0] : pv[0]) * scale), dy = Math.round(y - pv[1] * scale);
    g.save();
    g.imageSmoothingEnabled = false;
    if (o.alpha != null) g.globalAlpha *= o.alpha;
    if (flip) { g.translate(dx + w * scale, dy); g.scale(-1, 1); g.drawImage(im, f * w, 0, w, h, 0, 0, w * scale, h * scale); }
    else g.drawImage(im, f * w, 0, w, h, dx, dy, w * scale, h * scale);
    g.restore();
    return true;
  }

  // 边缘泛红（抖动），拔肉芽钻入时用；17 档缓存，320×180 画好后 ×2 贴到 UI 层
  const edgeCache = [];
  function redEdge(g, alpha, color = [90, 0, 16]) {
    const q = Math.round(clamp01(alpha) * 16);
    if (q <= 0) return;
    let c = edgeCache[q];
    if (!c) {
      c = G.mkCanvas(320, 180);
      const id = c.g.createImageData(320, 180);
      const a = q / 16;
      for (let y = 0; y < 180; y++) {
        for (let x = 0; x < 320; x++) {
          const dx = (x - 159.5) / 160, dy = (y - 89.5) / 90;
          const d = Math.sqrt(dx * dx + dy * dy);
          const v = clamp01((d - 0.45) / 0.6) * a * 1.4;
          if (BAY[((y & 3) << 2) | (x & 3)] < v) {
            const i = (y * 320 + x) * 4;
            id.data[i] = color[0]; id.data[i + 1] = color[1]; id.data[i + 2] = color[2]; id.data[i + 3] = 255;
          }
        }
      }
      c.g.putImageData(id, 0, 0);
      edgeCache[q] = c;
    }
    g.save();
    g.imageSmoothingEnabled = false;
    g.drawImage(c, 0, 0, 320, 180, 0, 0, UW, UH);
    g.restore();
  }

  // 键帽小图标（QTE 提示）：圆角方块 + 字母
  function keyCap(g, x, y, label, on = false, size = 24) {
    const s = size;
    g.fillStyle = '#0c0a14'; g.fillRect(x - 1, y + 1, s + 2, s + 2);
    g.fillStyle = on ? '#ffe9a8' : '#e8e0f0'; g.fillRect(x, y, s, s - (on ? 0 : 2));
    g.fillStyle = on ? '#c89a20' : '#8a84a0'; g.fillRect(x, y + s - (on ? 2 : 4), s, 2);
    g.fillStyle = '#0c0a14';
    g.fillRect(x, y, 1, 1); g.fillRect(x + s - 1, y, 1, 1);
    const F = f16();
    F.draw(g, label, x + s / 2, y + (on ? 4 : 3), '#1a1020', { align: 'center' });
  }
  const KEYCAP = { attack: 'J', dodge: 'K', guard: 'L', special: 'U', ok: 'E' };

  // ---------------------------------------------------------------- QTE 默认参数（技术约定 §4.10.1）
  const QDEF = {
    mash: { label: '连按 J！', need: 8, time: 2, decay: 0 },
    timing: { label: '看准时机按 J！', speed: 1.1, zone: [0.42, 0.58], tries: 1, limit: null },
    rhythm: { label: '跟着节奏按 J！', notes: [], window: 0.16, travel: 1.6, pass: 0.6 },
    clash: { label: '连按 J！欧拉欧拉！', time: 4, push: 0.06, rate: 0.2, start: 0.5, colours: ['#b090ff', '#ffd040'] },
    press: { key: 'guard', window: 0.5, label: null, failOk: true, perfect: null },
    pluck: {
      label: '方向键对准，按住 J 拔！', speed: 60, r: 6, pullSec: 3, drillSec: 1.5, wobble: [2, 10], wobbleHz: 1.5, noise: 2,
      jump: { after: 0.5, every: 40 / 60, px: 8 }, finalMash: { need: 8, time: 1.4, decay: 0, label: '拔出来！' },
      bud: [160, 70], start: [196, 128],
    },
    aim: { label: '按住方向键稳住！', time: 6, need: 3, r: 10, drift: 18, jitter: 1 },
  };
  const PRESS_LABEL = { guard: 'L！', dodge: 'K！', attack: 'J！', special: 'U！' };

  // 注意：技术约定 §4.10.1 的字段表里同时有状态 notice 和方法 notice(o)，一个名字放不下两样——
  // 方法保留 G.ui.notice(o)（S.notice 转调它），状态放 G.ui.noticeBox；快照请用 G.ui.state()（下面）
  const ui = (G.ui = {
    dlg: null, choiceBox: null, narr: null, narrOut: null, hints: [], menu: null, noticeBox: null, qte: null,
    insertUI: null, letterbox: 0, letterboxTarget: 0,
    clashFails: {},           // clash 的 o.id → 失败次数（第 2 次起 push ×1.3）

    reset() {
      this.dlg = null; this.choiceBox = null; this.narr = null; this.narrOut = null; this.hints = []; this.menu = null;
      this.noticeBox = null; this.insertUI = null; this.letterbox = 0; this.letterboxTarget = 0;
      if (this.qte) this.endQteCleanup(this.qte);
      this.qte = null;
      if (G.uifx && G.uifx.clear) G.uifx.clear();
      if (G.hud && G.hud.reset) G.hud.reset();
    },
    blocking() {
      return !!(this.dlg || this.choiceBox || this.narr || this.menu || this.noticeBox || this.qte ||
        (G.uifx && G.uifx.chapter));
    },
    // 给 G.dbg.snapshot()（包 8）用的 UI 部分：字段名照技术约定 §6.2
    state() {
      const d = this.dlg, q = this.qte, n = this.narr;
      return {
        dlg: d ? d.text : null, dwho: d ? d.who : null, ddone: d ? d.shown >= d.pageLen[d.page] : false,
        dpage: d ? d.page : -1, dlen: d ? d.pages.length : 0,
        narr: n ? n.lines.join('') : null, nauto: n ? (n.auto || 0) : 0,
        choice: this.choiceBox ? this.choiceBox.options.slice() : null,
        notice: this.noticeBox ? [this.noticeBox.title || '', this.noticeBox.text || ''].join('') : null,
        menu: this.menu ? (this.menu.title || '') : null,
        menuItems: this.menu ? this.menu.options.map(String) : null,
        chapter: !!(G.uifx && G.uifx.chapter),
        qte: q ? {
          type: q.type, state: q.state, t: q.t, result: q.result, m: q.m, v: q.v, zone: q.zone || null,
          notes: q.notes || null, key: q.key || null, pull: q.pull || 0, drill: q.drill || 0,
          phase: q.phase || null, hold: !!q.hold,
        } : null,
        hint: this.hints.length ? this.hints[0].text : null,
      };
    },
    sheet, keyCap,

    // ============================================================ 对话
    async say(who, text, o = {}) {
      const cid = dialoguePortraitId(who, o), run = G.runId;
      const loading = cid && G.p5Portraits?.loadDialogue(cid, o.expr);
      if (loading) await loading;
      if (run !== G.runId) return;
      return task((res) => {
        if (this.dlg && this.dlg.res) { const r = this.dlg.res; this.dlg = null; r(); }
        const d = this.makeDlg(who, text == null ? '' : String(text), o);
        d.res = res;
        this.dlg = d;
        if (o.sfx) snd(o.sfx);
      });
    },
    makeDlg(who, text, o) {
      const F = f16();
      const name = o.name != null ? o.name : nameOf(who);
      const color = o.color || colorOf(who);
      // 没写 pos 时看地图定义的 dlgPos（第2章甲板 / 船上：人都站在画面下半、上面是空的天，对白默认放上面）
      const st = G.world && G.world.stage, def = st && st.def;
      // 第四部：平时对白在上面（人站在画面最下面），打架时 HUD 占着上面，就用 dlgPosFight（战斗里的对白都在暂停中）
      const dflt = def && (G.world.combat && def.dlgPosFight ? def.dlgPosFight : def.dlgPos);
      const pos = (o.pos || dflt) === 'top' ? 'top' : 'bottom';
      const y0 = pos === 'top' ? BOX_Y_TOP : BOX_Y_BOTTOM;
      const pcid = dialoguePortraitId(who, o);
      const head = pcid ? G.p5Portraits?.dialogue(pcid, o.expr) || headOf(pcid, o.expr) : null;
      const sc = head ? (head.h <= 34 ? 2 : 1) : 1;
      const px = BOX_X0 + 8, py = y0 + 8;
      const tx = head ? px + head.w * sc + 14 : BOX_X0 + 16;
      const lines = F.wrap(text, BOX_X1 - tx - 16);
      const pages = [];
      for (let i = 0; i < lines.length; i += 3) pages.push(lines.slice(i, i + 3));
      if (!pages.length) pages.push(['']);
      return {
        who, text, name, color, expr: o.expr || 'normal', head, sc, px, py, tx, pos, y0, pages,
        pageLen: pages.map((p) => p.join('').length), page: 0, shown: 0, t: 0, pt: 0, actor: o.actor || null,
        voice: who && G.audio && G.audio.voice ? G.audio.voice(who) : 1,
      };
    },

    // ============================================================ 选项
    choice(options, title, o = {}) {
      return task((res) => {
        this.choiceBox = { options: options.map(String), title: title || null, idx: o.idx || 0, res, t: 0, limit: o.limit || 0, disabled: o.disabled || [] };
        snd('pop', { vol: 0.5 });
      });
    },
    choiceLayout(c) {
      const F = f16();
      const w = Math.max(...c.options.map((s) => F.width(s))) + 44;
      const h = c.options.length * 24 + 12;
      let x = BOX_X1 - w;
      const S = tsafe();
      if (S && S.r) x = Math.min(x, S.r - w - 8);
      const y = this.dlg ? BOX_Y_BOTTOM - h - 10 : UH - h - 20;
      return { x: Math.round(x), y: Math.round(y), w, h };
    },

    // ============================================================ 旁白
    narrate(text, o = {}) {
      return task((res) => {
        const F = f16();
        const onBlack = !!o.onBlack;
        const pos = o.pos || (onBlack ? 'center' : 'top');
        const lines = F.wrap(text == null ? '' : String(text), 560);
        this.narrOut = null;
        this.narr = { lines, total: lines.join('').length, t: 0, shown: 0, res, auto: o.auto || 0, pos, onBlack };
      });
    },

    // ============================================================ 提示 / 系统框 / 菜单
    // hint(null / '') = 清掉提示（剧情里 S.hint(null) 用来收起；以前 String(null) 会显示成“null”）
    hint(text, dur = 4.5) { this.hints = text == null || text === '' ? [] : [{ text: String(text), t: 0, dur }]; },
    notice(o = {}) {
      return task((res) => {
        this.noticeBox = Object.assign({ t: 0, res }, o);
        snd('sparkle', { vol: 0.6 });
      });
    },
    showNotice(o) { return this.notice(o); },     // 银魂旧名
    openMenu(title, options, o = {}) {
      // horizontal 由场景自行绘制，hit(tap, menu) 返回命中项；默认菜单继续使用原来的竖排框。
      return task((res) => {
        this.menu = Object.assign({ title: title || null, options, idx: o.idx || 0, res, t: 0 }, o);
        this.menu.options = options;
      });
    },
    menuLayout(m) {
      const F = f16();
      const tw = m.title ? F.width(m.title) : 0;
      const iw = Math.max(0, ...m.options.map((s) => F.width(String(s))));
      const w = Math.max(tw, iw + 40) + 60;
      const h = (m.title ? 46 : 16) + m.options.length * 26 + (m.note ? 24 : 0) + 12;
      const x = Math.round((UW - w) / 2), y = Math.round(Math.max(4, Math.min(UH - h - 4, m.y == null ? (UH - h) / 2 : m.y)));
      return { x, y, w, h, oy: y + (m.title ? 46 : 16) };
    },

    // ============================================================ QTE
    startQte(o = {}) {
      return task((res) => {
        if (this.qte) this.finishQte(this.qte, true);
        const type = QDEF[o.type] ? o.type : 'mash';
        const q = Object.assign({}, QDEF[type], o, { type });
        if (type === 'pluck') {
          q.jump = Object.assign({}, QDEF.pluck.jump, o.jump || {});
          q.finalMash = Object.assign({}, QDEF.pluck.finalMash, o.finalMash || {});
          q.wobble = (o.wobble || QDEF.pluck.wobble).slice();
        }
        Object.assign(q, { t: 0, res, result: null, endT: 0, state: 'run', m: 0, v: 0, presses: 0, holdAcc: 0, judged: [], misses: 0, flash: 0, pull: 0, drill: 0 });
        if (type === 'clash') {
          q.v = q.start;
          if (q.id && (this.clashFails[q.id] || 0) >= 1) q.push *= 1.3;
        } else if (type === 'rhythm') {
          q.state = 'run'; q.notesState = q.notes.map(() => 0);
        } else if (type === 'press') {
          q.label = q.label || PRESS_LABEL[q.key] || '按键！';
          const p = q.perfect || 0;
          q.nowT = q.at != null ? q.at : Math.max(p, q.window - p);
          q.deadline = Math.max(q.window, q.nowT + p);
        } else if (type === 'pluck') {
          q.aim = { x: q.start[0], y: q.start[1] };
          q.budPos = { x: q.bud[0], y: q.bud[1] };
          q.jumpOff = { x: 0, y: 0 }; q.nextJump = 0; q.relaxed = false; q.wobbleK = 1; q.phase = 'pull'; q.resets = 0;
          q.m = [q.aim.x - q.budPos.x, q.aim.y - q.budPos.y];
          q.fm = null;
          const Wd = W();
          if (Wd) {
            q.prevInsert = Wd.insert || null;
            Wd.insert = { draw: (wg, t) => this.drawPluckWorld(wg, q, t), t0: G.clk.ui, clock: 'ui', qte: true };
          }
        } else if (type === 'aim') {
          q.p = { x: q.start ? q.start[0] : 0, y: q.start ? q.start[1] : 0 }; q.acc = 0; q.m = [q.p.x, q.p.y]; q.dir = Math.random() * Math.PI * 2;
        }
        const Wd = W();
        if (Wd && Wd.combat && !Wd.cine) { Wd.cine = { by: 'qte' }; q.cineSet = true; }
        this.qte = q;
        if (G.dbg && G.dbg.ev) G.dbg.ev('qte_start', { type });
      });
    },
    // 结束：显示结果后由 updateQte 调；force = 被新的 QTE 顶掉
    finishQte(q, force) {
      this.endQteCleanup(q);
      if (this.qte === q) this.qte = null;
      const I = G.input;
      if (I) { if (I.lockOk) I.lockOk(0.6); if (I.consumeOk) I.consumeOk(); }
      const out = q.result == null ? (q.type === 'press' ? 'miss' : false) : q.result;
      if (G.dbg && G.dbg.ev) G.dbg.ev('qte', { type: q.type, result: out });
      const Wd = W();
      if (Wd && Wd.fight && Wd.fight.emit) Wd.fight.emit('qte', { type: q.type, result: out });
      if (!force || q.res) q.res(out);
    },
    endQteCleanup(q) {
      const Wd = W();
      if (!Wd) return;
      if (q.cineSet && Wd.cine && Wd.cine.by === 'qte') Wd.cine = null;
      q.cineSet = false;
      if (q.type === 'pluck' && Wd.insert && Wd.insert.qte) Wd.insert = q.prevInsert || null;
    },
    qteOk(q) {
      if (q.type === 'press') return q.result === 'perfect' || q.result === 'ok';
      if (q.result && typeof q.result === 'object') return q.result.hits >= q.result.total * (q.pass || 0.6);
      return q.result === true;
    },
    // 连按输入：J / Enter / 点屏（mashHit）；设置「连打 QTE 改成按住 J」时按住 J = 每秒 6 次
    mashPresses(q, dt) {
      const I = G.input;
      let n = 0;
      if (I.mashHit && I.mashHit()) { n++; if (I.consume) I.consume('attack'); if (I.consumeOk) I.consumeOk(); }
      if (G.settings && G.settings.mashHold && I.isDown && I.isDown('attack')) {
        q.holdAcc += dt * 6;
        while (q.holdAcc >= 1) { q.holdAcc -= 1; n++; }
      } else q.holdAcc = 0;
      return n;
    },

    // ============================================================ 每帧
    update(dt) {
      const I = G.input;
      this.letterbox += (this.letterboxTarget - this.letterbox) * Math.min(1, dt * 6);
      if (this.insertUI && this.insertUI.t0 == null) this.insertUI.t0 = G.clk.ui;
      for (const h of this.hints) h.t += dt;
      this.hints = this.hints.filter((h) => h.t < h.dur);
      if (this.narrOut) { this.narrOut.out += dt; if (this.narrOut.out >= 0.25) this.narrOut = null; }
      if (G.uifx && G.uifx.update) G.uifx.update(dt);
      if (G.hud && G.hud.update) G.hud.update(dt);
      if (!I) return;
      if (this.menu) { this.updateMenu(dt); return; }
      if (G.uifx && G.uifx.chapter) return;
      if (this.noticeBox) {
        const n = this.noticeBox;
        n.t += dt;
        const ready = n.t >= Math.max(0.6, n.minT || 0);
        if (ready && (n.auto || I.okHit())) { I.consumeOk(); const r = n.res; this.noticeBox = null; snd('menu_confirm', { vol: 0.5 }); r(); }
        return;
      }
      if (this.qte && !this.qte.hold) { this.updateQte(dt); return; }
      if (this.choiceBox) { this.updateChoice(dt); return; }
      if (this.dlg) { this.updateDlg(dt); return; }
      if (this.narr) this.updateNarr(dt);
    },
    updateMenu(dt) {
      const I = G.input, m = this.menu;
      m.t += dt;
      const n = m.options.length;
      if (I.tap) {
        if (m.horizontal) {
          const item = m.hit ? m.hit(I.tap, m) : -1;
          // 点哪项就进哪项：原来第一下只移高亮，233 审核员以为点不动（2026-11-30 被拒）。空白只消耗点击，避免退出标题菜单。
          if (Number.isInteger(item) && item >= 0 && item < n) m.idx = item;
          else I.consumeOk();
        } else {
          const L = this.menuLayout(m), t = I.tap;
          const row = Math.floor((t.y - (L.oy - 4)) / 26);
          const inBox = t.x >= L.x && t.x <= L.x + L.w && t.y >= L.y && t.y <= L.y + L.h;
          if (inBox && row >= 0 && row < n) m.idx = row;
          else {
            I.consume('ok');
            if (!inBox && m.escIndex != null) { this.closeMenu(m.escIndex, 'menu_cancel'); return; }
          }
        }
      }
      if (I.hit('up') || (m.horizontal && I.hit('left'))) { m.idx = (m.idx + n - 1) % n; snd('menu_move', { vol: 0.5 }); }
      if (I.hit('down') || (m.horizontal && I.hit('right'))) { m.idx = (m.idx + 1) % n; snd('menu_move', { vol: 0.5 }); }
      if (!m.horizontal && m.onKey && (I.hit('left') || I.hit('right'))) {
        const dir = I.hit('left') ? -1 : 1;
        if (m.onKey(m.idx, dir, m) !== false) snd('menu_move', { vol: 0.5, rate: dir < 0 ? 0.9 : 1.1 });
      }
      if (I.okHit() && m.t > 0.08) { I.consumeOk(); if (!(m.disabled || []).includes(m.idx)) this.closeMenu(m.idx, 'menu_confirm'); }
      else if ((I.hit('pause') || I.hit('back')) && m.escIndex != null) {
        I.consume('pause'); I.consume('back'); this.closeMenu(m.escIndex, 'menu_cancel');
      }
    },
    closeMenu(i, sound) {
      const m = this.menu;
      this.menu = null;
      snd(sound, { vol: 0.6 });
      m.res(i);
    },
    updateChoice(dt) {
      const I = G.input, c = this.choiceBox;
      c.t += dt;
      const n = c.options.length;
      if (c.limit && c.t >= c.limit) { this.choiceBox = null; c.res(-1); return; }
      if (I.tap) {
        const L = this.choiceLayout(c), t = I.tap;
        const row = Math.floor((t.y - (L.y + 6)) / 24);
        if (t.x >= L.x - 4 && t.x <= L.x + L.w + 4 && row >= 0 && row < n) c.idx = row;
        else I.consume('ok');
      }
      if (I.hit('up')) { c.idx = (c.idx + n - 1) % n; snd('menu_move', { vol: 0.5 }); }
      if (I.hit('down')) { c.idx = (c.idx + 1) % n; snd('menu_move', { vol: 0.5 }); }
      if (I.okHit() && c.t > 0.12) {
        I.consumeOk();
        if (!(c.disabled || []).includes(c.idx)) {
          const r = c.res, i = c.idx; this.choiceBox = null; snd('menu_confirm', { vol: 0.6 }); r(i);
        }
      }
    },
  });

  Object.assign(P, {
    G, UW, UH, CPS, NARR_CPS, POP, BOX_X0, BOX_X1, BOX_H, BOX_Y_TOP, SEL, GOLD, ez, clamp01, f16,
    f12, snd, tsafe, headOf, sheet, redEdge, keyCap, KEYCAP, QDEF, ui,
  });
})();
