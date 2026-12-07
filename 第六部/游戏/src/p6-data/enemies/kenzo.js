// 第 7 章敌人：健藏。数值、招式和阶段；章节在 src/data/chapters/ch06-10.js 里按 id 引用。
(window.P6_ENEMIES || (window.P6_ENEMIES = {})).kenzo = {
  id: 'kenzo',
  name: '健藏',
  lead: 'ff',
  color: '#967b59',
  hp: 86,
  x: 392,
  rule: 'anasui-charge',
  intro: {
    cast: [
      { actor: 'ff', x: 280, facing: 1 },
      { actor: 'anasui', x: 247, facing: 1 },
      { actor: 'kenzo', name: '健藏', x: 392, facing: -1 }
    ],
    lines: [
      { actor: 'kenzo', text: '你以为我是在躲你？我是在等你自己踩过来。' },
      { actor: 'ff', text: '他在选落脚点。安纳苏，先把冲击埋下，我把他引到那边。' }
    ]
  },
  moves: [
    { name: '龙之梦·凶位', kind: 'trap', windup: 0.99, cooldown: 1.15, damage: 13, range: 37 },
    { name: '踏位突手', kind: 'rush', windup: 0.74, cooldown: 1.2, damage: 17, range: 95 }
  ],
  phases: [
    {
      below: 0.48,
      name: '龙之梦·连换凶位',
      moves: [
        { name: '换方位', kind: 'trap', windup: 0.79, cooldown: 1.1, damage: 15, range: 45 },
        { name: '跨位扫击', kind: 'line', windup: 0.84, cooldown: 1.13, damage: 17, range: 108 }
      ]
    }
  ]
};
