// HUD（UI 层 640×360）：队长面板（血条 + 能量条）、队伍行、探索头像条（灰 / 问号）、Boss 条（阶段刻度）、教学进度格、
// 计时、环境槽、连击数、头顶标记（表情 / 互动提示 / 小血条 / 替身调查 U）（技术约定 §4.10.3）
'use strict';
(function () {
  const G = window.G;
  const UW = 640;
  const LOW = 0.25;            // 低血线（= CFG.lowHp，规划 §3.7 第 12 条）
  const TAG_DY = 40;
  const LEADER_HEIGHT = 30;
  const FIRST_ALLY_Y = 8 + LEADER_HEIGHT + 6;
  const ALLY_ROW = 30;

  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const f16 = () => { if (!G.f16 && G.initFonts) G.initFonts(); return G.f16; };
  const f12 = () => { if (!G.f12 && G.initFonts) G.initFonts(); return G.f12; };
  const snd = (name, o) => (name && G.audio && G.audio.sfx ? G.audio.sfx(name, o) : null);
  const box = (g, x0, y0, x1, y1, o) => (G.ui && G.ui.box ? G.ui.box(g, x0, y0, x1, y1, o) : null);
  const W = () => G.world || null;
  function practiceOffset() {
    return W()?.fight?.spec?.practice ? 40 : 0;
  }
  function tagOffset() {
    return Math.max(G.uifx?.tagKey && !W()?.combat ? TAG_DY : 0, practiceOffset());
  }
  function partyRows(w) {
    const list = w?.fight?.spec.singleActive ? G.party.members : w?.allies?.() || [];
    return list.filter(a => a && a !== w?.player);
  }
  function centerBoss(hud) {
    const w = W();
    if (!hud.on || !w?.combat) return null;
    const eligible = a => a?.boss && a.team === 'enemy' && a.maxHp > 0 && a.hp > 0 && !a.dead && !a.remove;
    return eligible(hud.boss) ? hud.boss : (w.stage?.actors || []).find(eligible) || null;
  }
  const tsafe = () => { const T = G.touch; return T && T.on && T.safe ? T.safe : null; };
  function mix(a, b, k) {
    if (G.mixHex) return G.mixHex(a, b, k);
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    const c = [16, 8, 0].map((s) => Math.round(((pa >> s) & 255) * (1 - k) + ((pb >> s) & 255) * k));
    return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
  }
  function w2u(x, y, z = 0) {
    if (G.cam && G.cam.w2u) {
      const r = G.cam.w2u(x, y, z);
      if (Array.isArray(r)) return { x: r[0], y: r[1] };
      if (r) return { x: r.x, y: r.y };
    }
    return { x: (x - ((G.cam && G.cam.x) || 0)) * 2, y: (y - z - ((G.cam && G.cam.y) || 0)) * 2 };
  }
  const headY = (a) => (typeof a.headY === 'function' ? a.headY() : a.y - (a.z || 0) - (a.top || 40) * (a.scale || 1));
  function hasHead(cid, expr) {
    const c = G.D && G.D.chars && G.D.chars[cid];
    return !!(c && c.heads && (c.heads[expr] || (c.headAlias && c.headAlias[expr] && c.heads[c.headAlias[expr]])));
  }
  const PART = Number(typeof document !== 'undefined' && document.documentElement?.dataset?.part) || 3;
  function headImg(cid, expr = 'normal') {
    if (PART !== 4) {
      const face = G.D?.hudFaces?.[cid];
      if (!face?.front || !face.image) return null;
      const im = G.image(face.image);
      return G.ready(im) ? im : null;
    }
    const portrait = G.D?.hudPortraits?.[cid];
    if (portrait) {
      const image = G.image(portrait.image);
      if (image && G.ready(image)) return image;
    }
    if (!G.head || !(G.D && G.D.chars && G.D.chars[cid])) return null;
    if (expr !== 'normal' && !hasHead(cid, expr)) expr = 'normal';
    const h = G.head(cid, expr);
    const im = Array.isArray(h) ? h[0] : h;
    return im && G.ready(im) ? im : null;
  }
  function faceFrame(g, cid, x, y, size, colour = '#d5bb70') {
    g.fillStyle = '#090713'; g.fillRect(x - 2, y - 2, size + 4, size + 4);
    g.fillStyle = colour; g.fillRect(x - 1, y - 1, size + 2, size + 2);
    g.fillStyle = '#282446'; g.fillRect(x, y, size, size);
    const im = headImg(cid);
    if (!im) return;
    if (PART === 3 && G.drawPortrait) G.drawPortrait(g, im, x, y, size);
    else g.drawImage(im, x, y, size, size);
  }
  function auraOf(a) {
    const D = G.D || {};
    const sid = (a && a.standId) || (a && D.heroes && D.heroes[a.cid] && D.heroes[a.cid].stand);
    return (sid && D.stands && D.stands[sid] && D.stands[sid].aura) || '#b090ff';
  }
  function nameOf(a) {
    const D = G.D || {};
    if (!a) return '';
    if (G.NAMES && G.NAMES[a.cid]) return G.NAMES[a.cid];
    if (D.heroes && D.heroes[a.cid]) return D.heroes[a.cid].short;
    return a.name || (D.chars && D.chars[a.cid] && D.chars[a.cid].name) || a.cid || '';
  }
  // 灰度 / 黑剪影头像（探索头像条的 gray / unknown），缓存
  const variants = new Map();
  function variant(im, kind) {
    const key = kind + '|' + im.src.length + '|' + im.src.slice(-32);
    let c = variants.get(key);
    if (c) return c;
    const w = im.naturalWidth, h = im.naturalHeight;
    if (kind === 'gray') {
      c = G.mkCanvas(w, h, true);
      c.g.drawImage(im, 0, 0);
      const id = c.g.getImageData(0, 0, w, h), d = id.data;
      for (let i = 0; i < d.length; i += 4) {
        const l = Math.round((d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) * 0.6 + 20);
        d[i] = d[i + 1] = d[i + 2] = l;
      }
      c.g.putImageData(id, 0, 0);
    } else {
      c = G.mkCanvas(w, h);
      c.g.drawImage(im, 0, 0);
      c.g.globalCompositeOperation = 'source-in';
      c.g.fillStyle = '#0a0610'; c.g.fillRect(0, 0, w, h);
    }
    variants.set(key, c);
    return c;
  }
  // 条（带黑底框与高光）
  function bar(g, x, y, w, h, k, col, back = '#2a2030') {
    k = clamp01(k);
    g.fillStyle = '#0c0a14'; g.fillRect(x - 1, y - 1, w + 2, h + 2);
    g.fillStyle = back; g.fillRect(x, y, w, h);
    g.fillStyle = col; g.fillRect(x, y, Math.round(w * k), h);
    if (h >= 3) { g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x, y, Math.round(w * k), 1); }
  }
  // 残条：掉血后白色残条停 0.12 s、再 0.4 s 缩回
  const trails = new WeakMap();
  function trailOf(obj, k, dt) {
    let s = trails.get(obj);
    if (!s) { s = { v: k, from: k, hold: 0, u: 1 }; trails.set(obj, s); }
    if (k > s.v) { s.v = k; s.u = 1; }
    else if (k < s.v - 1e-6) {
      if (s.u >= 1) { s.from = s.v; s.u = 0; s.hold = 0.12; }
      if (s.hold > 0) s.hold -= dt;
      else { s.u = Math.min(1, s.u + dt / 0.4); s.v = Math.max(k, s.from + (k - s.from) * s.u); }
    }
    return s.v;
  }

  const hud = (G.hud = {
    portrait: headImg, faceFrame,
    on: false, boss: null, timer: null, gauge: null,
    combo: { n: 0, t: 0, word: null, pop: 0 },
    steps: null,
    energyFlashT: 0, stripA: 0, lastDone: 0, stepFlashT: 0, lastWorld: 0, objHit: new WeakMap(), _dt: 0,

    reset() {
      this.on = false; this.boss = null; this.timer = null; this.gauge = null; this.steps = null;
      this.combo = { n: 0, t: 0, word: null, pop: 0 };
      this.energyFlashT = 0; this.lastDone = 0; this.stepFlashT = 0;
    },
    // 连击：combat 每次我方命中调；word = 连打拟声（ORA / HORA / MUDA），'' = 只写「×N」，不给 = 「N HIT」
    comboHit(word) {
      const c = this.combo;
      c.n++; c.t = 0; c.pop = 0.1;
      c.word = word == null ? null : (G.jpFx?.text(word) || word);
    },
    // 能量满的那一刻（combat 调）：meter_full 一次 + 能量条右端闪光
    flashEnergy() {
      this.energyFlashT = 0.6;
      snd('meter_full', { vol: 0.8 });
    },
    // 顶部 HUD 占到哪一行（UI y），提示框躲开它
    topBottom() {
      if (!this.on) return 0;
      const n = partyRows(W()).length;
      const playerBottom = (n ? FIRST_ALLY_Y + ALLY_ROW * (n - 1) + 28 : 8 + LEADER_HEIGHT) + tagOffset();
      const boss = centerBoss(this);
      const po = practiceOffset();
      const centerBottom = this.steps ? (boss ? 86 : 39) + po : boss ? 44 + po : po;
      return Math.max(playerBottom, centerBottom);
    },

    update(dt) {
      this._dt = dt;
      // 连击计时按 world 时钟（顿帧期间不归零），60f 没打中归零
      const now = G.clk ? G.clk.world : 0;
      const dw = Math.max(0, Math.min(0.1, now - this.lastWorld));
      this.lastWorld = now;
      const c = this.combo;
      if (c.n > 0) { c.t += dw; if (c.t >= 1.0) { c.n = 0; c.word = null; } }
      if (c.pop > 0) c.pop = Math.max(0, c.pop - dt);
      if (this.energyFlashT > 0) this.energyFlashT = Math.max(0, this.energyFlashT - dt);
      if (this.steps) {
        if (this.steps.done > this.lastDone) this.stepFlashT = 0.3;
        this.lastDone = this.steps.done;
      } else this.lastDone = 0;
      if (this.stepFlashT > 0) this.stepFlashT = Math.max(0, this.stepFlashT - dt);
      const Wd = W();
      const party = G.party && G.party.members ? G.party.members : [];
      const want = !this.on && Wd && Wd.stage && Wd.free && !(G.S && G.S.busy) && !Wd.combat && !Wd.insert && party.length >= 2 &&
        !(G.ui && G.ui.letterbox > 1);
      this.stripA = clamp01(this.stripA + (want ? dt : -dt) * 6);
    },

    draw(g) {
      g.imageSmoothingEnabled = false;
      if (this.stripA > 0) this.drawStrip(g, this.stripA);
      if (!this.on) return;
      const Wd = W();
      const dy = tagOffset();
      const p = Wd && Wd.player;
      if (p) this.drawLeader(g, p, dy);
      this.drawAllies(g, dy);
      const boss = centerBoss(this);
      const po = practiceOffset();
      if (boss) this.drawBoss(g, boss, po);
      if (this.steps) this.drawSteps(g, (boss ? 45 : 0) + po);
      this.drawTimerGauge(g);
      this.drawCombo(g);
      G.enemyUltimate?.banner(g);
      if (Wd?.combat) Wd.fight?.spec.skills?.drawHud?.(g, Wd.fight);
    },

    // ------------------------------------------------------------ 队长面板
    drawLeader(g, p, dy) {
      const F = f12();
      const y0 = 8 + dy, x = 39, w = 153;
      box(g, 8, y0, 204, y0 + LEADER_HEIGHT);
      const k = p.maxHp ? clamp01(p.hp / p.maxHp) : 0;
      const low = k < LOW;
      const sh = low ? Math.round(Math.sin(G.clk.ui * 40)) : 0;
      if (PART !== 4) {
        faceFrame(g, p.cid, 13 + sh, y0 + 4, 21);
      } else {
        const im = headImg(p.cid, low && hasHead(p.cid, 'hurt') ? 'hurt' : 'normal');
        g.fillStyle = '#c8b070'; g.fillRect(12, y0 + 3, 23, 23);
        g.fillStyle = '#282446'; g.fillRect(13, y0 + 4, 21, 21);
        if (im) { g.save(); g.beginPath(); g.rect(13, y0 + 4, 21, 21); g.clip(); g.drawImage(im, 0, 0, 32, 32, 13 + sh, y0 + 4, 21, 21); g.restore(); }
      }
      const amount = Math.max(0, Math.ceil(p.hp)) + '/' + p.maxHp;
      const nameWidth = w - F.width(amount) - 6;
      g.save();
      g.beginPath();
      g.rect(x - 1, y0, nameWidth + 1, 15);
      g.clip();
      F.draw(g, nameOf(p), x, y0 + 1, '#fff', { outline: '#000' });
      g.restore();
      F.draw(g, amount, x + w, y0 + 1, low ? '#ff9a80' : '#cfc8dc', { align: 'right', outline: '#000' });

      const hpY = y0 + 16;
      const hpCol = low ? (Math.floor(G.clk.ui * 4) % 2 ? '#ff6040' : '#ff8a60') : '#e8c440';
      bar(g, x, hpY, w, 4, trailOf(p, k, this._dt), '#fff');
      g.fillStyle = hpCol;
      g.fillRect(x, hpY, Math.round(w * k), 4);
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.fillRect(x, hpY, Math.round(w * k), 1);
      G.combatStatus?.shield(g,p,x,hpY,w,4);

      const aura = auraOf(p);
      const ek = p.energyMax ? (p.energy || 0) / p.energyMax : 0;
      const full = ek >= 1;
      const t = G.clk.ui, energyY = y0 + 23;
      const ecol = full && Math.floor(t * 4) % 2 ? mix(aura, '#ffffff', 0.5) : aura;
      bar(g, x, energyY, w, 3, ek, ecol, '#1c1430');
      g.fillStyle = 'rgba(0,0,0,0.45)';
      for (let i = 1; i < 4; i++) g.fillRect(x + Math.round(i * w / 4), energyY, 1, 3);
      if (full) {
        f12().draw(g, 'U', 195, energyY - 6, Math.floor(t * 4) % 2 ? '#ffe040' : '#fff', { outline: '#3a1a60' });
      }
      if (this.energyFlashT > 0) {
        g.fillStyle = 'rgba(255,255,255,' + (this.energyFlashT / 0.6 * 0.8).toFixed(3) + ')';
        g.fillRect(x - 1, energyY - 1, w + 2, 5);
      }
      // 剧情专用 U 的提示窗口开着：能量条右边写「按 U！」（f12 金字）
      const fight = W() && W().fight;
      if (PART === 3 && fight && fight.assist && G.combat?.CFG) {
        const pct = Math.round((1 - G.combat.assistTotal(Math.max(1, fight.assistLevel || 1))) * 100);
        f12().draw(g, '放水 -' + pct + '%', 262, 52, '#ffd83c', { outline: '#3a0a00' });
      }
      if (fight && (fight.storyU || (PART <= 4 && p.energy >= 100))) {
        const sp = fight.spec?.kitOverride?.[p.cid]?.special || p.kit?.special || G.KITS[p.cid]?.special;
        const prompt = G.jpFx?.prompt(sp, p) || (sp && sp.prompt) || '按 U！';
        const font = G.jpFx?.font(f12(), prompt) || f12();
        // 提示放在右侧血条和环境槽下方，避免 ACT3 长招式名被 HUD 遮住。
        const safe = tsafe(), oy = safe && safe.sys < UW - 2 ? 34 : 0;
        const rightBottom = this.gauge ? (this.timer ? 66 : 34) + oy : this.timer ? 34 + oy : 0;
        const promptY = Math.max(y0 + 30, this.boss ? 48 : 0, rightBottom + 6);
        g.save();
        g.translate(262, promptY);
        g.scale(Math.min(1, 365 / Math.max(1, font.width(prompt))), 1);
        font.draw(g, prompt, 0, 0, Math.floor(G.clk.ui * 4) % 2 ? '#ffd040' : '#fff4c0', { outline: '#3a1a00' });
        g.restore();
      }
    },
    // ------------------------------------------------------------ 队伍行（战斗参战的其他人）
    drawAllies(g, dy) {
      const Wd = W();
      if (!Wd || !Wd.allies) return;
      const trial = Wd.fight?.spec.singleActive;
      const roster = trial ? G.party.members : Wd.allies();
      const current = roster.indexOf(Wd.player);
      const ordered = trial ? roster.slice(current + 1).concat(roster.slice(0, current + 1)) : roster;
      const list = ordered.filter(a => a && a !== Wd.player);
      const swap = !!(Wd.fight && Wd.fight.swap);
      let qMarked = false;
      list.forEach((a, i) => {
        const x = 8, y = FIRST_ALLY_Y + ALLY_ROW * i + dy;
        box(g, x, y, x + 172, y + 28, { fill: 'rgba(14,12,30,0.82)' });
        const down = a.state === 'down';
        if (PART !== 4) {
          g.save(); if (down) g.globalAlpha = .45; faceFrame(g, a.cid, x + 4, y + 3, 22, '#7ac8ff'); g.restore();
        } else {
          const im = headImg(a.cid, 'normal');
          g.fillStyle = '#c8b070'; g.fillRect(x + 3, y + 2, 25, 25);
          g.fillStyle = '#282446'; g.fillRect(x + 4, y + 3, 23, 23);
          if (im) g.drawImage(down ? variant(im, 'gray') : im, x + 4, y + 3, 23, 23);
        }
        f12().draw(g, nameOf(a), x + 30, y + 3, down ? '#8a8498' : '#cfe8ff', { outline: '#000' });
        if (down) f12().draw(g, '倒地', x + 140, y + 3, '#ff9a8a', { outline: '#000', align: 'right' });
        else bar(g, x + 30, y + 18, 100, 3, a.maxHp ? a.hp / a.maxHp : 0, '#7ac8ff');
        if (!down) G.combatStatus?.shield(g,a,x+30,y+18,100,3);
        if (trial && !down) bar(g, x + 30, y + 22, 100, 2, a.energy / (a.energyMax || 100), auraOf(a));
        if (a.energyMax && a.energy >= a.energyMax) { g.fillStyle = Math.floor(G.clk.ui * 4) % 2 ? auraOf(a) : '#fff'; g.fillRect(x + 134, y + 17, 4, 4); }
        if (swap && !down && !qMarked && a.leadable !== false) {
          qMarked = true;
          f12().draw(g, 'Q', x + 160, y + 8, '#ffe040', { outline: '#3a1a00', align: 'center' });
        }
      });
    },
    // ------------------------------------------------------------ Boss 条（阶段刻度）
    drawBoss(g, b, offset = 0) {
      const F = f16(), dt = this._dt;
      const name = b.name || (G.D && G.D.chars && G.D.chars[b.cid] && G.D.chars[b.cid].name) || b.cid || '';
      const w = 204, x = (UW - w) / 2, y = 26 + offset, h = 7;
      F.draw(g, name, x + w / 2, 8 + offset, '#ffd0d0', { align: 'center', outline: '#200810' });
      const k = b.maxHp ? clamp01(b.hp / b.maxHp) : 0;
      const tr = trailOf(b, k, dt);
      g.fillStyle = '#0c0a14'; g.fillRect(x - 2, y - 2, w + 4, h + 4);
      g.fillStyle = '#2a1018'; g.fillRect(x, y, w, h);
      g.fillStyle = '#fff'; g.fillRect(x, y, Math.round(w * tr), h);
      const broken = b.breakT > 0 || b.state === 'broken';
      g.fillStyle = broken ? (Math.floor(G.clk.ui * 8) % 2 ? '#ffd83c' : '#e83040') : '#e83040';
      g.fillRect(x, y, Math.round(w * k), h);
      g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(x, y, Math.round(w * k), 2);
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x, y + h - 2, Math.round(w * k), 2);
      G.combatStatus?.shield(g,b,x,y,w,h);
      G.enemyUltimate?.gauge(g, b, x, y + h + 7, w);
      const phases = b.phases || [];
      for (const ph of phases) {
        if (typeof ph.at !== 'number') continue;
        const px = x + Math.round(w * ph.at);
        g.fillStyle = '#fff'; g.fillRect(px, y - 3, 1, h + 6);
        g.fillStyle = '#0c0a14'; g.fillRect(px + 1, y - 3, 1, h + 6);
      }
      if (broken) f12().draw(g, '破绽！', x + w + 6, y - 3, '#ffd83c', { outline: '#3a0a00' });
      // 韧性（有上限的 Boss）：条下一道细线
      if (b.poiseMax > 0) {
        const pk = clamp01((b.poise || 0) / b.poiseMax);
        g.fillStyle = '#0c0a14'; g.fillRect(x - 1, y + h + 2, w + 2, 3);
        g.fillStyle = '#c8b070'; g.fillRect(x, y + h + 3, Math.round(w * pk), 1);
      }
    },
    // ------------------------------------------------------------ 教学进度格
    drawSteps(g, offset) {
      const s = this.steps, F = f16();
      const n = s.n || 0, cw = Math.min(24, Math.floor((204 - 4 * (n - 1)) / Math.max(1, n))), gap = 4;
      const tw = n * cw + (n - 1) * gap, x0 = Math.round((UW - tw) / 2), y = 30 + offset;
      F.draw(g, s.label || '', UW / 2, 8 + offset, '#ffe9a8', { align: 'center', outline: '#200810' });
      for (let i = 0; i < n; i++) {
        const x = x0 + i * (cw + gap);
        g.fillStyle = '#0c0a14'; g.fillRect(x - 1, y - 1, cw + 2, 10);
        const lit = i < (s.done || 0);
        g.fillStyle = lit ? '#ffd83c' : '#2a2030'; g.fillRect(x, y, cw, 8);
        if (lit) { g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(x, y, cw, 2); }
        if (lit && i === s.done - 1 && this.stepFlashT > 0) { g.fillStyle = 'rgba(255,255,255,' + (this.stepFlashT / 0.3).toFixed(3) + ')'; g.fillRect(x - 1, y - 1, cw + 2, 10); }
        if (!lit && i === (s.done || 0)) { g.fillStyle = Math.floor(G.clk.ui * 3) % 2 ? 'rgba(255,216,60,0.5)' : 'rgba(255,216,60,0.2)'; g.fillRect(x, y, cw, 8); }
      }
    },
    // ------------------------------------------------------------ 计时 / 环境槽（右上）
    drawTimerGauge(g) {
      const S = tsafe();
      const oy = S && S.sys < UW - 2 ? 34 : 0;
      const Wd = W();
      if (this.timer && Wd) {
        const left = Math.max(0, Math.ceil(this.timer.until - (Wd.fightT || 0)));
        box(g, 472, 8 + oy, 632, 34 + oy);
        f16().draw(g, (this.timer.label || '') + left + ' 秒', 552, 13 + oy, left <= 5 ? '#ffd34a' : '#fff', { align: 'center', outline: '#000' });
      }
      const ga = this.gauge;
      if (ga) {
        const y = (this.timer ? 40 : 8) + oy;
        box(g, 472, y, 632, y + 26);
        f12().draw(g, ga.label || '', 482, y + 4, '#e8e0f0', { outline: '#000' });
        const gk = ga.max ? ga.value / ga.max : 0;
        f12().draw(g, Math.round(gk * 100) + '%', 622, y + 4, '#cfc8dc', { outline: '#000', align: 'right' });
        bar(g, 482, y + 18, 140, 4, gk, ga.color || '#7ac8ff');
      }
    },
    // ------------------------------------------------------------ 连击数（UI (560, 120) 右对齐；位图字 f16 ×2）
    drawCombo(g) {
      const c = this.combo;
      if (c.n < 2) return;
      const S = tsafe();
      const xr = S && S.sys ? Math.min(560, S.sys - 8) : 560;
      const y = S && S.sys < UW - 2 ? 150 : 120;
      const gold = c.n >= 20;
      const numCol = gold ? '#ffd040' : '#ffffff';
      const big = c.word != null ? (c.word ? c.word + ' ×' + c.n : '×' + c.n) : String(c.n);
      const font = G.jpFx?.font(f16(), big) || f16();
      const im = font.bake(big, numCol, { outline: gold ? '#3a1a00' : '#1a1030' });
      const sc = 2 + (c.pop > 0 ? c.pop / 0.1 * 0.6 : 0);
      const jx = c.n >= 50 ? Math.round(Math.random() * 2 - 1) : 0, jy = c.n >= 50 ? Math.round(Math.random() * 2 - 1) : 0;
      const w = Math.round(im.width * sc), h = Math.round(im.height * sc);
      const a = clamp01((1.0 - c.t) / 0.25);
      g.save();
      g.globalAlpha = a;
      g.imageSmoothingEnabled = false;
      if (c.word == null) {
        const hit = f16().bake('HIT', '#ffe9a8', { outline: '#1a1030' });
        g.drawImage(hit, xr - hit.width + jx, y + h - hit.height - 2 + jy);
        g.drawImage(im, Math.round(xr - hit.width - 4 - w) + jx, y + Math.round((im.height * 2 - h) / 2) + jy, w, h);
      } else g.drawImage(im, Math.round(xr - w) + jx, y + Math.round((im.height * 2 - h) / 2) + jy, w, h);
      // 计时细条（快断了会变红）
      g.fillStyle = c.t > 0.7 ? '#ff6040' : 'rgba(255,255,255,0.7)';
      g.fillRect(Math.round(xr - 60), y + 38, Math.round(60 * clamp01(1 - c.t)), 2);
      g.restore();
    },
    // ------------------------------------------------------------ 探索头像条（自由走动、队伍 ≥ 2 人）
    drawStrip(g, alpha) {
      const party = (G.party && G.party.members) || [];
      const Wd = W();
      const leader = Wd && Wd.player;
      g.save();
      g.globalAlpha = alpha;
      party.forEach((a, i) => {
        const x = 8 + 32 * i, y = 8;
        const isL = a === leader;
        g.fillStyle = isL ? '#ffd83c' : '#0c0a14'; g.fillRect(x - 2, y - 2, 32, 32);
        g.fillStyle = isL ? '#3a2a00' : '#3a3450'; g.fillRect(x - 1, y - 1, 30, 30);
        g.fillStyle = '#1c1830'; g.fillRect(x, y, 28, 28);
        const im = headImg(a.cid, 'normal');
        const look = a.look || (a.leadable === false ? 'gray' : null);
        if (im) {
          const src = look === 'gray' ? variant(im, 'gray') : look === 'unknown' ? variant(im, 'sil') : im;
          if (PART === 3 && G.drawPortrait) G.drawPortrait(g, src, x, y, 28);
          else if (PART === 4) g.drawImage(src, 2, 2, 28, 28, x, y, 28, 28);
          else g.drawImage(src, x, y, 28, 28);
        }
        if (look === 'unknown') f16().draw(g, '？', x + 14, y + 6, '#fff', { align: 'center', outline: '#000' });
        if (a.mem && a.mem.bandage && a.mem.away) {
          g.fillStyle = '#eee9d9'; g.fillRect(x + 2, y + 9, 24, 6);
          g.fillStyle = '#c6bdab'; g.fillRect(x + 2, y + 11, 24, 1); g.fillRect(x + 18, y + 9, 1, 6);
        }
        if (isL) { g.fillStyle = '#ffd83c'; g.fillRect(x + 10, y + 30, 8, 2); }
      });
      if (party.length) {
        const can = !(G.party && G.party.canSwap) || G.party.canSwap();
        f12().draw(g, 'Q 换', 8 + 32 * party.length + 2, 17, can ? '#ffe9a8' : '#6a6478', { outline: '#000' });
      }
      g.restore();
    },

    // ================================================================ 头顶标记（世界坐标 → UI；插入画面时不画）
    drawStatus(g) { G.combatStatus?.icons(g, a => w2u(a.x,headY(a),0)); },
    drawMarks(g) {
      const Wd = W();
      if (!Wd || !Wd.stage || Wd.insert) return;
      this.drawStatus(g);
      const st = Wd.stage;
      const t = G.clk.ui;
      const boss = centerBoss(this);
      const F = f16();
      for (const a of st.actors || []) {
        if (!a || a.visible === false || a.remove) continue;
        const hp = w2u(a.x, headY(a), 0);
        // 表情（emote = { text, t, color }）
        if (a.emote && a.emote.text) {
          const bounce = Math.round(Math.abs(Math.sin(t * 9)) * 2);
          F.draw(g, a.emote.text, hp.x, hp.y - 32 - bounce, a.emote.color || '#ffe14a', { align: 'center', outline: '#1a1020' });
        }
        // 居中的 Boss 以外，敌人的血量都跟随本体；破坏物仍在受击后短暂显示。
        const isObj = a.team === 'object';
        let show = false;
        if (a.team === 'enemy' && a !== boss && !a.dead && Wd.combat && a.maxHp && a.hp > 0) show = true;
        if (isObj && a.maxHp) {
          const rec = this.objHit.get(a);
          if (!rec) this.objHit.set(a, { hp: a.hp, t: -9 });
          else if (a.hp < rec.hp) { rec.hp = a.hp; rec.t = t; }
          if (rec && t - rec.t < 2 && a.hp > 0) show = true;
        }
        if (show) bar(g, Math.round(hp.x - 16), Math.round(hp.y - 10), 32, 3, a.hp / a.maxHp, '#ff5050');
        if (show) G.combatStatus?.shield(g,a,Math.round(hp.x-16),Math.round(hp.y-10),32,3);
      }
      // 互动提示（W.near：{ actor | hot, label, x, top }）
      const busy = G.S && G.S.busy;
      const lookH = !busy && Wd.free && G.party && G.party.lookReady && G.party.lookReady() && Wd.findLook ? Wd.findLook() : null;
      const n = Wd.near;
      let nearIsLook = false;
      if (n && Wd.free && !busy && !Wd.combat) {
        const label = n.label || (n.actor && (n.actor.label || n.actor.name)) || (n.hot && n.hot.label) || '';
        const nx = n.x != null ? n.x : n.actor ? n.actor.x : n.hot ? (n.hot.lx != null ? n.hot.lx : n.hot.x) : 0;
        const ny = n.top != null ? n.top : n.actor ? headY(n.actor) : n.hot ? (n.hot.ly != null ? n.hot.ly : n.hot.y - 40) : 0;
        const p = w2u(nx, ny, 0);
        const fl = Math.round(Math.abs(Math.sin(t * 4 * Math.PI)) * 2);   // 4 Hz 上下浮 2 px
        nearIsLook = !!(lookH && n.hot && n.hot === lookH);
        this.drawPrompt(g, p.x, p.y - 22 - fl, label, nearIsLook || !!(lookH && !n.hot));
      }
      if (lookH && !nearIsLook && !(n && Wd.free)) {
        const p = w2u(lookH.lx != null ? lookH.lx : lookH.x, lookH.ly != null ? lookH.ly : lookH.y - 40, 0);
        this.drawUBadge(g, p.x - 7, p.y - 30 - Math.round(Math.abs(Math.sin(t * 3)) * 3), true);
      }
    },
    drawPrompt(g, x, y, label, withU) {
      const F = f16();
      const w = F.width(label) + 26;
      const x0 = Math.round(x - w / 2), y0 = Math.round(y - 12);
      g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(x0 + 2, y0 + 2, w, 22);
      g.fillStyle = 'rgba(14,12,30,0.88)'; g.fillRect(x0, y0, w, 22);
      g.fillStyle = '#fff'; g.fillRect(x0, y0, w, 1); g.fillRect(x0, y0 + 21, w, 1); g.fillRect(x0, y0, 1, 22); g.fillRect(x0 + w - 1, y0, 1, 22);
      if (G.ui && G.ui.glyph) G.ui.glyph(g, 'down', x0 + 6, y0 + 9, '#ffd34a');
      F.draw(g, label, x0 + 18, y0 + 3, '#fff');
      if (withU) this.drawUBadge(g, x0 + w + 3, y0 + 3, false);
    },
    drawUBadge(g, x, y, big) {
      const s = big ? 16 : 14;
      const on = Math.floor(G.clk.ui * 4) % 2 === 0;
      g.fillStyle = '#0c0a14'; g.fillRect(x - 1, y - 1, s + 2, s + 2);
      g.fillStyle = on ? '#c08aff' : '#9a6ae0'; g.fillRect(x, y, s, s);
      g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(x, y, s, 1);
      f12().draw(g, 'U', x + s / 2, y + Math.round((s - 13) / 2) + 1, '#fff', { align: 'center', outline: '#2a0a4a' });
    },
  });
})();
