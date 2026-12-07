// 第 15 章敌人：普奇神父／海上撤离。数值、招式和阶段；章节在 src/data/chapters/ch11-15.js 里按 id 引用。
(window.P6_ENEMIES || (window.P6_ENEMIES = {}))['pucci-heaven-sea'] = {
  id: 'pucci-heaven-sea',
  name: '普奇神父／海上撤离',
  lead: 'jolyne',
  party: ['jolyne', 'jotaro', 'ermes', 'anasui'],
  color: '#d6a34f',
  hp: 142,
  x: 422,
  moves: [
    { name: '加速突进', kind: 'rush', windup: 0.65, cooldown: 1.07, damage: 11, range: 184 },
    { name: '刀雨落点', kind: 'aim', windup: 0.87, cooldown: 1.16, damage: 13, range: 84 },
    { name: '潮面残影', kind: 'wave', windup: 0.75, cooldown: 1.12, damage: 12, range: 183 },
  ],
  phases: [
    {
      below: 0.52,
      name: '撤离窗口',
      moves: [
        { name: '短距提速', kind: 'rush', windup: 0.53, cooldown: 0.95, damage: 12, range: 174 },
        { name: '海面横扫', kind: 'wave', windup: 0.67, cooldown: 1.01, damage: 13, range: 175 },
        { name: '密集刀雨', kind: 'aim', windup: 0.74, cooldown: 1.06, damage: 13, range: 91 },
      ],
    },
  ],
};
