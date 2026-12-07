// 第 6 章敌人：运动极限。数值、招式和阶段；章节在 src/data/chapters/ch06-10.js 里按 id 引用。
(window.P6_ENEMIES || (window.P6_ENEMIES = {}))['sports-maxx'] = {
  id: 'sports-maxx',
  name: '运动极限',
  color: '#986caa',
  hp: 92,
  x: 393,
  rule: 'mark',
  moves: [
    { name: '水面足迹', kind: 'aim', windup: 0.9, cooldown: 1.05, damage: 12, range: 32 },
    { name: '隐尸贴地突进', kind: 'rush', windup: 0.73, cooldown: 1.12, damage: 14, range: 130 },
    { name: '坟道尸群', kind: 'swarm', windup: 0.95, cooldown: 1.25, damage: 14, range: 116 }
  ],
  phases: [
    {
      below: 0.48,
      name: '隐尸涌过排水渠',
      moves: [
        { name: '排口伏击', kind: 'trap', windup: 0.78, cooldown: 1.08, damage: 15, range: 36 },
        { name: '积水合围', kind: 'swarm', windup: 0.87, cooldown: 1.14, damage: 16, range: 150 },
        { name: '掠水扑击', kind: 'rush', windup: 0.62, cooldown: 1.08, damage: 17, range: 146 }
      ]
    }
  ]
};
