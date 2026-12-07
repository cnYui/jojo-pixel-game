// 把日文战斗表现集中在独立模块，避免改动各章伤害表和剧情分支。
'use strict';
(() => {
  const G = window.G;
  const words = () => G.D.jpWords || {};
  const translate = text => {
    if (!text) return text;
    const map = words().translations || {};
    if (map[text]) return map[text];
    for (const key of Object.keys(map).sort((a,b) => b.length-a.length)) text = text.split(key).join(map[key]);
    return text;
  };
  const label = (special, actor) => {
    if (!special) return '';
    const skills = words().skills || {};
    return translate(special.skillText || skills[special.title] || skills[special.prompt + ':' + actor?.cid] || skills[special.prompt] || skills[special.name] || special.name ||
      (words().heroes || {})[actor?.cid] || '');
  };
  const boxed = actor => !!actor?.stand?.atlas?.has('box_rush');
  const fonts = new WeakMap();
  G.jpFx = {
    text: translate,
    skill: label,
    // 无切入的剧情演出也复用同一条名条；只读 UI 时钟，不改动作和战斗时间轴。
    currentSkill: null,
    showSkill(special, actor, dur = .92) {
      const skillText = label(special, actor);
      if (!skillText) return;
      this.currentSkill = {o:{skillText}, t:0, t0:G.clk.ui, dur, edge:'#e8c070',
        run:G.runId, fight:G.world.fight};
    },
    drawCurrentSkill(g) {
      const c = this.currentSkill;
      if (!c) return;
      c.t = G.clk.ui - c.t0;
      if (c.run !== G.runId || c.fight !== G.world.fight || c.t >= c.dur) { this.currentSkill = null; return; }
      if (!G.uifx.cut && !G.uifx.ecut) this.drawSkill(g, c);
    },
    drawSkill(g, c) {
      if (!c.o.skillText || c.t < .12) return;
      const font = this.font(G.f16, c.o.skillText);
      const word = font.bake(c.o.skillText, '#fff2cb', {outline:'#25132c'});
      const scale = Math.min(2, 600 / word.width);
      g.save(); g.globalAlpha *= Math.max(0, Math.min(1, (c.dur-c.t)/.12));
      g.fillStyle = '#231428'; g.fillRect(0,273,640,60);
      g.fillStyle = c.edge || '#e8c070'; g.fillRect(0,273,640,2);
      g.drawImage(word, Math.round(320-word.width*scale/2), Math.round(303-word.height*scale/2), word.width*scale, word.height*scale);
      g.restore();
    },
    font(base, text) {
      const meta = words().font?.[base.size];
      if (!meta || !/[\u30a0-\u30ff]/.test(text)) return base;
      if (!fonts.has(base)) {
        const font = new G.Font(base.size, meta);
        // 日文、拉丁字母和数字全部走独立黑体，中文按键说明仍沿用原字库。
        font.extra = base;
        fonts.set(base, font);
      }
      return fonts.get(base);
    },
    prompt(special, actor) {
      const name = label(special, actor);
      const prompt = translate(special?.prompt || '按 U！');
      return prompt === '按 U！' && name ? '按 U：' + name : prompt;
    },
    rush(spec, actor) {
      return {...spec, word:translate(spec.word), wordInterval:.32,
        ...(boxed(actor) && (!spec.pose || spec.pose === 'rush') ? {pose:'box_rush'} : {})};
    },
    beginRush() {
      // J3 的喊字还没消失时就能进入连打，先收掉旧战斗字，避免两段文字叠在脸上。
      if(G.uifx) G.uifx.words=G.uifx.words.filter(w=>!w.m?.image?.startsWith('ui/jp/'));
    },
    placed(word, actor, options, list) {
      // 第五部的显示时长大于出字间隔；同一来源的新字接替旧字，仍保留单次命中的完整上飘。
      const group=options.rot===-11&&options.scale===.7?'hit':options.rot===-8&&options.scale===.8?'rush':null;
      if(!group) {
        // 终结重击和 J3 喊字接替先前的小字，避免重击定格时两层文字相压。
        if(word.m?.image?.startsWith('ui/jp/'))for(let i=list.length-2;i>=0;i--)if(list[i].jpGroup)list.splice(i,1);
        return;
      }
      word.jpGroup=group;word.jpActor=actor;
      if(group==='rush' && words().rushSfx?.[word.word])word.m=words().rushSfx[word.word];
      for(let i=list.length-2;i>=0;i--)if(list[i].jpGroup===group&&(group==='hit'||list[i].jpActor===actor))list.splice(i,1);
    },
    hitWord(c, att, target, move) {
      if (!c?.data || !att || move.airBomb) return;
      const finisher = move.fxHit === 'finisher';
      if (finisher && G.uifx) {
        // 终结命中也要收掉剧情手动喊字；有自带终结字时只保留本次刚生成的那张。
        const current = move.word && G.uifx.words.slice().reverse().find(w => w.word === translate(move.word) && w.t === 0);
        G.uifx.words = G.uifx.words.filter(w => !w.m?.image?.startsWith('ui/jp/') || w === current);
      }
      if (move.word) return;
      const time = G.clk.ui;
      if (!finisher && time < (c.data.jpNextWord || 0)) return;
      c.data.jpNextWord = time + .29;
      const sid = att.standId || att.stand?.id;
      const key = (sid || '').includes('thehand') && (move.stand === 'erase' || move.slot === 'fin' || move.slot === 'special') ? 'ガオン' :
        sid === 'magred' || move.fire ? 'ゴオッ' : sid === 'hermit' || sid === 'hiero' && move.root ? 'ギュルッ' :
        sid === 'chariot' || /slash|rapier/.test(move.sfxHit || '') ? 'ズバッ' :
        sid === 'heavensdoor' || sid === 'echoes2' ? 'シュバッ' :
        sid === 'fool' || sid === 'hiero' || sid === 'echoes1' || move.slot === 'shot' || move.melee === false || /^(gem|bullet)$/.test(move.kind || '') ? 'ズガッ' : 'バキィ';
      G.uifx.sfx(key, target, {dx:target.facing*-12,dy:6,rot:-11,drift:[7,-14],scale:.7,dur:.5});
    },
    // 将既有卡片绘制原样拆出，保持切入名条共用并遵守单文件行数上限。
    cardDrawers(h) {
      const {UW,UH,WW,WH,ez,clamp01,lerp,prog,snd,UI,f16,f12,hash,wob,mix,imgOf,blit,headOf,hasHead,portraitOf,silhouette,drawHead,w2u,isActor,actorHead,fx,withPx,offCanvas,offCanvas2,resetCtx,slashEdge,drawWorldUnder,setInsert,clearInsert,standOf,standMeta,atlasOf,atlasHas,atlasFrame,star}=h;
      return {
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
      const im = imgOf(w.m);
      if (im) blit(g, im, x, y, { alpha: a, scale: sc, rot: -w.rot });
      else {
        const b = f16().bake(w.word, '#fff', { outline: '#000' });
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
        G.jpFx.drawSkill(g, c); return;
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
      if (e.o.skillText) { G.jpFx.drawSkill(g, e); return; }
      const m = e.title ? (UI().titles || {})[e.title] : null;
      if (e.title && !m && G.dbg && G.dbg.missingImg && !e.noted) { e.noted = true; G.dbg.missingImg.add('ui/title/' + e.title); }
      const im = imgOf(m);
      if (im && t > 0.08) {
        const sc = ez(prog(t, 0.08, 0.22), 'back');
        blit(g, im, 320 + Math.round(wob(t, 1.5, 13)), 262, { scale: Math.max(0.05, sc), alpha: clamp01((e.dur - t) / 0.08) });
      }
    },

      };
    },
  };
})();
