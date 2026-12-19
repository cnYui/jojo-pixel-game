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
  // 独立场景实体，不占队伍名额，也不走队友复活或剧情物件破坏流程。
  function leaveDecoy(owner, fight) {
    const w = G.world, stage = w.stage, C = G.combat;
    if (!w.combat || !stage) return;
    stage.sandDecoy?.shatter(false);
    const d = new G.Actor('fool', owner.x, owner.y, {team:'decoy', hp:35, anim:'wall',
      bodyW:11, facing:owner.facing, scale:owner.scale, tint:{color:'#e6b551', k:.28}});
    d.fight = fight;
    d.shatter = broken => {
      if (d.remove) return;
      d.remove = d.dead = true;
      if (stage.sandDecoy === d) stage.sandDecoy = null;
      d.script = null;
      const x = d.x, y = d.y;
      C.fxAt('dust', {x,y,n:broken?12:4,speed:broken?85:34}, owner, .55);
      if (!broken || !w.combat || w.fight !== fight) return;
      C.fxAt('burst', {x,y:y-15,n:46,speed:125,life:.6,colours:SAND,gravity:190,size:2},owner,.6);
      C.fxAt('shockwave', {x,y:y-6,r_max:56,squash:.56,colour:'#ffda80',dur:.36,width:2},owner,.36);
      G.audio?.sfx?.('sand');
      for (const t of w.enemies()) {
        if (t.untargetable || !t.visible || Math.hypot(t.x-x,t.y-y)>56) continue;
        const r = C.hit(owner,t,{slot:'technique',dmg:6,push:0,energy:0,poiseDmg:0,
          guard:'none',accent:'#ffd25e',sfxHit:'sand',fxHit:'light'});
        if (r.dmg) C.interrupt(t,1.1);
      }
    };
    d.script = () => {
      if (!w.combat || w.fight !== fight || owner.remove || owner.dead || d.ownT >= 2.5 - 1e-8)
        d.shatter(false);
    };
    stage.sandDecoy = d;
    stage.actors.push(d);
  }
  M.IG_DIVE = {
    slot: 'technique', body: 'run', stand: 'glide', standDx: 14, dur: f(24), active: [f(4), f(16)], melee: false,
    dash: { dist: 76, time: f(12), w: 12 }, dmg: 18, push: 18, energy: 4, poiseDmg: 20, cd: 1.5,
    stop: f(4), cancel: f(18), sfx: 'sand', sfxHit: 'punch_heavy', fxHit: 'heavy', accent: '#e8c070',
    shake: [2, f(10)], flashTarget: f(2), ghostDash: true, word: 'ズガッ',
    onStart(a, fight) {
      leaveDecoy(a, fight);
      a.mem.diveStart = {x:a.x, facing:a.facing};
      a.iframe = Math.max(a.iframe || 0, f(14));
      G.combat.fxAt('burst', { x: a.x, y: a.y, n: 16, speed: 90, life: 0.45, colours: SAND, gravity: 240, angle: 90, spread: 140, size: 2 }, a, 0.45);
    },
    onEnd(a) {
      const start = a.mem.diveStart;
      a.mem.diveStart = null;
      if (!start) return;
      const crossed = G.world.enemies().filter(t => !t.untargetable && t.visible &&
        (t.x-start.x)*start.facing >= 0 && (a.x-t.x)*start.facing > 0 &&
        Math.abs(t.y-a.y)*1.5 <= 12+(t.bodyW || 6));
      if (crossed.length) a.facing = -start.facing;
    },
    activeFx: [
      { name: 'dust', dx: 12, kw: { n: 8, speed: 70 }, life: 0.5 },
      { name: 'burst', dx: 18, kw: { n: 18, speed: 100, life: 0.5, colours: SAND, gravity: 260, angle: 90, spread: 120, size: 2 }, life: 0.5 },
    ],
  };
  // 伤害合计仍为 70；正面三段独立判定，沿用通用高度、无敌、免伤和场地限制。
  M.IG_U_LEFT = {
    slot:'special', from:'body', worldReach:true, reach:[0,60], depth:21, zr:26,
    dmg:18, push:3, energy:0, poiseDmg:10, guard:'none', sfxHit:'slash',
    fxHit:'light', accent:'#ffd472', shake:[2,f(7)],
  };
  M.IG_U_RIGHT = { ...M.IG_U_LEFT, dmg:20, push:4, accent:'#fff1b4' };
  M.IG_U = {
    ...M.IG_U_LEFT, dmg:32, push:50, poiseDmg:999, launch:{z:24,t:f(34)},
    sfxHit:'thud', fxHit:'finisher', shake:[5,f(20)],
  };
})();
