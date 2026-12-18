// 白衣承太郎（第四部）：沿用第三部招式，大招换成时停。
'use strict';
(function () {
  const G = window.G;
  const K = G.KITS;

  // ======================================================================= 空条承太郎（第四部，白衣）· 白金之星
  //   拳脚沿用第三部并带流星指刺；U 统一为纯时间暂停（不自动欧拉，玩家自由普攻，结束统一结算累积伤害）。
  K.jotaro4 = Object.assign({}, K.jotaro, {
    speed: 64,
    special: { name: '白金之星·世界', title: 'jotaro_ts', bg: 'radial', colours: ['#241c6a', '#0e0a2c', '#3e32a8'], run: spJotaroTs, pose: 'cmd' },
  });
  async function spJotaroTs(p) {
    const done = G.time.stop(p, { tint: 'blue', sfx: 'timestop_sp', burst: 0.4, dur: 2, resume: 0.36, prewarn: false, words: false,
      lines: { start: 'jotaro_ts', end: 'jotaro_resume' } });
    const w = G.world;
    if (w && w.cine && w.cine.by === 'special-run') w.cine = null;
    if (p.state === 'special') { p.state = 'idle'; p.hold = false; if (p.play) p.play('idle'); }
    await done;
  }
})();
