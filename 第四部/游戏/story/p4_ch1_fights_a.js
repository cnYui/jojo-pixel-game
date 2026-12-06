// 第1章　虹村家 / 弓与箭：两场战斗（开发脚本 第四部/docs/第1章_开发脚本.md §2）。剧情节拍在 story/p4_ch1.js；规矩见 第四部/docs/分章开发约定.md
//   第 1 战 轰炸空间（b01_thehand）：亿泰的削 / 拉近 / 扔砖 + 花盆机关（站在亿泰和花盆架的连线上，拉近会把花盆一起拉过来，K 闪开就砸他自己）。
//   第 2 战 坏公司：段 1 走廊（b02_badcompany_a，护住躺着的康一，三波：步兵齐射 / 地雷 / 坦克和直升机）、
//     段 2 楼梯（b02_badcompany_b，形兆在二楼平台打不到；三阶段“腿 → 手 → 头”，最后把落地的导弹碎片修好，让导弹飞回去打形兆）。
//   敌人的招式和 brain 写在这里（不改 engine/p4_moves.js），G.MOVES / G.KITS 里的 id 都带 OK_ / BC_ / e_ 前缀，和别章不撞。
// p4_ch1_fights.js 按顺序拆成 2 份，这是第 1 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).p4_ch1_fights || (window.JOJO_PARTS.p4_ch1_fights = { links: [] });

  const G = window.G;
  const T = () => G.TPL;
  const P4 = () => G.P4;
  const f = (n) => n / 60;
  const M = G.MOVES, K = G.KITS;
  const R = (G.P4CH1 = {});
  const UW = 640;

  async function cine(ctx, fn) {
    const W = G.world, run = G.runId;
    if (W.fight !== ctx) return;
    const old = W.cine;
    W.cine = { by: 'p4-fight' };
    try { await fn(); } catch (e) { if (!G.cancelled(e)) console.error(e); } finally { if (run === G.runId && W.fight === ctx) W.cine = old || null; }
  }
  R.cine = cine;
  const player = () => G.world.player;
  const clk = () => (G.clk ? G.clk.ui : 0);
  // 世界坐标 → UI 层（640×360）坐标
  const w2u = (x, y, z) => (G.cam && G.cam.w2u ? G.cam.w2u(x, y, z || 0) : { x: x * 2, y: y * 2 });
  const setDown = (a, sec) => { a.atk = null; a.tele = null; a.state = 'down'; a.stateT = 0; a.downT = sec; a.play('down'); };
  // “按 I”：这一帧有没有新按下的 J，而且人在格挡
  function fixPress(d, p) {
    const lp = G.input.lastPress('technique');
    if (lp === d.lastAtkPress) return false;
    d.lastAtkPress = lp;
    return p.cid === 'josuke';
  }

  // =====================================================================================================================
  // 第 1 战 轰炸空间（b01_thehand）
  // =====================================================================================================================
  const Y1 = { arena: [130, 620], ok: [430, 158], jo: [300, 160], rack: [264, 146], wall: [204, 140] };
  const LOW = 0.3, FLOOR = 0.25;
  let F1 = null;                 // 这一次尝试的战斗上下文（onStart 拿不到 ctx.data 以外的东西）
  const potsLeft = () => 6 - ((G.world.stage.state || {}).pots_gone || 0);
  // 花盆架、仗助、亿泰在一条线上（花盆架在仗助背后、亿泰在仗助前面），y 差不超过 14
  function aligned(e, p, d) {
    if (!e || !p || potsLeft() <= 0 || (d && d.pot)) return false;
    const rx = Y1.rack[0];
    const between = (p.x - rx) * (e.x - p.x) > 0 && Math.abs(p.x - rx) >= 10 && Math.abs(e.x - p.x) >= 10;
    return between && Math.abs(p.y - e.y) <= 14 && Math.abs(p.y - Y1.rack[1]) <= 22;
  }
  R.aligned1 = () => { const c = F1; return !!c && aligned(G.S.actor('okuyasu'), player(), c.data); };
  function potSpot(n) {
    const an = (G.D.bg.nijimura_yard && G.D.bg.nijimura_yard.anchors) || {};
    return an['pot_' + n] || [Y1.rack[0], Y1.rack[1] - 10 - n * 4];
  }
  function pullStart(e) {
    const c = F1, p = player();
    if (!c || G.world.fight !== c || !p) return;
    const d = c.data, S = G.S;
    d.pulls = (d.pulls || 0) + 1;
    if (p.iframe > 0 || p.state === 'dodge') {
      S.sfxText('躲开了', p, { dur: 0.6 });
      return;
    }
    const al = aligned(e, p, d);
    // 仗助“咻”地被拉过去（0.12 s，带残影）
    const x0 = p.x, y0 = p.y, tgtX = G.clamp(e.x + (p.x < e.x ? -24 : 24), c.spec.arena[0] + 8, c.spec.arena[1] - 8);
    p.atk = null; if (p.rush) G.combat.stopRush(p);
    p.state = 'hurt'; p.stateT = 0; p._hurtDur = f(10); p.play('hurt');
    G.combat.ghostBurst(p, 3);
    S.sfx('whoosh', 0.9);
    S.animate(0.12, (k) => { p.x = G.lerp(x0, tgtX, k); p.y = G.lerp(y0, e.y, k); }).catch(G.cancelIgnore);
    if (al) {
      // 花盆跟着一起被拉过来：从架子上最上面那一个飞起，0.75 s 后到亿泰面前
      const n = ((G.world.stage.state || {}).pots_gone || 0) + 1;
      S.state('pots_gone', n);
      const [sx, sy] = potSpot(n);
      const pot = T().prop(S, 'pot', sx, Y1.rack[1] + 2, { id: 'ch1_pot', frame: 0, z: Math.max(4, Y1.rack[1] + 2 - sy) });
      d.pot = { a: pot, t: 0, dur: 0.75, x0: sx, y0: Y1.rack[1] + 2, z0: pot ? pot.z : 20, dodged: false, told: false };
      if (!d.potTold) { d.potTold = true; S.hint('花盆飞过来了！按 K 闪开！', 2.5); }
      S.sfx('void_eat', 0.6);
      e.mem.chain = 'OK_ERASE_FAST';
    } else e.mem.chain = 'OK_ERASE_FAST';
  }
  function brickStart(e) {
    const c = F1;
    if (!c || G.world.fight !== c) return;
    const S = G.S, d = c.data;
    S.sfx('crash', 0.6);
    S.fx('burst', { x: Y1.wall[0], y: Y1.wall[1] - 4, n: 8, speed: 26, colours: ['#c04030', '#8a3a2a'], gravity: 120, life: 0.5 });
    const b = T().prop(S, 'brick', Y1.wall[0], Y1.wall[1] + 6, { id: 'ch1_brick' + (d.brickN = (d.brickN || 0) + 1), frame: 0, z: 10 });
    if (b) (d.bricks = d.bricks || []).push({ a: b, x: Y1.wall[0], y: Y1.wall[1] + 6, hitP: false });
  }
  function hitEnemy(e, dmg, o = {}) {
    // 不算任何人的招（花盆 / 砖头 / 导弹是“东西”）：直接扣血，照样有火花、音效、受击
    e.hp = Math.max(o.min != null ? o.min : 1, e.hp - dmg);
    e.flash = 1;
    G.combat.fxAt('hit_spark', { x: e.x, y: e.y - 18, size: 16, accent: o.accent || '#ffe080' }, e, 0.3);
    G.S.sfx(o.sfx || 'punch_heavy', 0.9);
    if (o.down) setDown(e, o.down);
    else if (!e.atk && !e.tele) { e.state = 'hurt'; e.stateT = 0; e._hurtDur = f(16); e.play('hurt'); }
  }
  function okTick(S, c, dt) {
    const d = c.data, p = player(), e = S.actor('okuyasu');
    if (!p || !e) return;
    // 花盆在飞
    if (d.pot) {
      const q = d.pot;
      q.t += dt;
      if (p.state === 'dodge' || p.iframe > 0) q.dodged = true;
      const k = Math.min(1, q.t / q.dur);
      if (q.a) { q.a.x = G.lerp(q.x0, e.x, k); q.a.y = G.lerp(q.y0, e.y + 1, k); q.a.z = q.z0 + 18 * Math.sin(Math.PI * k); q.a.rot = k * 8; }
      if (k >= 1) {
        d.pot = null;
        if (q.a) { q.a.remove = true; }
        const bx = e.x, by = e.y;
        S.fx('burst', { x: bx, y: by - 26, n: 12, speed: 34, colours: ['#cc6a40', '#9a4a2c', '#68b050'], gravity: 140, life: 0.6 });
        S.sfx('glass_break', 0.7);
        if (q.dodged) {
          const low = e.hp <= e.maxHp * LOW;
          S.sfxText('咚！', e, { dur: 0.8 });
          S.shake(4, 0.3);
          S.mark('ch1_pot_hit');
          d.potHits = (d.potHits || 0) + 1;
          if (low) { d.won = true; e.atk = null; e.tele = null; return; }
          hitEnemy(e, 60, { min: 1, down: 2, sfx: 'thud' });
          e.mem.chain = null;
          if (!d.potHitTold) { d.potHitTold = true; S.hint('砸中了！花盆用完了就站到架子前，按 I 修好', 5); }
        } else {
          // 没闪开：砸在仗助背上
          G.combat.hit(null, p, { slot: 'enemy', dmg: 10, push: 12, guard: 'none', sfxHit: 'thud', fxHit: 'light' });
          S.sfxText('咚', p, { dur: 0.6 });
        }
      }
    }
    // 砖头：从墙角飞向亿泰，路上的人也挨一下
    for (const b of d.bricks || []) {
      if (b.done || !b.a) continue;
      const dx = e.x - b.x, dy = e.y - b.y, dist = Math.hypot(dx, dy);
      const sp = 150 * dt;
      if (dist <= sp + 4) {
        b.done = true; b.a.remove = true;
        hitEnemy(e, 8, { min: Math.round(e.maxHp * FLOOR), sfx: 'thud' });
        S.sfxText('咣', e, { dur: 0.5 });
        if (!d.brickTold) { d.brickTold = true; S.hint('砖头砸到他自己了……', 3); }
        continue;
      }
      b.x += dx / dist * sp; b.y += dy / dist * sp;
      b.a.x = b.x; b.a.y = b.y; b.a.rot = (b.a.rot || 0) + dt * 10;
      if (!b.hitP && p.iframe <= 0 && p.invuln <= 0 && Math.abs(p.x - b.x) < 8 && Math.abs(p.y - b.y) < 7) {
        b.hitP = true;
        G.combat.hit(e, p, { slot: 'enemy', dmg: 8, push: 10, guard: 'normal', sfxHit: 'thud', fxHit: 'light' });
      }
    }
    if (d.bricks) d.bricks = d.bricks.filter((b) => !b.done);
    // 修花盆：花盆架前按 I
    if (fixPress(d, p) && Math.abs(p.x - Y1.rack[0]) <= 28 && Math.abs(p.y - Y1.rack[1]) <= 20) {
      const n = (G.world.stage.state || {}).pots_gone || 0;
      if (n > 0) {
        const [sx, sy] = potSpot(n);
        S.state('pots_gone', n - 1);
        S.standAct(p, 'reach', { dx: 16, z: 6, dur: 0.6 });
        P4().fixGlow(S, sx, sy);
        d.fixes = (d.fixes || 0) + 1;
      }
    }
    // 提示：25 s 还没用过花盆，或者亿泰进了低血
    const low = e.hp <= e.maxHp * LOW;
    if (!d.potHint && ((c.t > 25 && !d.potHits) || low)) {
      d.potHint = true;
      S.hint('站到亿泰和花盆架中间（地上亮虚线），等他拉你的时候按 K', 8);
    }
    if (low && !d.lowTold) { d.lowTold = true; S.emote(e, '可、可恶……！', 1.2); }
    if (potsLeft() <= 0 && !d.emptyTold) { d.emptyTold = true; S.hint('花盆都碎了：站到花盆架前，按 I 修好', 6); }
    d.aligned = aligned(e, p, d);
  }
  // 地上的东西：拉近的黑缝、削的空间裂纹、花盆连线的虚线（画在 UI 层，按世界坐标换算）
  let fx1H = null;
  function okOverlay() {
    return P4().overlay((g) => {
      const c = G.world.fight;
      if (!c || c !== F1 || G.world.insert) return;
      const e = G.S.actor('okuyasu'), p = player();
      if (!e || !p) return;
      const t = clk();
      if (e.tele && e.tele.move === 'OK_PULL') {
        // 两人之间的黑缝：从亿泰脚下往仗助那边裂开
        const k = Math.min(1, e.tele.t / e.tele.dur);
        const a = w2u(e.x, e.y + 1), b = w2u(G.lerp(e.x, p.x, k), G.lerp(e.y, p.y, k) + 1);
        g.fillStyle = '#0a0612';
        const n = 14;
        for (let i = 0; i < n; i++) {
          const u = i / n, x = G.lerp(a.x, b.x, u), y = G.lerp(a.y, b.y, u) + ((i % 2) ? 1 : -1);
          g.fillRect(Math.round(x) - 3, Math.round(y) - 1, 7, 3);
        }
        g.fillStyle = '#6a5aa0';
        g.fillRect(Math.round(b.x) - 2, Math.round(b.y) - 3, 4, 2);
      }
      if (e.tele && (e.tele.move === 'OK_ERASE' || e.tele.move === 'OK_ERASE_FAST')) {
        // 空间裂纹：亿泰前方地上一道白色竖裂，越来越亮
        const k = Math.min(1, e.tele.t / e.tele.dur);
        const q = w2u(e.x + e.facing * 30, e.y);
        g.save(); g.globalAlpha = 0.4 + 0.6 * k;
        g.fillStyle = '#ffffff';
        for (let i = 0; i < 10; i++) g.fillRect(Math.round(q.x + ((i % 3) - 1) * 2), Math.round(q.y - 6 - i * 6), 2, 6);
        g.fillStyle = '#9ab0ff';
        for (let i = 0; i < 10; i += 2) g.fillRect(Math.round(q.x + ((i % 3) - 1) * 2) + 2, Math.round(q.y - 6 - i * 6), 1, 6);
        g.restore();
      }
      if (c.data.aligned && Math.floor(t * 6) % 3 !== 2) {
        // 花盆架 → 仗助 → 亿泰 的连线：地上一条黄色虚线
        const a = w2u(Y1.rack[0], Y1.rack[1] + 6), b = w2u(e.x, e.y + 1);
        g.fillStyle = '#ffd84a';
        const L = Math.hypot(b.x - a.x, b.y - a.y), n = Math.floor(L / 12);
        for (let i = 0; i < n; i++) {
          const u = (i + 0.5) / n;
          g.fillRect(Math.round(G.lerp(a.x, b.x, u)) - 3, Math.round(G.lerp(a.y, b.y, u)), 6, 2);
        }
      }
    }, { z: -1 });
  }
  R.fightOkuyasu = async function (S) {
    S.hint(null);
    const res = await S.fight({
      id: 'b01_thehand', arena: Y1.arena, lead: 'josuke', swap: false, lockMsg: '这一战只能由仗助应战',
      music: 'battle', after: null, dmgScale: 0.9, losable: true, energy: { start: 0 }, bench: { mode: 'stay' },
      waves: [[{ kit: 'e_okuyasu', actor: 'okuyasu', cid: 'okuyasu', id: 'okuyasu', name: '虹村亿泰', x: Y1.ok[0], y: Y1.ok[1], boss: true, hp: 700 }]],
      testHint: (ctx) => {
        const e = G.S.actor('okuyasu'), d = ctx.data;
        return { hp: e ? e.hp : null, max: e ? e.maxHp : null, pots: potsLeft(), potHits: d.potHits || 0, pulls: d.pulls || 0, aligned: !!d.aligned,
          pot: !!d.pot, fixes: d.fixes || 0, won: !!d.won };
      },
      onWave: async (S2, wi, spawned, attempt, ctx) => {
        F1 = ctx;
        const e = spawned[0], p = player();
        e.minHp = Math.round(e.maxHp * FLOOR);
        e.mem.gap = 1.2;
        S2.state('pots_gone', 0);
        p.x = Y1.jo[0]; p.y = Y1.jo[1]; p.facing = 1;
        ctx.data.lastAtkPress = G.input.lastPress('technique');
        if (fx1H) fx1H.close();
        fx1H = okOverlay();
        S2.hint('削（裂纹）不能挡：按 K 闪开。地上出现黑缝也按 K', 7);
      },
      tick: (c, dt) => okTick(S, c, dt),
      endWhen: (c) => !!c.data.won,
    });
    if (fx1H) { fx1H.close(); fx1H = null; }
    for (const a of G.world.stage.actors) if (a.id && (a.id === 'ch1_pot' || a.id.indexOf('ch1_brick') === 0)) a.remove = true;
    F1 = null;
    return res;
  };

  // =====================================================================================================================
  // 坏公司的兵：步兵 / 坦克 / 直升机（两段共用）
  // =====================================================================================================================
  P.uN = 0;
  const unit = (kind, x, y, home, o = {}) => Object.assign({
    kit: 'e_bc_' + kind, cid: 'badco_' + kind, id: 'bc_' + kind + '_' + (++P.uN), name: { soldier: '步兵', tank: '坦克', heli: '直升机' }[kind],
    x, y, z: kind === 'heli' ? 22 : 0, hp: { soldier: 6, tank: 40, heli: 30 }[kind], koStyle: 'fly', mem0: { home },
  }, o);
  // 一排排的步兵：cols 列 × rows 排，从 x0 往右，每列间隔 12，每排间隔 6
  function formation(x0, y0, cols, rows, o = {}) {
    const out = [];
    for (let r = 0; r < rows; r++) for (let cI = 0; cI < cols; cI++) {
      const hx = x0 + cI * 12 + (r % 2) * 6, hy = y0 + r * 6;
      out.push(unit('soldier', hx + 120, hy, [hx, hy], o));
    }
    return out;
  }
  function armHomes(spawned) {
    for (const a of spawned) {
      const sp = a._enemySpec || {};
      if (sp.mem0) a.mem.home = sp.mem0.home;
      if (a.fly) a.z = a.fly.z;
    }
  }
  const units = (c) => c.enemies().filter((a) => !a.dead && a.cid && a.cid.indexOf('badco_') === 0);
  // 开火的调度：每 gap 秒挑一批（步兵一排 / 坦克一辆 / 直升机一架）开火，目标一半是仗助、一半是康一（vip 时）
  function volleyTick(S, c, dt, o) {
    const d = c.data;
    d.vT = (d.vT == null ? 1.2 : d.vT) - dt;
    if (d.vT > 0) return;
    const all = units(c).filter((a) => a.state === 'idle' || a.state === 'walk');
    if (!all.length) { d.vT = 0.5; return; }
    const ko = o.vip ? S.actor('koichi') : null;
    const pick = all[Math.floor(Math.random() * all.length)];
    const kind = pick.cid.replace('badco_', '');
    let group = [pick];
    if (kind === 'soldier') {
      // 同一排（y 差 3 以内）的一起开火
      group = all.filter((a) => a.cid === 'badco_soldier' && Math.abs(a.y - pick.y) <= 3).slice(0, 4);
    }
    const tgt = ko && Math.random() < 0.35 ? ko : player();
    for (const a of group) {
      a.mem.tgt = tgt;
      a.mem.order = kind === 'soldier' ? (o.sweep ? 'BC_SWEEP' : 'BC_VOLLEY') : kind === 'tank' ? 'BC_SHELL' : (o.snipe ? 'BC_SNIPE' : 'BC_MISSILE');
      if (kind === 'soldier') S.fx('glint', { x: a.x + a.facing * 5, y: a.y - 6, size: 4 }, { life: 0.3 });
    }
    d.vT = (o.gap || 1.6) * (kind === 'soldier' ? 1 : 1.2) * (0.8 + Math.random() * 0.4);
  }
  // 导弹被 J 打下来：碎在地上（段 1 只是一点碎片特效；段 2 留下可以修的碎片）
  function swatMissiles(S, c, onDown) {
    const p = player(), at = p && p.atk;
    if (!at || p.atkT < at.active[0] || p.atkT > at.active[1] + f(2)) return;
    for (const s of G.world.shots) {
      if (s.dead || s.tag !== 'missile' || s.side !== 'enemy') continue;
      const dx = (s.x - p.x) * p.facing;
      if (dx >= -6 && dx <= 44 && Math.abs(s.y - p.y) <= 14 && s.z <= 44) {
        s.dead = true;
        S.sfx('metal_crunch', 0.8);
        S.sfxText('咔', { wx: s.x, wy: s.y, wz: s.z }, { dur: 0.5 });
        S.fx('burst', { x: s.x, y: s.y - s.z, n: 8, speed: 26, colours: ['#d8dccc', '#7a8a4a'], gravity: 160, life: 0.5 });
        if (onDown) onDown(s.x, G.clamp(s.y, 142, 176));
      }
    }
  }

  Object.assign(P, {
    G, T, P4, R, cine, player, clk, w2u, fixPress, LOW, aligned, pullStart, brickStart, unit,
    formation, armHomes, units, volleyTick, swatMissiles,
  });
})();
