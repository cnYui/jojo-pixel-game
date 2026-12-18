// 花京院的招式数值（G.MOVES）。时间写秒（f = 1/60 s），缺省字段由 combat.js 的 normMove 补。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const M = G.MOVES;

  // ======================================================================= 花京院 · 绿色法皇（规划 §3.3）
  // J1 / J2 绿宝石·点射：6 / — / 10，3 颗 × 4，速度 320，扇形 ±6°，射程 160，半径 4，击退 2，每颗命中 +1
  //   宝石从法皇手上出（cast 帧捧着宝石的手在替身身前 12 px、离替身脚底约 30 px；以前出手点是替身脚底 z 4，贴地飞），
  //   射程 160 px 飞满碎成绿光点；宝石纵深判定 ±8（和近战一样；±4 时 ±6° 扇形两边的宝石 40 px 外就全从身边擦过）；法皇浮着出招（z 10，和待机同高），站在花京院身后偏前（dx 4、画在本体后面），不再把花京院整个挡住
  M.KAK_J1 = {
    slot: 'J1', body: 'cmd', stand: 'cast', standDx: 4, standZ: 10, standDepth: 'back', dur: f(16), active: [f(6), f(8)], melee: false, from: 'stand',
    fireAt: [f(6)], link: f(8), cancel: f(8), shotAhead: 12, shotZ: 30,
    shot: { kind: 'gem', n: 3, spread: 6, speed: 320, life: 0.7, range: 160, fizzle: 'gem', hitR: [4, 8, 22], dmg: 4, push: 2, energy: 1,
      stop: f(1), colour: '#50ff9a', slot: 'shot', reflect: true, accent: '#70ffb0' },
    sfx: 'emerald_shot', energy: 0, accent: '#70ffb0',
  };
  M.KAK_J2 = Object.assign({}, M.KAK_J1, { slot: 'J2' });
  // J3 触须网：9 / — / 16，前方 16–80 px 铺 8 根丝，存在 90f；碰到 → 缠住 30f（Boss 20f，之后 60f 免疫），抓到 6 伤
  M.KAK_NET = {
    slot: 'J3', body: 'cmd', stand: 'punch_heavy', standDx: 6, standZ: 10, standDepth: 'back', dur: f(25), active: [f(9), f(13)], melee: false, from: 'body',
    link: f(13), cancel: f(13), energy: 2, sfx: 'hiero_tentacle', accent: '#50e890',
    net: { x0: 16, x1: 80, h: 10, dur: f(90), dmg: 6, root: f(30), rootBoss: f(20), rootImmune: f(60), max: 0, alpha: 1, hidden: false },
  };
  // 灰塔段 B 的“藏起来的触须网”：存在 360f、同时最多 3 张、半透明 .3、hidden（规划 §5.2.2 kitOverride）
  M.KAK_NET_HIDDEN = Object.assign({}, M.KAK_NET, {
    net: { x0: 16, x1: 80, h: 12, dur: f(360), dmg: 6, root: f(45), rootBoss: f(45), rootImmune: f(60), max: 3, alpha: 0.3, hidden: true },
  });
  M.KH_BARRIER = {
    slot: 'technique', body: 'cmd', stand: 'cast', standDx: 6, standZ: 10, standDepth: 'back',
    dur: f(22), active: [f(6), f(9)], melee: false, from: 'stand', fireAt: [f(6)], link: 99, cancel: f(14),
    shotAhead: 12, shotZ: 30, cd: 1.6, energy: 0, sfx: 'emerald', accent: '#70ffb0',
    shot: {
      kind: 'gem', n: 1, big: true, speed: 340, life: 0.6, range: 140, fizzle: 'gem',
      hitR: [8, 12, 22], dmg: 18, push: 8, root: 0.6, rootBoss: 0.6, rootImmune: 1.6,
      energy: 4, poiseDmg: 18, stop: f(4), colour: '#50ff9a', slot: 'technique', reflect: true, accent: '#70ffb0',
      onHit(s, t) {
        if (t && t.rootT > 0) {
          G.combat.fxAt('wrap', { h: Math.round(t.topPx() * (t.scale || 1) * 0.8), w: 12, n: 3, kind: 'tendril', colour: '#50e890' }, s.owner, Math.max(0.3, t.rootT), { follow: t });
        }
      },
    },
    onStart(a) {
      const org = G.combat.shotOrigin(a, { from: 'stand', shotAhead: 12, shotZ: 30 });
      G.combat.fxAt('sparkles', { x: org.x, y: org.y - org.z, n: 6, radius: 12, colour: '#70ffb0', period: 0.35 }, a, 0.35);
    },
  };
  // 连打终结：12 颗 × 2，扇形 ±20°，8f 全局，能量 +4
  M.KAK_FIN = {
    slot: 'fin', body: 'cmd', stand: 'cast', standDx: 4, standZ: 10, standDepth: 'back', dur: f(30), active: [f(6), f(8)], melee: false, from: 'stand',
    fireAt: [f(6)], link: 99, cancel: f(10), energy: 0, sfx: 'emerald', shotAhead: 12, shotZ: 30,
    shot: { kind: 'gem', n: 12, spread: 20, speed: 380, life: 0.7, range: 190, fizzle: 'gem', hitR: [4, 4, 22], dmg: 2, push: 2, energy: 0.34,
      stop: f(1), stopAllFirst: f(8), colour: '#50ff9a', slot: 'fin', reflect: true, accent: '#70ffb0' },
  };
})();
