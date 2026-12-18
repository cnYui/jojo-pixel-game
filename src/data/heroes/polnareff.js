// 波鲁纳雷夫的角色招式组（G.KITS）和大招演出；招式数值在 src/data/moves/polnareff.js。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const K = G.KITS;

  K.polnareff = {
    hp: 110, speed: 70, standId: 'chariot',
    combo: ['PN_J1', 'PN_J2', 'PN_J3'],
    rush: {
      tick: f(4), dmg: 4, push: 1, reach: [8, 60], depth: 12, loop: 'rapier_loop', voice: 'hora_voice', word: 'HORA',
      fx: 'thrust', accent: '#c8d8ff', hitSfx: 'slash', finisher: 'PN_FIN',
    },
    guard: { pose: 'block' }, technique: { name: '剑针突刺', move: 'SC_NEEDLE' }, parry: { effect: 'reflect' }, dodge: {},
    special: { name: '银色战车——卸甲', title: 'polnareff', bg: 'radial', colours: ['#28305a', '#141830', '#3a4a8a'], run: spPolnareff },
    explore: { pose: 'punch' }, grunt: 'grunt_polnareff',
  };
  // 卸甲·残像连刺：围刺 36f（12 × 6）+ 正面一刺 24（M1 普通版）
  //   “卸甲”真的卸：替身换成脱甲皮（skin 'bare'），盔甲碎片从替身身上炸开；残影用脱甲的突刺帧；放完换回带甲（规划 §3.3）
  async function spPolnareff(p, C) {
    const t = C.target(200);
    C.aim(t);
    C.sfx('armor_off');
    const st = p.stand, oldSkin = st ? st.skin : null;
    const sx = st && st.visible ? st.x : p.x;
    C.fx('burst', { x: sx, y: p.y - 30, n: 16, speed: 90, life: 0.6, colours: ['#c8d8ff', '#ffffff', '#8890b0'], gravity: 160 });
    if (st) st.skin = 'bare';
    try {
      if (t) await C.dash(t.x - p.facing * 34, t.y, f(6));
      C.sfx('rapier_loop', { vol: 0.7 });
      for (let i = 0; i < 6; i++) {
        const tt = C.target(200);
        if (tt) {
          const a = (i / 6) * Math.PI * 2;
          C.fx('stand_summon', { cid: 'chariot', logical: 'bare_thrust', frame: 1, x: tt.x + Math.cos(a) * 32,
            y: tt.y + Math.sin(a) * 8, dur: 0.03, alpha: 0.45, flip: Math.cos(a) > 0, aura_colour: '#9cc8ff' }, { life: 0.16 });
          C.fx('slash_arc', { x: tt.x + Math.cos(a) * 22, y: tt.y - 26 + Math.sin(a) * 14, size: 38, dur: 0.18, flip: i % 2 === 0 });
          C.hitArea({ x0: tt.x - 40, x1: tt.x + 40, y0: tt.y - 14, y1: tt.y + 14 }, 'PN_U_HIT');
        }
        await C.wait(f(6));
      }
      C.stand('punch', { dx: 22 });
      C.fx('slash_arc', { x: p.x + p.facing * 42, y: p.y - 26, size: 52, dur: 0.25, flip: p.facing < 0 });
      const hit = C.hitArea(C.front(0, 70, 14), 'PN_U_FIN');
      if (hit.length) { C.impact(['invert', 'blue'], f(2), f(8)); C.stopAll(f(10)); }
      await C.wait(0.4);
    } finally { if (st) st.skin = oldSkin; }
  }
})();
