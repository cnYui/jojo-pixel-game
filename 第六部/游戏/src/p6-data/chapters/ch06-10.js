// 原作剧情节点据动画官方第 13–26 话核对：https://jojo-portal.com/anime/so/story/
// 对话、敌招名称和阶段判定均为本项目改编。
// 敌人配置在 src/data/enemies/，要排在本文件前面加载。
window.P6_CHAPTERS.push(
  {
    id: 6,
    title: '姐妹的复仇',
    subtitle: 'LIMP BIZKIT · 亲吻与复仇',
    lead: 'ermes',
    party: ['ermes', 'jolyne', 'ff'],
    intro: {
      music: 'ominous',
      narration: '艾梅斯故意犯事进入绿海豚街监狱，只为了亲手向害死姐姐格洛丽亚的凶手——黑帮成员「运动极限」复仇。然而，这名男子却已获得了白蛇赐予的可怕替身。',
      cast: [
        { actor: 'jolyne', x: 205, facing: 1 },
        { actor: 'ff', x: 255, facing: 1 },
        { actor: 'ermes', x: 305, facing: 1 },
        { actor: 'sports-maxx', name: '运动极限', x: 435, facing: -1 },
      ],
      lines: [
        { actor: 'ermes', text: '我终于找到你了，运动极限！姐姐格洛丽亚只因无意间撞见你行凶，就惨死在你手里——这笔账，今天必须算清！' },
        { actor: 'sports-maxx', text: '哈？那个多管闲事的女人？既然连你也要来送死，那我就顺手把你做成看不见的「尸体」好了。' },
        { actor: 'jolyne', text: '小心，艾梅斯！水洼里只有脚印、却完全看不见倒影！有什么透明的僵尸正在从排水口爬出来！' },
        { actor: 'ff', text: '他的替身「阴魂不散」能让死去的生物变成隐形僵尸！注意积水里的脚印位置，别被从背后扑倒了！' },
        { actor: 'ermes', text: '姐姐，看着吧……我的「亲吻」贴纸只要撕下来，两份碰撞的冲击力就会把这家伙彻底粉碎！' },
      ],
    },
    boss: window.P6_ENEMIES['sports-maxx'],
    mechanic: '看积水中的脚印。艾梅斯用 I 贴上标记，再按 I 让贴纸合拢。',
    outro: {
      music: 'sad',
      cast: [
        { actor: 'ff', x: 230, facing: 1 },
        { actor: 'ermes', x: 295, facing: 1 },
        { actor: 'jolyne', x: 360, facing: -1 },
      ],
      lines: [
        { actor: 'ermes', text: '……终于结束了，姐姐。积水里的影子再也不会动了。' },
        { actor: 'jolyne', text: '艾梅斯，振作一点。刚才运动极限在死前提到，白蛇曾命令他去「特别惩罚房」保管一块神秘的骨头！' },
        { actor: 'ermes', text: '一块骨头？既然跟白蛇有关，那里一定藏着承太郎记忆 DISC 的线索——走吧，我跟你们一起去！' },
      ],
    },
  },
  {
    id: 7,
    title: '惩罚房',
    subtitle: 'SURVIVOR · 陨石与龙之梦',
    lead: 'jolyne',
    party: ['jolyne', 'ff', 'anasui'],
    intro: {
      music: 'tension',
      narration: '为了追踪白蛇与那块神秘的「骨头」，徐伦故意闯入关押最凶恶重犯的「特别惩罚房」，却不知白蛇早已在此设下连环死局。',
      cast: [
        { actor: 'anasui', x: 205, facing: 1 },
        { actor: 'ff', x: 255, facing: 1 },
        { actor: 'jolyne', x: 305, facing: 1 },
        { actor: 'westwood', name: '威斯伍德', x: 435, facing: -1 },
      ],
      lines: [
        { actor: 'jolyne', text: '怎么回事……原本安安静静的惩罚房走廊，闸门一落下，所有囚犯和狱警都像是疯了一样互相厮杀！' },
        { actor: 'anasui', text: '是「生存者」在放大斗志信号……先别管杂兵，前面那个浑身肌肉的看守威斯伍德才是最危险的！' },
        { actor: 'westwood', text: '想拿那块骨头？先接住从大气层外坠落的「行星波浪」陨石再说吧！' },
        { actor: 'ff', text: '徐伦小心头顶！而且不止他一个人——后面那个叫健藏的老头，他的替身「龙之梦」正在读取房间里的「吉凶方位」！' },
        { actor: 'anasui', text: '别踩进凶位圈里！我会用「怒海潜将」把攻击的潜能打进地板，等那老头自己撞上来！' },
      ],
    },
    encounters: [
      window.P6_ENEMIES.westwood,
    ],
    boss: window.P6_ENEMIES.kenzo,
    mechanic: '徐伦先躲陨石。换 F.F. 后避开凶位，用 I 让安纳苏蓄击，等健藏进位再反击。',
    outro: {
      music: 'ominous',
      cast: [
        { actor: 'anasui', x: 235, facing: 1 },
        { actor: 'jolyne', x: 295, facing: 1 },
        { actor: 'ff', x: 365, facing: -1 },
      ],
      lines: [
        { actor: 'ff', text: '那个老头刚踏进死角，地板里潜伏的冲击波就直接把他掀翻了！' },
        { actor: 'anasui', text: '等等……那块骨头已经不在原处了。你们看墙面和铁栅栏——上面长满了诡异的绿色植物根系，正一路朝着装卸口蔓延过去！' },
        { actor: 'jolyne', text: '有某种东西正在吸收囚犯们的生命力成长……快追上去，绝不能让白蛇得逞！' },
      ],
    },
  },
  {
    id: 8,
    title: '绿婴与白蛇',
    subtitle: 'GREEN BABY · 诞生的绿婴与白蛇现身',
    lead: 'jolyne',
    party: ['jolyne', 'anasui', 'ff'],
    prelude: { kind: 'distance', marks: [302, 339, 377], memory: 3, prompt: '绿婴越近越难触及。沿三处距离标记逐步靠近，用 E 确认位置。' },
    intro: {
      music: 'ominous',
      narration: '在变成植物园般的湿地装卸区，由骨头与灵魂孕育出的「绿色婴儿」已经诞生。与此同时，幕后黑手普奇神父的替身「白蛇」终于亲自现身！',
      cast: [
        { actor: 'ff', x: 195, facing: 1 },
        { actor: 'anasui', x: 245, facing: 1 },
        { actor: 'jolyne', x: 295, facing: 1 },
        { actor: 'green-baby', name: '绿婴', x: 425, facing: -1 },
      ],
      lines: [
        { actor: 'jolyne', text: '太诡异了……我明明朝那个绿色的婴儿迈出了一步，身体却瞬间缩小了一半，离它反而越来越远！' },
        { actor: 'anasui', text: '靠近它越近，距离就被对半无限分割……而且那个伪装成青蛙的「Yo-Yo Ma」刚才偷袭了我们，正想把绿婴带走！' },
        { actor: 'ff', text: '徐伦、安纳苏，我找到线索了——白蛇的本体就在教堂附近，而且他正在冒充「天气」的声音欺骗你们！' },
        { actor: 'jolyne', text: '什么？！白蛇就在这里？！不管他藏在谁的影子里，今天我一定要把父亲的「记忆 DISC」夺回来！' },
      ],
    },
    encounters: [
      window.P6_ENEMIES['dg-yo-yo-ma'],
    ],
    boss: window.P6_ENEMIES.whitesnake,
    mechanic: '按标记靠近绿婴。白蛇的幻影有地面预警，决胜时避开牵引，再夺回记忆 DISC。',
    outro: {
      music: 'sad',
      cast: [
        { actor: 'ff', x: 250, facing: 1 },
        { actor: 'jolyne', x: 320, facing: -1 },
        { actor: 'anasui', x: 375, facing: -1 },
      ],
      lines: [
        { actor: 'ff', text: '徐伦……接着！这是你父亲的记忆 DISC……终于抢回来了……' },
        { actor: 'jolyne', text: 'F.F.！！你的身体正在蒸发……不要走！没有水的话你会消失的！' },
        { actor: 'ff', text: '安纳苏还受着伤……用我最后的水分救他吧。能作为「真正的自己」认识你们……我已经心满意足了……再见，徐伦。' },
        { actor: 'anasui', text: '可恶……普奇神父带着绿婴与它融为一体逃出监狱了！徐伦，我们必须立刻越狱去追他！' },
      ],
    },
  },
  {
    id: 9,
    title: '只记得三件事',
    subtitle: 'JAIL HOUSE LOCK · 监狱枷锁',
    lead: 'jolyne',
    party: ['jolyne', 'ermes'],
    prelude: {
      marks: [
        { x: 287, text: '左边的铁门已经锁了' },
        { x: 323, text: '绿灯照着巡逻道' },
        { x: 360, text: '管线在墙角断了一截' },
        { x: 397, text: '靠右的低门有新脚印' },
        { x: 436, text: '暗门通向隐蔽房间' }
      ],
      memory: 3,
      prompt: '沿走廊按 E 留下线索，画面只保留最近三条。危险预警始终可见。'
    },
    intro: {
      music: 'tension',
      narration: '为了阻止普奇神父，徐伦等人决意越狱！然而在通往大门的走廊上，主任看守缪缪的替身「监狱枷锁」发动了——任何人都只能记住最近发生的三件事！',
      cast: [
        { actor: 'emporio', x: 220, facing: 1 },
        { actor: 'jolyne', x: 285, facing: 1 },
        { actor: 'miu-miu', name: '缪缪', x: 435, facing: -1 },
      ],
      lines: [
        { actor: 'jolyne', text: '头好痛……我把记事缝在掌心上，可只要记住第四件事，第一件事就会从脑海里彻底抹掉——我甚至快忘了为什么自己要站在这条走廊里！' },
        { actor: 'emporio', text: '徐伦，别慌！你刚才用手机和打印机留下了文字提示！只保留最关键的三条信息，其他的交给直觉！' },
        { actor: 'miu-miu', text: '哈哈哈，真可怜啊，空条徐伦。再往前走一步，你连「自己正在逃狱」这件事都会忘得一干二净！' },
        { actor: 'jolyne', text: '……但我至少还记得一件事：前面挡路的家伙，必须打倒！把记忆和出路一起夺回来！' },
      ],
    },
    boss: window.P6_ENEMIES['miu-miu'],
    mechanic: '场景线索只留最近三条。战斗中以一直可见的危险预警判断走位。',
    outro: {
      music: 'victory',
      cast: [
        { actor: 'emporio', x: 225, facing: 1 },
        { actor: 'jolyne', x: 285, facing: 1 },
        { actor: 'ermes', x: 345, facing: -1 },
      ],
      lines: [
        { actor: 'emporio', text: '干得好！缪缪一倒下，记忆封锁就解除了！通往监狱外面的最后一道铁门已经打开！' },
        { actor: 'ermes', text: '外面的暴雨把所有脚印都冲刷干净了。趁追兵还没反应过来，我们快冲出去！' },
        { actor: 'jolyne', text: '天气预报和安纳苏已经先一步越狱到公路那边去了。穿过前面这片街区，去和他们会合！' },
      ],
    },
  },
  {
    id: 10,
    title: '故事跑上公路',
    subtitle: 'BOHEMIAN RHAPSODY · 波西米亚狂想曲',
    lead: 'weather',
    party: ['weather', 'anasui'],
    intro: {
      music: 'tension',
      narration: '在前往奥兰多与徐伦会合的公路上，世界各地的童话、画作与虚构角色突然全部走出书页变成现实——DIO 的另一名儿子「翁加洛」正躲在阴影中。',
      cast: [
        { actor: 'anasui', x: 225, facing: 1 },
        { actor: 'weather', x: 285, facing: 1 },
        { actor: 'bohemian-shadow', name: '狂想曲幻影', x: 430, facing: -1 },
      ],
      lines: [
        { actor: 'anasui', text: '见鬼……刚逃出绿海豚街监狱，路边广告牌和童话书里的东西全活过来了！我刚刚甚至看见自己的影子要拖着我去「白雪公主」的结局！' },
        { actor: 'weather', text: '「波西米亚狂想曲」会把看到喜爱角色的人拉进同样的命运里。只要我们被故事的幻影缠上，就会在结局中死去。' },
        { actor: 'bohemian-shadow', text: '纸页已经翻开，谁也逃不出既定的剧本。下一页，就轮到你们退场了。' },
        { actor: 'weather', text: '既然虚构的故事能变成现实，那我就先挡住这些幻影的去路——再想办法画出一个能把所有故事收回去的新英雄！' },
      ],
    },
    boss: window.P6_ENEMIES['bohemian-shadow'],
    mechanic: '先躲过横切和夹击，最后用 I 让天气降雨拦截，再贴身追击。',
    outro: {
      music: 'daily',
      cast: [
        { actor: 'weather', x: 270, facing: 1 },
        { actor: 'anasui', x: 355, facing: -1 },
      ],
      lines: [
        { actor: 'weather', text: '结束了……「Put Back」已经把全世界跑出来的故事全部塞回了书页。' },
        { actor: 'anasui', text: '道路终于恢复正常了。不过你感觉到没有——东方卡纳维拉尔角的天空，重力似乎有些不太对劲……' },
        { actor: 'weather', text: '普奇就在那边。而且，徐伦他们应该也正朝这个方向赶来。' },
      ],
    },
  }
);
