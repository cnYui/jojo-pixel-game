// ui_cards.js 按顺序拆成 4 份，这是第 3 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).engine_ui_cards || (window.JOJO_PARTS.engine_ui_cards = { links: [] });
  const {
    G, UW, UH, ez, clamp01, lerp, prog, snd, UI, f16, f12, hash, imgOf, blit, headOf, drawHead, w2u,
    actorHead, setInsert, clearInsert, standMeta, atlasOf, uifx,
  } = P;

  Object.assign(uifx, {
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
      // 替身介绍已经先于对阵卡显示。全屏出招和对阵期间让出人像的头部。
      const portraitScene = this.vsCur || this.cut || this.ecut;
      for (const c of this.cards) {
        if (portraitScene && c.kind === 'stand') continue;
        this.drawCardItem(g, c);
      }
      for (const h of this.menaces) this.drawMenace(g, h);
      for (const w of this.words) this.drawWord(g, w);
      for (const p of this.panels) (p.kind === 'memory' ? this.drawMemory(g, p) : this.drawPanel(g, p));
      for (const m of this.misc) this.drawMisc(g, m);
      for (const tt of this.titles) this.drawTitle(g, tt);
      if (this.ecut) this.drawEnemyCut(g, this.ecut);
      if (this.vsCur) this.drawVsUI(g, this.vsCur);
      if (this.cut) this.drawCutUI(g, this.cut);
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
    drawCardItem(g, c) {
      if (c.kind === 'leader') { this.drawLeader(g, c); return; }
      const im = imgOf(c.m);
      if (!im) return;
      let slide, fadeT, off;
      if (c.kind === 'loc') { slide = ez(prog(c.t, 0, 0.35), 'out3'); fadeT = 0.3; off = Math.round((1 - slide) * -300); }
      else if (c.kind === 'stand') { slide = ez(prog(c.t, 0, 0.3), 'out3'); fadeT = 0.25; off = Math.round((1 - slide) * (c.m.w + 40)) * (c.side === 'right' ? 1 : -1); }
      else { slide = ez(prog(c.t, 0, 0.3), 'out3'); fadeT = 0.25; off = Math.round((1 - slide) * -200); }
      const a = clamp01((c.dur - c.t) / fadeT);
      g.save();
      g.globalAlpha = a;
      g.drawImage(im, c.x + off, c.y);
      g.restore();
    },
    // 换队长：左上（队伍头像条下面）弹一张斜角小卡：头像 + 名字 + 『替身名』
    drawLeader(g, c) {
      const a = c.a, D = G.D || {};
      const cid = a.cid;
      const hero = (D.heroes && D.heroes[cid]) || {};
      const sid = a.standId || hero.stand;
      const sm = standMeta(sid) || {};
      const col = sm.aura || '#ffd83c';
      const name = (G.NAMES && G.NAMES[cid]) || hero.short || a.name || cid;
      const k = ez(prog(c.t, 0, 0.1), 'out3');
      const alpha = clamp01((c.dur - c.t) / 0.15);
      const x = Math.round(lerp(-240, 8, k)), y = 44;
      const F = f16(), w = Math.max(F.width(name), f12().width('『' + (sm.cn || '') + '』')) + 70;
      g.save();
      g.globalAlpha = alpha;
      g.fillStyle = 'rgba(0,0,0,0.55)';
      g.beginPath(); g.moveTo(x + 4, y + 4); g.lineTo(x + w + 4, y + 4); g.lineTo(x + w - 8, y + 44); g.lineTo(x - 8, y + 44); g.fill();
      g.fillStyle = '#140a28';
      g.beginPath(); g.moveTo(x + 10, y); g.lineTo(x + w, y); g.lineTo(x + w - 12, y + 40); g.lineTo(x - 2, y + 40); g.fill();
      g.fillStyle = col; g.fillRect(x + 6, y, w - 6, 2); g.fillRect(x - 2, y + 38, w - 10, 2);
      const hd = headOf(cid, 'normal');
      if (hd) { g.save(); g.beginPath(); g.rect(x + 8, y + 4, 32, 32); g.clip(); drawHead(g, hd, 0, x + 8, y + 4, 1); g.restore(); }
      F.draw(g, name, x + 48, y + 4, '#fff', { outline: '#000' });
      f12().draw(g, '『' + (sm.cn || '') + '』', x + 46, y + 23, col, { outline: '#000' });
      if (c.t < 0.12) { g.globalAlpha = (0.12 - c.t) / 0.12 * 0.7; g.fillStyle = '#fff'; g.fillRect(x - 2, y, w, 40); }
      g.restore();
    },
    drawMenace(g, h) {
      const m = (UI().menace || {})[h.char];
      const im = imgOf(m);
      let x0 = h.x, y0 = h.y;
      if (h.actor) { const p = actorHead(h.actor); x0 = p.x + (h.dx != null ? h.dx : 56); y0 = p.y + (h.dy != null ? h.dy : 30); }
      const t = h.t, n = h.n;
      const endA = h.stopT != null ? clamp01(1 - (t - h.stopT) / 0.2) : (h.dur !== Infinity ? clamp01((h.dur + 0.2 - t) / 0.2) : 1);
      for (let i = 0; i < n; i++) {
        const ph = hash(h.seed, i);
        const appear = i * 0.12;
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
      let p;
      if (w.actor) { p = actorHead(w.actor); }
      else if (w.wx != null) p = w2u(w.wx, w.wy, w.wz);
      else p = { x: w.ux, y: w.uy };
      const u = prog(w.t, 0, w.pop);
      const sc = (w.pop ? 1.6 - 0.6 * ez(u, 'out') : 1) * w.scale;
      const k = Math.floor(G.clk.ui * 24);
      const jx = (hash(k, w.seed, 1) * 2 - 1) * w.jitter, jy = (hash(k, w.seed, 2) * 2 - 1) * w.jitter;
      const a = clamp01((w.dur - w.t) / 0.12);
      const x = p.x + w.dx + jx + w.drift[0] * w.t, y = p.y + w.dy + jy + w.drift[1] * w.t;
      const im = w.m?.text ? null : imgOf(w.m);
      if (im) blit(g, im, x, y, { alpha: a, scale: sc, rot: -w.rot });
      else {
        // 已登记的剧情文字直接用共享字库，未登记资源仍由 sfx() 记录缺项。
        const b = f16().bake(w.m?.text || w.word, '#fff', { outline: '#000' });
        blit(g, b, x, y, { alpha: a, scale: 2 * sc, rot: -w.rot });
      }
    },
    drawTitle(g, tt) {
      const sc = tt.pop ? ez(prog(tt.t, 0, tt.pop), 'back') : 1;
      if (sc <= 0.02) return;
      const a = clamp01((tt.total - tt.t) / 0.2);
      const im = imgOf(tt.m);
      if (im) blit(g, im, tt.x, tt.y, { alpha: a, scale: Math.max(0.05, sc) });
      else blit(g, f16().bake(tt.text, '#ffe040', { outline: '#2a0a3a' }), tt.x, tt.y, { alpha: a, scale: 3 * Math.max(0.05, sc) });
    },
    drawPanel(g, p) {
      const im = imgOf(p.m);
      if (!im) return;
      const w = p.m.w || im.naturalWidth, h = p.m.h || im.naturalHeight;
      const x = p.x != null ? p.x : Math.round((UW - w) / 2), y = p.y != null ? p.y : Math.round((UH - h) / 2);
      const sc = p.pop ? ez(prog(p.t, 0, p.pop), 'back') : 1;
      let a = Math.min(1, p.t / 0.08);
      if (p.closeT != null) a *= clamp01(1 - (p.t - p.closeT) / p.fade);
      if (p.dur !== Infinity) a *= clamp01((p.dur + 0.2 - p.t) / 0.2);
      blit(g, im, x + w / 2, y + h / 2, { alpha: a, scale: Math.max(0.05, sc) });
    },

    // ------------------------------------------------------------ 回忆小窗
    buildMemory(p) {
      const pw = 118, ph = 84, sk = 12;
      const c = G.mkCanvas(pw, ph, true);
      const id = c.g.createImageData(pw, ph);
      const stops = [[26, 6, 16], [90, 12, 28], [160, 24, 40], [58, 6, 16]];
      const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => v / 16 + 1 / 32);
      const bands = 8;
      const mask = new Uint8Array(pw * ph);
      for (let y = 0; y < ph; y++) {
        const q = ((y + 0.5) / ph) * (bands - 1);
        const b = Math.floor(q) + ((q - Math.floor(q)) > BAY[((y & 3) << 2)] ? 1 : 0);
        const uu = Math.min(1, b / (bands - 1)) * (stops.length - 1);
        const i0 = Math.min(stops.length - 2, Math.floor(uu)), f = uu - i0;
        const col = [0, 1, 2].map((k) => Math.round(stops[i0][k] * (1 - f) + stops[i0 + 1][k] * f));
        const xl = sk * (1 - y / (ph - 1)), xr = pw - 1 - sk * (y / (ph - 1));
        for (let x = 0; x < pw; x++) {
          if (x < xl || x > xr) continue;
          const i = (y * pw + x) * 4;
          id.data[i] = col[0]; id.data[i + 1] = col[1]; id.data[i + 2] = col[2]; id.data[i + 3] = 255;
          mask[y * pw + x] = 1;
        }
      }
      // 剪影：本体 idle 第 0 帧染成 (20,4,8)，肤色（头以下）留成粉色（原片 J·凯尔举起的两只右手）
      const A = atlasOf(p.cid);
      let sp = null;
      if (A && A.pix) sp = A.pix('idle', 0, false);
      if (sp && sp.u32) {
        const ox = Math.round(pw / 2 - sp.ox + 4), oy = Math.round(ph - 2 - sp.oy);
        for (let yy = 0; yy < sp.h; yy++) {
          for (let xx = 0; xx < sp.w; xx++) {
            const v = sp.u32[yy * sp.w + xx];
            const al = v >>> 24;
            if (!al) continue;
            const X = ox + xx, Y = oy + yy;
            if (X < 0 || Y < 0 || X >= pw || Y >= ph || !mask[Y * pw + X]) continue;
            const r = v & 255, gg = (v >>> 8) & 255, b = (v >>> 16) & 255;
            const skin = yy >= 19 && r > 200 && gg > 150 && b < 170;
            const i = (Y * pw + X) * 4;
            id.data[i] = skin ? 236 : 20; id.data[i + 1] = skin ? 120 : 4; id.data[i + 2] = skin ? 132 : 8;
          }
        }
        p.eyeY = p.eyes ? null : Math.max(4, oy + Math.round(sp.oy - ((G.D.chars[p.cid] && G.D.chars[p.cid].top) || 40)) + 9);
      }
      // 白描边
      const put = (x, y) => { if (x >= 0 && y >= 0 && x < pw && y < ph) { const i = (y * pw + x) * 4; id.data[i] = id.data[i + 1] = id.data[i + 2] = id.data[i + 3] = 255; } };
      for (let x = sk; x < pw; x++) put(x, 0);
      for (let x = 0; x < pw - sk; x++) put(x, ph - 1);
      for (let y = 0; y < ph; y++) { put(Math.round(sk * (1 - y / (ph - 1))), y); put(Math.round(pw - 1 - sk * (y / (ph - 1))), y); }
      c.g.putImageData(id, 0, 0);
      p.mask = mask; p.pw = pw; p.ph = ph;
      return c;
    },
    drawMemory(g, p) {
      const u = prog(p.t, 0, 0.25);
      let a = u;
      if (p.closeT != null) a *= clamp01(1 - (p.t - p.closeT) / p.fade);
      if (a <= 0) return;
      const slide = ez(u, 'out3');
      const x = p.x - Math.round((1 - slide) * 60), y = p.y;
      g.save();
      g.globalAlpha = a;
      g.drawImage(p.base, 0, 0, p.pw, p.ph, x, y, p.pw * 2, p.ph * 2);
      // 雨丝（只画在平行四边形里）
      const k = Math.floor(p.t * 14);
      g.fillStyle = 'rgb(200,120,140)';
      for (let i = 0; i < 26; i++) {
        const rx = (hash(i, 5) * (p.pw + 30) + k * 7) % (p.pw + 30) - 15;
        const ry = (hash(i, 6) * p.ph + k * 13 * (0.8 + 0.4 * hash(i, 7))) % p.ph;
        for (let s = 0; s < 5; s++) {
          const px = Math.floor(rx - s * 0.4), py = Math.floor(ry + s);
          if (px >= 0 && py >= 0 && px < p.pw && py < p.ph && p.mask[py * p.pw + px]) g.fillRect(x + px * 2, y + py * 2, 2, 2);
        }
      }
      if (Math.floor(p.t * 5) % 3) {
        g.fillStyle = 'rgb(255,60,60)';
        const eyes = p.eyes || [[p.pw / 2 + 6, p.eyeY != null ? p.eyeY : p.ph - 44], [p.pw / 2 + 9, p.eyeY != null ? p.eyeY : p.ph - 44]];
        for (const [ex, ey] of eyes) g.fillRect(x + Math.round(ex) * 2, y + Math.round(ey) * 2, 2, 2);
      }
      g.restore();
    },
  });
})();
