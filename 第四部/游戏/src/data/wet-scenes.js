// 第四部用到灯光、雨和积水倒影的场景。参数含义见 tools/art/wetpx/说明.md。
// 先不写 on：手机上测过帧率再默认打开，目前用网址 wet=1 看效果。
'use strict';
(() => {
  const add = window.G.wetNight.add, W = { wall: 138, road: 143 };
  const lamps = (xs, y, r) => xs.map((x) => ({ x, y, r }));
  // 序章：雨里打安杰罗。底图本来就画了淡倒影，水洼少放一点
  add('angelo_rain', { ...W, image: 'bg/angelo_rain/near', lamps: [...lamps([244, 566, 866], 64, 78), { x: 937, y: 118, r: 40 }],
    ambient: [0.62, 0.66, 0.82], rain: 0.7, pools: 0.6, hide: ['rain'] });
  // 序章：东方家门口，雨天和夜里是同一条街
  add('higashikata_rain', { ...W, image: 'bg/higashikata_rain/near', lamps: [{ x: 482, y: 64, r: 78 }, { x: 219, y: 114, r: 46 }],
    ambient: [0.62, 0.66, 0.82], rain: 0.62, pools: 0.6, hide: ['rain'] });
  add('higashikata_night', { ...W, image: 'bg/higashikata_night/near', lamps: [{ x: 482, y: 64, r: 78 }, { x: 219, y: 114, r: 50 }, { x: 301, y: 114, r: 36 }],
    ambient: [0.8, 0.8, 0.95], rain: 0, pools: 0 });
  // 终章：雨中街角
  add('morning_corner_rain', { ...W, image: 'bg/morning_corner_rain/near', lamps: [{ x: 303, y: 120, r: 44 }, { x: 589, y: 124, r: 44 }],
    ambient: [0.66, 0.7, 0.86], rain: 0.62, pools: 0.6, hide: ['rain'] });
})();
