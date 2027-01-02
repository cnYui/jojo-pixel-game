// 第五部用到夜景灯光和下雨的场景。参数含义见 tools/art/wetpx/说明.md。
// on 先不写：手机上测过帧率再默认打开，目前用网址 wet=1 看效果。
// 底图本来就画了夜色和地面反光，环境光比默认亮一些，免得压得太黑。
'use strict';
(() => {
  const add = window.G.wetNight.add, lamp = (r) => ([x, y]) => ({ x, y, r });
  // 威尼斯运河夜路（第 7 章）：桥头两盏灯，加上沿岸亮着的窗
  add('p5_canal_walk', {
    image: 'bg/p5_canal_walk/base', wall: 138, road: 141, ambient: [0.58, 0.58, 0.80],
    lamps: [...[[336, 50], [433, 50]].map(lamp(100)), ...[[52, 66], [137, 74], [270, 72], [535, 40], [617, 74]].map(lamp(92))],
    rain: 0.5, pools: 0.6,
  });
  // 罗马夜街（终章最后一幕）：墙上的壁灯、左边的路灯和右边街口的灯
  add('p5_rome', {
    image: 'bg/p5_rome/base', wall: 137, road: 139, ambient: [0.56, 0.56, 0.78],
    lamps: [{ x: 182, y: 47, r: 112 }, { x: 88, y: 102, r: 64 }, { x: 314, y: 98, r: 66 }, { x: 27, y: 97, r: 60 }],
  });
  // 罗马屋顶平台（终章开头）：第 165 行往下是檐口，不映倒影
  add('p5_rome_roofs', {
    image: 'bg/p5_rome_roofs/base', wall: 135, road: 137, bottom: 165, ambient: [0.62, 0.60, 0.80],
    lamps: [...[[292, 62], [402, 64], [610, 64]].map(lamp(96)), ...[[56, 92], [150, 92], [245, 92]].map(lamp(72))],
    rain: 0.35, pools: 0.5,
  });
})();
