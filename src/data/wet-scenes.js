// 第三部用到夜景灯光和下雨的场景。参数含义见 tools/art/wetpx/说明.md。
// on 先不写：手机上测过帧率再默认打开，目前用网址 wet=1 看效果。
'use strict';
window.G.wetNight.add('cairo_street_night', {
  image: 'bg/cairo_street_night/base', wall: 147, road: 154,
  lamps: [104, 244, 382, 554, 808].map((x) => ({ x, y: 110, r: 66 })),
});
