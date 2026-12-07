// 第 12 章敌人：凡苏斯／アンダー・ワールド。数值、招式和阶段；章节在 src/data/chapters/ch11-15.js 里按 id 引用。
(window.P6_ENEMIES || (window.P6_ENEMIES = {})).versus = {
  id: 'versus',
  name: '凡苏斯／アンダー・ワールド',
  color: '#985fae',
  hp: 166,
  x: 407,
  moves: [
    { name: '记忆落点', kind: 'trap', windup: 0.94, cooldown: 1.08, damage: 12, range: 89 },
    { name: '舱壁前倾', kind: 'line', windup: 0.74, cooldown: 1.0, damage: 10, range: 160 },
    { name: '地层残影', kind: 'mine', windup: 0.85, cooldown: 1.31, damage: 12, range: 90 },
  ],
  phases: [
    {
      below: 0.52,
      name: '坠机重演',
      moves: [
        { name: '坠落残骸', kind: 'trap', windup: 0.69, cooldown: 0.93, damage: 14, range: 98 },
        { name: '二次震荡', kind: 'wave', windup: 0.8, cooldown: 1.09, damage: 12, range: 178 },
        { name: '翻起旧地板', kind: 'mine', windup: 0.7, cooldown: 1.12, damage: 14, range: 108 },
      ],
    },
  ],
};
