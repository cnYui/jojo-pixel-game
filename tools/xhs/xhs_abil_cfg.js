/* 三至六部共用适配代码，差异留在配置中，防止构建时混用存档与海报。 */
(function (w) {
  'use strict';
  var part = String(w.XHS_PART || (w.__XHS_ABIL && w.__XHS_ABIL.id) || 'p3').replace(/^jojo/, '').replace(/^p/, '');
  var presets = {
    '3': ['星尘斗士像素剧场', 'stardust', '#171d37', '#fcf0d5', '#d6c6ac', '#e5a26f', '#837b82', '星尘斗士'],
    '4': ['不灭钻石像素剧场', 'diamond', '#152f31', '#fff3db', '#d0ded0', '#e0b869', '#82968b', '不灭钻石'],
    '5': ['黄金之风像素剧场', 'gold', '#291b34', '#fff0cb', '#e2c59e', '#deb052', '#987d78', '黄金之风'],
    '6': ['石之海像素剧场', 'stone', '#0b202a', '#e9f8ff', '#b8dce8', '#58b8d8', '#608392', '石之海']
  };
  if (!presets[part]) throw new Error('XHS_PART 只支持 p3、p4、p5、p6');
  var p = presets[part], prefix = 'jojo-p' + part + '-first-';
  w.__XHS_ABIL = Object.assign({
    id: 'jojo' + part, part: part, name: p[0], title: p[0], prefix: prefix,
    keyRe: '^' + prefix, ignoreRe: '^' + prefix + '(touch-tip|probe)$',
    bundleKey: prefix + 'storage-v1',
    legacyBundleKeys: part === '3' ? [prefix + 'save', 'jojo-save'] : [],
    canvas: '#screen', host: '#rot', pos: { x: 'center', y: 'bottom', dx: 0, dy: 8 },
    text: '像素风 JoJo《' + p[7] + '》同人剧情游戏，在小红书小工具里就能玩。'
  }, w.__XHS_ABIL || {});
  if (!w.__XHS_ABIL.validateValue) {
    var ignored = new RegExp(w.__XHS_ABIL.ignoreRe);
    w.__XHS_ABIL.validateValue = function (key, value) {
      if (key.indexOf(w.__XHS_ABIL.prefix) !== 0 || ignored.test(key)) return true;
      try { JSON.parse(value); return true; } catch (error) { return false; }
    };
  }
  w.__XHS_ILLUSTRATION_DATA = Object.assign({
    image: './assets/share_art/' + p[1] + '.jpg', chapters: {}, paper: p[2], ink: p[3],
    detail: p[4], accent: p[5], stroke: p[6],
    subtitle: w.XHS_VARIANT === 'full' ? '完整版' : '第一章体验'
  }, w.__XHS_ILLUSTRATION_DATA || {});
})(window);
