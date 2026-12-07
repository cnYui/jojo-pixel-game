// 序章对手的招式：承太郎的试探、水中项链。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const M = G.MOVES;

  // ======================================================================= 序1 承太郎的试探（开发脚本 §3 序1）
  //   承太郎不掉血：白金之星把仗助的拳全部架住（替身摆 block；伤害倍率 0.02 = 每拳只扣 1 点，血量 9999 看不出来）。
  //   不用 onHitBy 返回 'block'：格挡会把他往后推 8 px，一整段连打能把他推出半个校门
  //   出拳全部慢：预警 0.75–0.9 s（“第 ③–⑤ 步放慢出拳，给足反应时间”）。伤害照第三部 J1 的一半左右（序章 dmgScale 0.8 再乘）
  const lunge = (warn) => ({
    // 三次独立冲拳轮换三段动作；预警、冲刺碰撞、伤害与冷却均保持原值。
    starplatCombo: true, slot: 'enemy', body: 'cmd', stand: 'punch', standSeq: [[0, warn], [1, warn + f(12)], [2, 99]], standDx: 14,
    warn: { tier: 'W1', dur: warn }, dur: warn + f(26), active: [warn, warn + f(10)],
    melee: false, dash: { dist: 58, time: f(9), w: 8 }, dmg: 6, push: 12, guard: 'normal',
    sfx: 'whoosh', sfxHit: 'punch', fxHit: 'light', accent: '#d8c8ff', shake: [1, f(6)],
  });
  M.JT_LUNGE = lunge(0.75);
  M.JT_LUNGE_SLOW = lunge(0.9);
  // 慢速欧拉（伤害 ×0.5）：W2 0.9 s 蓄力，之后 1 s 里每 8f 一拳（2 伤），站着打，教“按住 L 挡一整串”
  M.JT_ORA = {
    starplatRush: true, slot: 'enemy', body: 'cmd', stand: 'rush', standDx: 16, warn: { tier: 'W2', dur: 0.9 },
    dur: 0.9 + 1.0 + f(16), active: [0.9, 1.9], every: f(8), from: 'body', reach: [6, 70], depth: 12,
    dmg: 2, push: 1, guard: 'normal', sfxHit: 'punch', fxHit: 'light', accent: '#d8c8ff', word: 'ORA', sfx: 'ora_rush', sfxVol: 0.6,
  };
  // ======================================================================= 序2 段 1 水中项链（开发脚本 §3 序2）
  //   水汽突袭：脸从水汽里浮出来 0.4 s（W4 红线指着扑过来的路线）→ 沿线扑过去，10 伤；K 闪开 / L 挡住
  //   浓度越高越快：brain 每帧按 ctx.data.vapor 改速度，预警时间也跟着缩（startupMinus）
  const aquaPath = (e) => {
    const p = G.world.player;
    if (!p) return [[e.x, e.y], [e.x + e.facing * 90, e.y]];
    const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
    const over = 26;      // 扑过头一点：不是停在人身上
    return [[e.x, e.y], [p.x + dx / d * over, p.y + dy / d * over * 0.6]];
  };
  M.AQ_RUSH = {
    slot: 'enemy', body: 'lunge', stand: null, warn: { tier: 'W4', dur: 0.4, path: aquaPath },
    dur: 0.4 + 0.45, active: [0.4, 0.4 + 0.3], melee: false, dash: { dist: 150, time: 0.3, w: 8, line: true },
    dmg: 10, push: 10, guard: 'normal', sfx: 'water_jet', sfxVol: 0.7, sfxHit: 'water_splash', fxHit: 'light', accent: '#a0e0ff',
  };
  // 顺着雨丝从墙洞钻进来：预警只有 0.3 s（墙开着的代价）
  M.AQ_RUSH_FAST = Object.assign({}, M.AQ_RUSH, { warn: { tier: 'W4', dur: 0.3, path: aquaPath }, dur: 0.3 + 0.45, active: [0.3, 0.6] });
})();
