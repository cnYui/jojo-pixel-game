// 第四部的三处雨景：灯光、雨和积水倒影。参数含义见 tools/art/wetpx/说明.md。
// 先不写 on：手机上测过帧率再默认打开，目前用网址 wet=1 看效果。
// 序章的夜里（higashikata_night）试过，底图自带的路灯光更好看，没有登记。
'use strict';
(() => {
  const add = window.G.wetNight.add, W = { wall: 138, road: 143 };
  // 白天的雨：环境光压得少，路灯只是淡淡一圈；底图本来画了淡倒影，水洼少放一点
  const day = { ambient: [0.72, 0.75, 0.88], lamp: [0.62, 0.52, 0.36], pools: 0.5 };
  // 序章：雨里打安杰罗
  add('angelo_rain', { ...W, ...day, image: 'bg/angelo_rain/near', rain: 0.7, hide: ['rain'],
    lamps: [{ x: 244, y: 66, r: 56 }, { x: 566, y: 66, r: 56 }, { x: 866, y: 66, r: 56 }, { x: 937, y: 118, r: 36 }] });
  // 序章：东方家门口下雨
  add('higashikata_rain', { ...W, ...day, image: 'bg/higashikata_rain/near', rain: 0.62, hide: ['rain'],
    lamps: [{ x: 486, y: 66, r: 56 }] });
  // 终章：雨中街角。底图的雨没有开关，所以不另外下雨，只加灯光和倒影
  add('morning_corner_rain', { ...W, ...day, image: 'bg/morning_corner_rain/near', rain: 0,
    lamps: [{ x: 303, y: 120, r: 44 }, { x: 589, y: 124, r: 44 }] });
})();
