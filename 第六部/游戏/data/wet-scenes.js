// 第六部用到夜景灯光和雨水的场景。参数含义见 tools/art/wetpx/说明.md。
// on 先不写：手机上测过帧率再默认打开，目前用网址 wet=1 看效果。
'use strict';
(() => {
  const at = (r, ...list) => list.map(([x, y]) => ({ x, y, r }));
  // 第 5 章 雷雨夜的中庭：四座石柱灯、正门两盏灯，大雨
  window.G.wetNight.add('p6_bg_05', {
    image: 'p6/background/05', wall: 121, road: 124, rain: 0.7, pools: 0.4,
    ambient: [0.58, 0.60, 0.80], lamp: [1, 0.76, 0.42],
    lamps: [...at(52, [100, 95], [188, 95], [292, 95], [381, 95]), ...at(60, [217, 82], [263, 82])],
  });
  // 第 6 章 月夜的积水牢房：两盏壁灯，只有灯光和倒影，室内不下雨。这一战看水里的脚印，深水洼不开
  window.G.wetNight.add('p6_bg_06', {
    image: 'p6/background/06', wall: 115, road: 117, rain: 0, pools: 0,
    ambient: [0.76, 0.80, 1.0], lamp: [1, 0.66, 0.34],
    lamps: at(74, [133, 51], [393, 51]),
  });
  // 第 13 章 暴雨的街道：阴天，环境光留得亮一些，灯只在门口
  window.G.wetNight.add('p6_bg_13', {
    image: 'p6/background/13', wall: 116, road: 120, rain: 0.85, pools: 1,
    ambient: [0.68, 0.70, 0.86], lamp: [0.8, 0.6, 0.42],
    lamps: at(54, [161, 95], [193, 95], [415, 95], [444, 95]),
    tints: ['#b4bdec', '#dccfd0', '#ffe6b4'],
  });
})();
