// 第 3 章敌人：F・F · 湿地浮游生物。数值、招式和阶段；章节在 src/data/chapters/ch01-05.js 里按 id 引用。
(window.P6_ENEMIES || (window.P6_ENEMIES = {})).ff = {
  id: 'ff',
  name: 'F・F · 湿地浮游生物',
  color: '#77bf9c',
  hp: 138,
  x: 452,
  moves: [
    { name: '芦苇间的浮游群', kind: 'swarm', windup: 0.79, cooldown: 1.4, damage: 11, range: 165 },
    { name: '水纹冒头', kind: 'mine', windup: 0.87, cooldown: 1.55, damage: 12, range: 48 },
  ],
  phases: [
    {
      below: 0.58,
      name: '浮游群离开水面',
      moves: [
        { name: '缺水反咬', kind: 'rush', windup: 0.64, cooldown: 1.37, damage: 14, range: 222 },
        { name: '岸边浮游弹', kind: 'aim', windup: 0.78, cooldown: 1.56, damage: 14, range: 60 },
      ],
    },
  ],
};
