// 第 4 章 年老的乔瑟夫：角色招式组（G.KITS）。
'use strict';
(function () {
  const G = window.G;
  const K = G.KITS;

  // 乔瑟夫（79 岁）：走速 58，带隐者之紫波纹荆棘（I）与波纹疾走（U）。
  K.joseph_old = Object.assign({}, K.joseph, K.joseph_old || {}, {
    hp: 100, speed: 58, standId: 'hermit', technique: { name: '波纹荆棘', move: 'HP_VINE' },
  });
})();
