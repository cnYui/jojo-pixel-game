// 第 13 章敌人：普奇神父／ホワイトスネイク。数值、招式和阶段；章节在 src/data/chapters/ch11-15.js 里按 id 引用。
(window.P6_ENEMIES || (window.P6_ENEMIES = {}))['pucci-whitesnake'] = {
  id: 'pucci-whitesnake',
  name: '普奇神父／ホワイトスネイク',
  color: '#afa7c9',
  hp: 183,
  x: 408,
  moves: [
    { name: '白蛇伏击', kind: 'rush', windup: 0.73, cooldown: 1.05, damage: 13, range: 175 },
    { name: '抽取 DISC', kind: 'pull', windup: 0.93, cooldown: 1.33, damage: 11, range: 139 },
    { name: '幻象划痕', kind: 'aim', windup: 0.82, cooldown: 1.03, damage: 10, range: 75 },
  ],
  phases: [
    {
      below: 0.47,
      name: '白蛇贴身',
      moves: [
        { name: '盲区伏击', kind: 'rush', windup: 0.49, cooldown: 0.87, damage: 15, range: 180 },
        { name: '抽取 DISC', kind: 'pull', windup: 0.72, cooldown: 1.06, damage: 12, range: 146 },
        { name: '短距撕裂', kind: 'ring', windup: 0.76, cooldown: 1.18, damage: 14, range: 78 },
      ],
    },
  ],
};
