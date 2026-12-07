// 第 4 章敌人：米拉休 · 讨债人玛丽莲·曼森。数值、招式和阶段；章节在 src/data/chapters/ch01-05.js 里按 id 引用。
(window.P6_ENEMIES || (window.P6_ENEMIES = {})).miraschon = {
  id: 'miraschon',
  name: '米拉休 · 讨债人玛丽莲·曼森',
  color: '#e6b487',
  hp: 149,
  x: 455,
  moves: [
    { name: '低平传球', kind: 'line', windup: 0.62, cooldown: 1.28, damage: 12, range: 247 },
    { name: '球的落点', kind: 'aim', windup: 0.74, cooldown: 1.43, damage: 13, range: 58 },
  ],
  phases: [
    {
      below: 0.55,
      name: '讨债人入场',
      moves: [
        { name: '玛丽莲·曼森 · 讨债圈', kind: 'ring', windup: 0.82, cooldown: 1.53, damage: 17, range: 92 },
        { name: '逼到边线', kind: 'aim', windup: 0.59, cooldown: 1.32, damage: 14, range: 58 },
        { name: '近地追球', kind: 'wave', windup: 0.7, cooldown: 1.48, damage: 13, range: 230 },
      ],
    },
  ],
};
