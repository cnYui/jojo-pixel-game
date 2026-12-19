// 波鲁纳雷夫的角色招式组（G.KITS）和大招演出；招式数值在 src/data/moves/polnareff.js。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const K = G.KITS;

  function applyArmor(a, bare) {
    if (!a) return;
    a.mem.chariotBare = !!bare;
    if (a.stand) a.stand.skin = bare ? 'bare' : null;
    if (bare) {
      a.speed = 90;
      a.atkSpeed = 1.35;
      a.dmgOut = 1.35;
      a.dmgIn = 1.15;
    } else {
      a.speed = 58;
      a.atkSpeed = 0.82;
      a.dmgOut = 0.9;
      a.dmgIn = 0.65;
    }
  }
  function toggleArmor(S, a) {
    if (!a || !G.world.combat) return;
    a._techniqueNext = G.clk.world + 0.6;
    const bare = !a.mem.chariotBare;
    applyArmor(a, bare);
    const sx = a.stand && a.stand.visible ? a.stand.x : a.x;
    if (bare) {
      G.audio?.sfx?.('armor_off');
      G.combat.fxAt('burst', { x: sx, y: a.y - 26, n: 14, speed: 95, life: 0.5, colours: ['#c8d8ff', '#ffffff', '#8890b0'], gravity: 160 }, a, 0.5);
      G.uifx?.sfx?.('卸甲！', a);
      a.stand?.act('idle', { dur: 0.14 });
    } else {
      G.audio?.sfx?.('clang');
      G.combat.fxAt('glint', { x: sx, y: a.y - 24, size: 12, dur: 0.25 }, a, 0.25);
      G.uifx?.sfx?.('穿甲！', a);
      a.stand?.act('block', { dur: 0.18 });
    }
  }

  K.polnareff = {
    hp: 110, speed: 58, atkSpeed: 0.82, dmgOut: 0.9, dmgIn: 0.65, standId: 'chariot',
    combo: ['PN_J1', 'PN_J2', 'PN_J3'],
    rush: {
      tick: f(4), dmg: 4, push: 1, reach: [8, 60], depth: 12, loop: 'rapier_loop', voice: 'hora_voice', word: 'HORA',
      fx: 'thrust', accent: '#c8d8ff', hitSfx: 'slash', finisher: 'PN_FIN',
    },
    guard: { pose: 'block' }, technique: { name: '卸甲切换', run: toggleArmor }, parry: { effect: 'reflect' }, dodge: {},
    onReset(a) {
      applyArmor(a, false);
    },
    special: { name: '银色战车——卸甲', title: 'polnareff', bg: 'radial', colours: ['#28305a', '#141830', '#3a4a8a'], run: spPolnareff },
    explore: { pose: 'punch' }, grunt: 'grunt_polnareff',
  };
  // 卸甲·残像连刺：穿甲状态为稳健重甲突刺，卸甲状态切换为 8 段高速残影连刺 + 高伤终结
  async function spPolnareff(p, C) {
    const t = C.target(200);
    C.aim(t);
    const bare = !!p.mem?.chariotBare;
    C.sfx(bare ? 'rapier_loop' : 'armor_off');
    const st = p.stand, oldSkin = st ? st.skin : null;
    const sx = st && st.visible ? st.x : p.x;
    if (!bare) C.fx('burst', { x: sx, y: p.y - 30, n: 16, speed: 90, life: 0.6, colours: ['#c8d8ff', '#ffffff', '#8890b0'], gravity: 160 });
    if (st) st.skin = 'bare';
    const hits = bare ? 8 : 6, tick = bare ? f(4) : f(6);
    const hitMove = bare ? 'PN_U_BARE_HIT' : 'PN_U_HIT';
    const finMove = bare ? 'PN_U_BARE_FIN' : 'PN_U_FIN';
    try {
      if (t) await C.dash(t.x - p.facing * 34, t.y, f(6));
      C.sfx('rapier_loop', { vol: bare ? 0.85 : 0.7, rate: bare ? 1.15 : 1 });
      for (let i = 0; i < hits; i++) {
        const tt = C.target(200);
        if (tt) {
          const a = (i / hits) * Math.PI * 2;
          C.fx('stand_summon', { cid: 'chariot', logical: 'bare_thrust', frame: 1, x: tt.x + Math.cos(a) * (bare ? 36 : 32),
            y: tt.y + Math.sin(a) * 8, dur: 0.03, alpha: bare ? 0.6 : 0.45, flip: Math.cos(a) > 0, aura_colour: bare ? '#ffffff' : '#9cc8ff' }, { life: 0.16 });
          C.fx('slash_arc', { x: tt.x + Math.cos(a) * 22, y: tt.y - 26 + Math.sin(a) * 14, size: bare ? 44 : 38, dur: 0.18, flip: i % 2 === 0 });
          C.hitArea({ x0: tt.x - 42, x1: tt.x + 42, y0: tt.y - 14, y1: tt.y + 14 }, hitMove);
        }
        await C.wait(tick);
      }
      C.stand('punch', { dx: 22 });
      C.fx('slash_arc', { x: p.x + p.facing * 42, y: p.y - 26, size: bare ? 60 : 52, dur: 0.25, flip: p.facing < 0 });
      const hit = C.hitArea(C.front(0, 74, 14), finMove);
      if (hit.length) { C.impact(['invert', 'blue'], f(2), f(bare ? 10 : 8)); C.stopAll(f(bare ? 12 : 10)); }
      await C.wait(0.4);
    } finally { if (st) st.skin = oldSkin; }
  }
})();
