// 第 7 章敌人：威斯伍德。数值、招式和阶段；章节在 src/data/chapters/ch06-10.js 里按 id 引用。
(window.P6_ENEMIES || (window.P6_ENEMIES = {})).westwood = {
  id: 'westwood',
  name: '威斯伍德',
  lead: 'jolyne',
  color: '#938077',
  hp: 76,
  x: 392,
  moves: [
    { name: '看守冲撞', kind: 'rush', windup: 0.75, cooldown: 1.05, damage: 15, range: 110 },
    { name: '行星波动·陨石落点', kind: 'aim', windup: 0.9, cooldown: 1.08, damage: 17, range: 32 }
  ],
  phases: [
    {
      below: 0.46,
      name: '低空碎石',
      moves: [
        { name: '连坠陨石', kind: 'aim', windup: 0.73, cooldown: 1.01, damage: 19, range: 44 },
        { name: '落点后追撞', kind: 'rush', windup: 0.67, cooldown: 1.13, damage: 15, range: 126 }
      ]
    }
  ]
};
