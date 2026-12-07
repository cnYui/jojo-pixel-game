// 第 11 章敌人：里奇艾尔／スカイ・ハイ。数值、招式和阶段；章节在 src/data/chapters/ch11-15.js 里按 id 引用。
(window.P6_ENEMIES || (window.P6_ENEMIES = {})).rikiel = {
  id: 'rikiel',
  name: '里奇艾尔／スカイ・ハイ',
  color: '#b2744c',
  hp: 148,
  x: 410,
  rule: 'temperature',
  moves: [
    { name: '追温虫群', kind: 'swarm', windup: 0.71, cooldown: 1.05, damage: 9, range: 165 },
    { name: '眼睑袭击', kind: 'aim', windup: 0.83, cooldown: 1.0, damage: 11, range: 76 },
    { name: '踏草冲刺', kind: 'rush', windup: 0.68, cooldown: 1.22, damage: 12, range: 160 },
  ],
  phases: [
    {
      below: 0.48,
      name: '低空追温',
      moves: [
        { name: '贴地虫群', kind: 'swarm', windup: 0.56, cooldown: 0.86, damage: 10, range: 190 },
        { name: '湿地夹击', kind: 'trap', windup: 0.78, cooldown: 1.16, damage: 12, range: 74 },
        { name: '踏草冲刺', kind: 'rush', windup: 0.52, cooldown: 1.02, damage: 13, range: 173 },
      ],
    },
  ],
};
