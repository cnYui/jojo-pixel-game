// 伊奇的招式数值（G.MOVES）。时间写秒（f = 1/60 s），缺省字段由 combat.js 的 normMove 补。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const M = G.MOVES;

  // ======================================================================= 伊奇 · 愚者（M1 不在队里，最小组）
  M.IG_J1 = {
    slot: 'J1', body: 'bite', stand: null, dur: f(20), active: [f(6), f(10)], from: 'body', reach: [4, 34], depth: 6,
    dmg: 8, push: 4, energy: 2, poiseDmg: 10, stop: f(3), link: f(10), cancel: f(10), step: 3,
    sfx: 'dog_bark', sfxRate: 1.2, sfxVol: 0.5, sfxHit: 'punch', fxHit: 'light', accent: '#e8c070',
  };
  //   2026-10-09 晚：愚者的图集只有 idle / claw / slam / wall / glide，以前写的 punch / punch_heavy 全部回退成 idle，
  //   沙爪、沙拳根本不出手。现在直接用 claw：帧 0 举爪（前摇）→ 帧 1 爪子砸到地上（判定开始那一帧）；
  //   替身前冲 18 px，爪尖落在本体前约 41 px（判定 44–48）；落爪处扬沙（activeFx），J3 / 终结加地面冲击环
  //   2026-10-10：愚者的 claw / slam 按原工程 _fool_frame 重画（art_stands）：claw 1 的爪尖落在替身身前约 26 px，
  //   slam 有了真正的砸地帧（0 人立举沙拳 → 1 砸进身前约 29 px），J3 沙拳 / 连打终结改用 slam；扬沙落点跟着改
  const SAND = ['#f0c878', '#d8a050', '#fbe0a0'];
  M.IG_J2 = {
    slot: 'J2', body: 'cmd', stand: 'claw', standSeq: [[0, f(6)], [1, 99]], standDx: 18, dur: f(20), active: [f(6), f(10)], from: 'body', reach: [6, 44],
    depth: 8, dmg: 10, push: 6, energy: 2, poiseDmg: 10, stop: f(3), link: f(10), cancel: f(10), sfx: 'sand', sfxHit: 'punch',
    fxHit: 'light', accent: '#e8c070', sand: 10,
    activeFx: [{ name: 'burst', dx: 26, kw: { n: 10, speed: 70, life: 0.45, colours: SAND, gravity: 220, angle: 90, spread: 120, size: 1 }, life: 0.45 }],
  };
  M.IG_J3 = {
    slot: 'J3', body: 'cmd', stand: 'slam', standSeq: [[0, f(9)], [1, 99]], standDx: 18, dur: f(29), active: [f(9), f(13)], from: 'body', reach: [6, 48],
    depth: 10, dmg: 18, push: 24, energy: 2, poiseDmg: 25, stopAll: f(6), link: f(13), cancel: f(13), sfx: 'sand',
    sfxHit: 'thud', fxHit: 'heavy', accent: '#e8c070', word: 'ズガッ', sand: 30, shake: [3, f(15)], flashTarget: f(2),
    activeFx: [
      { name: 'burst', dx: 29, kw: { n: 30, speed: 110, life: 0.6, colours: SAND, gravity: 300, angle: 90, spread: 140, size: 2 }, life: 0.6 },
      { name: 'shockwave', dx: 29, kw: { r_max: 30, squash: 0.3, colour: '#e8c070', dur: 0.35, width: 2 }, life: 0.35 },
      { name: 'dust', dx: 29, kw: { n: 6, speed: 60 }, life: 0.6 },
    ],
  };
  M.IG_FIN = {
    slot: 'fin', body: 'cmd', stand: 'slam', standSeq: [[0, f(6)], [1, 99]], standDx: 20, dur: f(34), active: [f(6), f(10)], from: 'body', reach: [6, 56],
    depth: 12, dmg: 16, push: 40, energy: 4, poiseDmg: 25, stopAll: f(8), link: 99, cancel: f(10), sfxHit: 'crit',
    fxHit: 'finisher', accent: '#e8c070', sand: 40, flashTarget: f(2), word: 'ズガッ',
    activeFx: [
      { name: 'burst', dx: 29, kw: { n: 40, speed: 150, life: 0.7, colours: SAND, gravity: 300, angle: 90, spread: 60, size: 2 }, life: 0.7 },
      { name: 'shockwave', dx: 29, kw: { r_max: 40, squash: 0.3, colour: '#e8c070', dur: 0.4, width: 3 }, life: 0.4 },
    ],
  };
  M.IG_DIVE = {
    slot: 'technique', body: 'run', stand: 'glide', standDx: 14, dur: f(24), active: [f(4), f(16)], melee: false,
    dash: { dist: 72, time: f(12), w: 12 }, dmg: 18, push: 18, energy: 4, poiseDmg: 20, cd: 1.5,
    stop: f(4), cancel: f(18), sfx: 'sand', sfxHit: 'punch_heavy', fxHit: 'heavy', accent: '#e8c070',
    shake: [2, f(10)], flashTarget: f(2), ghostDash: true, word: 'ズガッ',
    onStart(a) {
      a.iframe = Math.max(a.iframe || 0, f(14));
      G.combat.fxAt('burst', { x: a.x, y: a.y, n: 16, speed: 90, life: 0.45, colours: SAND, gravity: 240, angle: 90, spread: 140, size: 2 }, a, 0.45);
    },
    activeFx: [
      { name: 'dust', dx: 12, kw: { n: 8, speed: 70 }, life: 0.5 },
      { name: 'burst', dx: 18, kw: { n: 18, speed: 100, life: 0.5, colours: SAND, gravity: 260, angle: 90, spread: 120, size: 2 }, life: 0.5 },
    ],
  };
  M.IG_U = {
    slot: 'special', from: 'body', shape: { kind: 'circle', r: 96 }, depth: 30, dmg: 70, push: 50, energy: 0, poiseDmg: 999,
    sfxHit: 'thud', fxHit: 'finisher', accent: '#e8c070', guard: 'none', shake: [5, f(24)],
  };
})();
