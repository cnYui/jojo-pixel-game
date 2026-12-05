// 第 6 章 重清与收成者：角色招式组（G.KITS）。
'use strict';
(function () {
  const G = window.G;
  const K = G.KITS;

  // 本章新上场的两个“队长”：重清（第 10 战只能爬）和一只丰收（纽扣段）。没有招式：J / U 由战斗自己接管
  K.shigechi = K.shigechi || { hp: 80, speed: 20, combo: [], guard: null, chords: {}, dodge: {}, special: null, explore: null, grunt: null };
  K.harvest = K.harvest || { hp: 10, speed: 52, combo: [], guard: null, chords: {}, dodge: {}, special: null, explore: null, grunt: null };
})();
