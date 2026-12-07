// 白金之星只读演出表：复用第三部 890c995 的行、帧序和节拍，不引入其战斗数值。
(() => {
  'use strict';
  const f = n => n * 1000 / 60;
  window.P6_STARPLAT_MOVES = {
    image: 'art/characters/party-motion/star-platinum.png',
    // 原始 PNG 未经过第三部构建的 0.625 倍缩图；本体待机 y=5..58，共 54 像素。
    cell: [96, 72], pivot: [28, 64], bodyHeight: 54, standHeight: 57, scale: 54 / 57,
    rows: { idle: [0, 4], punch: [1, 3], rush: [2, 2], block: [3, 1], pose: [4, 2],
      hurt: [5, 1], finger: [6, 1], fist: [7, 1], reach: [8, 1], upper: [9, 3],
      punch2: [10, 3], fin: [11, 3], intro: [12, 3], dash: [13, 2], portrait: [14, 2] },
    combo: [
      { row: 'punch', dx: 14, duration: f(20), seq: [[0, f(6)], [1, f(12)], [2, Infinity]] },
      { row: 'punch2', dx: 18, duration: f(20), seq: [[0, f(6)], [1, f(12)], [2, Infinity]] },
      { row: 'upper', dx: 24, duration: f(29), seq: [[0, f(8)], [1, f(17)], [2, Infinity]] },
    ],
    fin: { row: 'fin', dx: 24, duration: f(34), seq: [[0, f(5)], [1, f(14)], [2, Infinity]] },
    ultimate: [
      { row: 'intro', dx: 8, duration: 500, seq: [[0, f(8)], [1, f(20)], [2, Infinity]] },
      { row: 'dash', dx: 14, duration: f(8), seq: [[0, f(4)], [1, Infinity]] },
      { row: 'rush', dx: 16, duration: 1000 },
      { row: 'fin', dx: 20, duration: 450, seq: [[0, f(2)], [1, f(30)], [2, Infinity]] },
    ],
    // 第六部每次获准 J 仍只按原 .28 秒冷却结算一次；连打、收势没有自动追加伤害。
    comboWindow: 620, rushRelease: 300, rushFps: 16,
  };
})();
