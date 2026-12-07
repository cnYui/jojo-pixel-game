// 第 8 章敌人：D&G／溜溜马。数值、招式和阶段；章节在 src/data/chapters/ch06-10.js 里按 id 引用。
(window.P6_ENEMIES || (window.P6_ENEMIES = {}))['dg-yo-yo-ma'] = {
  id: 'dg-yo-yo-ma',
  name: 'D&G／溜溜马',
  lead: 'ff',
  color: '#728c55',
  hp: 69,
  x: 390,
  moves: [
    { name: '沿墙酸痕', kind: 'mine', windup: 0.85, cooldown: 1.05, damage: 11, range: 31 },
    { name: '酸液追踪', kind: 'aim', windup: 0.92, cooldown: 1.15, damage: 13, range: 33 }
  ]
};
