// 第 8 章 吉良吉廣：敌人配置和 AI（G.KITS）。
'use strict';
(function () {
  const G = window.G;
  const K = G.KITS;
  // 战斗机关还在 story/p4_ch8_fights.js 里，这个文件排在它后面加载。
  const { player, inFrame, FRAMES, ARENA } = G.P4CH8.shared;

  const DOWN_T = 4.2;                 // 摔出相框以后躺多久
  const SEPIA = { color: '#a08050', k: 0.35 };
  // 从相框里探出来：落到地面那一条（站在队长同一排），这时开始打得到
  function leanOut(e) {
    const p = player(), m = e.mem;
    m.mode = 'lean'; m.t = 0;
    e.z = 0; e.scale = 1; e.alpha = 1; e.untargetable = false;
    e.y = G.clamp(p ? p.y : 156, 146, 172);
    e.facing = p && p.x > e.x ? 1 : -1;
    if (G.fx) G.fx.spawn('smoke', { x: e.x, y: e.y - 14, n: 5, colour: '#e8dcc0', rise: 10, life: 0.5 }, { by: e });
    const near = p && Math.abs(p.x - e.x) < 70;
    G.AI.tele(e, near ? 'YH_SLASH' : 'YH_CUP');
  }
  K.e_yoshihiro = {
    hp: 9999, speed: 40, moves: ['YH_SLASH', 'YH_CUP'], koStyle: 'none', idle: 'idle', armor: true,
    dmgMul: () => 0.02,
    // 在相框里：拳头穿过去。探出来以后被打中：摔出相框（倒地，可以拍照了）
    onHitBy(t, att) {
      const m = t.mem;
      if (m.mode === 'frame' || m.mode === 'down') { t.evadeWord = m.mode === 'frame' ? '打不到照片！' : null; return 'evade'; }
      knockDown(t, att);
      return null;
    },
    brain(e, dt, ctx) {
      const m = e.mem, d = ctx ? ctx.data : {}, S = G.S;
      e.tint = SEPIA;
      if (!m.mode) inFrame(e, FRAMES[0], null);
      m.t = (m.t || 0) + dt;
      if (m.mode === 'down') {
        if (e.state === 'idle') e.play('down');
        if (m.t >= DOWN_T) { d.downT = 0; inFrame(e, FRAMES[(FRAMES.indexOf(m.frame) + 1) % FRAMES.length], S); }
        else d.downT = DOWN_T - m.t;
        return true;
      }
      if (e.state !== 'idle' && e.state !== 'walk') return true;
      if (m.mode === 'frame') {
        e.play('idle');
        const p = player();
        if (p) e.facing = p.x > e.x ? 1 : -1;
        m.gap -= dt;
        // 换相框：多半挑离队长最近的那个，偶尔钻到最远的（画中画）
        if (m.gap <= 0) {
          const near = FRAMES.slice().sort((a, b) => Math.abs(a.x - (p ? p.x : 300)) - Math.abs(b.x - (p ? p.x : 300)));
          const fr = Math.random() < 0.7 ? near[0] : near[near.length - 1];
          if (fr !== m.frame && Math.random() < 0.5) { inFrame(e, fr, S); m.gap = 0.5; return true; }
          leanOut(e);
        }
        return true;
      }
      if (m.mode === 'lean') { m.mode = 'out'; m.t = 0; e.play('idle'); return true; }
      if (m.mode === 'out') {
        // 出手以后露在外面 1.2 s：这就是打他的机会
        e.play('idle');
        if (m.t >= 1.2) inFrame(e, m.frame, S);
        return true;
      }
      return true;
    },
  };
  function knockDown(e, att) {
    const m = e.mem, ctx = G.world.fight, d = ctx ? ctx.data : {};
    m.mode = 'down'; m.t = 0;
    e.atk = null; e.tele = null; e.untargetable = false;
    const dir = att && att.x < e.x ? 1 : -1;
    e.x = G.clamp(e.x + dir * 40, ARENA[0] + 20, ARENA[1] - 20);
    e.play('down');
    d.knocks = (d.knocks || 0) + 1; d.downT = DOWN_T;
    G.S.sfx('thud', 0.8); G.S.shake(2, 0.2);
    G.S.sfxText('砰', e, { dur: 0.6 });
  }
})();
