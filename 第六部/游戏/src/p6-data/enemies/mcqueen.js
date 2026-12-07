// 第 3 章敌人：麦昆 · 通往地狱的公路。数值、招式和阶段；章节在 src/data/chapters/ch01-05.js 里按 id 引用。
(window.P6_ENEMIES || (window.P6_ENEMIES = {})).mcqueen = {
  id: 'mcqueen',
  name: '麦昆 · 通往地狱的公路',
  color: '#b8a48e',
  hp: 55,
  x: 405,
  moves: [
    { name: '连带牵引', kind: 'pull', windup: 0.82, cooldown: 1.45, damage: 9, range: 132 },
    { name: '牵连落点', kind: 'aim', windup: 0.74, cooldown: 1.45, damage: 8, range: 39 },
  ],
};
