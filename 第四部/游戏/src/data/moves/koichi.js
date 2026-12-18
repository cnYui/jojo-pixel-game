// 广濑康一·回音 ACT1 的招式；ACT2 / ACT3 由第一次出现的章自己派生。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const M = G.MOVES;

  // ======================================================================= 广濑康一 · 回音 ACT1（设计文档 3.3「康一 · 回音」；第2章第 3 战起能用）
  //   HP 90、走速 68。J：往前射一个拟声字（「咚！」「嗡——」「叮铃铃」「啪！」轮着来），伤害很低；贴中以后 3 s 内每秒被吵得顿一下（硬直 10f）。
  //   ACT1 打不出拳：没有连打。K 闪避、L 格挡照通用；U「大音量」：身边 160 px 的敌人全被吵得硬直 1.5 s（Boss 0.8 s），再吵 3 s。
  //   ACT2（尾巴抽打、声音陷阱）由第3章派生 K.koichi_act2，ACT3（近身拳、3 FREEZE）由第7章派生 K.koichi_act3
  const EC = '#7cf0b0';
  const ECHO_IMG = G.D.jpWords?.echoes || ['ui/sfx/echo_0', 'ui/sfx/echo_1', 'ui/sfx/echo_2', 'ui/sfx/echo_3'];
  function noisy(t, sec = 3) {
    const run = G.runId, m = t.mem || (t.mem = {});
    m.noisyUntil = G.clk.world + sec;
    if (m.noisyLoop) return;
    m.noisyLoop = true;
    (async () => {
      try {
        while (G.runId === run && !t.dead && t.hp > 0 && G.clk.world < m.noisyUntil) {
          await G.wait(1, 'world');
          if (G.runId !== run || t.dead || t.hp <= 0) break;
          t.stunT = Math.max(t.stunT || 0, f(10));
          if (G.fx) G.fx.spawn('glint', { x: t.x, y: t.y - 30, size: 5 }, { life: 0.25, by: t });
        }
      } catch (e) { if (!(G.cancelled && G.cancelled(e))) throw e; } finally { m.noisyLoop = false; }
    })();
  }
  const echoShot = (dmg, push, stop) => ({
    kind: 'img', image: ECHO_IMG[0], n: 1, speed: 230, life: 0.7, range: 150, hitR: [6, 8, 22], dmg, push, energy: 2,
    stop, slot: 'shot', reflect: false, accent: EC, onHit: (s, t, r) => { if (r && r.dmg) noisy(t); },
  });
  const nextWord = (a) => { a.mem.echoN = ((a.mem.echoN == null ? -1 : a.mem.echoN) + 1) % ECHO_IMG.length; return { image: ECHO_IMG[a.mem.echoN] }; };
  M.EC_J1 = {
    slot: 'J1', body: 'cmd', stand: 'shoot', standDx: 6, standZ: 14, dur: f(18), active: [f(6), f(8)], melee: false, from: 'stand',
    fireAt: [f(6)], link: f(10), cancel: f(10), shotAhead: 10, shotZ: 8, shot: echoShot(3, 4, f(2)), shotMod: nextWord,
    sfx: 'whoosh', sfxRate: 1.4, energy: 0, accent: EC,
  };
  M.EC_J2 = Object.assign({}, M.EC_J1, { slot: 'J2' });
  M.EC_J3 = Object.assign({}, M.EC_J1, { slot: 'J3', dur: f(24), link: f(14), cancel: f(14), shot: echoShot(5, 10, f(4)), sfxRate: 1.1 });
  M.EC_U = {
    slot: 'special', body: 'cmd', dur: f(20), active: [0, f(4)], from: 'body', reach: [0, 160], depth: 30,
    dmg: 12, push: 8, energy: 0, poiseDmg: 40, guard: 'none', sfxHit: 'punch', fxHit: 'light', accent: EC,
  };
  M.ECHO_PRESS = {
    slot: 'technique', body: 'cmd', stand: 'punch', standDx: 12, dur: f(24), active: [f(6), f(11)],
    from: 'body', reach: [0, 74], depth: 12, dmg: 18, push: 10, energy: 4, poiseDmg: 22, guard: 'pierce', cd: 1.6,
    stop: f(4), cancel: f(15), sfx: 'wall_slam', sfxHit: 'punch_heavy', fxHit: 'heavy', accent: '#7af0b8',
    word: '沉！', shake: [2, f(10)], flashTarget: f(2),
    onHit(a, t) {
      if (!t || t.dead) return;
      const m = t.mem || (t.mem = {});
      if (m._echoBaseSpd == null) m._echoBaseSpd = t.speed || 48;
      const run = G.runId;
      const tok = (m._echoSlowTok = (m._echoSlowTok || 0) + 1);
      t.speed = Math.round(m._echoBaseSpd * 0.45);
      G.combat.fxAt('shockwave', { x: t.x, y: t.y - 4, r_max: 28, squash: 0.35, colour: '#7af0b8', dur: 0.3 }, a, 0.35);
      G.defer(1.5, () => {
        if (G.runId === run && !t.dead && m._echoSlowTok === tok) t.speed = m._echoBaseSpd;
      }, 'world');
    },
  };

  // 大招演出在角色文件里，通过这里取招式辅助函数。
  Object.assign(G.moveHelpers || (G.moveHelpers = {}), { noisy });
})();
