// 第 4 章 年老的乔瑟夫：角色招式组（G.KITS）。
'use strict';
(function () {
  const G = window.G;
  const K = G.KITS;

  // 乔瑟夫（79 岁）：只在自由走动里当队长（U 念写）；走得慢
  K.joseph_old = K.joseph_old || Object.assign({}, K.joseph, { hp: 100, speed: 44, standId: 'hermit' });
})();
