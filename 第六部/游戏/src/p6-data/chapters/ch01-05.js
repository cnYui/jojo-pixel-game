// 第 1–5 章剧情与战斗配置。剧情顺序参考动画官网第 2–11 话，台词及战斗规则为本作改编。
// 敌人配置在 src/data/enemies/，要排在本文件前面加载。
window.P6_CHAPTERS.push(
  {
    id: 1,
    title: '入监',
    lead: 'jolyne',
    party: ['jolyne'],
    prelude: { marks: [350, 492, 624], prompt: '缩小后沿牢房走廊钻过三道栅栏，走到缺口旁按 E。' },
    intro: {
      cast: [
        { actor: 'jolyne', x: 280, facing: 1 },
        { actor: 'gwess', name: '奎丝', x: 427, facing: -1 },
      ],
      lines: [
        { actor: 'gwess', text: '下层铺归你。先过来，看看我给新室友准备了什么。' },
        { actor: 'jolyne', text: '这笼子的门怎么比牢房还高？……是我变小了。' },
        { actor: 'gwess', text: '笼门关上以前，你还有地方跑。' },
        { actor: 'jolyne', text: '我的手指……能抽成线？那就用这根线找你的落脚点。' },
      ],
    },
    boss: window.P6_ENEMIES.gwess,
    outro: {
      lines: [
        { actor: 'gwess', text: '好，我把你放回去。把线从我手上解开。' },
        { actor: 'jolyne', text: '这招叫石之自由。下回各睡各的铺。' },
        { actor: 'jolyne', text: '外头叫我的名字了。会是谁来见我？' },
      ],
    },
    mechanic: '用 K 闪开笼门的落点，等奎丝扑完用 I 放线反击。',
  },
  {
    id: 2,
    title: '面会室',
    lead: 'jolyne',
    party: ['jolyne', 'jotaro'],
    intro: {
      cast: [
        { actor: 'jolyne', x: 275, facing: 1 },
        { actor: 'jotaro', x: 385, facing: -1 },
      ],
      lines: [
        { actor: 'jolyne', text: '几年没见，挑在隔着玻璃的时候来找我？' },
        { actor: 'jotaro', text: '有人借那件案子把你送进这里。离窗远一点。' },
        { actor: 'jolyne', text: '玻璃后面有东西在动。它在等哪一侧的风？' },
        { actor: 'jotaro', text: '先避开那条射线。子弹会从替身所在的位置改道。' },
      ],
    },
    boss: window.P6_ENEMIES.johngalli,
    outro: {
      cast: [
        { actor: 'jolyne', x: 300, facing: 1 },
        { actor: 'jotaro', x: 376, facing: -1 },
        { actor: 'whitesnake', name: '白蛇', x: 450, facing: -1 },
      ],
      lines: [
        { actor: 'jolyne', text: '刚才那阵枪声停了……怎么又回到了门口？' },
        { actor: 'whitesnake', text: '两张都取到了。一张是他的替身，一张是他的记忆。' },
        { actor: 'jolyne', text: '承太郎！先送你出去。我留下找那两张 DISC。' },
      ],
    },
    mechanic: '瞄准标记锁定后横移出圈，折射弹道扫过时用闪避穿过。',
  },
  {
    id: 3,
    title: '贴纸与湿地',
    lead: 'ermes',
    party: ['ermes', 'jolyne'],
    intro: {
      cast: [
        { actor: 'ermes', x: 278, facing: 1 },
        { actor: 'jolyne', x: 334, facing: 1 },
        { actor: 'mcqueen', name: '麦昆', x: 405, facing: -1 },
      ],
      lines: [
        { actor: 'ermes', text: '贴纸能复制东西，撕掉时两份会撞回一起。你手上的盘，也是这么拿到的？' },
        { actor: 'mcqueen', text: '拿到了又怎样？你已经和我绑在一起了。' },
        { actor: 'ermes', text: '那就先扯断你这根线。徐伦，盯着水边，有什么在芦苇底下动。' },
        { actor: 'jolyne', text: '脚印进了水，水纹却朝岸上跑。拿下麦昆，我们就顺着水纹过去。' },
      ],
    },
    encounters: [
      window.P6_ENEMIES.mcqueen,
    ],
    boss: window.P6_ENEMIES.ff,
    outro: {
      cast: [
        { actor: 'ermes', x: 278, facing: 1 },
        { actor: 'jolyne', x: 334, facing: 1 },
        { actor: 'ff', x: 408, facing: -1 },
      ],
      lines: [
        { actor: 'ff', text: '盘就在那边。你为什么还给我水？' },
        { actor: 'jolyne', text: '我来拿我父亲的替身，没有理由让你在岸上干死。' },
        { actor: 'ermes', text: '这一张是白金之星。记忆的 DISC 还得找。' },
        { actor: 'ff', text: '那我先跟你们走。我也想看看湿地以外有什么。' },
      ],
    },
    mechanic: '先拉开与麦昆的距离，进入湿地后看水纹落点，绕过潜伏标记再贴身。',
  },
  {
    id: 4,
    title: '接球赌约',
    lead: 'jolyne',
    party: ['jolyne', 'ermes', 'ff'],
    objective: { kind: 'catch', goal: 4 },
    intro: {
      cast: [
        { actor: 'jolyne', x: 276, facing: 1 },
        { actor: 'ff', x: 344, facing: 1 },
        { actor: 'miraschon', name: '米拉休', x: 455, facing: -1 },
      ],
      lines: [
        { actor: 'ff', text: '球飞到这边来，我就知道该等在哪儿。比湿地好玩。' },
        { actor: 'miraschon', text: '你们能一直传一百次？我押一百美元，押你们会掉球。' },
        { actor: 'jolyne', text: '球还没落地，你的替身怎么先打开账本了？' },
        { actor: 'miraschon', text: '场上的事都算进账。输赢总得有人清算。' },
      ],
    },
    boss: window.P6_ENEMIES.miraschon,
    outro: {
      lines: [
        { actor: 'jolyne', text: '你盯着我的手，没看见球还在空中。' },
        { actor: 'miraschon', text: '账封了。把球拿走。' },
        { actor: 'ff', text: '下次我们只传球。你不是还有盘要送吗？' },
      ],
    },
    mechanic: '到球的落点按 E，接满四轮结束赌约，移动时留意讨债圈。',
  },
  {
    id: 5,
    title: '把 DISC 送到中庭',
    lead: 'jolyne',
    party: ['jolyne', 'weather'],
    prelude: { marks: [340, 535, 712], time: 26, prompt: '沿管廊移动，靠近三处广播设备依次按 E，确认通往中庭的信号。' },
    intro: {
      cast: [
        { actor: 'jolyne', x: 278, facing: 1 },
        { actor: 'weather', name: '威瑟·里波特', x: 331, facing: 1 },
        { actor: 'emporio', x: 228, facing: 1 },
        { actor: 'lang', name: '拉格·朗格勒', x: 454, facing: -1 },
      ],
      lines: [
        { actor: 'emporio', text: '依次确认三处广播信号，过了管廊就是中庭。财团在约好的位置等 DISC。' },
        { actor: 'weather', text: '雨打不到这边。空气正在往一个地方跑。' },
        { actor: 'lang', text: '觉得脚下轻了吧？再走一步，你们连空气也抓不住。' },
        { actor: 'weather', text: '把盘抱紧。我让云裹住我们，贴着地走。' },
      ],
    },
    boss: window.P6_ENEMIES.lang,
    outro: {
      cast: [
        { actor: 'jolyne', x: 390, facing: 1 },
        { actor: 'weather', name: '威瑟·里波特', x: 332, facing: 1 },
      ],
      lines: [
        { actor: 'weather', text: '过去。风会把你的脚印冲掉。' },
        { actor: 'jolyne', text: '白金之星的 DISC 系好了。拜托了，飞到他身边。' },
        { actor: 'jolyne', text: '盘已经交出去。我们还有承太郎的记忆要找。' },
      ],
    },
    mechanic: '牵引预警出现就拉开距离，真空圈消散后再从侧边贴近。',
  }
);
