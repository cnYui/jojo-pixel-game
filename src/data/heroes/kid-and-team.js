// 第 6–9 章的主角特例：梦中拳、儿童形态和乔瑟夫 / 阿布德尔的合击。
'use strict';
(function () {
  const G = window.G;
  const M = G.MOVES;
  const K = G.KITS;

  M.DREAM_FIST = Object.assign({}, M.SP_J1, { body: 'punch', stand: null, dmg: 0, reach: [0, 28], step: 0 });
  M.KIDPOL_AMBUSH = { slot: 'J3', body: 'punch', melee: false, dmg: 0, reach: [0, 70], depth: 24, dur: .4, active: [0, .1], guard: 'none',
    onStart(p, c) { if (c && c.data.hidden === 'aquarium' && c.boss && Math.abs(p.x - c.boss.x) <= 90 && (p.x - c.boss.x) * c.boss.facing < 0) {
      G.combat.hit(p, c.boss, { dmg: 150, slot: 'J3', push: 20 }); c.data.ambush++; c.data.hidden = null; G.S.word('反击！', p);
    } } };
  for (const [i, dmg] of [6, 6, 10].entries()) M['KID_J' + (i + 1)] = Object.assign({}, M.SP_J1, { body: 'punch', stand: null,
    dmg, slot: 'J' + (i + 1), from: 'body', reach: [0, 30], step: 2 });
  K.polnareff_kid = { hp: 100, speed: 70, combo: ['KID_J1', 'KID_J2', 'KID_J3'], technique: { name: '伏击', move: 'KIDPOL_AMBUSH' },
    special: null, dodge: {}, onHitBy: () => null };
  K.jotaro_kid = { hp: 130, speed: 64, combo: ['KID_J1', 'KID_J2', 'KID_J3'], special: null, dodge: {} };
  M.JA_MAGNET_CLAP = { slot: 'fin', body: 'cmd', stand: null, dur: .5, active: [0, .1], dmg: 0,
    onStart(p, c) { const a = G.party.get(p.cid === 'joseph' ? 'avdol' : 'joseph'), e = c && c.boss;
      if (!a || !e) return;
      if ((c.data && c.data.clap) || (e.hp <= e.maxHp * .5 && (p.x - e.x) * (a.x - e.x) < 0 && Math.abs(p.x - a.x) <= 120 && Math.abs((p.x + a.x) / 2 - e.x) <= 10)) {
        G.S.word('合击！', e); G.S.fx('magnet_junk', { x: e.x, y: e.y - 20, n: 20 }); c.end();
      } else G.S.hint('先打到半血，再分站她的左右，按 I 合击。', 5);
    } };
})();
