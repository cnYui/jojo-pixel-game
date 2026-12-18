// p4_ch1_fights.js 按顺序拆成 2 份，这是第 2 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).p4_ch1_fights || (window.JOJO_PARTS.p4_ch1_fights = { links: [] });
  const {
    G, T, P4, R, cine, player, clk, w2u, fixPress, LOW, aligned, pullStart, brickStart, unit,
    formation, armHomes, units, volleyTick, swatMissiles,
  } = P;

  // 地雷：地上一闪一闪的小点；踩到 12；J3 / 终结砸在旁边 40 px 内连锁引爆（炸到的兵也死）
  function mineTick(S, c, dt) {
    const d = c.data, p = player();
    if (!d.mines || !p) return;
    const boom = (mn) => {
      if (mn.gone) return;
      mn.gone = true;
      S.fx('explosion', { x: mn.x, y: mn.y - 4, size: 0.5 }, { life: 0.4 });
      S.sfx('explosion', 0.4);
      for (const a of units(c)) if (Math.hypot(a.x - mn.x, (a.y - mn.y) * 1.5) < 26) G.combat.hit(p, a, { slot: 'J3', dmg: 99, push: 30, guard: 'none', sfxHit: 'thud' });
      for (const m2 of d.mines) if (!m2.gone && Math.hypot(m2.x - mn.x, m2.y - mn.y) < 40) G.defer(0.12, () => boom(m2));
    };
    const at = p.atk, heavy = at && (at.slot === 'J3' || at.slot === 'fin') && p.atkT >= at.active[0] && p.atkT <= at.active[1];
    for (const mn of d.mines) {
      if (mn.gone) continue;
      if (heavy && at !== d.mineAtk && Math.hypot(mn.x - (p.x + p.facing * 16), (mn.y - p.y) * 1.5) < 40) { d.mineAtk = at; d.chains = (d.chains || 0) + 1; boom(mn); continue; }
      if (p.iframe <= 0 && p.invuln <= 0 && Math.abs(p.x - mn.x) < 6 && Math.abs(p.y - mn.y) < 5) {
        boom(mn);
        G.combat.hit(null, p, { slot: 'enemy', dmg: 12, push: 20, guard: 'none', sfxHit: 'explosion', fxHit: 'heavy' });
      }
    }
    d.mines = d.mines.filter((m) => !m.gone);
  }
  function placeMines(c, n, x0, x1) {
    const d = c.data;
    d.mines = d.mines || [];
    for (let i = 0; i < n; i++) d.mines.push({ x: Math.round(x0 + (x1 - x0) * (i + 0.5) / n + (Math.random() * 16 - 8)), y: Math.round(146 + Math.random() * 28) });
  }
  // 地雷、碎片、“手臂中弹”的小图标画在 UI 层
  let fx2H = null;
  function bcOverlay(getCtx) {
    return P4().overlay((g) => {
      const c = getCtx();
      if (!c || G.world.fight !== c || G.world.insert) return;
      const d = c.data, t = clk();
      for (const mn of d.mines || []) {
        const q = w2u(mn.x, mn.y);
        g.fillStyle = '#2a2a24'; g.fillRect(Math.round(q.x) - 3, Math.round(q.y) - 1, 6, 3);
        if (Math.floor(t * 4 + mn.x) % 2) { g.fillStyle = '#ff3030'; g.fillRect(Math.round(q.x) - 1, Math.round(q.y) - 2, 2, 2); }
      }
      if (d.armT > 0) {
        const p = player();
        if (p) { const q = w2u(p.x, p.headY() - 6); P4().text(g, '手臂中弹', Math.round(q.x), Math.round(q.y) - 16, '#ff9a80', 12, 'center'); }
      }
      for (const db of d.debris || []) {
        if (db.gone) continue;
        const q = w2u(db.x, db.y);
        if (Math.floor(t * 3) % 2) { g.fillStyle = 'rgba(255,224,112,0.55)'; g.fillRect(Math.round(q.x) - 8, Math.round(q.y) + 2, 16, 2); }
      }
      for (const rm of d.rain || []) {
        if (rm.done) continue;
        const q = w2u(rm.x, rm.y), k = Math.min(1, rm.t / rm.warn);
        g.save(); g.globalAlpha = Math.floor(t * 12) % 2 ? 0.85 : 0.45;
        g.strokeStyle = '#ff3030'; g.lineWidth = 2;
        g.beginPath(); g.ellipse(Math.round(q.x), Math.round(q.y), 16, 6, 0, 0, Math.PI * 2); g.stroke();
        g.restore();
        // 导弹从天上掉下来
        const top = w2u(rm.x, rm.y, 120 * (1 - k));
        g.fillStyle = '#d8dccc'; g.fillRect(Math.round(top.x) - 1, Math.round(top.y) - 8, 3, 8);
        g.fillStyle = '#ffb040'; g.fillRect(Math.round(top.x) - 1, Math.round(top.y) - 11, 3, 3);
      }
    }, { z: -1 });
  }

  // =====================================================================================================================
  // 第 2 战 段 1 走廊（b02_badcompany_a）：护住康一（vip），三波
  // =====================================================================================================================
  const H1 = { arena: [30, 620], ko: [64, 156], jo: [96, 158] };
  let F2a = null;
  R.fightCompanyA = async function (S) {
    S.hint(null);
    P.uN = 0;
    const res = await S.fight({
      id: 'b02_badcompany_a', arena: H1.arena, lead: 'josuke', swap: false, lockMsg: '康一动不了：只能仗助挡在前面',
      music: 'battle', after: null, dmgScale: 0.9, losable: true, energy: { start: 0 }, vip: 'koichi', vipHp: 90,
      waves: [
        formation(380, 146, 5, 4),
        formation(400, 148, 5, 2),
        [unit('tank', 560, 150, [470, 150]), unit('tank', 580, 162, [500, 164]), unit('tank', 600, 172, [440, 174]),
          unit('heli', 600, 146, [420, 148]), unit('heli', 620, 166, [520, 166])],
      ],
      testHint: (ctx) => {
        const ko = G.S.actor('koichi'), d = ctx.data;
        return { wave: ctx.wave, left: units(ctx).length, koHp: ko ? ko.hp : null, mines: (d.mines || []).length, chains: d.chains || 0 };
      },
      onWave: async (S2, wi, spawned, attempt, ctx) => {
        F2a = ctx;
        armHomes(spawned);
        const ko = S2.actor('koichi'), p = player();
        if (wi === 0) {
          if (ko) { Object.assign(ko, { x: H1.ko[0], y: H1.ko[1], facing: 1 }); S2.pose(ko, 'down'); }
          p.x = H1.jo[0]; p.y = H1.jo[1]; p.facing = 1;
          if (fx2H) fx2H.close();
          fx2H = bcOverlay(() => F2a);
          S2.hint('康一躺在你身后：站在他前面按住 L，子弹就打不到他。小兵一拳一个', 8);
        } else if (wi === 1) {
          placeMines(ctx, 8, 160, 460);
          await S2.say('keicho', '地雷。……踩一脚试试？', { name: '形兆' });
          S2.hint('地上闪红点的是地雷：别踩。在它旁边打出 J3（第三下），会连着一起炸掉', 8);
        } else {
          ctx.data.mines = [];
          await S2.say('keicho', '坦克、直升机，上。', { name: '形兆' });
          S2.hint('导弹会追着人飞：在它飞到面前时按 J 把它打下来', 7);
        }
        ctx.data.vT = 1.4;
      },
      tick: (c, dt) => { volleyTick(S, c, dt, { vip: true, gap: c.wave === 0 ? 1.7 : 1.9 }); mineTick(S, c, dt); swatMissiles(S, c, null); },
    });
    if (fx2H) { fx2H.close(); fx2H = null; }
    clearUnits();
    const ko = S.actor('koichi');
    if (ko) S.unpose(ko);
    F2a = null;
    S.mark('ch1_wave_clear');
    return res;
  };
  function clearUnits() {
    for (const a of G.world.stage.actors) if (a.cid && a.cid.indexOf('badco_') === 0) a.remove = true;
    G.world.shots = [];
  }

  // =====================================================================================================================
  // 第 2 战 段 2 楼梯（b02_badcompany_b）：形兆在二楼平台（打不到），三阶段 → 修导弹碎片让导弹飞回去
  // =====================================================================================================================
  const H2 = { arena: [20, 470], kc: [400, 80], jo: [250, 160], ko: [214, 162] };
  const PH = [20, 40];               // 阶段 ② 从 20 s 开始，③ 从 40 s 开始
  let F2b = null;
  function phaseOf(c) { return c.t < PH[0] ? 1 : c.t < PH[1] ? 2 : 3; }
  function stairsTick(S, c, dt) {
    const d = c.data, p = player(), kc = S.actor('keicho');
    if (!p || !kc) return;
    const ph = phaseOf(c);
    if (d.ph !== ph) {
      d.ph = ph;
      cine(c, () => phaseCue(S, c, ph)).catch(G.cancelIgnore);
      return;
    }
    // 援军：每阶段补兵，场上保持一定数量
    d.reT = (d.reT || 0) - dt;
    if (d.reT <= 0) {
      d.reT = ph === 3 ? 4 : 5;
      const alive = units(c);
      const want = ph === 1 ? 8 : ph === 2 ? 4 : 8;
      const sol = alive.filter((a) => a.cid === 'badco_soldier').length;
      for (let i = sol; i < want; i++) c.spawn((unit('soldier', 470, 146 + Math.round(Math.random() * 28), [330 + Math.round(Math.random() * 120), 146 + Math.round(Math.random() * 28)])));
      if (ph === 2 && alive.filter((a) => a.cid === 'badco_heli').length < 2) c.spawn((unit('heli', 470, 150, [300 + Math.round(Math.random() * 140), 150 + Math.round(Math.random() * 20)])));
      if (ph === 3 && alive.filter((a) => a.cid === 'badco_tank').length < 2) c.spawn((unit('tank', 470, 160, [380 + Math.round(Math.random() * 60), 150 + Math.round(Math.random() * 24)])));
    }
    volleyTick(S, c, dt, { sweep: ph === 1, snipe: ph === 2, gap: ph === 3 ? 1.3 : 1.6 });
    mineTick(S, c, dt);
    // ② 手臂中弹：J 伤害 −30% 5 s
    if (d.armT > 0) { d.armT -= dt; if (d.armT <= 0) p.dmgOut = 1; }
    // ③ 导弹雨：每 2.5 s 一发，落点红圈 0.7 s；落地留碎片（最多 6 个）
    if (ph === 3) {
      d.rainT = (d.rainT == null ? 0.8 : d.rainT) - dt;
      if (d.rainT <= 0) {
        d.rainT = 2.5;
        const x = G.clamp(p.x + (Math.random() * 120 - 60), H2.arena[0] + 20, H2.arena[1] - 20), y = G.clamp(p.y + Math.round(Math.random() * 20 - 10), 146, 174);
        (d.rain = d.rain || []).push({ x, y, t: 0, warn: 0.7 });
      }
      for (const rm of d.rain || []) {
        if (rm.done) continue;
        rm.t += dt;
        if (rm.t >= rm.warn) {
          rm.done = true;
          S.fx('explosion', { x: rm.x, y: rm.y - 6, size: 0.8 }, { life: 0.45 });
          S.sfx('explosion', 0.6); S.shake(2, 0.2);
          if (p.iframe <= 0 && p.invuln <= 0 && Math.pow((p.x - rm.x) / 18, 2) + Math.pow((p.y - rm.y) / 8, 2) <= 1)
            G.combat.hit(null, p, { slot: 'enemy', dmg: 14, push: 20, guard: 'none', sfxHit: 'explosion', fxHit: 'heavy' });
          addDebris(S, c, rm.x, rm.y);
        }
      }
      d.rain = (d.rain || []).filter((r) => !r.done);
      // 卡住 40 s 没修过一枚：康一提醒
      d.stuck = (d.stuck || 0) + dt;
      if (!d.fixedN && d.stuck > 40 && !d.koTold) {
        d.koTold = true;
        cine(c, async () => {
          await S.say('koichi', '仗助君，地上的碎片！……你的替身，不是能把东西修好吗？', { expr: 'shock' });
          S.hint('站到导弹碎片旁边，按 I：修好的导弹会按原路飞回去', 8);
        });
      }
    }
    swatMissiles(S, c, (x, y) => { if (ph === 3) addDebris(S, c, x, y); });
    // 修碎片：碎片 20 px 内按 I → 导弹飞回去打形兆
    if (fixPress(d, p)) {
      const db = (d.debris || []).filter((q) => !q.gone).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
      if (db && Math.abs(db.x - p.x) <= 22 && Math.abs(db.y - p.y) <= 12) fixDebris(S, c, db);
    }
    G.hud.boss = kc;
  }
  function addDebris(S, c, x, y) {
    const d = c.data;
    d.debris = (d.debris || []).filter((q) => !q.gone);
    if (d.debris.length >= 6) return;
    const a = T().prop(S, 'missile_debris', x, y, { id: 'ch1_debris' + (d.dbN = (d.dbN || 0) + 1), frame: 0 });
    if (a) { a.hold = false; a.frozen = null; }
    d.debris.push({ x, y, a, gone: false });
    if (!d.debrisTold) { d.debrisTold = true; S.hint('导弹的碎片留在地上了……', 3); }
  }
  function fixDebris(S, c, db) {
    const d = c.data, p = player(), kc = S.actor('keicho');
    db.gone = true;
    if (db.a) db.a.remove = true;
    d.fixedN = (d.fixedN || 0) + 1;
    S.standAct(p, 'reach', { dx: 16, z: 4, dur: 0.6 });
    P4().fixGlow(S, db.x, db.y - 4);
    if (d.fixedN === 1) S.mark('ch1_debris_fixed');
    // 修好的导弹沿弧线飞回二楼平台
    const x0 = db.x, y0 = db.y, run = G.runId;
    const ms = { x: x0, y: y0, z: 4, vx: 0, vy: 0 };
    const h = P4().overlay((g) => {
      if (run !== G.runId) return;
      const q = w2u(ms.x, ms.y, ms.z);
      g.fillStyle = '#d8dccc'; g.fillRect(Math.round(q.x) - 4, Math.round(q.y) - 1, 8, 3);
      g.fillStyle = '#e04030'; g.fillRect(Math.round(q.x) + (ms.vx > 0 ? 4 : -6), Math.round(q.y) - 1, 2, 3);
      g.fillStyle = '#ffb040'; g.fillRect(Math.round(q.x) + (ms.vx > 0 ? -7 : 5), Math.round(q.y), 3, 2);
    }, { z: 2 });
    S.sfx('whoosh', 0.8);
    S.animate(0.8, (k) => {
      const nx = G.lerp(x0, kc.x, k), ny = G.lerp(y0, kc.y + 60, k), nz = 4 + 70 * k * k + 30 * Math.sin(Math.PI * k);
      ms.vx = nx - ms.x; ms.x = nx; ms.y = ny; ms.z = nz;
    }).then(() => {
      h.close();
      if (run !== G.runId || G.world.fight !== c) return;
      kc.hp = Math.max(0, kc.hp - 120);
      kc.flash = 1;
      S.fx('explosion', { x: kc.x, y: kc.y - 16, size: 1.1 }, { life: 0.5 });
      S.sfx('explosion', 1); S.shake(5, 0.35);
      S.sfxText('轰！', kc, { dur: 0.8 });
      if (kc.hp <= 0) d.done = true;
      else S.emote(kc, ['……什么？！', '我的导弹……！', '不可能……'][Math.min(2, d.fixedN - 1)], 1.0);
    }, () => h.close());
  }
  // 段 2 的援军是中途 c.spawn 的：mem.home 由战斗 tick 从 _enemySpec.mem0 补上（onWave 只处理第一批）
  async function phaseCue(S, c, ph) {
    if (ph === 1) return;
    if (ph === 2) {
      await S.say('keicho', '腿打完了。……接下来是手。', { name: '形兆' });
      S.hint('直升机在点射：被打中手臂，J 的伤害会变低（5 秒）。躲开或者挡住', 7);
    } else {
      await S.say('keicho', '最后是头。全军，突击！', { name: '形兆', expr: 'rage' });
      S.hint('导弹雨！看地上的红圈躲开。落下来的导弹会留下碎片……', 7);
    }
  }
  R.fightCompanyB = async function (S) {
    S.hint(null);
    P.uN = 100;
    const res = await S.fight({
      id: 'b02_badcompany_b', arena: H2.arena, lead: 'josuke', swap: false, lockMsg: '康一躲在仗助身后',
      music: 'battle', after: null, dmgScale: 0.9, losable: true, energy: { start: 0 },
      waves: [[
        { kit: 'e_keicho', actor: 'keicho', cid: 'keicho', id: 'keicho', name: '虹村形兆', x: H2.kc[0], y: H2.kc[1], boss: true, hp: 500, minHp: 0, untargetable: true, koStyle: 'none', enemyUltimate: 'keicho' },
        ...formation(330, 150, 4, 2),
      ]],
      testHint: (ctx) => {
        const kc = G.S.actor('keicho'), d = ctx.data;
        return { ph: d.ph || 1, kcHp: kc ? kc.hp : null, debris: (d.debris || []).filter((q) => !q.gone).length, fixed: d.fixedN || 0, units: units(ctx).length };
      },
      onWave: async (S2, wi, spawned, attempt, ctx) => {
        F2b = ctx;
        armHomes(spawned);
        const kc = S2.actor('keicho'), p = player();
        if (kc) { kc.play('point'); kc.shadow = false; }
        p.x = H2.jo[0]; p.y = H2.jo[1]; p.facing = 1;
        ctx.data.lastAtkPress = G.input.lastPress('technique');
        ctx.data.ph = 1;
        placeMines(ctx, 6, 170, 420);
        onSnipeHit(ctx);
        if (fx2H) fx2H.close();
        fx2H = bcOverlay(() => F2b);
        S2.hint('形兆在二楼平台上，打不到他。先撑过他的“腿、手、头”三轮进攻', 8);
      },
      tick: (c, dt) => {
        // 中途补的兵：把 mem.home 补上
        for (const a of c.enemies()) if (a._enemySpec && a._enemySpec.mem0 && !a.mem.home) a.mem.home = a._enemySpec.mem0.home;
        stairsTick(S, c, dt);
      },
      // 形兆是“打不到的 boss”：敌人清空也不算赢，只看导弹把他打到 0
      endWhen: (c) => !!c.data.done,
    });
    if (fx2H) { fx2H.close(); fx2H = null; }
    const p = player();
    if (p) p.dmgOut = 1;
    clearUnits();
    for (const a of G.world.stage.actors) if (a.id && a.id.indexOf('ch1_debris') === 0) a.remove = true;
    F2b = null;
    return res;
  };
  // 直升机点射打中：手臂中弹（看子弹 tag）
  function onSnipeHit(c) {
    c.on('hurt', (e) => {
      if (!e || !e.move || e.move.tag !== 'snipe') return;
      const p = player();
      c.data.armT = 5; p.dmgOut = 0.7;
    });
  }

  // 本章 src/data/ 里的招式、角色和敌人要用的机关和常量。
  R.shared = { pullStart, brickStart, player, LOW, aligned };
})();
