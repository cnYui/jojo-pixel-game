// 第 10 章敌人：自由人狂想曲·幻影。数值、招式和阶段；章节在 src/data/chapters/ch06-10.js 里按 id 引用。
(window.P6_ENEMIES || (window.P6_ENEMIES = {}))['bohemian-shadow'] = {
  id: 'bohemian-shadow',
  name: '自由人狂想曲·幻影',
  color: '#ac796a',
  hp: 128,
  x: 401,
  rule: 'rain-intercept',
  moves: [
    { name: '第一页·跃上公路', kind: 'rush', windup: 0.83, cooldown: 1.03, damage: 13, range: 132 },
    { name: '道路横切', kind: 'line', windup: 0.88, cooldown: 1.13, damage: 14, range: 159 }
  ],
  phases: [
    {
      below: 0.68,
      name: '第二段·幻影追车',
      prompt: '追兵会两面夹击，离开夹击预警再跟上。',
      moves: [
        { name: '第二页·纸影夹击', kind: 'swarm', windup: 0.92, cooldown: 1.05, damage: 15, range: 154 },
        { name: '雨路回扫', kind: 'wave', windup: 0.82, cooldown: 1.13, damage: 16, range: 164 }
      ]
    },
    {
      below: 0.34,
      name: '第三段·暴雨拦截',
      prompt: '用 I 让天气降雨，等幻影冲进雨幕再拦截。',
      moves: [
        { name: '撞向雨幕', kind: 'rush', windup: 0.69, cooldown: 1.17, damage: 18, range: 138 },
        { name: '雨中余影', kind: 'aim', windup: 0.9, cooldown: 1.06, damage: 16, range: 35 }
      ]
    }
  ]
};
