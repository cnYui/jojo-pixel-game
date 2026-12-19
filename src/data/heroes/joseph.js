// 乔瑟夫的角色招式组（G.KITS）和大招演出；招式数值在 src/data/moves/joseph.js。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const K = G.KITS;

  K.joseph = {
    hp: 110, speed: 64, standId: 'hermit',
    combo: ['JS_J1', 'JS_J2', 'JS_J3'],
    // 连打 波纹藤鞭（规划 §3.3）：每 6f 重新抽一鞭，上下交替（relash），打中时波纹沿藤闪一下（hamon）
    //   本体摆 cmd_hold（joseph.vine_hold：手臂伸直握拳拽住藤蔓、轻微抖动的 2 帧循环）；以前写死 cmd，甩藤放完定在“收势”帧
    rush: { tick: f(6), dmg: 4, push: 1, reach: [8, 64], depth: 10, loop: null, voice: null, word: null, fx: 'vines',
      accent: '#d0a0ff', hitSfx: 'vine', finisher: 'JS_FIN', relash: true, vineLen: 54, hamon: true, body: 'cmd_hold' },
    guard: { pose: 'block' }, technique: { name: '黄金波纹刺', move: 'HP_VINE' }, parry: { effect: 'root', dur: f(30) }, dodge: {},
    special: { name: '波纹疾走', title: 'joseph', bg: 'radial', colours: ['#20305a', '#101830', '#3050a0'], run: spJoseph },
    explore: { pose: 'punch' }, grunt: 'grunt_joseph',
  };
  async function spJoseph(p, C) {
    const t = C.target(220);
    if (!t) { await C.wait(0.3); return; }
    C.aim(t);
    C.sfx('hamon');
    // 藤蔓从乔瑟夫伸出去的手上（point 帧：身前 12 px、离脚底 30 px）射向对手
    C.fx('vines', { t1: 0.12, colour: 'purple', strands: 3, bend: -14 },
      { follow: p, dx: 12, dy: -30, follow1: t, dy1: -28, life: 0.85 });
    C.fx('hamon', { strands: 3, colour: '#ffd83c' },
      { follow: p, dx: 12, dy: -30, follow1: t, dy1: -28, life: 0.85 });
    C.fx('wrap', { h: 48, w: 16, n: 5, kind: 'vine' }, { follow: t, life: 0.85 });
    for (let i = 0; i < 5; i++) {
      C.fx('vines', { x0: t.x + (i - 2) * 6, y0: t.y, x1: t.x + (i - 2) * 3, y1: t.y - 40, t1: 0.6, colour: 'purple', strands: 1 }, { life: 0.7 });
      C.hitArea({ x0: t.x - 20, x1: t.x + 20, y0: t.y - 12, y1: t.y + 12 }, 'JS_U_HIT');
      C.fx('hit_spark', { x: t.x + (i - 2) * 5, y: t.y - 30 - i * 3, size: 20, colour: '#fff8c0', accent: '#ffb020' });
      await C.wait(0.05);
    }
    C.flash(0.2, 0.6, '#fff0a0');
    await C.wait(0.5);
  }
})();
