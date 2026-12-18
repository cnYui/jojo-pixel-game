// 第 1–5 章剧情与战斗配置。剧情顺序参考动画官网第 2–11 话，台词及战斗规则为本作改编。
// 敌人配置在 src/data/enemies/，要排在本文件前面加载。
window.P6_CHAPTERS.push(
  {
    id: 1,
    title: '入监',
    subtitle: 'STONE OCEAN · 绿海豚街监狱',
    lead: 'jolyne',
    party: ['jolyne'],
    prelude: { marks: [350, 492, 624], prompt: '缩小后沿牢房走廊钻过三道栅栏，走到缺口旁按 E。' },
    intro: {
      music: 'tension',
      narration: '2011年，佛罗里达州「绿海豚街监狱」。被冤枉判刑十五年的空条徐伦，在捡起父亲托付的箭形吊坠碎片后，被关进了与室友奎丝同住的牢房。',
      cast: [
        { actor: 'jolyne', x: 240, facing: 1 },
        { actor: 'gwess', name: '奎丝', x: 440, facing: -1 },
      ],
      lines: [
        { actor: 'gwess', text: '欢迎来到绿海豚街监狱，新人。下层铺归你——不过在此之前，先来看看我给新室友准备的玩具。' },
        { actor: 'jolyne', text: '等等……为什么铁笼的栅栏突然变得比天花板还高？！不对，不是笼子变大了……是我整个人在缩小！' },
        { actor: 'gwess', text: '好乖好乖，变成老鼠那么大之后，只要听话叫几声「啾啾」，我就考虑放你出来哦。' },
        { actor: 'jolyne', text: '少开玩笑了！把你的脏手拿开！我怎么可能为了这种鬼把戏低头——' },
        { actor: 'jolyne', text: '嗯？我的指尖……居然能抽成一根蓝色的线？而且这根线连着拳头，闻起来还有一股肥皂的味道……' },
        { actor: 'gwess', text: '哼，嘴硬的新人我见多了。在笼门彻底合拢前，我看你能往哪里躲！' },
        { actor: 'jolyne', text: '既然我的身体能解成线，那就顺着这根线把你的手脚一起绑住——觉悟吧！' },
      ],
    },
    boss: window.P6_ENEMIES.gwess,
    outro: {
      music: 'daily',
      cast: [
        { actor: 'jolyne', x: 250, facing: 1 },
        { actor: 'gwess', name: '奎丝', x: 410, facing: -1 },
      ],
      lines: [
        { actor: 'gwess', text: '住、住手！别再用线勒紧了！我解除替身就是了，快把线从我身上解开！' },
        { actor: 'jolyne', text: '这能力就叫「石之自由」。想在这座石头海里活下去，以后下铺归我，井水不犯河水。' },
        { actor: 'jolyne', text: '……外头狱警在叫我的名字？说是有访客在面会室等我。会是谁特地跑来这种地方见我？' },
      ],
    },
    mechanic: '用 K 闪开笼门的落点，等奎丝扑完用 I 放线反击。',
  },
  {
    id: 2,
    title: '面会室',
    subtitle: 'VISITOR ROOM · 父亲的警告与白蛇',
    lead: 'jolyne',
    party: ['jolyne', 'jotaro'],
    intro: {
      music: 'ominous',
      narration: '面会室的防弹玻璃后面，站着多年未曾露面的父亲——空条承太郎。他冒着巨大风险赶来，只为了带女儿逃离早已布下的陷阱。',
      cast: [
        { actor: 'jolyne', x: 245, facing: 1 },
        { actor: 'jotaro', x: 410, facing: -1 },
        { actor: 'johngalli', name: '约翰格里·A', x: 520, facing: -1 },
      ],
      lines: [
        { actor: 'jolyne', text: '几年没见，每次连个电话都没有，现在倒挑在隔着玻璃的时候来找我？' },
        { actor: 'jotaro', text: '听着，徐伦。那场车祸从头到尾都是圈套。有人借着那起案子把你关进这所监狱，目的就是引我现身。' },
        { actor: 'jolyne', text: '……引你现身？等等，你先别动！玻璃后面好像有什么反光……是狙击枪？！' },
        { actor: 'jotaro', text: '糟了，离窗户远一点！墙上在融化——刚刚那不是普通的梦，敌人的替身已经在屋里了！' },
        { actor: 'johngalli', text: '盲人的眼睛看不见光，却能精准听见每一缕风的流向。空条承太郎，你的死期到了。' },
        { actor: 'jotaro', text: '白金之星！徐伦，快避开那条射线！子弹会借助半空中的微型替身发生折射！' },
      ],
    },
    boss: window.P6_ENEMIES.johngalli,
    outro: {
      music: 'sad',
      cast: [
        { actor: 'jolyne', x: 265, facing: 1 },
        { actor: 'jotaro', x: 360, facing: -1 },
        { actor: 'whitesnake', name: '白蛇', x: 465, facing: -1 },
      ],
      lines: [
        { actor: 'jolyne', text: '刚才的枪声终于停了……不对，屋子里的酸液退去了，可面前为什么站着一个陌生的白色替身？！' },
        { actor: 'jotaro', text: '可恶……刚才为了护住徐伦，动作慢了一瞬！它手里的光盘——' },
        { actor: 'whitesnake', text: '两张都取到了。一张是「白金之星」的替身 DISC，另一张，是你全部的记忆 DISC。' },
        { actor: 'jolyne', text: '父亲！！别闭上眼睛……快把盘还回来！' },
        { actor: 'jolyne', text: 'SPW 财团的潜水艇先送你离开。无论如何，我一定会留在这座监狱里，把你的两张 DISC 全部夺回来！' },
      ],
    },
    mechanic: '瞄准标记锁定后横移出圈，折射弹道扫过时用闪避穿过。',
  },
  {
    id: 3,
    title: '贴纸与湿地',
    subtitle: 'WETLANDS · 麦昆与 F·F 的觉醒',
    lead: 'ermes',
    party: ['ermes', 'jolyne'],
    intro: {
      music: 'tension',
      narration: '顺着白蛇藏匿 DISC 的线索，徐伦与在狱中结识的艾梅斯潜入监狱外围的农场湿地，却半路撞上了神情诡异的囚犯麦昆。',
      cast: [
        { actor: 'ermes', x: 225, facing: 1 },
        { actor: 'jolyne', x: 285, facing: 1 },
        { actor: 'mcqueen', name: '麦昆', x: 430, facing: -1 },
      ],
      lines: [
        { actor: 'ermes', text: '喂，麦昆！我的「亲吻」贴纸只要贴上就能把东西一分为二，撕下来时两份还会猛撞回一起。你口袋里的 DISC 是白蛇塞给你的吧？' },
        { actor: 'mcqueen', text: '……活着好累啊。既然怎么解释都没人信，那干脆连你们一起拉下水陪葬好了。' },
        { actor: 'jolyne', text: '别过去艾梅斯！他的替身「通往天堂之路」会把自残受到的伤害一模一样转嫁到对手身上！' },
        { actor: 'ermes', text: '哼，那就趁他还没找死之前先把他放倒！而且徐伦，你看那边芦苇荡的水面……' },
        { actor: 'jolyne', text: '有人走过却没留下倒影，反而是无数浮游生物聚成的人形——还有守着 DISC 的「斗魂骇客」在盯着我们！' },
      ],
    },
    encounters: [
      window.P6_ENEMIES.mcqueen,
    ],
    boss: window.P6_ENEMIES.ff,
    outro: {
      music: 'daily',
      cast: [
        { actor: 'ermes', x: 245, facing: 1 },
        { actor: 'jolyne', x: 310, facing: 1 },
        { actor: 'ff', x: 420, facing: -1 },
      ],
      lines: [
        { actor: 'ff', text: '别碰水……我的知性全靠水分维持……为什么，你们打赢了却还要把水壶递给我？' },
        { actor: 'jolyne', text: '我是来替我父亲拿回「白金之星」的 DISC 的，可没有兴趣看着你活活干死在岸边。' },
        { actor: 'ermes', text: '这一张确实是「白金之星」的替身 DISC！不过承太郎先生的「记忆 DISC」还不在这里。' },
        { actor: 'ff', text: '你们给了我真正的选择权……从今天起，我叫 F·F。让我跟你们一起去寻找剩下的记忆吧！' },
      ],
    },
    mechanic: '先拉开与麦昆的距离，进入湿地后看水纹落点，绕过潜伏标记再贴身。',
  },
  {
    id: 4,
    title: '接球赌约',
    subtitle: 'MARILYN MANSON · 玛丽莲·曼森的清算',
    lead: 'jolyne',
    party: ['jolyne', 'ermes', 'ff'],
    objective: { kind: 'catch', goal: 4 },
    intro: {
      music: 'daily',
      narration: '为了帮 F·F 适应人类社会的生活，徐伦和艾梅斯在监狱操场陪她玩传接球游戏。可女囚米拉休却带着诡异的微笑凑了过来。',
      cast: [
        { actor: 'jolyne', x: 230, facing: 1 },
        { actor: 'ff', x: 300, facing: 1 },
        { actor: 'miraschon', name: '米拉休', x: 445, facing: -1 },
      ],
      lines: [
        { actor: 'ff', text: '接球真好玩！只要盯着球飞过来的弧线，就能算准落点——比待在湿地里有趣多了！' },
        { actor: 'miraschon', text: '哟，玩得这么起劲啊。敢不敢跟我打个赌？赌你们接不到一百球，赌注一百美元，怎么样？' },
        { actor: 'ermes', text: '才一百美元？接球而已，怎么看都是我们稳赚不赔吧！徐伦，接好！' },
        { actor: 'jolyne', text: '不对劲！艾梅斯刚才掉了一次球，她身后那个长得像收银机的替身就立刻翻开了账本——' },
        { actor: 'miraschon', text: '「讨债人玛丽莲·曼森」从不接受赖账。一旦违约或掉球，你们身上的内脏、牙齿、甚至性命都会被强行抵押！' },
        { actor: 'jolyne', text: '那就一球都不许落地！盯紧传球落点，把这笔混账赌约彻底打碎！' },
      ],
    },
    boss: window.P6_ENEMIES.miraschon,
    outro: {
      music: 'victory',
      cast: [
        { actor: 'jolyne', x: 250, facing: 1 },
        { actor: 'ff', x: 315, facing: 1 },
        { actor: 'miraschon', name: '米拉休', x: 435, facing: -1 },
      ],
      lines: [
        { actor: 'jolyne', text: '你的眼睛只盯着我的手，却没看见棒球一直用线悬在半空中——整整一千球，算清楚了吗！' },
        { actor: 'miraschon', text: '咕……账本碎掉了……别再打了，求你们把球拿走……' },
        { actor: 'ff', text: '哈哈，太棒了！不过刚才接到幽灵少年安波里欧的暗号，SPW 财团的信鸽已经在等 DISC 了！' },
      ],
    },
    mechanic: '到球的落点按 E，接满四轮结束赌约，移动时留意讨债圈。',
  },
  {
    id: 5,
    title: '把 DISC 送到中庭',
    subtitle: 'SAVAGE GARDEN · 向中庭突围',
    lead: 'jolyne',
    party: ['jolyne', 'weather'],
    prelude: { marks: [340, 535, 712], time: 26, prompt: '沿管廊移动，靠近三处广播设备依次按 E，确认通往中庭的信号。' },
    intro: {
      music: 'tension',
      narration: '在幽灵少年安波里欧的引导下，徐伦与失忆的神秘青年「天气预报」结伴穿过管廊，准备在中庭把「白金之星」DISC 交给财团的传信鸽。',
      cast: [
        { actor: 'emporio', x: 190, facing: 1 },
        { actor: 'jolyne', x: 255, facing: 1 },
        { actor: 'weather', name: '威瑟·里波特', x: 320, facing: 1 },
        { actor: 'lang', name: '拉格·朗格勒', x: 455, facing: -1 },
      ],
      lines: [
        { actor: 'emporio', text: '徐伦，前面就是通往中庭的广播管廊了。SPW 财团的信鸽「野蛮花园」已经在约定地点等着接应。' },
        { actor: 'weather', text: '……等等。管廊里的气流不对劲，空气正在朝同一个方向逃走。' },
        { actor: 'jolyne', text: '哎？！我的身体突然轻飘飘的浮起来了！连手里的 DISC 都差点脱手！' },
        { actor: 'lang', text: '只要被我碰过一次，方圆十米内都会变成无重力空间！你们很快就会因为真空而窒息——谁也别想离开这栋楼！' },
        { actor: 'weather', text: '把 DISC 抱紧，徐伦。我用云层在皮肤表面压出宇航服般的压力层——跟我一起贴地冲过去！' },
      ],
    },
    boss: window.P6_ENEMIES.lang,
    outro: {
      music: 'sad',
      cast: [
        { actor: 'weather', name: '威瑟·里波特', x: 280, facing: 1 },
        { actor: 'jolyne', x: 370, facing: 1 },
      ],
      lines: [
        { actor: 'weather', text: '中庭到了。趁警卫还没围上来，快把盘绑到信鸽脚上。' },
        { actor: 'jolyne', text: '白金之星的 DISC 系好了……拜托你了，「野蛮花园」，一定要穿过暴风雨飞到我父亲身边！' },
        { actor: 'jolyne', text: '（看着信鸽振翅冲上云霄……接下来，只剩下夺回承太郎失去的记忆 DISC 了。不管白蛇躲在哪里，我都会追到底！）' },
      ],
    },
    mechanic: '牵引预警出现就拉开距离，真空圈消散后再从侧边贴近。',
  }
);
