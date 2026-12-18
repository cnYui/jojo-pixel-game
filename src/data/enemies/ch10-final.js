// 第 10 章至终章敌人配置和 AI；招式数值在 src/data/moves/ch10-final-enemies.js。攻击仍走统一格挡、弹反和时停结算。
'use strict';
(function () {
  const G = window.G, M = G.MOVES, K = G.KITS;
  const basic = (e, dt, c) => {
    if (!dt || !c || e.atk || e.tele || e.mem.locked) return true;
    const p = c.player; e.facing = Math.sign(p.x - e.x) || 1;
    if (Math.abs(p.x - e.x) > 38 || Math.abs(p.y - e.y) > 5) G.combat.walkTo(e, p.x - e.facing * 30, p.y, dt, e.speed);
    if (e.cool <= 0) { G.AI.tele(e, e.moves[e.patternI++ % e.moves.length]); e.cool = 1.05; }
    return true;
  };
  K.e_holhorse_late = { hp: 99999, speed: 36, moves: ['HH_LATE_BULLET'], special: null,
    onHitBy: () => 'evade', brain(e, dt, c) {
      if (!dt) return true; e.facing = Math.sign(c.player.x - e.x) || 1;
      G.combat.walkTo(e, c.player.x - e.facing * 65, c.player.y, dt, e.speed);
      e.mem.fire = (e.mem.fire || 0) + dt;
      if (e.mem.fire >= 1.5) { e.mem.fire %= 1.5; G.combat.shoot(e, M.HH_LATE_BULLET.shot); G.S.sfx('gunshot'); }
      return true;
    } };
  K.e_petshop = { hp: 1100, speed: 115, bodyW: 5, moves: ['PS_DIVE', 'PS_SPEARS', 'PS_BULLET', 'PS_WALL'],
    onHitBy(e, a, m, info) { return e.mem.perch ? 'evade' : info.slot === 'special' ? null : 'evade'; },
    brain(e, dt, c) {
      if (!dt || e.mem.locked) return true;
      if (e.atk || e.tele) return true;
      e.mem.perch = true; e.z = 24; e.facing = Math.sign(c.player.x - e.x) || 1;
      if (e.cool > 0) return true;
      const id = e.moves[e.patternI++ % e.moves.length];
      if (id === 'PS_DIVE') {
        e.mem.perch = false; e.z = 0;
        e.mem.divePath = [[e.x, e.y], [c.player.x, c.player.y], [G.clamp(c.player.x + e.facing * 65, c.spec.arena[0] + 12, c.spec.arena[1] - 12), c.player.y]];
      }
      G.AI.tele(e, id); e.cool = 1.3; return true;
    } };
  K.e_vanilla = { hp: 800, speed: 58, standId: 'cream', moves: ['VA_KICK', 'VA_STOMP', 'VA_VOID_ORB'], brain: basic };
  K.e_nukesaku = { hp: 200, speed: 40, moves: ['NK_BACK'], brain(e, dt, c) {
    // 脸和身体方向相反：走位必须按真实身体方向算，否则停靠点会随贴图朝向抖动、绕到玩家背后
    if (!dt || !c || e.atk || e.tele || e.mem.locked) return true;
    const bodyDir = Math.sign(c.player.x - e.x) || 1;
    // 单独存一份稳定的“脸朝向”给 testHint 读；facing 在出招预警期间会被临时转向身体方向
    e.mem.faceDir = -bodyDir;
    // 停靠距离按这一招的实际射程算：combat.js 的 normMove 会把近战射程乘上人物缩放 G.D.ck（0.625），
    // 判定盒是 round(reach[1] × ck) × 攻击者缩放 + 受击者体宽。共用 basic 的 30/38 px 是给射程 44 的招准备的；
    // NK_BACK 射程 34 缩成 21，停在 28 px 外永远够不到（2026-10-20 探针实测：Boss 站在 27.8 px 挥空 45 s，玩家满血）。
    const near = Math.round(M.NK_BACK.reach[1] * ((G.D && G.D.ck) || 1)) * (e.scale || 1) * .7;
    if (Math.abs(c.player.x - e.x) > near + 4 || Math.abs(c.player.y - e.y) > 5)
      G.combat.walkTo(e, c.player.x - bodyDir * near, c.player.y, dt, e.speed);
    // 平时贴图保持“脸朝身体反方向”；G.AI.tele 会把 facing 转向目标（= bodyDir），
    // 且预警 / 出招期间 brain 不再执行，所以判定盒会落在玩家所在的 bodyDir 一侧。
    e.facing = -bodyDir;
    if (e.cool <= 0) {
      e.facing = bodyDir;
      G.AI.tele(e, e.moves[e.patternI++ % e.moves.length]);
      e.cool = 1.05;
    }
    return true;
  } };
  K.e_dio = { hp: 1000, speed: 75, standId: 'theworld', poiseMax: 0,
    moves: ['TW_PUNCH', 'TW_RUSH', 'TW_KNIFE', 'TW_KICK'], brain: basic };
})();
