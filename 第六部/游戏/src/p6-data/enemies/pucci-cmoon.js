// 第 14 章敌人：普奇神父／C-MOON。数值、招式和阶段；章节在 src/data/chapters/ch11-15.js 里按 id 引用。
(window.P6_ENEMIES || (window.P6_ENEMIES = {}))['pucci-cmoon'] = {
  id: 'pucci-cmoon',
  name: '普奇神父／C-MOON',
  color: '#83ba87',
  hp: 203,
  x: 412,
  rule: 'gravity',
  moves: [
    { name: '偏移重力场', kind: 'pull', windup: 0.89, cooldown: 1.17, damage: 12, range: 182 },
    { name: '反转冲击', kind: 'ring', windup: 0.86, cooldown: 1.25, damage: 15, range: 86 },
    { name: '塔架位移', kind: 'wave', windup: 0.91, cooldown: 1.26, damage: 13, range: 183 },
  ],
  phases: [
    {
      below: 0.58,
      name: '逆向重力',
      moves: [
        { name: '重力井', kind: 'pull', windup: 0.72, cooldown: 1.05, damage: 13, range: 193 },
        { name: '反转拳', kind: 'rush', windup: 0.58, cooldown: 0.99, damage: 16, range: 152 },
        { name: '逆面圈层', kind: 'ring', windup: 0.78, cooldown: 1.17, damage: 16, range: 100 },
      ],
    },
  ],
};
