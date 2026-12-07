// 第五部序章康一·ACT3 的招式数值。
'use strict';
(function () {
  const G = window.G;

  // ACT3 的拳和连打使用公共战斗管线，替身动作映射由导出器统一适配。
  for (const slot of ['J1', 'J2', 'J3', 'FIN']) {
    G.MOVES['P5_KO_' + slot] = Object.assign({}, G.starplatLegacy['SP_' + slot], {
      word: slot === 'FIN' ? 'ACT3!' : null, accent: '#b6e88c', push: 0, launch: null,
    });
  }
})();
