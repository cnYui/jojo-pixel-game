// ui.js 按顺序拆成 3 份，这是第 2 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).engine_ui || (window.JOJO_PARTS.engine_ui = { links: [] });
  const {
    G, UW, UH, CPS, NARR_CPS, POP, BOX_X0, BOX_X1, BOX_H, ez, clamp01, f16, snd, ui,
  } = P;

  Object.assign(ui, {
    updateDlg(dt) {
      const I = G.input, d = this.dlg;
      d.t += dt; d.pt += dt;
      const total = d.pageLen[d.page];
      if (d.shown < total) {
        const before = Math.floor(d.shown);
        if (d.t >= POP) d.shown = Math.min(total, d.shown + CPS * dt);
        const now = Math.floor(d.shown);
        if (d.who && now > before) {
          for (let k = before + 1; k <= now; k++) {
            if (k % 2 === 1) snd('blip', { vol: 0.32, rate: d.voice * (0.94 + Math.random() * 0.12) });
          }
        }
        if (I.okHit() && d.t > POP) { I.consumeOk(); d.shown = total; }
      } else if (I.okHit() && d.t > POP && d.pt > 0.08) {
        I.consumeOk();
        if (d.page < d.pages.length - 1) { d.page++; d.shown = 0; d.pt = 0; }
        else { const r = d.res; this.dlg = null; r(); }
      }
    },
    updateNarr(dt) {
      const I = G.input, n = this.narr;
      n.t += dt;
      if (n.t >= 0.12) n.shown = Math.min(n.total, n.shown + NARR_CPS * dt);
      const close = () => { const r = n.res; this.narrOut = { n, out: 0 }; this.narr = null; r(); };
      if (I.okHit() && n.t > 0.15) {
        I.consumeOk();
        if (n.shown < n.total) n.shown = n.total;
        else close();
      } else if (n.auto && n.t > n.auto && n.shown >= n.total) close();
    },

    // ------------------------------------------------------------ QTE 逐类型
    updateQte(dt) {
      const q = this.qte, I = G.input;
      q.t += dt;
      if (q.flash > 0) q.flash = Math.max(0, q.flash - dt);
      if (q.result != null) {
        q.endT += dt;
        if (q.endT > 0.7) this.finishQte(q);
        return;
      }
      const win = (r, s) => { q.result = r; q.state = 'done'; if (s) snd(s.n, s.o); };
      switch (q.type) {
        case 'mash': {
          q.v = Math.max(0, q.v - (q.decay || 0) * dt);
          const n = this.mashPresses(q, dt);
          if (n) { q.v += n; q.presses += n; q.flash = 0.08; snd('blip', { vol: 0.35, rate: 1 + q.v / q.need }); }
          q.m = clamp01(q.v / q.need);
          if (q.v >= q.need) win(true, { n: 'crit', o: { vol: 0.7 } });
          else if (q.t >= q.time) win(false, { n: 'menu_error', o: { vol: 0.5 } });
          break;
        }
        case 'timing': {
          const ph = (q.t * (q.speed || 1.1)) % 2;
          q.m = ph < 1 ? ph : 2 - ph;
          const press = (I.mashHit && I.mashHit()) || I.okHit();
          if (press) {
            I.consume('attack'); I.consumeOk();
            if (q.m >= q.zone[0] && q.m <= q.zone[1]) win(true, { n: 'crit', o: { vol: 0.8 } });
            else if (--q.tries <= 0) win(false, { n: 'menu_error', o: { vol: 0.5 } });
            else { q.misses++; q.flash = 0.25; snd('guard', { vol: 0.4 }); }
          }
          if (q.limit && q.t > q.limit && q.result == null) win(false, { n: 'menu_error', o: { vol: 0.5 } });
          break;
        }
        case 'rhythm': {
          const w = q.window || 0.16;
          const press = this.mashPresses(q, 0) > 0 || (I.okHit() && (I.consumeOk(), true));
          if (press) {
            let best = -1, bd = 1e9;
            q.notes.forEach((nt, i) => { if (q.notesState[i] === 0 && Math.abs(q.t - nt) < bd) { bd = Math.abs(q.t - nt); best = i; } });
            if (best >= 0 && bd <= w) { q.notesState[best] = 1; q.judged.push({ t: q.t, ok: true }); snd('pop', { vol: 0.6, rate: 1.3 }); }
            else { q.judged.push({ t: q.t, ok: false }); snd('blip', { vol: 0.3, rate: 0.6 }); }
          }
          q.notes.forEach((nt, i) => { if (q.notesState[i] === 0 && q.t - nt > w) { q.notesState[i] = -1; q.judged.push({ t: q.t, ok: false }); } });
          const last = q.notes.length ? q.notes[q.notes.length - 1] : 0;
          if (q.t > last + 0.8) {
            const hits = q.notesState.filter((s) => s === 1).length;
            const r = { hits, total: q.notes.length };
            win(r, { n: hits >= q.notes.length * (q.pass || 0.6) ? 'crit' : 'menu_error', o: { vol: 0.6 } });
          }
          break;
        }
        case 'clash': {
          const prog = clamp01(q.t / q.time);
          q.v -= q.rate * (0.6 + 0.4 * prog) * dt;
          const n = this.mashPresses(q, dt);
          if (n) {
            q.v += q.push * n; q.presses += n; q.flash = 0.06;
            snd('punch', { vol: 0.35, rate: (q.presses % 2 ? 1.0 : 1.12) * (0.96 + Math.random() * 0.08) });
          }
          q.m = clamp01(q.v);
          const lose = () => { if (q.id) this.clashFails[q.id] = (this.clashFails[q.id] || 0) + 1; win(false, { n: 'menu_error', o: { vol: 0.5 } }); };
          if (q.v >= 1) { q.v = 1; win(true, { n: 'crit', o: { vol: 0.9 } }); if (G.shake) G.shake(3, 0.25); }
          else if (q.v <= 0) { q.v = 0; lose(); }
          else if (q.t >= q.time) { if (q.v > 0.5) win(true, { n: 'crit', o: { vol: 0.8 } }); else lose(); }
          break;
        }
        case 'press': {
          if (I.hit(q.key)) {
            I.consume(q.key);
            const p = q.perfect;
            if (p && Math.abs(q.t - q.nowT) <= p) win('perfect', { n: 'dodge_perfect', o: { vol: 0.8 } });
            else win('ok', { n: 'guard', o: { vol: 0.7 } });
          } else if (q.t >= q.deadline) win('miss', { n: q.failOk ? null : 'menu_error', o: { vol: 0.5 } });
          if (q.result === 'miss' && q.failOk) q.state = 'done';
          break;
        }
        case 'pluck': this.updatePluck(q, dt); break;
        case 'aim': {
          const sp = 60;
          const f = q.drift * (0.3 + 0.7 * clamp01(q.t / q.time));
          q.dir += ((G.noise1 ? G.noise1(q.t * 0.9, 7) : Math.sin(q.t * 1.3)) * 2.2) * dt;
          q.p.x += Math.cos(q.dir) * f * dt + (Math.random() * 2 - 1) * q.jitter;
          q.p.y += Math.sin(q.dir) * f * dt * 0.7 + (Math.random() * 2 - 1) * q.jitter;
          if (I.isDown('left')) q.p.x -= sp * dt;
          if (I.isDown('right')) q.p.x += sp * dt;
          if (I.isDown('up')) q.p.y -= sp * dt;
          if (I.isDown('down')) q.p.y += sp * dt;
          q.p.x = Math.max(-80, Math.min(80, q.p.x)); q.p.y = Math.max(-50, Math.min(50, q.p.y));
          q.m = [q.p.x, q.p.y];
          if (Math.hypot(q.p.x, q.p.y) <= q.r) q.acc += dt;
          q.v = clamp01(q.acc / q.need);
          if (q.throw && I.hit('attack')) { I.consume('attack'); win(Math.hypot(q.p.x, q.p.y) <= q.r, { n: 'thud', o: { vol: .8 } }); }
          else if (!q.throw && q.acc >= q.need) win(true, { n: 'crit', o: { vol: 0.8 } });
          else if (q.t >= q.time) win(false, { n: 'menu_error', o: { vol: 0.5 } });
          break;
        }
      }
    },
    // 拔肉芽（规划 §5.1.4）：准星追肉芽，按住 J 且离中心 ≤ r 拔，否则钻入；钻满清零重来（第一次后放宽一次）；拔满接 finalMash
    updatePluck(q, dt) {
      const I = G.input;
      if (q.phase === 'final') {
        const fm = q.fm;
        fm.t += dt;
        fm.v = Math.max(0, fm.v - (fm.decay || 0) * dt);
        const n = this.mashPresses(q, dt);
        if (n) { fm.v += n; q.flash = 0.08; snd('stab', { vol: 0.5, rate: 0.7 + 0.04 * fm.v }); if (G.shake) G.shake(1.5, 0.1); }
        q.m = [0, 0];
        if (fm.v >= fm.need) { q.result = true; q.state = 'done'; q.pull = 1; snd('crit', { vol: 0.9 }); if (G.shake) G.shake(4, 0.3); }
        else if (fm.t >= fm.time) { fm.v = 0; fm.t = 0; fm.retries++; q.flash = 0.3; snd('menu_error', { vol: 0.4 }); }
        return;
      }
      const sp = q.speed;
      if (I.isDown('left')) q.aim.x -= sp * dt;
      if (I.isDown('right')) q.aim.x += sp * dt;
      if (I.isDown('up')) q.aim.y -= sp * dt;
      if (I.isDown('down')) q.aim.y += sp * dt;
      q.aim.x = Math.max(8, Math.min(312, q.aim.x)); q.aim.y = Math.max(8, Math.min(172, q.aim.y));
      // 肉芽抖动：正弦振幅随拔出进度变大 + 噪声；拔过一半后每 every 秒突然一跳
      const A = (q.wobble[0] + (q.wobble[1] - q.wobble[0]) * q.pull) * q.wobbleK;
      const w = Math.PI * 2 * q.wobbleHz;
      const nz = (s) => (G.noise1 ? G.noise1(q.t * 3.1, s) : Math.sin(q.t * 7.3 + s)) * q.noise;
      if (q.pull > q.jump.after) {
        q.nextJump -= dt;
        if (q.nextJump <= 0) {
          q.nextJump = q.jump.every;
          const a = Math.random() * Math.PI * 2;
          q.jumpOff = { x: Math.cos(a) * q.jump.px * q.wobbleK, y: Math.sin(a) * q.jump.px * 0.6 * q.wobbleK };
          snd('heartbeat', { vol: 0.35 });
        }
      } else q.jumpOff = { x: 0, y: 0 };
      q.budPos.x = q.bud[0] + A * Math.sin(w * q.t) + nz(1) + q.jumpOff.x;
      q.budPos.y = q.bud[1] + A * 0.45 * Math.sin(w * 0.7 * q.t + 1.3) + nz(2) + q.jumpOff.y;
      const dx = q.aim.x - q.budPos.x, dy = q.aim.y - q.budPos.y;
      q.m = [dx, dy];
      q.holding = !!I.isDown('attack');
      if (q.holding && Math.hypot(dx, dy) <= q.r) {
        q.pull = Math.min(1, q.pull + dt / q.pullSec);
        q.pullSfxT = (q.pullSfxT || 0) - dt;
        if (q.pullSfxT <= 0) { q.pullSfxT = 0.35; snd('stab', { vol: 0.3, rate: 0.7 }); }
      } else {
        q.drill = Math.min(1, q.drill + dt / q.drillSec);
      }
      if (q.drill >= 1) {
        q.pull = 0; q.drill = 0; q.resets++;
        if (!q.relaxed) { q.relaxed = true; q.r = 9; q.wobbleK = 0.7; }
        if (G.shake) G.shake(4, 0.3);
        snd('rumble', { vol: 0.6 });
        q.flash = 0.3;
        if (G.dbg && G.dbg.ev) G.dbg.ev('pluck_reset', { n: q.resets });
        if (q.onReset) {
          const p = q.onReset(q);
          if (p && typeof p.then === 'function') { q.hold = true; p.then(() => { q.hold = false; }, () => { q.hold = false; }); }
        }
        return;
      }
      if (q.pull >= 1) {
        q.phase = 'final';
        q.fm = Object.assign({ v: 0, t: 0, retries: 0 }, q.finalMash);
        snd('sting_shock', { vol: 0.5 });
      }
    },

    // ============================================================ 画
    draw(g) {
      g.imageSmoothingEnabled = false;
      if (this.insertUI && this.insertUI.draw) {
        const t0 = this.insertUI.t0 == null ? G.clk.ui : this.insertUI.t0;
        this.insertUI.draw(g, G.clk.ui - t0);
      }
      if (this.letterbox > 0.5) {
        const h = Math.round(this.letterbox);
        g.fillStyle = '#000'; g.fillRect(0, 0, UW, h); g.fillRect(0, UH - h, UW, h);
      }
      if (G.hud) { if (G.hud.draw) G.hud.draw(g); if (G.hud.drawMarks) G.hud.drawMarks(g); }
      if (G.uifx && G.uifx.draw) G.uifx.draw(g);
      for (const h of this.hints) this.drawHint(g, h);
      if (this.narr && !this.narr.onBlack) this.drawNarr(g, this.narr, 1);
      if (this.narrOut && !this.narrOut.n.onBlack) this.drawNarr(g, this.narrOut.n, 1 - this.narrOut.out / 0.25);
      const qHold = this.qte && this.qte.hold;      // 拔肉芽钻满后剧情在说话：QTE 画在对话下面
      if (qHold) this.drawQte(g);
      if (this.dlg) this.drawDialog(g);
      if (this.choiceBox) this.drawChoice(g);
      if (this.noticeBox) this.drawNotice(g);
      if (this.qte && !qHold) this.drawQte(g);
    },
    drawTop(g) {
      g.imageSmoothingEnabled = false;
      // 篇章卡画在黑幕上面：开章时 playFrom 先把 fadeA 置 1，画在 draw() 里会被黑幕整张盖住，开头只剩三秒黑屏
      if (G.uifx && G.uifx.drawCard) G.uifx.drawCard(g);
      if (this.narr && this.narr.onBlack) this.drawNarr(g, this.narr, 1);
      if (this.narrOut && this.narrOut.n.onBlack) this.drawNarr(g, this.narrOut.n, 1 - this.narrOut.out / 0.25);
      if (this.menu) this.drawMenu(g);
    },

    // text.py box()：投影 (+4,+4)、底、2 px 黑边、内缩 2 的 2 px 白框、内缩 4 的 1 px 暗线（坐标含端点，和 PIL 一样）
    box(g, x0, y0, x1, y1, o = {}) {
      x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
      if (y1 - y0 < 2 || x1 - x0 < 2) return;
      const w = x1 - x0 + 1, h = y1 - y0 + 1;
      // PIL 是“替换”不是叠加：投影只画框外露出的 L 形，框内底色就是 fill 本身
      if (o.shadow !== false) {
        g.fillStyle = o.shadow || 'rgba(0,0,0,0.63)';
        g.fillRect(x1 + 1, y0 + 4, 4, h); g.fillRect(x0 + 4, y1 + 1, w - 4, 4);
      }
      g.fillStyle = '#000';
      g.fillRect(x0, y0, w, 2); g.fillRect(x0, y1 - 1, w, 2); g.fillRect(x0, y0 + 2, 2, h - 4); g.fillRect(x1 - 1, y0 + 2, 2, h - 4);
      g.fillStyle = o.fill || 'rgba(16,14,40,0.88)';
      g.fillRect(x0 + 2, y0 + 2, w - 4, h - 4);
      if (y1 - y0 >= 10) {
        const b = o.border || '#fff';
        g.fillStyle = b;
        g.fillRect(x0 + 2, y0 + 2, w - 4, 2); g.fillRect(x0 + 2, y1 - 3, w - 4, 2);
        g.fillRect(x0 + 2, y0 + 2, 2, h - 4); g.fillRect(x1 - 3, y0 + 2, 2, h - 4);
        g.fillStyle = 'rgba(0,0,0,0.47)';
        g.fillRect(x0 + 4, y0 + 4, w - 8, 1); g.fillRect(x0 + 4, y1 - 4, w - 8, 1);
        g.fillRect(x0 + 4, y0 + 5, 1, h - 10); g.fillRect(x1 - 4, y0 + 5, 1, h - 10);
      }
    },
    // 引擎自己的界面符号（不走字库，simsun 没有 ►）：'cursor' 6×9 右三角、'next' 9×5 下三角、'down' 7×4 ▼、'up' 7×4 ▲
    glyph(g, kind, x, y, color = '#fff', o = {}) {
      x = Math.round(x); y = Math.round(y);
      const rows = [];
      if (kind === 'cursor') for (let r = 0; r < 9; r++) rows.push([0, r, 6 - Math.abs(r - 4)]);
      else if (kind === 'next') for (let r = 0; r < 5; r++) rows.push([r, r, 9 - 2 * r]);
      else if (kind === 'down') for (let r = 0; r < 4; r++) rows.push([r, r, 7 - 2 * r]);
      else if (kind === 'up') for (let r = 0; r < 4; r++) rows.push([3 - r, r, 1 + 2 * r]);
      if (o.shadow) { g.fillStyle = o.shadow; for (const [dx, dy, w] of rows) g.fillRect(x + dx + 1, y + dy + 1, w, 1); }
      g.fillStyle = color;
      for (const [dx, dy, w] of rows) g.fillRect(x + dx, y + dy, w, 1);
    },

    drawDialog(g) {
      const d = this.dlg, F = f16();
      const k = ez(Math.min(1, d.t / POP), 'out');
      let y0 = d.y0, y1 = d.y0 + BOX_H;
      if (k < 1) {
        const cy = (y0 + y1) / 2, hh = Math.max(2, BOX_H * k / 2);
        y0 = Math.floor(cy - hh); y1 = Math.floor(cy + hh);
      }
      this.box(g, BOX_X0, y0, BOX_X1, y1);
      if (k < 0.95) return;
      const total = d.pageLen[d.page];
      const typing = d.shown < total;
      if (d.head) {
        const { imgs, w, h } = d.head, sc = d.sc, px = d.px, py = d.py;
        const fw = w * sc, fh = h * sc;
        g.fillStyle = '#fff'; g.fillRect(px - 2, py - 2, fw + 4, fh + 4);
        g.fillStyle = '#282446'; g.fillRect(px - 1, py - 1, fw + 2, fh + 2);
        const pf = typing && imgs.length > 1 ? Math.floor(G.clk.ui * 8) % 2 : 0;
        const im = imgs[pf] || imgs[0];
        if (G.ready(im)) g.drawImage(im, 0, 0, w, h, px, py, fw, fh);
      }
      if (d.name) {
        const tw = F.width(d.name) + 14;
        const ty = Math.max(0, y0 - 14), x = d.tx - 4;
        g.fillStyle = '#fff'; g.fillRect(x, ty, tw + 1, 21);
        g.fillStyle = d.color; g.fillRect(x + 2, ty + 2, tw - 3, 17);
        F.draw(g, d.name, d.tx + 3, ty + 2, '#fff');
      }
      let left = Math.floor(d.shown);
      let ly = y0 + (d.name ? 16 : 14);
      for (const line of d.pages[d.page]) {
        const part = line.slice(0, Math.max(0, left));
        left -= line.length;
        if (part) F.draw(g, part, d.tx, ly, '#fff', { outline: '#000' });
        ly += 22;
      }
      if (!typing && Math.floor(G.clk.ui * 3) % 2 === 0) this.glyph(g, 'next', BOX_X1 - 18, y0 + BOX_H - 16, '#fff');
    },
  });
})();
