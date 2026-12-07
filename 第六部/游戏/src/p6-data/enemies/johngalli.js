// 第 2 章敌人：约翰格里·A · 曼哈顿转运站。数值、招式和阶段；章节在 src/data/chapters/ch01-05.js 里按 id 引用。
(window.P6_ENEMIES || (window.P6_ENEMIES = {})).johngalli = {
  id: 'johngalli',
  name: '约翰格里·A · 曼哈顿转运站',
  color: '#8cb4cd',
  hp: 122,
  x: 455,
  moves: [
    { name: '气流测距', kind: 'aim', windup: 0.9, cooldown: 1.44, damage: 13, range: 46 },
    { name: '玻璃旁的弹道', kind: 'line', windup: 0.73, cooldown: 1.38, damage: 12, range: 292 },
  ],
  phases: [
    {
      below: 0.54,
      name: '狙击点转移',
      moves: [
        { name: '盲角折射', kind: 'aim', windup: 0.63, cooldown: 1.39, damage: 15, range: 58 },
        { name: '玻璃间隙', kind: 'line', windup: 0.81, cooldown: 1.52, damage: 14, range: 339 },
      ],
    },
  ],
};
