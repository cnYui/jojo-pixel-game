// 第 10 章至终章敌方招式数值；敌人配置在 src/data/enemies/ch10-final.js。
'use strict';
(function () {
  const G = window.G, M = G.MOVES, f = n => n / 60;
  const punch = (id, n, tier, frames, anim = 'punch', reach = 44) => {
    M[id] = { slot: 'enemy', body: 'cmd', stand: anim, dur: f(frames + 28),
      active: [f(frames), f(frames + 5)], reach: [0, reach], depth: 10, dmg: n, push: 16,
      guard: 'normal', warn: { tier, dur: f(frames) }, sfx: 'whoosh', sfxHit: 'punch', fxHit: 'light' };
  };
  M.HH_LATE_BULLET = { slot: 'enemy', body: 'cmd', stand: 'cast', dur: .8, active: [.4, .43],
    melee: false, fireAt: [.4], warn: { tier: 'W4', dur: .4 },
    shot: { kind: 'bullet', speed: 155, life: 3.2, homing: 2.7, dmg: 12, hitR: [3, 4, 18], colour: '#f6d552' }, sfx: 'gunshot' };
  M.PS_DIVE = { slot: 'enemy', body: 'dive', stand: null, dur: 2.5, active: [0, 2.5], melee: false,
    diveAlongPath: 180, claw: 'horus', dmg: 18, push: 8, guard: 'normal', sfx: 'bird_screech', sfxHit: 'stab',
    warn: { tier: 'W2', dur: f(40), path: e => e.mem.divePath },
    onParried(e, p, c) {
      e.atk = e.tele = e.mem.dash = null; e.z = 0; e.state = 'idle'; e.stunT = 1; e.mem.perch = false;
      if (c) c.emit('birdBite', { e, p }); return true;
    } };
  M.PS_SPEARS = { slot: 'enemy', body: 'perch', stand: null, dur: 1.1, active: [.1, .2], melee: false,
    fireAt: [.1], warn: { tier: 'W4', dur: f(30) }, sfx: 'ice',
    shot: { kind: 'ice', n: 3, spread: 11, speed: 160, dmg: 10, life: 2.2, hitR: [3, 5, 30], colour: '#d4f1ff' } };
  M.PS_BULLET = { slot: 'enemy', body: 'perch', stand: null, dur: 1, active: [.1, .2], melee: false,
    fireAt: [.1], warn: { tier: 'W4', dur: f(24) }, sfx: 'ice',
    shot: { kind: 'ice', n: 2, spread: 25, speed: 130, homing: 2.5, dmg: 8, life: 2.4, hitR: [4, 5, 28], colour: '#b7e6ff' } };
  M.PS_WALL = { slot: 'enemy', body: 'perch', stand: null, dur: .7, active: [.1, .2], melee: false,
    warn: { tier: 'W3', dur: .7 }, onStart(e, c) { if (c) c.emit('iceWall', { e }); }, sfx: 'ice' };
  punch('VA_KICK', 16, 'W1', 16, 'kick');
  punch('VA_STOMP', 22, 'W2', 30, 'stomp', 55);
  const drawVoidOrb = (P, x, y) => {
    const px = G.px;
    px.disc(P, x, y, 6, '#140822', 1);
    px.ring(P, x, y, 6, 1, '#a070e8', 0.9);
    px.disc(P, x, y, 3, '#000000', 1);
  };
  M.VA_VOID_ORB = {
    slot: 'enemy', body: 'kick', stand: 'fly', standDx: 14, warn: { tier: 'W4', dur: f(24) }, dur: f(24 + 22),
    active: [f(24), f(26)], melee: false, fireAt: [f(24)], range: [44, 220], cd: 2.0,
    sfx: 'void_eat', accent: '#8a5ac0',
    shot: { kind: 'bullet', speed: 175, life: 1.4, range: 220, dmg: 14, push: 14, hitR: [6, 8, 22], guard: 'normal', reflect: false,
      colour: '#8a5ac0', sfxHit: 'void_eat', fxHit: 'heavy', draw: drawVoidOrb },
  };
  punch('NK_BACK', 8, 'W1', 22, null, 34);
  punch('TW_PUNCH', 20, 'W1', 16);
  punch('TW_KICK', 18, 'W1', 16, 'kick');
  M.TW_RUSH = { slot: 'enemy', body: 'cmd', stand: 'rush', dur: 1.2, active: [0, 1],
    reach: [0, 55], depth: 12, dmg: 4, push: 1, every: f(4), guard: 'normal',
    warn: { tier: 'W2', dur: f(30) }, sfx: 'muda_loop', sfxHit: 'punch', fxHit: 'light' };
  M.TW_KNIFE = { slot: 'enemy', body: 'cmd', stand: 'cast', dur: .75, active: [.1, .2], melee: false,
    fireAt: [.1], warn: { tier: 'W4', dur: f(24) }, sfx: 'knife_volley',
    shot: { kind: 'knife', n: 3, spread: 13, speed: 240, dmg: 12, life: 1.5, hitR: [3, 5, 18], colour: '#e2e3ec' } };
})();
