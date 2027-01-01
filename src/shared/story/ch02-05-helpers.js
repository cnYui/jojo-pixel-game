// 第 2–5 章及 P4/P5/P6 共用的剧情机关辅助（G.J25）和机关画面。
'use strict';
(function () {
  const G = window.G;
  const f = n => n / 60;

  // 接管后可能立即换队或切场，旧角色将不再更新，须在移走前停止连打循环。
  // 使用 JJ-37 引入的 token 栈式演出锁，避免并发演出结束时误清仍在进行的演出锁。
  function enterTakeover(w, by) {
    const tok = G.combat?.enterCine ? G.combat.enterCine(by) : { by, prev: w.cine };
    if (!G.combat?.enterCine) w.cine = { by };
    for (const a of w.stage?.actors || []) {
      if (G.combat?.settleRush) G.combat.settleRush(a);
      else G.combat?.stopRush?.(a);
    }
    return tok;
  }
  function leaveTakeover(w, tok) {
    if (G.combat?.leaveCine) G.combat.leaveCine(tok);
    else if (tok && w.cine?.by === tok.by) w.cine = tok.prev ?? null;
  }

  G.BOSS25 = G.BOSS25 || {};
  const J = G.J25 = {
    f,
    hot: (id, x, y, label, tags, use, look, o = {}) => Object.assign({ id, x, y, label, tags, r: 24, ry: 120, use, look }, o),
    lines: async (S, rows) => { for (const row of rows) await S.say(row[0], row[1], row[2] ? { expr: row[2] } : {}); },
    count(id) { const F = G.flags; F[id] = (F[id] || 0) + 1; return F[id]; },
    unique(id, key) { const F = G.flags, s = F[id] || (F[id] = {}); s[key] = true; return Object.keys(s).length; },
    valid(c) { return G.world.fight === c; },
    harm(c, n) { c.player.hp = Math.max(0, c.player.hp - n); if (!c.player.hp) c.fail(); },
    async qte(c, fn) {
      if (c.data.qteBusy) return false;
      c.data.qteBusy = true;
      const w = G.world, tok = enterTakeover(w, 'mechanic-qte');
      try { return await fn(); }
      finally { if (this.valid(c)) { leaveTakeover(w, tok); c.data.qteBusy = false; } }
    },
    anne(S) {
      if (!G.flags.anneJoined || G.flags.anneLeft) return;
      const a = S.actor('anne') || S.spawn('anne', S.player.x - 34, S.player.y, { id: 'anne', team: 'npc', label: '安妮' });
      S.follow(a, S.player); a.followSlot = 6; a.leadable = false;
    },
    async end(S, mark) { await S.tbc(); S.mark(mark); },
    special(need, prompt, window, run, cd = 8) { return { need, prompt, window, run, cd }; },
    resetActors(c) { for (const a of c.enemies()) a.remove = true; },
    base(id, lead, arena, extra = {}) { return Object.assign({ id, lead, swap: false, arena, losable: true, playerMinHp: 0, energy: { start: 0 }, dmgScale: .9, warnTier: 1 }, extra); },
    fire(p, range, dmg = 60) {
      return G.combat.createC(p).hitArea(
        { x0: p.x + Math.min(0, p.facing * range), x1: p.x + Math.max(0, p.facing * range), y0: p.y - 14, y1: p.y + 14 },
        { slot: 'special', dmg, push: 8, zr: 160, poiseDmg: 25, energy: 0 },
      );
    },
    async transfer(c, id, px, ex) {
      if (c.data.shifting) return;
      c.data.shifting = true;
      const es = c.enemies().slice(), tok = enterTakeover(G.world, 'battle-transition');
      try {
        await G.S.setStage(id, { x: px, y: 160, fade: false, music: null });
        if (!this.valid(c)) return;
        for (const e of es) { e.remove = false; e.x = ex == null ? e.x : ex; G.world.stage.add(e); }
        G.world.stage.x0 = c.spec.arena[0]; G.world.stage.x1 = c.spec.arena[1]; this.rehide(c);
      } finally { if (this.valid(c)) { leaveTakeover(G.world, tok); c.data.shifting = false; } }
    },
    // 换图会把整队带过去、重建跟随：bench:'hide' 的人再藏一次，只留操作角色和 AI 同伴。
    rehide(c) {
      const b = c.spec.bench, mode = b && typeof b === 'object' ? b.mode : b;
      if (mode !== 'hide') return;
      const al = c.spec.allies || [];
      for (const a of G.party.members) if (a !== G.world.player && !al.includes(a.cid)) {
        a.visible = false; a.follow = null; if (a.stand) a.stand.hide();
      }
    },
    ui(c, text) { G.ui.hint(text); },
    async inputTask(c, o) {
      const run = G.runId, w = G.world, start = G.clk.ui;
      let done = false, ok = false;
      const tok = enterTakeover(w, 'mechanic-input');
      const tick = () => {
        if (run !== G.runId || w.fight !== c || c.data.joHp === 0) { done = true; return true; }
        const t = G.clk.ui - start;
        if (o.tick(c, t)) { ok = true; done = true; return true; }
        if (t >= o.time || o.fail && o.fail(c, t)) { done = true; return true; }
        return false;
      };
      w.ticks.push(tick);
      try { await G.until(() => done || run !== G.runId); return ok; }
      finally {
        const i = w.ticks.indexOf(tick);
        if (i >= 0) w.ticks.splice(i, 1);
        if (this.valid(c)) leaveTakeover(w, tok);
      }
    },
  };
  J.drawPixel = function (P, layer) {
    if (layer !== 'mid' || !G.world.fight || G.world.insert) return;
    const c = G.world.fight, d = c.data, px = G.px, cx = G.cam.x || 0;
    if (d.draw) d.draw(P, c);
    if (d.slime) for (let i = 0; i < d.slime; i++) px.rect(P, c.player.x - cx - 8 + i * 3, c.player.y - 24, 2, 8, '#ffee38');
    if (d.barnacles) for (let i = 0; i < d.barnacles; i++) px.rect(P, c.player.x - cx - 9 + i * 4, c.player.y - 36, 3, 4, '#b0a088');
    if (d.holes) for (let i = 0; i < d.holes; i++) px.ellipse(P, c.player.x - cx - 10 + i * 6, c.player.y - 32, c.player.x - cx - 6 + i * 6, c.player.y - 28, '#100c20');
    if (d.reflections) {
      for (const r of d.reflections) if (!r.dead && !(r.closedUntil > c.t)) {
        px.line(P, r.x - cx - 6, r.y - 7, r.x - cx + 6, r.y - 7, '#c0efff', .8);
        if (r === d.source) px.line(P, r.x - cx, r.y - 7, c.player.x - cx, c.player.y - 30, '#ff7050', .8);
      }
      if (d.lightUntil > c.t) px.line(P, d.lightFrom - cx, 95, d.coinX - cx, 75, '#ffe880', 1, 2);
    }
    if (d.bubbleUntil > c.t) for (let i = 0; i < 6; i++) px.ellipse(P, d.bubbleX - cx - 2, (c.t * 45 + i * 27) % 160 - 3, d.bubbleX - cx + 2, (c.t * 45 + i * 27) % 160 + 3, '#b4ffff', null, 1, .7);
    if (d.eyesActors) for (const a of d.eyesActors) if (!a.dead) {
      const x = a.x - cx, y = a.visualY;
      px.ellipse(P, x - 9, y - 5, x + 9, y + 5, '#b46488');
      px.ellipse(P, x - 4, y - 4, x + 4, y + 4, '#ffee68');
      px.rect(P, x - 1, y - 3, 2, 6, '#160c24');
    }
    // 力量的吊钩预警：玩家头顶垂下一根铁链、吊钩来回晃，晃得越来越快 = 快扫过来了
    for (const h of G.world.hazards) if (h.tag === 'hook' && h.phase === 'warn' && !h.dead) {
      const u = Math.min(1, h.t / Math.max(.01, h.warn));
      const hx = Math.round(c.player.x - cx + Math.sin(G.clk.world * (5 + 9 * u)) * (10 + 14 * u)), hy = Math.round(h.y0 - 42);
      for (let y = 0; y < hy; y += 3) px.rect(P, hx, y, 1, 2, '#7a7a88');
      px.rect(P, hx - 1, hy, 3, 7, '#c8c8d4');
      px.line(P, hx, hy + 7, hx + 5, hy + 11, '#c8c8d4', 1, 2);
      px.line(P, hx + 5, hy + 11, hx + 6, hy + 6, '#c8c8d4', 1, 2);
    }
    if (d.radarUntil > c.t) {
      const dx = d.barrels[d.tarIndex].x - c.player.x, x = c.player.x - cx;
      px.line(P, x, c.player.y - 58, x + Math.sign(dx) * 24, c.player.y - 58, '#ffd640', 1, 2);
      px.line(P, x + Math.sign(dx) * 24, c.player.y - 58, x + Math.sign(dx) * 18, c.player.y - 63, '#ffd640', 1, 2);
    }
  };
})();
