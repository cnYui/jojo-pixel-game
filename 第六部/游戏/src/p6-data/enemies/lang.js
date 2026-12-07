// 第 5 章敌人：拉格·朗格勒 · 跳跃杰克闪电。数值、招式和阶段；章节在 src/data/chapters/ch01-05.js 里按 id 引用。
(window.P6_ENEMIES || (window.P6_ENEMIES = {})).lang = {
  id: 'lang',
  name: '拉格·朗格勒 · 跳跃杰克闪电',
  color: '#b6a1e1',
  hp: 172,
  x: 454,
  moves: [
    { name: '失重牵引', kind: 'pull', windup: 0.89, cooldown: 1.55, damage: 14, range: 148 },
    { name: '离地零件', kind: 'wave', windup: 0.68, cooldown: 1.38, damage: 13, range: 242 },
  ],
  phases: [
    {
      below: 0.55,
      name: '真空扩张',
      moves: [
        { name: '跳跃杰克闪电 · 真空边界', kind: 'ring', windup: 0.9, cooldown: 1.6, damage: 17, range: 106 },
        { name: '管廊吸积', kind: 'pull', windup: 0.69, cooldown: 1.42, damage: 15, range: 168 },
        { name: '悬浮零件齐射', kind: 'aim', windup: 0.72, cooldown: 1.51, damage: 14, range: 56 },
      ],
    },
    {
      below: 0.27,
      name: '中庭出口',
      moves: [
        { name: '最后一批浮空杂物', kind: 'swarm', windup: 0.78, cooldown: 1.37, damage: 14, range: 170 },
        { name: '临门坍缩', kind: 'ring', windup: 0.78, cooldown: 1.52, damage: 18, range: 94 },
      ],
    },
  ],
};
