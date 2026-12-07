// 第 9 章敌人：缪缪。数值、招式和阶段；章节在 src/data/chapters/ch06-10.js 里按 id 引用。
(window.P6_ENEMIES || (window.P6_ENEMIES = {}))['miu-miu'] = {
  id: 'miu-miu',
  name: '缪缪',
  color: '#938e6d',
  hp: 103,
  x: 399,
  moves: [
    { name: '脚步声误导', kind: 'trap', windup: 0.87, cooldown: 1.0, damage: 11, range: 34 },
    { name: '警卫走廊直射', kind: 'line', windup: 0.82, cooldown: 1.14, damage: 16, range: 165 },
    { name: '转角锁定', kind: 'aim', windup: 0.85, cooldown: 1.14, damage: 13, range: 34 }
  ],
  phases: [
    {
      below: 0.48,
      name: '三件事之外',
      moves: [
        { name: '封闭暗门', kind: 'trap', windup: 0.76, cooldown: 1.03, damage: 14, range: 39 },
        { name: '两侧警戒', kind: 'swarm', windup: 0.89, cooldown: 1.15, damage: 16, range: 111 },
        { name: '走廊追射', kind: 'line', windup: 0.77, cooldown: 1.14, damage: 18, range: 170 }
      ]
    }
  ]
};
