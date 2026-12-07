// 第 1 章敌人：奎丝 · 咕咕玩偶。数值、招式和阶段；章节在 src/data/chapters/ch01-05.js 里按 id 引用。
(window.P6_ENEMIES || (window.P6_ENEMIES = {})).gwess = {
  id: 'gwess',
  name: '奎丝 · 咕咕玩偶',
  color: '#c9aa77',
  hp: 96,
  x: 427,
  moves: [
    { name: '笼边一扫', kind: 'line', windup: 0.66, cooldown: 1.3, damage: 10, range: 164 },
    { name: '贴地追捕', kind: 'rush', windup: 0.77, cooldown: 1.47, damage: 12, range: 224 },
  ],
  phases: [
    {
      below: 0.52,
      name: '笼门开始落下',
      moves: [
        { name: '咕咕玩偶 · 缩身牢笼', kind: 'trap', windup: 0.82, cooldown: 1.6, damage: 14, range: 62 },
        { name: '笼边反扑', kind: 'rush', windup: 0.61, cooldown: 1.45, damage: 12, range: 214 },
      ],
    },
  ],
};
