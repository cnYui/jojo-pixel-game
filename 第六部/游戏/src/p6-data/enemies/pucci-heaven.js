// 第 15 章敌人：普奇神父／メイド・イン・ヘブン。数值、招式和阶段；章节在 src/data/chapters/ch11-15.js 里按 id 引用。
(window.P6_ENEMIES || (window.P6_ENEMIES = {}))['pucci-heaven'] = {
  id: 'pucci-heaven',
  name: '普奇神父／メイド・イン・ヘブン',
  lead: 'emporio',
  party: ['emporio'],
  background: 9,
  playerForm: 'weather-disc',
  color: '#ddad57',
  hp: 178,
  x: 428,
  intro: {
    cast: [
      { actor: 'emporio', x: 280, facing: 1 },
      { actor: 'pucci-heaven', x: 428, facing: -1, name: '普奇神父' },
    ],
    lines: [
      { actor: 'emporio', text: '徐伦把我送出海。天旋地转之后，我又站在监狱里，大家都不见了。' },
      { actor: 'pucci-heaven', text: '我守着这条路。你只要回来，就还是会遇到我。' },
      { actor: 'emporio', text: '这里是我的幽灵房间。普奇，你刚才那一下把天气的 DISC 推了进去。现在我能让这间房里的空气听我指挥。' },
    ],
  },
  moves: [
    { name: '一巡轨迹', kind: 'line', windup: 0.68, cooldown: 1.07, damage: 12, range: 175 },
    { name: '刀雨落点', kind: 'aim', windup: 0.87, cooldown: 1.16, damage: 13, range: 84 },
    { name: '加速切入', kind: 'rush', windup: 0.75, cooldown: 1.12, damage: 12, range: 180 },
  ],
  phases: [
    {
      below: 0.64,
      name: '时间加速',
      moves: [
        { name: '疾走残影', kind: 'rush', windup: 0.45, cooldown: 0.78, damage: 13, range: 197 },
        { name: '加速刀雨', kind: 'aim', windup: 0.64, cooldown: 0.92, damage: 14, range: 96 },
        { name: '一巡轨迹', kind: 'line', windup: 0.6, cooldown: 0.88, damage: 12, range: 181 },
      ],
    },
    {
      below: 0.28,
      name: '屋敷幽霊的反击',
      moves: [
        { name: '一巡冲线', kind: 'rush', windup: 0.47, cooldown: 0.77, damage: 15, range: 198 },
        { name: '最后的刀阵', kind: 'trap', windup: 0.63, cooldown: 0.93, damage: 15, range: 100 },
        { name: '加速回摆', kind: 'ring', windup: 0.67, cooldown: 1.06, damage: 14, range: 92 },
      ],
    },
  ],
};
