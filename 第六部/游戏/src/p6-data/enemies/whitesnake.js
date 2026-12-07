// 第 8 章敌人：白蛇。数值、招式和阶段；章节在 src/data/chapters/ch06-10.js 里按 id 引用。
(window.P6_ENEMIES || (window.P6_ENEMIES = {})).whitesnake = {
  id: 'whitesnake',
  name: '白蛇',
  lead: 'ff',
  color: '#a59ac3',
  hp: 121,
  x: 397,
  intro: {
    cast: [
      { actor: 'ff', x: 280, facing: 1 },
      { actor: 'jolyne', x: 244, facing: 1 },
      { actor: 'whitesnake', name: '白蛇', x: 397, facing: -1 }
    ],
    lines: [
      { actor: 'ff', text: '溜溜马已经散了。徐伦，有人从根丛里摸过来，那双手我认得。' },
      { actor: 'whitesnake', text: '你们分开了这么久，谁能证明回来的是原来那个人？' },
      { actor: 'jolyne', text: 'F.F.，盯住他手里的记忆 DISC。' }
    ]
  },
  moves: [
    { name: '梦泥封路', kind: 'mine', windup: 0.8, cooldown: 1.03, damage: 12, range: 38 },
    { name: '幻觉探手', kind: 'line', windup: 0.91, cooldown: 1.14, damage: 16, range: 111 }
  ],
  phases: [
    {
      below: 0.68,
      name: '假队友靠近',
      prompt: '两侧的假队友会夹击，先离开预警范围。',
      moves: [
        { name: '假队友夹击', kind: 'swarm', windup: 0.91, cooldown: 1.16, damage: 14, range: 122 },
        { name: '伪装近身', kind: 'rush', windup: 0.79, cooldown: 1.11, damage: 16, range: 103 }
      ]
    },
    {
      below: 0.34,
      name: '争夺记忆 DISC',
      prompt: '避开牵引和扣取，打出空隙夺回 DISC。',
      moves: [
        { name: '靠近记忆 DISC', kind: 'pull', windup: 0.89, cooldown: 1.12, damage: 13, range: 128 },
        { name: 'DISC 扣取', kind: 'rush', windup: 0.68, cooldown: 1.1, damage: 19, range: 126 }
      ]
    }
  ]
};
