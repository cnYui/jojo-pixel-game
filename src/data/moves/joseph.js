// 乔瑟夫的招式数值（G.MOVES）。时间写秒（f = 1/60 s），缺省字段由 combat.js 的 normMove 补。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const M = G.MOVES;

  // ======================================================================= 乔瑟夫 · 隐者之紫（vine；M1 给能用的组）
  //   2026-10-09 晚：J1 / J2 / J3 / 终结以前写 stand: null，隐者之紫一根藤都不出（只看见乔瑟夫指一下、对面掉血）。
  //   现在每招都让藤蔓从伸出去的手上（身前 12 px、离脚底 30 px，stand.js）长出去：0.1 s 长到 vineLen（藤尖 ≈ 判定远端），
  //   判定一结束 vineHold 后 0.1 s 缩回；J3 带刺三股、抓住时在对手身上缠一圈（缠住多久缠多久）
  M.JS_J1 = {
    slot: 'J1', body: 'cmd', stand: 'punch', dur: f(20), active: [f(6), f(10)], from: 'body', reach: [8, 60], depth: 6,
    dmg: 9, push: 6, energy: 2, poiseDmg: 10, stop: f(3), link: f(10), cancel: f(10), step: 1,
    sfx: 'vine', sfxVol: 0.6, sfxHit: 'punch', fxHit: 'light', accent: '#d0a0ff', vineLen: 52, vineHold: f(5),
  };
  M.JS_J2 = Object.assign({}, M.JS_J1, { slot: 'J2', sfxSeed: 2 });
  M.JS_J3 = {
    slot: 'J3', body: 'cmd2', stand: 'punch_heavy', dur: f(31), active: [f(9), f(15)], from: 'body', reach: [8, 68], depth: 6,
    dmg: 12, push: -16, root: f(40), rootBoss: f(24), energy: 2, poiseDmg: 25, stopAll: f(6), link: f(15), cancel: f(15),
    sfx: 'vine', sfxHit: 'hamon', fxHit: 'heavy', accent: '#d0a0ff', word: 'ギュルッ', vineLen: 58, vineHold: f(10), flashTarget: f(2),
    onHit(a, t) { G.combat.fxAt('wrap', { h: Math.round(t.topPx() * (t.scale || 1) * 0.9), w: 14, n: 4, kind: 'vine' }, a, Math.max(0.3, t.rootT || 0), { follow: t }); },
  };
  M.HP_VINE = {
    slot: 'technique', body: 'cmd2', stand: 'punch_heavy', dur: f(26), active: [f(6), f(12)], from: 'body',
    reach: [0, 156], depth: 12, dmg: 24, push: 14, energy: 5, poiseDmg: 25, guard: 'pierce', cd: 1.8, stop: f(4), link: 99, cancel: f(16),
    sfx: 'hamon', sfxHit: 'hamon', fxHit: 'heavy', accent: '#ffd83c', word: 'バチバチッ',
    vineLen: 146, vineHold: f(10), vineColour: 'hamon', hamon: true, flashTarget: f(2),
    onStart(a) {
      G.combat.fxAt('sparkles', { x: a.x + (a.facing || 1) * 14, y: a.y - (a.z || 0) - 30, n: 6, radius: 10, colour: '#ffd83c', period: 0.28 }, a, 0.28);
    },
    onHit(a, t) {
      G.combat.fxAt('hamon', { x0: a.x + a.facing * 12, y0: a.y - (a.z || 0) - 30, x1: t.x, y1: G.combat.midY(t), strands: 4, colour: '#ffd83c' }, a, 0.3);
      G.combat.fxAt('hit_spark', { x: t.x, y: G.combat.midY(t), size: 18, colour: '#fff8c0', accent: '#ffb020' }, a, 0.22);
    },
  };
  M.JS_FIN = {
    slot: 'fin', body: 'cmd', stand: 'punch_heavy', dur: f(34), active: [f(6), f(10)], from: 'body', reach: [8, 64], depth: 10,
    dmg: 16, push: 40, energy: 4, poiseDmg: 25, stopAll: f(8), link: 99, cancel: f(10), sfx: 'vine', sfxHit: 'punch_heavy',
    fxHit: 'finisher', accent: '#ffd83c', vineLen: 54, vineHold: f(6), flashTarget: f(2), hitFx: [{ name: 'sparkles', kw: { colour: '#ffd83c', n: 8, radius: 14 }, life: 0.5 }],
    // 波纹爆（规划 §3.3）：金黄闪 + 波纹顺着藤打进对手身体
    onHit(a, t) { G.combat.fxAt('hamon', { x0: a.x + a.facing * 12, y0: a.y - (a.z || 0) - 30, x1: t.x, y1: G.combat.midY(t), strands: 3, colour: '#ffd83c' }, a, 0.25); if (G.flash) G.flash(f(6), 0.35, '#fff0a0'); },
  };
  M.JS_U_HIT = {
    slot: 'special', from: 'body', reach: [-20, 20], depth: 12, dmg: 14, push: 0, root: f(60), energy: 0, stop: f(2),
    sfxHit: 'hamon', fxHit: 'light', accent: '#ffb020', guard: 'none',
  };
})();
