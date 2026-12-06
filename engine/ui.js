// ui.js 按顺序拆成 3 份，这是第 3 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).engine_ui || (window.JOJO_PARTS.engine_ui = { links: [] });
  const {
    G, UW, UH, POP, BOX_X0, BOX_X1, BOX_H, SEL, GOLD, ez, clamp01, f16, f12, tsafe, headOf, sheet,
    redEdge, keyCap, KEYCAP, QDEF, ui,
  } = P;

  Object.assign(ui, {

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
    drawChoice(g) {
      const c = this.choiceBox, F = f16();
      const { x, y, w, h } = this.choiceLayout(c);
      const k = ez(Math.min(1, c.t / 0.1), 'out');
      if (k < 1) { const cy = y + h / 2, hh = Math.max(2, h * k / 2); this.box(g, x, Math.floor(cy - hh), x + w, Math.floor(cy + hh)); return; }
      if (c.title) f12().draw(g, c.title, x + 4, y - 16, '#ffe9a8', { outline: '#140c18' });
      this.box(g, x, y, x + w, y + h);
      c.options.forEach((s, i) => {
        const sel = i === c.idx, ry = y + 6 + i * 24;
        if (sel) { g.fillStyle = SEL; g.fillRect(x + 5, ry, w - 9, 23); }
        if (sel) this.glyph(g, 'cursor', x + 10 + (Math.floor(G.clk.ui * 4) % 2), ry + 7, GOLD, { shadow: '#140c18' });
        F.draw(g, s, x + 26, ry + 4, sel ? '#fff' : '#bdb6c8', { outline: sel ? '#000' : null });
      });
    },
    drawNarr(g, n, alpha) {
      const F = f16();
      const a0 = Math.min(1, n.t / 0.25) * clamp01(alpha);
      if (a0 <= 0) return;
      const hh = n.lines.length * 22 + 16;
      const y0 = n.pos === 'top' ? 10 : n.pos === 'bottom' ? UH - hh - 10 : Math.round((UH - hh) / 2);
      g.save();
      g.globalAlpha = a0;
      g.fillStyle = 'rgba(0,0,0,0.67)'; g.fillRect(0, y0, UW, hh);
      let left = Math.floor(n.shown);
      n.lines.forEach((line, i) => {
        const part = line.slice(0, Math.max(0, left));
        left -= line.length;
        if (part) F.draw(g, part, Math.round(UW / 2 - F.width(line) / 2), y0 + 8 + i * 22 + 2, '#fff', { outline: '#000' });
      });
      g.restore();
    },
    // 战斗中的小对白：画面下方一条小框（头像 + 名字 + 文字），不挡上方 Boss 条 / 机关说明，也不挡下方的操作提示
    drawBark(g) {
      const b = this.barkBox, F = f16();
      const a = clamp01(Math.min(b.t * 7, (b.dur - b.t) * 5));
      if (a <= 0 || !F) return;
      const hh = Math.max(b.lines.length * 18 + 12, b.head ? 44 : 0);
      const x0 = Math.round((UW - b.w) / 2), y0 = UH - hh - 14;
      g.save();
      g.globalAlpha = a;
      this.box(g, x0, y0, x0 + b.w, y0 + hh, { fill: 'rgba(18,14,34,0.92)', border: GOLD });
      let tx = x0 + 10;
      if (b.head) {
        const scale = Math.min(b.sc, (hh - 8) / b.head.h);
        const fw = Math.round(b.head.w * scale), fh = Math.round(b.head.h * scale);
        const cx = Math.round(x0 + 7 + (b.hw - fw) / 2), cy = Math.round(y0 + (hh - fh) / 2);
        if (G.ready(b.head.imgs[0])) g.drawImage(b.head.imgs[0], 0, 0, b.head.w, b.head.h, cx, cy, fw, fh);
        tx = x0 + 12 + b.hw + 8;
      }
      if (b.name) F.draw(g, b.name, tx, y0 - 13, b.color, { outline: '#140c18' });
      const textTop = y0 + Math.round((hh - b.lines.length * 18) / 2) + 2;
      b.lines.forEach((l, i) => F.draw(g, l, tx, textTop + i * 18, '#fff', { outline: '#000' }));
      g.restore();
    },
    drawHint(g, h) {
      const F = f16();
      const a = Math.max(0, Math.min(1, h.t * 4, (h.dur - h.t) * 3));
      if (a <= 0) return;
      const S = tsafe();
      const wrapW = S && S.sys ? Math.max(240, Math.min(520, 2 * (S.sys - 8 - UW / 2) - 20)) : 520;
      const lines = F.wrap(h.text, wrapW);
      const w = Math.max(...lines.map((l) => F.width(l))) + 20;
      const hh = lines.length * 20 + 16;
      let y;
      const hudBottom = G.hud && G.hud.on ? G.hud.topBottom() : 0;
      if (S) y = Math.max(64, hudBottom + 6);
      else if (this.dlg || this.choiceBox) y = 64;
      else y = UH - hh - 12;
      const x = Math.round((UW - w) / 2);
      g.save();
      g.globalAlpha = a;
      this.box(g, x, y, x + w, y + hh, { fill: 'rgba(20,18,30,0.88)', border: GOLD });
      lines.forEach((l, i) => F.draw(g, l, UW / 2, y + 9 + i * 20, '#fff', { align: 'center' }));
      g.restore();
    },
    drawMenu(g) {
      const m = this.menu, F = f16();
      // 横排标题由场景绘制，其他菜单继续沿用竖排遮罩与面板。
      if (m.horizontal) return;
      g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(0, 0, UW, UH);
      const { x, y, w, h, oy } = this.menuLayout(m);
      const k = ez(Math.min(1, m.t / 0.12), 'out');
      if (k < 1) { const cy = y + h / 2, hh = Math.max(2, h * k / 2); this.box(g, x, Math.floor(cy - hh), x + w, Math.floor(cy + hh)); return; }
      this.box(g, x, y, x + w, y + h);
      if (m.title) {
        F.draw(g, m.title, UW / 2, y + 15, '#ffe9a8', { align: 'center', outline: '#1a1020' });
        g.fillStyle = 'rgba(255,233,168,0.35)'; g.fillRect(x + 16, y + 37, w - 32, 1);
      }
      m.options.forEach((o, i) => {
        const sel = i === m.idx, ry = oy + i * 26;
        if (sel) { g.fillStyle = SEL; g.fillRect(x + 10, ry - 4, w - 20, 24); }
        if (sel) this.glyph(g, 'cursor', x + 20 + (Math.floor(G.clk.ui * 4) % 2), ry + 3, GOLD, { shadow: '#140c18' });
        F.draw(g, String(o), x + 36, ry, sel ? '#fff' : '#bdb6c8', { outline: sel ? '#000' : null });
      });
      if (m.note) f12().draw(g, m.note, UW / 2, oy + m.options.length * 26 + 6, '#9a93a8', { align: 'center' });
    },
    drawNotice(g) {
      const n = this.noticeBox, F = f16();
      const k = ez(Math.min(1, n.t / 0.25), 'back');
      // 正文带换行（操作说明、体验版结束等）：标题单独一行、正文逐行，框按行数加高、放在画面中间；单行的照旧在下方一条
      const rows = n.text && String(n.text).indexOf('\n') >= 0 ? String(n.text).split('\n') : null;
      if (rows) return this.drawNoticeRows(g, n, F, k, rows);
      const bw = 440, bh = 64, x0 = Math.round(UW / 2 - bw / 2), y0 = 284 + Math.round((1 - k) * 40);
      g.save();
      g.globalAlpha = clamp01(n.t / 0.08);
      g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(x0 + 4, y0 + 4, bw, bh);
      g.fillStyle = 'rgba(12,16,48,0.92)'; g.fillRect(x0, y0, bw, bh);
      g.fillStyle = '#fff';
      g.fillRect(x0, y0, bw, 2); g.fillRect(x0, y0 + bh - 2, bw, 2); g.fillRect(x0, y0, 2, bh); g.fillRect(x0 + bw - 2, y0, 2, bh);
      g.fillStyle = '#5a6ec8';
      g.fillRect(x0 + 4, y0 + 4, bw - 8, 2); g.fillRect(x0 + 4, y0 + bh - 6, bw - 8, 2); g.fillRect(x0 + 4, y0 + 4, 2, bh - 8); g.fillRect(x0 + bw - 6, y0 + 4, 2, bh - 8);
      let tx = x0 + 18;
      const hd = n.who ? headOf(n.who, n.expr) : null;
      if (hd) {
        const s = hd.h <= 34 ? 2 : 1, cx0 = x0 + 8, cy0 = y0 + 4;
        g.save(); g.beginPath(); g.rect(cx0, cy0, 56, 56); g.clip();
        const im = hd.imgs[0];
        if (G.ready(im)) g.drawImage(im, 0, 0, hd.w, hd.h, cx0 + Math.round((56 - hd.w * s) / 2), cy0 + 56 - hd.h * s + 4, hd.w * s, hd.h * s);
        g.restore();
        tx = x0 + 74;
      }
      const tw = n.title ? F.draw(g, n.title, tx, y0 + 12, '#ffe26e', { outline: '#140c18' }) : 0;
      if (n.text) F.draw(g, n.text, tx + tw + (tw ? 6 : 0), y0 + 12, '#fff', { outline: '#140c18' });
      if (n.sub) f12().draw(g, n.sub, tx, y0 + 38, '#96dcff', { outline: '#140c18' });
      if (n.t > 0.6 && Math.floor(G.clk.ui * 3) % 2 === 0) this.glyph(g, 'next', x0 + bw - 22, y0 + bh - 15, '#fff');
      // 周围冒小星星
      const rnd = G.prng ? G.prng(31) : Math.random;
      for (let i = 0; i < 6; i++) {
        const sx = x0 + Math.floor(rnd() * (bw + 40) - 20), sy = y0 + Math.floor(rnd() * 30 - 22), t0 = 0.05 + i * 0.12;
        const kk = (n.t - t0) / 0.45;
        if (kk <= 0 || kk >= 1) continue;
        const s = Math.round(Math.sin(kk * Math.PI) * 4);
        g.fillStyle = '#fff096'; g.fillRect(sx - s, sy, 2 * s + 2, 2); g.fillRect(sx, sy - s, 2, 2 * s + 2);
      }
      g.restore();
    },
    drawNoticeRows(g, n, F, k, rows) {
      const lh = 22, head = n.title ? 30 : 0;
      const bw = 480, bh = 24 + head + rows.length * lh + (n.sub ? 18 : 0);
      const x0 = Math.round(UW / 2 - bw / 2), y0 = Math.round(UH / 2 - bh / 2) + Math.round((1 - k) * 30);
      g.save();
      g.globalAlpha = clamp01(n.t / 0.08);
      g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(x0 + 4, y0 + 4, bw, bh);
      g.fillStyle = 'rgba(12,16,48,0.94)'; g.fillRect(x0, y0, bw, bh);
      g.fillStyle = '#fff';
      g.fillRect(x0, y0, bw, 2); g.fillRect(x0, y0 + bh - 2, bw, 2); g.fillRect(x0, y0, 2, bh); g.fillRect(x0 + bw - 2, y0, 2, bh);
      g.fillStyle = '#5a6ec8';
      g.fillRect(x0 + 4, y0 + 4, bw - 8, 2); g.fillRect(x0 + 4, y0 + bh - 6, bw - 8, 2); g.fillRect(x0 + 4, y0 + 4, 2, bh - 8); g.fillRect(x0 + bw - 6, y0 + 4, 2, bh - 8);
      if (n.title) {
        F.draw(g, n.title, UW / 2, y0 + 12, '#ffe26e', { outline: '#140c18', align: 'center' });
        g.fillStyle = 'rgba(255,226,110,0.35)'; g.fillRect(x0 + 24, y0 + 34, bw - 48, 1);
      }
      rows.forEach((r, i) => F.draw(g, r, x0 + 24, y0 + 12 + head + i * lh, '#fff', { outline: '#140c18' }));
      if (n.sub) f12().draw(g, n.sub, x0 + 24, y0 + 12 + head + rows.length * lh + 2, '#96dcff', { outline: '#140c18' });
      if (n.t > 0.6 && Math.floor(G.clk.ui * 3) % 2 === 0) this.glyph(g, 'next', x0 + bw - 22, y0 + bh - 15, '#fff');
      g.restore();
    },

    // ------------------------------------------------------------ QTE 画
    drawQte(g) {
      const q = this.qte, F = f16();
      if (q.type === 'pluck') { this.drawPluckUI(g, q); return; }
      // o.y（可省）= QTE 框的上沿：剧情动作在画面中间时（保健室的钢笔）把框挪到上方，别挡住人物
      const x0 = 120, y0 = typeof q.y === 'number' ? q.y : 210, x1 = 520, y1 = y0 + 72;
      const shake = q.flash > 0 && q.type !== 'press' ? Math.round((Math.random() * 2 - 1) * 2) : 0;
      g.save();
      g.translate(shake, 0);
      this.box(g, x0, y0, x1, y1, { fill: 'rgba(14,12,30,0.92)', border: q.type === 'clash' ? '#ffe9a8' : '#fff' });
      F.draw(g, G.jpFx?.text(q.label) || q.label || '', UW / 2, y0 + 8, '#ffe9a8', { align: 'center', outline: '#140c18' });
      const bx = x0 + 16, bw = x1 - x0 - 32;
      switch (q.type) {
        case 'mash': {
          keyCap(g, x0 + 16, y0 + 32, 'J', Math.floor(G.clk.ui * 8) % 2 === 0 || q.flash > 0);
          const bx2 = x0 + 50, bw2 = x1 - x0 - 66;
          this.bar(g, bx2, y0 + 36, bw2, 10, q.v / q.need, '#ffb03a');
          this.bar(g, bx2, y0 + 52, bw2, 2, 1 - q.t / q.time, '#8a8498');
          break;
        }
        case 'timing': {
          const by = y0 + 38;
          g.fillStyle = '#0c0a14'; g.fillRect(bx - 1, by - 1, bw + 2, 14);
          g.fillStyle = '#2a2040'; g.fillRect(bx, by, bw, 12);
          g.fillStyle = q.flash > 0 ? '#ff6040' : '#ffd34a';
          g.fillRect(bx + Math.round(q.zone[0] * bw), by, Math.round((q.zone[1] - q.zone[0]) * bw), 12);
          g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(bx + Math.round(q.zone[0] * bw), by, Math.round((q.zone[1] - q.zone[0]) * bw), 2);
          const mx = bx + Math.round((q.m || 0) * bw);
          g.fillStyle = '#0c0a14'; g.fillRect(mx - 3, by - 6, 7, 24);
          g.fillStyle = '#fff'; g.fillRect(mx - 2, by - 5, 5, 22);
          if (q.tries > 1 || q.misses) f12().draw(g, '剩余 ' + q.tries + ' 次', x1 - 14, y0 + 56, '#cfe8ff', { align: 'right' });
          break;
        }
        case 'rhythm': {
          const lx = x0 + 60, by = y0 + 44, travel = q.travel || 1.6;
          g.fillStyle = '#2a2040'; g.fillRect(x0 + 14, by - 8, x1 - x0 - 28, 17);
          g.fillStyle = GOLD; g.fillRect(lx, by - 11, 3, 23);
          q.notes.forEach((nt, i) => {
            if (q.notesState[i] !== 0) return;
            const x = lx + Math.round(((nt - q.t) / travel) * (x1 - x0 - 90));
            if (x < x0 + 12 || x > x1 - 16) return;
            g.fillStyle = '#ff9ec0'; g.fillRect(x - 5, by - 5, 11, 11);
            g.fillStyle = '#fff'; g.fillRect(x - 2, by - 2, 5, 5);
          });
          const last = q.judged[q.judged.length - 1];
          if (last && q.t - last.t < 0.35) f16().draw(g, last.ok ? '好！' : '……', lx + 1, y0 - 22, last.ok ? '#ffe14a' : '#9a93a8', { align: 'center', outline: '#140c18' });
          f12().draw(g, q.notesState.filter((s) => s === 1).length + ' / ' + q.notes.length, x1 - 14, y0 + 10, '#cfe8ff', { align: 'right' });
          break;
        }
        case 'clash': this.drawClash(g, q, x0, y0, x1, y1); break;
        case 'press': this.drawPress(g, q, x0, y0, x1, y1); break;
        case 'aim': this.drawAim(g, q); break;
      }
      g.restore();
      this.drawQteResult(g, q, y0);
    },
    drawQteResult(g, q, y0) {
      if (q.result == null) return;
      const ok = this.qteOk(q);
      let s = ok ? '成功！' : (q.failOk ? '……' : '失败……');
      if (q.result === 'perfect') s = '完美！';
      const k = ez(Math.min(1, q.endT / 0.12), 'back');
      const im = f16().bake(s, ok ? '#ffe14a' : '#cfc8dc', { outline: '#140c18' });
      const sc = ok ? 2 : 1;
      const w = Math.round(im.width * sc * Math.max(0.2, k)), h = Math.round(im.height * sc * Math.max(0.2, k));
      g.drawImage(im, Math.round(UW / 2 - w / 2), Math.round(y0 - 14 - h / 2), w, h);
    },
    bar(g, x, y, w, h, k, col, back = '#2a2030') {
      k = clamp01(k);
      g.fillStyle = '#0c0a14'; g.fillRect(x - 1, y - 1, w + 2, h + 2);
      g.fillStyle = back; g.fillRect(x, y, w, h);
      g.fillStyle = col; g.fillRect(x, y, Math.round(w * k), h);
      if (h >= 3) { g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x, y, Math.round(w * k), 1); }
    },
    // 拳拳相对：左边我方色、右边敌方色，交界处火花
    drawClash(g, q, x0, y0, x1) {
      const cols = q.colours || QDEF.clash.colours;
      const bx = x0 + 14, bw = x1 - x0 - 28, by = y0 + 32, bh = 16;
      const cut = bx + Math.round(clamp01(q.v) * bw);
      g.fillStyle = '#0c0a14'; g.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
      g.fillStyle = cols[0]; g.fillRect(bx, by, cut - bx, bh);
      g.fillStyle = cols[1]; g.fillRect(cut, by, bx + bw - cut, bh);
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(bx, by, bw, 2);
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(bx, by + bh - 3, bw, 3);
      g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(bx + Math.round(bw / 2), by - 4, 1, bh + 8);
      // 交界火花（12 fps 抽帧）
      const k = Math.floor(G.clk.ui * 12);
      const hs = (i, s) => (G.hash01 ? G.hash01(k, i, s) : Math.random());
      g.fillStyle = '#fff'; g.fillRect(cut - 2, by - 6, 4, bh + 12);
      for (let i = 0; i < 6; i++) {
        const a = hs(i, 1) * Math.PI * 2, L = 6 + hs(i, 2) * 14;
        const sx = cut + Math.cos(a) * L, sy = by + bh / 2 + Math.sin(a) * L * 0.7;
        g.fillStyle = i % 2 ? '#fff4a0' : '#fff';
        g.fillRect(Math.round(sx) - 1, Math.round(sy) - 1, 3, 3);
      }
      f12().draw(g, '我方', bx, by + bh + 6, cols[0], { outline: '#000' });
      f12().draw(g, '敌方', bx + bw, by + bh + 6, cols[1], { outline: '#000', align: 'right' });
      this.bar(g, bx + 60, by + bh + 11, bw - 120, 2, 1 - q.t / q.time, '#8a8498');
      keyCap(g, UW / 2 - 12, by + bh + 4, 'J', Math.floor(G.clk.ui * 10) % 2 === 0 || q.flash > 0, 18);
    },
    // 指定键：收缩的圈落在“现在！”时刻；perfect 时圈内标金
    drawPress(g, q, x0, y0, x1) {
      const cx = UW / 2, cy = y0 + 48;
      keyCap(g, cx - 14, cy - 14, KEYCAP[q.key] || '?', q.result != null, 28);
      if (q.result == null) {
        const r = Math.max(0, 16 + (q.nowT - q.t) * 90);
        const col = q.perfect && Math.abs(q.t - q.nowT) <= q.perfect ? '#ffe040' : '#fff';
        for (let a = 0; a < 48; a++) {
          const ang = a / 48 * Math.PI * 2;
          g.fillStyle = col;
          g.fillRect(Math.round(cx + Math.cos(ang) * r) - 1, Math.round(cy + Math.sin(ang) * r * 0.75) - 1, 2, 2);
        }
        if (q.perfect && Math.abs(q.t - q.nowT) <= q.perfect) f16().draw(g, '现在！', cx + 34, cy - 8, '#ffe040', { outline: '#3a0a00' });
        this.bar(g, x0 + 30, y0 + 64, x1 - x0 - 60, 2, 1 - q.t / q.deadline, '#8a8498');
      }
    },
    drawAim(g, q) {
      const cx = UW / 2, cy = 106, bw = 320, bh = 200;     // 160×100 的框 ×2
      g.fillStyle = 'rgba(10,8,20,0.6)'; g.fillRect(cx - bw / 2, cy - bh / 2, bw, bh);
      g.fillStyle = '#fff'; g.fillRect(cx - bw / 2, cy - bh / 2, bw, 1); g.fillRect(cx - bw / 2, cy + bh / 2, bw, 1);
      g.fillRect(cx - bw / 2, cy - bh / 2, 1, bh); g.fillRect(cx + bw / 2, cy - bh / 2, 1, bh + 1);
      const rr = q.r * 2;
      for (let a = 0; a < 40; a++) { const ang = a / 40 * Math.PI * 2; g.fillStyle = GOLD; g.fillRect(Math.round(cx + Math.cos(ang) * rr), Math.round(cy + Math.sin(ang) * rr), 2, 2); }
      const px = Math.round(cx + q.p.x * 2), py = Math.round(cy + q.p.y * 2);
      g.fillStyle = '#ff3048'; g.fillRect(px - 8, py - 1, 17, 2); g.fillRect(px - 1, py - 8, 2, 17);
      this.bar(g, cx - 150, 250, 300, 8, q.v, '#ffd040');
      this.bar(g, cx - 150, 264, 300, 2, 1 - q.t / q.time, '#8a8498');
    },
    // 拔肉芽的世界层画面：剧情给 o.draw(wg, q) 就用它；没给用默认（tatami_top 底 + 花京院的脸 + 肉芽 + 白金之星的手）
    drawPluckWorld(wg, q, t) {
      if (q.draw) { q.draw(wg, q, t); return; }
      wg.fillStyle = '#2a2018'; wg.fillRect(0, 0, 320, 180);
      const D = G.D || {};
      const bg = D.bg && D.bg.tatami_top;
      if (bg && bg.layers && bg.layers[0]) { const im = G.image(bg.layers[0].image); if (G.ready(im)) wg.drawImage(im, 0, 0); }
      sheet(wg, 'scene:s04_kak_face', 0, 160, 110 + 64, 4);
      const bf = Math.floor(G.clk.ui * 8) % 3;
      sheet(wg, 'prop:fleshbud', bf, q.budPos.x, q.budPos.y, 3);
      if (q.drill > 0.02) {
        wg.fillStyle = '#e070b0';
        const L = q.drill * 80;
        for (let i = 0; i < L; i += 2) {
          const x = q.aim.x + 6 + i * 0.6 + Math.sin(i * 0.3 + G.clk.ui * 10) * 2, y = q.aim.y + 10 + i * 0.75;
          wg.fillRect(Math.round(x), Math.round(y), 2, 2);
        }
      }
      sheet(wg, 'scene:s04_sphand', q.holding ? 1 : 0, q.aim.x + 2, q.aim.y + 22, 2);
    },
    drawPluckUI(g, q) {
      const F = f16();
      redEdge(g, q.drill * 0.6);
      if (q.flash > 0) { g.fillStyle = 'rgba(255,60,90,' + (q.flash * 0.6).toFixed(3) + ')'; g.fillRect(0, 0, UW, UH); }
      const label = q.phase === 'final' ? q.fm.label : q.label;
      this.box(g, 150, 10, 490, 44, { fill: 'rgba(14,12,30,0.88)' });
      F.draw(g, label, UW / 2, 19, '#ffe9a8', { align: 'center', outline: '#140c18' });
      // 准星（UI 坐标 = 世界画布 ×2；插入画面没有推镜）
      if (q.phase !== 'final') {
        const ax = Math.round(q.aim.x * 2), ay = Math.round(q.aim.y * 2);
        const near = Math.hypot(q.m[0], q.m[1]) <= q.r;
        const col = near ? '#7dff9a' : '#ffffff';
        g.fillStyle = '#000';
        g.fillRect(ax - 9, ay - 1, 6, 3); g.fillRect(ax + 4, ay - 1, 6, 3); g.fillRect(ax - 1, ay - 9, 3, 6); g.fillRect(ax - 1, ay + 4, 3, 6);
        g.fillStyle = col;
        g.fillRect(ax - 8, ay, 4, 1); g.fillRect(ax + 5, ay, 4, 1); g.fillRect(ax, ay - 8, 1, 4); g.fillRect(ax, ay + 5, 1, 4);
      }
      const bx = 170, bw = 300;
      f12().draw(g, '拔出', bx - 8, 318, '#ffd8f0', { align: 'right', outline: '#000' });
      this.bar(g, bx, 320, bw, 8, q.phase === 'final' ? 1 : q.pull, '#ff9ec0');
      f12().draw(g, '钻入', bx - 8, 336, '#ff8080', { align: 'right', outline: '#000' });
      this.bar(g, bx, 338, bw, 5, q.drill, '#e02040');
      if (q.phase === 'final') {
        keyCap(g, UW / 2 - 14, 250, 'J', Math.floor(G.clk.ui * 10) % 2 === 0 || q.flash > 0, 28);
        this.bar(g, 220, 288, 200, 10, q.fm.v / q.fm.need, '#ffb03a');
        this.bar(g, 220, 302, 200, 2, 1 - q.fm.t / q.fm.time, '#8a8498');
      } else keyCap(g, 476, 316, 'J', !!q.holding, 22);
      this.drawQteResult(g, q, 90);
    },
  });
})();
