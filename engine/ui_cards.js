// ui_cards.js 按顺序拆成 4 份，这是第 4 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).engine_ui_cards || (window.JOJO_PARTS.engine_ui_cards = { links: [] });
  const {
    G, UW, UH, WW, WH, ez, clamp01, lerp, prog, UI, f16, hash, wob, imgOf, blit, drawHead, fx,
    withPx, offCanvas, offCanvas2, resetCtx, slashEdge, drawWorldUnder, atlasOf, atlasHas,
    atlasFrame, uifx,
  } = P;

  Object.assign(uifx, {

    // ------------------------------------------------------------ 坠毁章 / 照片 / TBC
    drawMisc(g, m) {
      if (m.kind === 'crash') this.drawCrash(g, m);
      else if (m.kind === 'photo') this.drawPhoto(g, m);
      else if (m.kind === 'tbc') this.drawTbc(g, m);
    },
    drawCrash(g, m) {
      const cr = UI().crash;
      if (!cr || !cr.plate) return;
      const pim = imgOf(cr.plate);
      if (!pim) return;
      const pw = cr.plate.w, ph = cr.plate.h;
      const xs = UW - pw - 18, ys = UH - ph - 18;
      const k = ez(prog(m.t, 0, 0.2), 'out3');
      const fadeA = clamp01((0.47 + m.hold + 0.2 - m.t) / 0.2);
      const x = Math.round(lerp(UW + 8, xs, k)), y = ys;
      g.save();
      g.globalAlpha = fadeA;
      g.drawImage(pim, x, y);
      const slot = cr.plate.slot || [pw - (cr.dw || 24) - 14, Math.round((ph - (cr.dh || 26)) / 2), cr.dw || 24, cr.dh || 26];
      const sx = x + slot[0], sy = y + slot[1], sw = slot[2], sh = slot[3];
      const dig = (n) => { const key = (cr.digits || [])[n]; return key ? G.image(key) : null; };
      const oldIm = dig(m.from), newIm = dig(m.to);
      if (m.t < 0.47) {
        if (oldIm && G.ready(oldIm)) g.drawImage(oldIm, sx, sy);
        if (m.t >= 0.2) {         // 红线划掉（0.15 s）
          const u = prog(m.t, 0.2, 0.35);
          g.fillStyle = '#e02030';
          const L = Math.round((sw + 6) * u);
          for (let i = 0; i < L; i++) g.fillRect(sx - 3 + i, sy + sh - 4 - Math.round(i * (sh - 8) / (sw + 6)), 2, 2);
        }
      }
      if (m.t >= 0.35 && newIm && G.ready(newIm)) {   // 新数字从 1.8 倍砸下
        const u = prog(m.t, 0.35, 0.47);
        const sc = 1.8 - 0.8 * ez(u, 'out');
        blit(g, newIm, sx + sw / 2, sy + sh / 2 + Math.round((1 - u) * -10), { scale: sc, alpha: Math.min(1, u * 3) });
        if (m.t < 0.55) { g.globalAlpha = fadeA * (1 - prog(m.t, 0.47, 0.55)); g.fillStyle = '#fff'; g.fillRect(sx - 2, sy - 2, sw + 4, sh + 4); }
      }
      g.restore();
    },
    drawPhoto(g, m) {
      const o = m.o, D = G.D || {};
      let im = null, fw = 16, fh = 20, frame = 0, nfr = 1;
      if (o.image) { im = G.image(o.image); if (G.ready(im)) { fw = im.naturalWidth; fh = im.naturalHeight; } }
      else {
        const pm = D.props && D.props.photo;
        if (pm) { im = G.image(pm.image); fw = pm.size[0]; fh = pm.size[1]; nfr = pm.frames || 1; }
      }
      const dev = m.t - 0.25;
      const fi = dev < 0.4 ? 0 : dev < 0.8 ? 1 : 2;
      frame = Math.min(nfr - 1, m.frames[Math.min(m.frames.length - 1, fi)] || 0);
      const sc = Math.max(1, Math.floor(Math.min(120 / fw, 140 / fh)));
      const pwid = fw * sc, phei = fh * sc, bx = 10, btop = 10, bbot = 30;
      const W2 = pwid + bx * 2, H2 = phei + btop + bbot;
      const k = ez(prog(m.t, 0, 0.25), 'out3');
      const fade = clamp01((0.25 + 0.8 + m.hold + 0.2 - m.t) / 0.2);
      const cx = UW / 2, cy = lerp(UH + H2, UH / 2 - 6, k);
      const rot = lerp(-14, -3, k);
      g.save();
      g.globalAlpha = fade;
      g.translate(Math.round(cx), Math.round(cy));
      g.rotate(rot * Math.PI / 180);
      g.imageSmoothingEnabled = false;
      g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(-W2 / 2 + 6, -H2 / 2 + 6, W2, H2);
      g.fillStyle = '#f4f0e6'; g.fillRect(-W2 / 2, -H2 / 2, W2, H2);
      g.fillStyle = '#d8d0c0'; g.fillRect(-W2 / 2, H2 / 2 - 2, W2, 2);
      const px0 = -W2 / 2 + bx, py0 = -H2 / 2 + btop;
      g.fillStyle = '#201828'; g.fillRect(px0, py0, pwid, phei);
      if (G.ready(im)) g.drawImage(im, o.image ? 0 : frame * fw, 0, fw, fh, px0, py0, pwid, phei);
      if (dev >= 0.8 && o.arrow && Math.floor(G.clk.ui * 4) % 4 !== 3) {    // 红箭头（照片像素坐标，angle 度：0 右、90 上）
        const ax = px0 + o.arrow.x * sc, ay = py0 + o.arrow.y * sc, ang = -(o.arrow.angle || 0) * Math.PI / 180;
        const L = 26, ca = Math.cos(ang), sa = Math.sin(ang);
        const tip = [ax, ay], tail = [ax - ca * L, ay - sa * L];
        for (const [col, wd] of [['#2a0008', 7], ['#ff3040', 4]]) {
          g.fillStyle = col;
          const n = 24;
          for (let i = 0; i <= n; i++) {
            const xx = lerp(tail[0], tip[0] - ca * 8, i / n), yy = lerp(tail[1], tip[1] - sa * 8, i / n);
            g.fillRect(Math.round(xx - wd / 2), Math.round(yy - wd / 2), wd, wd);
          }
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
      const tb = UI().tbc;
      const im = imgOf(tb);
      const s0 = m.hit - 0.4;
      if (m.t < s0) return;
      const u = prog(m.t, s0, m.hit);
      const w = tb ? tb.w : 236, h = tb ? tb.h : 44;
      const fx_ = UW - w - 18, fy = UH - h - 18;
      const off = (1 - ez(u, 'back')) * (w + 30);
      if (im) g.drawImage(im, Math.round(fx_ + off), fy);
      else f16().draw(g, 'To Be Continued', fx_ + off + w / 2, fy + 14, '#d8bc5c', { align: 'center', outline: '#24160a' });
    },

    // ================================================================ VS 卡：世界层（插入画面）
    drawVsWorld(wg, v) {
      const u = Math.max(0, v.t - v.pre);
      resetCtx(wg);
      wg.fillStyle = v.colours[1] || '#000'; wg.fillRect(0, 0, WW, WH);
      withPx(wg, (P) => {
        fx('radial_burst_bg', P, u, { cx: 160, cy: 96, colours: v.colours, n: 18, spin: 0.6 });
        fx('speedlines', P, u, { cx: 160, cy: 96, style: 'radial', n: 36, colour: 'white', inner: 70, alpha: 0.4, seed: v.seed });
        if (G.px.poly) G.px.poly(P, [[0, 70], [320, 52], [320, 120], [0, 138]], [22, 10, 36]);
        if (G.px.line) { G.px.line(P, 0, 69, 320, 51, '#ffffff', 1, 2); G.px.line(P, 0, 139, 320, 121, '#ffffff', 1, 2); }
      });
      const s = ez(prog(u, 0, 0.09), 'out3');
      // 敌人（×scale，朝左，白描边）
      const en = v.enemy, A = atlasOf(en.cid);
      if (v.enemyHd) {
        const portrait = v.enemyHd, scale = 3 / portrait.density;
        drawHead(wg, portrait, 0, lerp(350, 262, s) - portrait.w * scale / 2, 96 - portrait.h * scale / 2, scale,
          { outline: '#ffffff', ow: 1 });
      } else if (A) {
        const meta = G.D.chars[en.cid];
        const centre = meta && meta.pivot && meta.cell && meta.pivot[1] < meta.cell[1] * 0.75;
        const baseY = en.y != null ? en.y : (centre ? 96 : 176);
        const fr = en.frame != null ? en.frame : atlasFrame(A, en.anim, u);
        const gap = (meta ? meta.cell[0] : 40) * en.scale * 0.55;
        for (let i = 0; i < en.n; i++) {
          const x = lerp(350, 262, s) - (i - (en.n - 1) / 2) * gap;
          A.draw(wg, en.anim, fr, Math.round(x), baseY, { scale: en.scale, flip: true, outline: '#ffffff' });
        }
      }
      // 英雄头像 ×3（白描边，前 0.33 s 张嘴喊）
      if (v.hd) {
        const f = u < 0.33 ? Math.floor(u * 10) % 2 : 0;
        const scale = 3 / (v.hd.density || 1);
        drawHead(wg, v.hd, f, Math.round(lerp(-24, 56, s) - v.hd.w * scale / 2), 96 - Math.round(v.hd.h * scale / 2), scale, { outline: '#ffffff', ow: 1 });
      }
    },
    // VS 卡：UI 层（VS 字 / 敌名 / 英文；预备的黑边收拢；退场斜切）
    drawVsUI(g, v) {
      const u = v.t - v.pre;
      if (v.phase === 'pre') {          // 预备：上下黑边收拢（给 sting_reveal 的 0.26 s）
        const k = ez(clamp01(v.t / v.pre), 'in');
        const h = Math.round(k * 70);
        g.fillStyle = '#000'; g.fillRect(0, 0, UW, h); g.fillRect(0, UH - h, UW, h);
        return;
      }
      const m = v.meta;
      const sh = u < 0.25 ? Math.round((hash(Math.floor(G.clk.ui * 30), 7) * 2 - 1) * (1 - u / 0.25) * 6) : 0;
      if (v.phase === 'slam') {
        const sc = ez(prog(u, 0, 0.09), 'back'), sc2 = ez(prog(u, 0.03, 0.12), 'back');
        const mark = UI().vs && UI().vs.mark;
        if (sc > 0.05 && imgOf(mark)) blit(g, imgOf(mark), 322 + sh, 142, { scale: Math.max(0.05, sc) });
        if (sc2 > 0.05) {
          if (imgOf(m.name)) blit(g, imgOf(m.name), 322 + sh, 200, { scale: Math.max(0.05, sc2) });
          if (imgOf(m.en)) blit(g, imgOf(m.en), 322 + sh, 230, { alpha: clamp01(sc2) });
        }
        if (u < 0.05) { g.fillStyle = 'rgba(255,255,255,' + (0.5 * (1 - u / 0.05)).toFixed(3) + ')'; g.fillRect(0, 0, UW, UH); }
      } else {                              // 退场：0.12 s 斜切（替身色带 + 白刃）扫过
        const k = prog(u, 0.93, 1.05);
        this.slashBandUI(g, k, v.colours[0] || '#5a6a80');
      }
    },
    // UI 层的斜切带：一条带色的斜条从左扫到右（退场转场用）
    slashBandUI(g, k, col) {
      const ta = Math.tan(22 * Math.PI / 180);
      const span = UW + UH * ta + 160;
      const pos = -UH * ta - 80 + span * k;
      for (let y = 0; y < UH; y += 2) {
        const e = pos - (UH - y) * ta;
        g.fillStyle = col; g.fillRect(Math.round(e - 70), y, 70, 2);
        g.fillStyle = '#fff'; g.fillRect(Math.round(e), y, 4, 2);
      }
    },

    // ================================================================ 必杀切入：世界层（插入画面；斜切进出时露出下面的世界）
    renderCutin(c, t) {
      const cv = offCanvas(), g = cv.g;
      resetCtx(g);
      g.fillStyle = c.cols[c.cols.length - 1] || '#000'; g.fillRect(0, 0, WW, WH);
      withPx(g, (P) => {
        if (c.bg === 'menace') fx('menace_bg', P, t, { colours: c.cols, cx: 160, cy: 90, speed: 2.4 });
        else fx('radial_burst_bg', P, t, { cx: 160, cy: 90, colours: c.cols, n: 18, spin: 0.9 });
        fx('speedlines', P, t, { cx: 160, cy: 88, style: 'radial', n: 40, inner: 62, colour: 'white', alpha: 0.55, seed: c.seed });
      });
      const jx = Math.round(wob(t, 1.4, 13)), jy = Math.round(wob(t, 1, 17, 0.3));
      // 替身 ×4（右，朝左，带光环 grow 2）
      const A = c.A, sm = c.sm || {};
      if (A && sm.kind !== 'vine') {
        const aura = { color: sm.aura || '#c080ff', alpha: 0.55, grow: 2, jitter: true, t };
        if (atlasHas(A, 'portrait')) A.draw(g, 'portrait', atlasFrame(A, 'portrait', t), 238 + jx, 182 + jy, { scale: 4, flip: true, aura });
        else {
          const name = atlasHas(A, 'idle') ? 'idle' : null;
          A.draw(g, name || 'idle', atlasFrame(A, name || 'idle', t), 244 + jx, 232 + jy, { scale: 3, flip: true, aura });
        }
      } else if (sm.kind === 'vine') {
        withPx(g, (P) => {
          for (let i = 0; i < 4; i++) fx('vines', P, 330, 30 + i * 36, 170 + i * 6, 60 + i * 24, t, 0, 0.3, { colour: 'purple', strands: 2, seed: i });
        });
      }
      // 本人头像 ×4（左）
      if (c.hd) {
        const f = c.hd.imgs.length > 1 ? 1 : 0;
        drawHead(g, c.hd, f, 20 - jx, 26 + jy, 4 / (c.hd.density || 1), { outline: '#ffffff', ow: 2 });
      }
      return cv;
    },
    drawCutinWorld(wg, c) {
      const t = c.t;
      const cv = this.renderCutin(c, t);
      const inK = clamp01(t / 0.12), outK = clamp01((t - (c.dur - 0.12)) / 0.12);
      if (inK >= 1 && outK <= 0) { wg.drawImage(cv, 0, 0); return; }
      drawWorldUnder(wg);
      const edge = c.edge || '#fff';
      for (let y = 0; y < WH; y++) {
        let xa, xb;
        if (outK <= 0) { xa = 0; xb = Math.round(slashEdge(y, inK)); }
        else { xa = Math.round(slashEdge(y, outK)); xb = WW; }
        xa = Math.max(0, xa); xb = Math.min(WW, xb);
        if (xb > xa) wg.drawImage(cv, xa, y, xb - xa, 1, xa, y, xb - xa, 1);
        const ex = outK <= 0 ? xb : xa;
        if (ex > -2 && ex < WW + 2) { wg.fillStyle = edge; wg.fillRect(ex - 1, y, 3, 1); wg.fillStyle = '#fff'; wg.fillRect(ex, y, 1, 1); }
      }
    },
    // 必杀切入：UI 层（招式名大字 + 暗色斜条）
    drawCutUI(g, c) {
      const t = c.t;
      if (c.o.skillText) {
        if (t < .12) return;
        const font = G.jpFx?.font(f16(), c.o.skillText) || f16();
        const word = font.bake(c.o.skillText, '#fff2cb', {outline:'#25132c'});
        const scale = Math.min(2, 600 / word.width);
        g.save(); g.globalAlpha = clamp01((c.dur-t)/.12);
        g.fillStyle = '#231428'; g.fillRect(0,273,640,60);
        g.fillStyle = c.edge; g.fillRect(0,273,640,2);
        g.drawImage(word, Math.round(320-word.width*scale/2), Math.round(303-word.height*scale/2), word.width*scale, word.height*scale);
        g.restore(); return;
      }
      const m = c.title ? (UI().specials || {})[c.title] : null;
      if (c.title && !m && G.dbg && G.dbg.missingImg && !c.noted) { c.noted = true; G.dbg.missingImg.add('ui/special/' + c.title); }
      const im = imgOf(m);
      if (!im || t < 0.12) return;
      const outA = clamp01((c.dur - t) / 0.12);
      const sc = ez(prog(t, 0.14, 0.32), 'back');
      const cy = 304, w = im.naturalWidth;
      g.save();
      g.globalAlpha = outA;
      g.fillStyle = 'rgba(8,4,18,0.82)';
      g.beginPath(); g.moveTo(0, cy - 30); g.lineTo(UW, cy - 44); g.lineTo(UW, cy + 22); g.lineTo(0, cy + 36); g.fill();
      g.fillStyle = c.edge || '#fff';
      for (let x = 0; x < UW; x += 2) {
        g.fillRect(x, Math.round(cy - 30 - x * 14 / UW) - 2, 2, 2);
        g.fillRect(x, Math.round(cy + 36 - x * 14 / UW), 2, 2);
      }
      g.restore();
      if (sc > 0.05) blit(g, im, 320 + Math.round(wob(t, 1.5, 13)), cy - 4, { scale: Math.max(0.05, sc), alpha: outA });
      void w;
    },

    // ================================================================ W6 敌人切入：UI 层斜带（世界照走、看得见上下）
    drawEnemyCut(g, e) {
      const t = e.t;
      const cv = offCanvas2(), cg = cv.g;
      resetCtx(cg);
      cg.fillStyle = e.cols[e.cols.length - 1]; cg.fillRect(0, 0, WW, WH);
      withPx(cg, (P) => {
        fx('radial_burst_bg', P, t, { cx: 160, cy: 90, colours: e.cols, n: 18, spin: 0.9 });
        fx('speedlines', P, t, { cx: 160, cy: 90, style: 'radial', n: 40, inner: 60, colour: 'white', alpha: 0.55, seed: e.seed });
      });
      const jx = Math.round(wob(t, 1.4, 13)), jy = Math.round(wob(t, 1, 17, 0.3));
      if (e.hd) {
        const scale = 4 / (e.hd.density || 1);
        const cx = e.standHd ? 83 : 160;
        drawHead(cg, e.hd, e.hd.imgs.length > 1 ? Math.floor(t * 8) % 2 : 0,
          cx - e.hd.w * scale / 2 + jx, 90 - e.hd.h * scale / 2 + jy, scale, { outline: '#ffffff', ow: 2 });
      }
      if (e.standHd) {
        const scale = 4 / (e.standHd.density || 1);
        drawHead(cg, e.standHd, 0, 238 - e.standHd.w * scale / 2 - jx,
          90 - e.standHd.h * scale / 2 + jy, scale, { outline: '#ffffff', ow: 2 });
      }
      // 斜带：上沿 (0,44)→(320,30)，下沿 (0,150)→(320,136)；进出 0.08 s 斜切
      const inK = clamp01(t / 0.08), outK = clamp01((t - (e.dur - 0.08)) / 0.08);
      const top = (x) => 44 - 14 * x / WW, bot = (x) => 150 - 14 * x / WW;
      for (let y = 30; y <= 150; y++) {
        let xa = Math.max(0, Math.ceil((44 - y) * WW / 14)), xb = Math.min(WW, Math.floor((150 - y) * WW / 14) + 1);
        if (outK <= 0) xb = Math.min(xb, Math.round(slashEdge(y, inK)));
        else xa = Math.max(xa, Math.round(slashEdge(y, outK)));
        if (xb > xa) g.drawImage(cv, xa, y, xb - xa, 1, xa * 2, y * 2, (xb - xa) * 2, 2);
      }
      const xr = outK <= 0 ? WW * inK + 60 : WW;
      const xl = outK <= 0 ? 0 : WW * outK;
      g.fillStyle = '#fff';
      for (let x = Math.max(0, Math.floor(xl)); x < Math.min(WW, xr); x++) {
        g.fillRect(x * 2, Math.round(top(x)) * 2 - 2, 2, 2);
        g.fillRect(x * 2, Math.round(bot(x)) * 2 + 2, 2, 2);
      }
      const m = e.title ? (UI().titles || {})[e.title] : null;
      if (e.title && !m && G.dbg && G.dbg.missingImg && !e.noted) { e.noted = true; G.dbg.missingImg.add('ui/title/' + e.title); }
      const im = imgOf(m);
      if (im && t > 0.08) {
        const sc = ez(prog(t, 0.08, 0.22), 'back');
        blit(g, im, 320 + Math.round(wob(t, 1.5, 13)), 262, { scale: Math.max(0.05, sc), alpha: clamp01((e.dur - t) / 0.08) });
      }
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
})();
