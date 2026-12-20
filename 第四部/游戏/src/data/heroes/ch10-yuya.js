// 第 10 章 喷上裕也：角色招式组（G.KITS）。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const K = G.KITS;

  async function spYuya(p, C) {
    const t = C.target(220);
    if (t) {
      C.aim(t);
      if (Math.abs(t.x - p.x) > 36) await C.dash(t.x - p.facing * 26, t.y, f(8));
    }
    C.stand('reach', { dx: 18, dur: 0.45 });
    C.sfx('drain', { vol: 0.9 });
    await C.wait(0.15);
    const hit = C.hitArea(C.front(-10, 76, 16), 'HW_U_FIN');
    p.hp = Math.min(p.maxHp, p.hp + 25);
    G.combatStatus?.healed(C.shieldKey,p);
    C.fx('burst', { x: p.x, y: p.y - 20, n: 14, speed: 70, life: 0.5, colours: ['#ff70a0', '#ffd0e4'], gravity: 60, size: 2 });
    C.fx('shockwave', { x: p.x, y: p.y - 12, r_max: 48, dur: 0.4, colour: '#ff70a0' });
    C.word('吸干！', p);
    if (hit.length) {
      C.impact(['invert', 'red'], f(2), f(10));
      C.stopAll(f(10));
      C.shake(5, f(20));
    }
    const c = C.ctx;
    if (c && (c.id === 'b16_enigma' || c.id === 'b16_enigma_b')) {
      if (c.gauge) c.gauge.add(-40);
      if (c.data) c.data.lpU = G.input.lastPress('special');
      const js = (G.party?.members || []).find((a) => a.cid === 'josuke');
      if (js && js.visible !== false) js.hp = Math.min(js.maxHp, js.hp + 25);
    }
    await C.wait(0.45);
  }

  const yuKit = (stand) => ({ hp: 100, speed: 70, standId: stand, combo: ['HS_J1', 'HS_J2', 'HS_J3'],
    rush: { tick: f(5), dmg: 4, push: 1, reach: [6, 50], depth: 10, loop: 'ora_loop', word: '咚', fx: 'fists', fist: stand, accent: '#ffc0d8', hitSfx: 'punch', finisher: 'HS_FIN' },
    guard: { pose: 'block' }, technique: { name: '高速追击', move: 'HW_PURSUIT' }, guardAttack: null, chords: {}, parry: { effect: 'reflect' }, dodge: {},
    special: { name: '吸养分', title: 'yuya', bg: 'radial', colours: ['#6a1a3a', '#300a1a', '#b83068'], run: spYuya, pose: 'cmd' },
    explore: { pose: 'point' }, grunt: null });
  K.yuya = K.yuya || yuKit('highway');
  K.yuya_tmp = yuKit('highway_tmp');
})();
