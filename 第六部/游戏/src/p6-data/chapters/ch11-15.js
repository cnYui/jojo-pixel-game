// 追捕里奇艾尔到安波里欧的终战。对白和战斗招式为本项目编写。
// 敌人配置在 src/data/enemies/，要排在本文件前面加载。
window.P6_CHAPTERS.push(
  {
    id: 11,
    title: '湿地上空的追击',
    subtitle: 'SKY HIGH · 飞棍与里奇艾尔',
    lead: 'jolyne',
    party: ['jolyne', 'ermes'],
    intro: {
      music: 'tension',
      narration: '徐伦拿到了前男友罗密欧提供的直升机，与艾梅斯、安波里欧一起飞往奥兰多。然而在半空中，神秘的不明飞行生物「飞棍」袭来，迫使直升机坠入湿地！',
      cast: [
        { actor: 'ermes', x: 215, facing: 1 },
        { actor: 'jolyne', x: 280, facing: 1 },
        { actor: 'rikiel', x: 430, facing: -1, name: '里奇艾尔' },
      ],
      lines: [
        { actor: 'jolyne', text: '怎么回事……刚飞过湿地，我的眼睑突然一阵冰凉，眼前瞬间只剩下一条缝隙能看清东西！' },
        { actor: 'ermes', text: '我的手臂也发麻了……好像有什么东西正在飞快吸走我们身上的体温！' },
        { actor: 'rikiel', text: '那是「天之火」操控的飞棍。我曾经因为自卑而胃痉挛、连站都站不稳——是普奇神父告诉我，只要超越恐惧就能掌控命运！' },
        { actor: 'jolyne', text: '你也是 DIO 的儿子吗？！可惜不管你背负着什么，挡在救我父亲的路上，我就绝不会退让！' },
        { actor: 'jolyne', text: '艾梅斯，注意点燃身体维持体温，避开虫群的瞄准落点——我们要强行突破这片湿地！' },
      ],
    },
    boss: window.P6_ENEMIES.rikiel,
    outro: {
      music: 'ominous',
      cast: [
        { actor: 'ermes', x: 230, facing: 1 },
        { actor: 'jolyne', x: 295, facing: 1 },
        { actor: 'rikiel', x: 410, facing: -1, name: '里奇艾尔' },
      ],
      lines: [
        { actor: 'rikiel', text: '……败在你们的觉悟下了吗。临走前告诉你们一件事吧……你们无比信任的那个「天气预报」，其实是普奇神父的亲弟弟！' },
        { actor: 'ermes', text: '你说什么？！天气竟然是白蛇的弟弟……？！这到底是怎么回事？' },
        { actor: 'jolyne', text: '先别下结论。里奇艾尔留下的线索指向前面那家急救医院——普奇一定派了最后一批人在那里等着我们！' },
      ],
    },
    mechanic: '虫群会降低体温并压缩视野。用 I 暖身，离开瞄准落点，再趁里奇艾尔冲刺收招反击。',
  },
  {
    id: 12,
    title: '医院地下的坠机记忆',
    subtitle: 'UNDER WORLD · 地底世界与记忆重现',
    lead: 'jolyne',
    party: ['jolyne', 'ermes'],
    intro: {
      music: 'ominous',
      narration: '在奥兰多的急救医院里，凡苏斯的替身「地底世界」挖掘出了大地记忆中的一场空难——整间病房的地板突然化作了正在坠落的客机机舱！',
      cast: [
        { actor: 'ermes', x: 225, facing: 1 },
        { actor: 'jolyne', x: 285, facing: 1 },
        { actor: 'versus', x: 430, facing: -1, name: '凡苏斯' },
      ],
      lines: [
        { actor: 'jolyne', text: '医院的瓷砖地板下面……怎么突然出现了一整排客机的舷窗和座椅？！我们正在下坠？！' },
        { actor: 'versus', text: '这片土地永远记得二十多年前那场空难的每一秒。你们现在就站在「过去的记忆」里——离坠机只剩几分钟了！' },
        { actor: 'ermes', text: '可恶，机身倾斜得越来越厉害了！徐伦，快让外面的安波里欧查一查那场空难里有没有幸存者！' },
        { actor: 'emporio', text: '我正在翻查旧报纸档案！你们顺着机舱的座位编号去找——凡是当年活下来的人坐过的位置，一定不会在撞击中损毁！' },
        { actor: 'jolyne', text: '明白了！一边躲开记忆重现的碎片，一边把操控这片大地的凡苏斯揪出来！' },
      ],
    },
    prelude: {
      marks: [
        { x: 322, text: '舱门被倾斜的地板卡住' },
        { x: 484, text: '接到安波里欧查到的幸存者记录' },
        { x: 650, text: '找到了记录上那排没有变形的座位' },
      ],
      time: 25,
      prompt: '坠落前按顺序走到三处标记，靠近后按 E 检查线索，找到幸存座位。',
    },
    boss: window.P6_ENEMIES.versus,
    outro: {
      music: 'tension',
      cast: [
        { actor: 'emporio', x: 210, facing: 1 },
        { actor: 'ermes', x: 270, facing: 1 },
        { actor: 'jolyne', x: 335, facing: -1 },
      ],
      lines: [
        { actor: 'emporio', text: '太好了，机身重影消失了！刚才幸好及时找到了当年幸存者的座位！' },
        { actor: 'ermes', text: '不对……凡苏斯那家伙趁着最后一片混乱溜走了！而且他手里好像拿着一张写着「天气预报」的记忆 DISC！' },
        { actor: 'jolyne', text: '难道他把记忆还给了天气？！如果天气想起全部过去的话……快走，街区上空好像出现了奇怪的彩虹！' },
      ],
    },
    mechanic: '先在倒计时内找到舱内的生路。医院战中，先离开记忆陷阱的落点，再找空档反击。',
  },
  {
    id: 13,
    title: '恶魔的彩虹',
    subtitle: 'HEAVY WEATHER · 暴风雨与宿命兄弟',
    lead: 'weather',
    party: ['weather', 'anasui'],
    intro: {
      music: 'ominous',
      narration: '取回全部记忆的天气预报终于觉醒了最可怕的替身形态「狂风暴雨」，满街的人都在变成蜗牛。面对赶来的兄长普奇神父，积压多年的宿命迎来清算！',
      cast: [
        { actor: 'anasui', x: 220, facing: 1 },
        { actor: 'weather', x: 285, facing: 1 },
        { actor: 'pucci-whitesnake', x: 430, facing: -1, name: '普奇神父' },
      ],
      lines: [
        { actor: 'anasui', text: '街上全都是爬行的蜗牛……连阳光折射出的彩虹都在改变生物的形态！天气，你还记得我们和徐伦的约定吗？' },
        { actor: 'weather', text: '……我全都想起来了。艾里克、薇丝、还有你——普奇！当年夺走我一切的，就是你这个自以为代表正义的神父！' },
        { actor: 'pucci-whitesnake', text: '别再执迷不悟了，多米尼克。如果我不封存你的记忆，你根本无法背负那段血统带来的痛苦。' },
        { actor: 'weather', text: '少拿你的「天堂」当借口！今天就算拼上这条命，我也要把你留在这里——安纳苏，替徐伦挡住退路！' },
      ],
    },
    boss: window.P6_ENEMIES['pucci-whitesnake'],
    outro: {
      music: 'sad',
      cast: [
        { actor: 'anasui', x: 260, facing: 1 },
        { actor: 'jolyne', x: 350, facing: -1 },
      ],
      lines: [
        { actor: 'anasui', text: '……可恶！最后关头凡苏斯开着车冲进路口，打断了天气必杀的一击，让普奇趁乱刺穿了他的胸口……' },
        { actor: 'jolyne', text: '天气……对不起，我们还是来晚了一步。' },
        { actor: 'anasui', text: '他在死前亲手把自己的替身「天气预报」做成了 DISC 留给我们。徐伦，收好这张最后的王牌——普奇已经去卡纳维拉尔角了！' },
      ],
    },
    mechanic: '白蛇会把近处的人拉向自己。看到拉扯预警先拉开距离，等近身环击结束再进场。',
  },
  {
    id: 14,
    title: '新月的重力',
    subtitle: 'C-MOON · 颠倒的重力与莫比乌斯环',
    lead: 'jolyne',
    party: ['jolyne', 'anasui'],
    intro: {
      music: 'tension',
      narration: '卡纳维拉尔角的发射塔架在夜色中开始倾斜。融合了绿婴的普奇神父在距离新月时刻越来越近之际，觉醒了操控重力的全新替身「C-MOON」！',
      cast: [
        { actor: 'anasui', x: 220, facing: 1 },
        { actor: 'jolyne', x: 285, facing: 1 },
        { actor: 'pucci-cmoon', x: 430, facing: -1, name: '普奇神父' },
      ],
      lines: [
        { actor: 'anasui', text: '地面变成垂直的了！整座发射塔都在朝水平方向坠落！徐伦，抓紧我的手，别往普奇那侧掉下去！' },
        { actor: 'pucci-cmoon', text: '在以我为中心的半径三公里内，万物都在向四周排斥坠落——只要等待新月与重力抵达那个位置，「天堂」便近在咫尺！' },
        { actor: 'jolyne', text: '不妙……一被它的拳头碰到，身体就会由内而外整个翻转过来！' },
        { actor: 'jolyne', text: '既然会被「里外翻转」……那我就用石之自由的线，在胸口织出一条没有正反、没有里外的「莫比乌斯环」！来吧，普奇！' },
      ],
    },
    boss: window.P6_ENEMIES['pucci-cmoon'],
    outro: {
      music: 'tension',
      cast: [
        { actor: 'ermes', x: 185, facing: 1 },
        { actor: 'jotaro', x: 240, facing: 1 },
        { actor: 'jolyne', x: 300, facing: 1 },
        { actor: 'pucci-cmoon', x: 430, facing: -1, name: '普奇神父' },
      ],
      lines: [
        { actor: 'jotaro', text: '徐伦，退后！我和艾梅斯赶到了——「白金之星·世界」！' },
        { actor: 'jolyne', text: '爸！！你终于赶来了！' },
        { actor: 'jotaro', text: '不对……即便重力暂时恢复正常，新月的条件还是被他提前凑齐了！他正浮在半空中——时间开始加速了！' },
      ],
    },
    mechanic: '重力井会把人拉近。预警亮起时用 I 织出莫比乌斯环抵抗拉力，等反转圈消散再出手。',
  },
  {
    id: 15,
    title: '海上与一巡',
    subtitle: 'MADE IN HEAVEN · 天堂制造与新世界',
    lead: 'jolyne',
    party: ['jolyne', 'jotaro', 'ermes', 'anasui'],
    intro: {
      music: 'ominous',
      narration: '「天堂制造」终于完成！白昼与黑夜在数秒间疯狂交替，整个宇宙正奔向一巡后的终点。为了守护唯一的希望安波里欧，众人在大西洋上迎来了最后的决战！',
      cast: [
        { actor: 'emporio', x: 180, facing: 1 },
        { actor: 'jotaro', x: 235, facing: 1 },
        { actor: 'jolyne', x: 290, facing: 1 },
        { actor: 'pucci-heaven-sea', x: 435, facing: -1, name: '普奇神父' },
      ],
      lines: [
        { actor: 'jotaro', text: '白昼与黑夜正在以秒为单位狂奔……我的时间暂停在加速的世界里也会被缩短。安波里欧，绝不能被他追上！' },
        { actor: 'jolyne', text: '安波里欧，把天气预报的 DISC 收好！用我用线替你系住的浮标顺着海流漂走——我来当他的诱饵，为你争取一线生机！' },
        { actor: 'pucci-heaven-sea', text: '徒劳的挣扎！全人类都将迎来「提前知晓自身命运的觉悟」——这就是乔斯达血统最终的终点！' },
        { actor: 'jolyne', text: '那又怎样！只要意志被继承下来，希望就永远不会终结——「石之自由」！上吧！！' },
      ],
    },
    encounters: [
      window.P6_ENEMIES['pucci-heaven-sea'],
    ],
    boss: window.P6_ENEMIES['pucci-heaven'],
    outro: {
      music: 'sad',
      cast: [{ actor: 'emporio', x: 280, facing: 1 }],
      lines: [
        { actor: 'emporio', text: '「纯氧浓度 100% 的房间里，是不能随便呼吸的……走到命运的尽头吧，普奇。」' },
        { actor: 'emporio', text: '天气的替身替我们画下了句号。等我再度睁开眼时，世界已经回到暴雨前的公路旁——没有白蛇，也没有监狱了。' },
        { actor: 'emporio', text: '路边一辆车停在我面前。摇下车窗的女孩有着无比熟悉的眉眼，她笑着朝我挥手，说自己叫艾琳，旁边坐着艾梅斯和安纳基斯……' },
        { actor: 'emporio', text: '……泪水止不住地流了下来。这一次，我有充足的时间好好擦干眼泪，大声告诉她——「我叫安波里欧。」' },
      ],
    },
    mechanic: '全员协力迎战天堂制造，最终由安波里欧以天气 DISC 完成逆转。普奇加速后少留在原地，避开冲线和刀阵再反击。',
  },
);
