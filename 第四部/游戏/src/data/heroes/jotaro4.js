// 白衣承太郎（第四部）：沿用第三部招式，大招换成时停。
'use strict';
(function () {
  const G = window.G;
  const K = G.KITS;

  // ======================================================================= 空条承太郎（第四部，白衣）· 白金之星
  //   拳脚和第三部一样；U 换成时停 1 s（开发脚本 §3 序2：“U 时停 1 s 照常”）。时停里敌人全停、挨的拳排队到恢复时一起算
  K.jotaro4 = Object.assign({}, K.jotaro, {
    speed: 64,
    special: { name: '白金之星·世界', title: 'jotaro_ts', bg: 'radial', colours: ['#241c6a', '#0e0a2c', '#3e32a8'], run: spJotaroTs, pose: 'cmd' },
  });
  async function spJotaroTs(p, C) {
    // 拟声字「チク…タク…」不画：第四部的字库里没有片假名大字，只留钟声
    G.time.stop(p, { tint: 'blue', sfx: 'timestop_sp', burst: 0.4, dur: 1, resume: 0.36, prewarn: false, words: false,
      lines: { start: 'jotaro_ts', end: 'jotaro_resume' } });
    await C.wait(0.05);
  }
})();
