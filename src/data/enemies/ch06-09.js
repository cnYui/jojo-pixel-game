// 第 6–9 章敌人配置和 AI（含妖刀记招）；招式数值在 src/data/moves/ch06-09-enemies.js。
'use strict';
(function () {
  const G = window.G, K = G.KITS;
  K.death13 = { hp: 1000, speed: 30, fly: {z:12,bob:8}, moves: ['DEATH_SCYTHE'], brain(e, dt, c) {
    if (!dt) return true; const p = c.player; e.x = 160 + Math.sin(c.t * .65) * 104; e.z = 12 + Math.sin(c.t * 2) * 8;
    if (e.rootT > 0) return true;
    const d = e.mem; d.beat = (d.beat || 0) + dt;
    if (d.beat >= .3556 && (d.n || 0) < 4) { d.beat -= .3556; d.n = (d.n || 0) + 1; G.S.word('LA', e); G.scythe?.beat(e, d.n); }
    if (d.n === 4) { d.after = (d.after || 0) + dt; if (d.after >= .2) {
      c.hazard({ shape: 'rect', x0: 0, x1: 320, y0: p.y - 9, y1: p.y + 9, warn: 0, dur: .1, dmg: 18, once: true,
        guard: 'normal', parry: true, fxActive: 'scythe_sweep', owner: e });
      e.play('swing'); d.n = 0; d.after = 0; d.beat = -1.3;
    } }
    return true;
  } };
  K.judgement = { hp: 1000, speed: 32, moves: ['JUDGEMENT_FIST', 'CLAY_POUNCE'] };
  K.clay = { hp: 9999, speed: 24, moves: ['CLAY_POUNCE'] };
  K.highpriestess = { hp: 9999, speed: 54, moves: ['PRIESTESS_POUNCE'] };
  for (const cid of ['chaka', 'khan', 'polnareff_possessed']) K[cid] = { hp: cid === 'chaka' ? 900 : cid === 'khan' ? 700 : 1400,
    speed: 42, moves: cid === 'polnareff_possessed' ? ['AN_TWIN', 'AN_THRUST_P'] : ['AN_SLASH', 'AN_PIERCE', 'AN_DASH', 'AN_WAVE'],
    onHitBy(e, att, move, info) {
      if (!att || att.team !== 'player' || move.unseen) return null;
      const c = G.world.fight; if (!c || !c.data.memory) return null;
      const type = att.mem.anubisCounterUntil >= c.t ? '格挡反击' : info.slot === 'special' ? 'U' : info.slot === 'rush' ? '连打' : info.slot;
      if (type === '格挡反击') att.mem.anubisCounterUntil = -1;
      const mem = c.data.memory;
      if (mem.includes(type)) {
        if (!e.mem.counterAt || c.t - e.mem.counterAt >= .45) { e.mem.counterAt = c.t;
          G.combat.hit(e, att, { dmg: 10, slot: 'enemy', guard: 'normal', push: 8 }); G.S.word('记住了！', e); }
        return 'parry';
      }
      mem.push(type); if (mem.length > 3) mem.shift(); return null;
    } };
  K.mariah = { hp: 900, speed: 62, moves: ['MARIAH_KICK'], brain(e, dt, c) {
    if (Math.abs(e.x - c.player.x) < 50 && !e.atk && !e.tele && e.cool <= 0) { G.AI.tele(e, 'MARIAH_KICK'); e.cool = 1; return true; }
    if (!e.atk && !e.tele) { G.AI.approach(e, c.player, 96, dt); return true; } return false;
  } };
  K.alessi = { hp: 900, speed: 38, moves: ['ALESSI_AXE'] };
})();
