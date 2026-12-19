// 阿布德尔的角色招式组（G.KITS）和大招演出；招式数值在 src/data/moves/avdol.js。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const M = G.MOVES;
  const K = G.KITS;

  K.avdol = {
    hp: 120, speed: 60, standId: 'magred',
    combo: ['AV_J1', 'AV_J2', 'AV_J3'],
    rush: {
      tick: f(5), dmg: 4, push: 1, reach: [6, 52], depth: 10, loop: null, voice: null, word: 'ゴオッ', wordEvery: f(24),
      accent: '#ffb070', finisher: 'AV_FIN', pose: 'punch',
      hitSfx: 'punch', hitFx: [{ name: 'fire_burst', kw: { size: 13, dur: 0.22 }, life: 0.22 }],
    },
    // L 火墙（规划 §3.3）：按住格挡时身前一道 fire(w 10, h 30, intensity .7)，松手 / 被打 / 出招就收（combat.state）
    guard: { pose: 'block', fx: { name: 'fire', kw: { w: 10, h: 30, intensity: 0.7 }, dx: 16 } },
    technique: { name: '火球术', move: 'AV_FIREBALL' },
    parry: { effect: 'root', dur: f(40), fx: 'firerope' }, dodge: {},
    special: { name: '十字火焰风暴', title: 'avdol', bg: 'menace', colours: ['#5a1010', '#2a0608', '#a0301a'], run: spAvdol },
    explore: { pose: 'punch' }, grunt: 'grunt_avdol',
  };
  async function spAvdol(p, C) {
    const target = C.target();
    const ang = C.aim(target);
    C.stand('cast', { dx: 12, hold: true });   // 双手前推（punch_heavy 2026-10-10 起是重拳帧；大招照旧 cast）
    C.sfx('crossfire');
    // 安卡在红色魔术师伸出的手上聚起来，再从手上飞出去
    const h0 = C.hand(24, 32);
    C.fx('fire_ankh', { x: h0.x, y: h0.y - h0.z, size: 54, grow: 0.18 }, { life: 0.2 });
    await C.wait(0.18);
    const s = C.shoot(Object.assign({}, M.AV_U_ANKH, {
      // 只对锁敌的常规大招穿物，场上只剩可破坏物件时仍允许直接命中。
      noObjects: target?.team === 'enemy',
      ang, homing: 8.0, homingTarget: target, trackZ: true, speed: 270, life: 1.5, range: 320,
      hitR: [14, 16, 40], visualSize: 76, noEvade: true, guard: 'none',
      onHit: (sh, t) => {
        C.impact(['invert', 'red'], f(2), f(8));
        C.flash(f(9), 0.7, '#ffffff');
        C.shake(6, f(21));
        C.fx('explosion', { x: sh.x, y: sh.y - sh.z, size: 100 });
        C.fx('fire_burst', { x: sh.x, y: sh.y - sh.z, size: 52, dur: 0.65 });
        C.fx('shockwave', { x: sh.x, y: sh.y - sh.z, r_max: 78, dur: 0.45, colour: '#ffb020' });
      },
    }), C.hand(24, 32));
    await C.until(() => !s || s.dead, 1.6);
    await C.wait(0.35);
  }
  // 十字火焰风暴·Special（第 2 战阶段 4，剧情专用 U 的 run 里调用：G.KITS.avdol.crossfireSp(p, C)）：
  //   4 个安卡从左右两侧绕弧线飞去（会被架剑切开）+ 第 5 个从目标脚下地面冒出（fromGround，切不到）→ 命中返回 true
  K.avdol.crossfireSp = async function (p, C) {
    C.stand('cast', { dx: 12, hold: true });
    C.sfx('crossfire');
    const t = C.target(400);
    for (let i = 0; i < 4; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      C.shoot(Object.assign({}, M.AV_U_ANKH, {
        size: 26, dmg: 30, homing: 4.5, life: 1.2, ang: side < 0 ? -0.9 : Math.PI + 0.9, splash: null, burn: null, stopAll: 0, cuttable: true,
      }), { x: (t ? t.x : p.x) + side * 150, y: (t ? t.y : p.y) + (i < 2 ? -8 : 8), z: 34 });
      await C.wait(0.18);
    }
    await C.wait(0.35);
    if (!t) return false;
    // 第 5 道：W3 式地裂光 → 火柱 + 安卡从下往上
    C.fx('crack', { x: t.x, y: t.y, size: 22, dur: 0.3 }, { life: 0.5 });
    C.sfx('rumble', { vol: 0.8 });
    await C.wait(0.35);
    let landed = false;
    C.fx('fire', { x: t.x, y: t.y, w: 18, h: 44, intensity: 1.3 }, { life: 0.7 });
    C.shoot(Object.assign({}, M.AV_U_ANKH, {
      fromGround: true, cuttable: false, vz: 220, speed: 0, homing: 0, life: 0.5, dmg: 60,
      onHit: (sh) => {
        landed = true;
        C.impact(['invert', 'red'], f(2), f(10));
        C.flash(f(9), 0.7, '#ffffff'); C.shake(6, f(21));
        C.fx('explosion', { x: sh.x, y: sh.y - sh.z, size: 64 });
      },
    }), { x: t.x, y: t.y, z: 0 });
    await C.wait(0.7);
    return landed;
  };
})();
