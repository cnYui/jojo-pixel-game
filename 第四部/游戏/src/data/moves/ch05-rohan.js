// 第 5 章 露伴·天堂之门（可操作）：招式数值（G.MOVES）。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const M = G.MOVES;
  const R = G.P4CH5;
  // 战斗机关还在 story/p4_ch5_fights.js 里，这个文件排在它后面加载。
  const { bookOn } = G.P4CH5.shared;

  const INK = '#2a1e3a';
  const drawInk = (P, x, y, s) => {
    const px = G.px, sp = Math.hypot(s.vx, s.vy) || 1;
    px.rect(P, x - 1, y - 1, 3, 3, INK, 1);
    px.line(P, x, y, x - (s.vx / sp) * 6, y - (s.vy / sp) * 6, '#5a4a7a', 0.7, 1);
  };
  // J1 / J2 钢笔甩墨：80 px 的小墨弹，伤害 6
  M.HD_J1 = {
    slot: 'J1', body: 'point', stand: 'write', standDx: 6, standZ: 10, dur: f(16), active: [f(6), f(8)], melee: false, from: 'stand',
    fireAt: [f(6)], link: f(8), cancel: f(8), shotAhead: 10, shotZ: 26,
    shot: { kind: 'ink', speed: 300, life: 0.5, range: 80, hitR: [4, 7, 20], dmg: 6, push: 3, energy: 2, stop: f(2), slot: 'shot', draw: drawInk },
    sfx: 'whoosh', sfxRate: 1.4, energy: 0, accent: '#b8e070',
  };
  M.HD_J2 = Object.assign({}, M.HD_J1, { slot: 'J2' });
  // J3 翻页：天堂之门的小人扑上去，命中就把对方变成书 1.2 s（Boss 0.6 s，之后 4 s 免疫）
  M.HD_J3 = {
    slot: 'J3', body: 'point', stand: 'punch', standSeq: [[0, f(6)], [1, f(14)], [2, 99]], standDx: 26, dur: f(28), active: [f(9), f(14)],
    from: 'body', reach: [6, 52], depth: 9, dmg: 10, push: 4, energy: 3, root: 1.2, rootBoss: 0.6, rootImmune: 4,
    link: f(14), cancel: f(14), sfx: 'card_flip', sfxHit: 'card_flip', fxHit: 'light', accent: '#ffe8a0', word: '啪啦',
    onHit: (a, t) => { if (t.rootT > 0) bookOn(t, t.rootT); R.ensureBooks(); },
  };
  M.HD_WRITE_STRIKE = {
    slot: 'technique', body: 'write', stand: 'write', standDx: 12, dur: f(22), active: [f(6), f(10)],
    from: 'body', reach: [0, 76], depth: 12, dmg: 18, push: 14, energy: 4, poiseDmg: 20, guard: 'pierce', cd: 1.6,
    stop: f(4), cancel: f(14), sfx: 'card_flip', sfxHit: 'card_flip', fxHit: 'heavy', accent: '#ffe8a0', word: '天堂之门！',
    onHit: (a, t) => {
      if (!t || t.dead) return;
      (t.mem || (t.mem = {})).hdMulUntil = Math.max(t.mem.hdMulUntil || 0, G.clk.world + 1.5);
      bookOn(t, 1.5); R.ensureBooks();
    },
  };
  // 连打终结：甩出一页原稿
  M.HD_FIN = Object.assign({}, G.starplatLegacy.SP_FIN, { body: 'point', stand: 'punch', accent: '#ffe8a0', word: '唰！', sfxHit: 'card_flip' });
  M.HD_U_FIN = Object.assign({}, G.starplatLegacy.SP_U_FIN, { body: 'point', stand: 'punch', accent: '#ffe8a0', word: '天堂之门！' });
  M.HD_U_BURST = {
    slot: 'special', from: 'body', reach: [0, 999], depth: 99, dmg: 60, push: 10, energy: 0, poiseDmg: 999,
    guard: 'none', sfxHit: 'card_flip', fxHit: 'finisher', accent: '#ffe8a0', word: '天堂之门！',
  };
})();
