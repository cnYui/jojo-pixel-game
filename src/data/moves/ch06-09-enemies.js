// 第 6–9 章敌方招式数值，保留镰刀节拍和妖刀夹刀；敌人配置在 src/data/enemies/ch06-09.js。
'use strict';
(function () {
  const G = window.G, M = G.MOVES, f = n => n / 60;
  const slash = (body, damage, tier = 'W1', frames = 20, guard = 'normal', accent = '#ffffff') => ({ slot: 'enemy', body,
    dur: f(frames + 28), active: [f(frames), f(frames + 6)], warn: { tier, dur: f(frames) },
    from: 'body', reach: [0, 76], depth: 14, dmg: damage, push: 12, guard, cd: 1.3, weight: 2,
    sfx: 'whoosh', sfxHit: 'slash', fxHit: 'heavy', accent });
  M.DEATH_SCYTHE = slash('swing', 18, 'W2', 98); M.DEATH_SCYTHE.sfx = 'lalala';
  M.CLAY_POUNCE = slash('attack', 10, 'W1', 20); M.JUDGEMENT_FIST = Object.assign(slash('attack', 12, 'W3', 40), {
    melee: false, hazardAt: 0, hazard(e) { const p = G.world.player; return { shape: 'ellipse', x: p.x, y: p.y,
      rx: 18, ry: 9, warn: f(40), dur: f(8), dmg: 12, once: true, guard: 'normal', parry: true, fxActive: 'clay_fist', sfx: 'clay_crumble' }; } });
  M.PRIESTESS_POUNCE = Object.assign(slash('attack', 12, 'W1', 20), { claw: 'highpriestess' });
  M.AN_SLASH = slash('slash', 12); M.AN_PIERCE = slash('slash', 18, 'W5', 36, 'none', '#b568f2');
  // combat.beginDash 用 dist / time 算速度：以前写 speed: 260、没有 time → 速度 NaN，恰卡 / 卡恩一用突进坐标就变成 NaN、从画面上消失（打不到也看不见）。
  //   line：沿 W4 预警画出来的那条红线冲；melee: false：只按冲刺路径判定，不再额外吃一次 76 px 的挥刀判定。
  M.AN_DASH = Object.assign(slash('slash', 14, 'W4', 30), { melee: false, dash: { dist: 150, time: 150 / 260, w: 8, line: true } });
  const drawAnubisWave = (P, x, y, s) => {
    const px = G.px, d = Math.sign(s.vx) || 1;
    px.line(P, x - d * 2, y - 8, x + d * 3, y, '#b568f2', 1, 2);
    px.line(P, x + d * 3, y, x - d * 2, y + 8, '#b568f2', 1, 2);
    px.line(P, x, y - 6, x + d * 4, y, '#f0d8ff', 0.9, 1);
    px.line(P, x + d * 4, y, x, y + 6, '#f0d8ff', 0.9, 1);
  };
  M.AN_WAVE = {
    slot: 'enemy', body: 'slash', stand: null, warn: { tier: 'W4', dur: f(26) }, dur: f(26 + 24), active: [f(26), f(28)],
    melee: false, fireAt: [f(26)], range: [32, 220], cd: 2.0, weight: 2, sfx: 'slash1', accent: '#b568f2',
    shot: { kind: 'bullet', speed: 210, life: 1.2, range: 220, dmg: 10, push: 10, hitR: [5, 7, 20], guard: 'normal', reflect: true,
      colour: '#b568f2', sfxHit: 'slash0', fxHit: 'heavy', draw: drawAnubisWave },
  };
  // 这两招只给被附身的波鲁纳雷夫（图集动作叫 attack，没有 slash）
  M.AN_TWIN = Object.assign(slash('attack', 10), { hits: 2, every: .14 });
  M.AN_THRUST_P = slash('attack', 18, 'W5', 24, 'parryOnly', '#b568f2');
  M.AN_THRUST_P.onParried = (enemy, player, c) => {
    if (!c || c.data.bladeBusy) return true;
    G.MID.task(c, async () => { c.data.bladeBusy = true; G.MID.drain(c, 25);
      if (player.hp <= 0) { c.fail('夹住刀耗尽了体力……再来一次。'); return; }
      await G.S.say('jotaro', '刀……已经被我的身体夹住了。');
      const win = await G.S.clash({ label: '打碎它！（连按 J）', time: 4 });
      if (win) { G.S.fx('shatter', { src: 'prop:anubis_sword', logical: 'idle', x: enemy.x, y: enemy.y - 30, pieces: 20 }); c.end(); }
      else G.S.hint('刀挣脱了。等紫色突刺，再精准格挡。', 6);
      c.data.bladeBusy = false;
    }); return true;
  };
  M.MARIAH_KICK = slash('kick', 12); M.ALESSI_AXE = slash('axe', 16, 'W2', 45);
})();
