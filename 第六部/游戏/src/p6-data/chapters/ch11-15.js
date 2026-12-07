// 追捕里奇艾尔到安波里欧的终战。对白和战斗招式为本项目编写。
// 敌人配置在 src/data/enemies/，要排在本文件前面加载。
window.P6_CHAPTERS.push(
  {
    id: 11,
    title: '湿地上空的追击',
    lead: 'jolyne',
    party: ['jolyne', 'ermes', 'emporio'],
    intro: {
      cast: [
        { actor: 'jolyne', x: 280, facing: 1 },
        { actor: 'ermes', x: 225, facing: 1 },
        { actor: 'rikiel', x: 410, facing: -1, name: '里奇艾尔' },
      ],
      lines: [
        { actor: 'jolyne', text: '罗密欧给了我直升机钥匙。才飞出一段，眼前就只能看见一条缝。' },
        { actor: 'ermes', text: '直升机一落地，我的眼皮就沉得抬不起来。' },
        { actor: 'jolyne', text: '听草丛里的声响。有什么东西正绕到我们背后。' },
        { actor: 'rikiel', text: '它们能辨出你们身上的热。普奇神父教我在发抖的时候也能站直，我会在这里拦住你们。' },
        { actor: 'jolyne', text: '艾梅斯，跟着我的脚步。先从开阔的地方过去。' },
      ],
    },
    boss: window.P6_ENEMIES.rikiel,
    outro: {
      lines: [
        { actor: 'rikiel', text: '你们信任的天气……他是神父的弟弟。' },
        { actor: 'ermes', text: '我想当面问问他。普奇留下的线索往急救医院去了。' },
      ],
    },
    mechanic: '虫群会降低体温并压缩视野。用 I 暖身，离开瞄准落点，再趁里奇艾尔冲刺收招反击。',
  },
  {
    id: 12,
    title: '医院地下的坠机记忆',
    lead: 'jolyne',
    party: ['jolyne', 'ermes'],
    intro: {
      cast: [
        { actor: 'jolyne', x: 280, facing: 1 },
        { actor: 'ermes', x: 235, facing: 1 },
        { actor: 'versus', x: 407, facing: -1, name: '凡苏斯' },
      ],
      lines: [
        { actor: 'jolyne', text: '医院的地板下面，怎么会有一排飞机的舷窗？' },
        { actor: 'versus', text: '泥土记得这里发生过什么。你们现在就站在那场事故里。' },
        { actor: 'ermes', text: '地板又在晃了。徐伦，问安波里欧能不能找到当年活下来的人。' },
        { actor: 'emporio', text: '我在外面找记录。你们留意座椅和坠落的位置，能移动就继续移动。' },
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
      lines: [
        { actor: 'emporio', text: '报告上写着有人从那场坠机里活了下来。回想刚才的座位，再往前一步！' },
        { actor: 'ermes', text: '晃动停了！凡苏斯刚才趁乱溜走，手里还攥着一张 DISC。' },
        { actor: 'jolyne', text: '去找天气。他很可能拿走了天气的记忆。' },
      ],
    },
    mechanic: '先在倒计时内找到舱内的生路。医院战中，先离开记忆陷阱的落点，再找空档反击。',
  },
  {
    id: 13,
    title: '恶魔的彩虹',
    lead: 'weather',
    party: ['weather', 'anasui'],
    intro: {
      cast: [
        { actor: 'weather', x: 280, facing: 1 },
        { actor: 'anasui', x: 229, facing: 1 },
        { actor: 'pucci-whitesnake', x: 408, facing: -1, name: '普奇神父' },
      ],
      lines: [
        { actor: 'anasui', text: '街上到处都是蜗牛。天气，你还认得我吗？' },
        { actor: 'weather', text: '认得。凡苏斯把记忆还给了我，这道虹也跟着回来了。它一时停不住。' },
        { actor: 'pucci-whitesnake', text: '这么多年过去，你还是回到了我面前。' },
        { actor: 'weather', text: '这次我要你活着听完。安纳苏，留一条路给徐伦。' },
      ],
    },
    boss: window.P6_ENEMIES['pucci-whitesnake'],
    outro: {
      cast: [
        { actor: 'anasui', x: 276, facing: 1 },
        { actor: 'jolyne', x: 348, facing: -1 },
      ],
      lines: [
        { actor: 'anasui', text: '凡苏斯的车冲进来时，普奇抓住了那个空当。天气没能走出来。' },
        { actor: 'jolyne', text: '这张是天气的替身 DISC。我们带上它，追去开普卡纳维拉尔。' },
      ],
    },
    mechanic: '白蛇会把近处的人拉向自己。看到拉扯预警先拉开距离，等近身环击结束再进场。',
  },
  {
    id: 14,
    title: '新月的重力',
    lead: 'jolyne',
    party: ['jolyne', 'anasui', 'emporio'],
    intro: {
      cast: [
        { actor: 'jolyne', x: 280, facing: 1 },
        { actor: 'anasui', x: 230, facing: 1 },
        { actor: 'pucci-cmoon', x: 412, facing: -1, name: '普奇神父' },
      ],
      lines: [
        { actor: 'anasui', text: '塔架在倒，碎片却往侧面飞。徐伦，别朝普奇那边跳！' },
        { actor: 'pucci-cmoon', text: '等引力到了该在的位置，我就不必再等新月。' },
        { actor: 'jolyne', text: '碰过它的东西全从里面翻了过来。那我就把线织成没有里外的一圈。' },
      ],
    },
    boss: window.P6_ENEMIES['pucci-cmoon'],
    outro: {
      cast: [
        { actor: 'jolyne', x: 279, facing: 1 },
        { actor: 'jotaro', x: 233, facing: 1 },
        { actor: 'ermes', x: 195, facing: 1 },
        { actor: 'pucci-cmoon', x: 413, facing: -1 },
      ],
      lines: [
        { actor: 'jotaro', text: '徐伦，过来。艾梅斯跟我到了，你先站稳。' },
        { actor: 'jolyne', text: '爸，小心。东西落回地面了，但普奇已经不在原来的位置。' },
      ],
    },
    mechanic: '重力井会把人拉近。预警亮起时用 I 织出莫比乌斯环抵抗拉力，等反转圈消散再出手。',
  },
  {
    id: 15,
    title: '海上与一巡',
    lead: 'jolyne',
    party: ['jolyne', 'jotaro', 'ermes', 'anasui', 'emporio'],
    intro: {
      cast: [
        { actor: 'jolyne', x: 280, facing: 1 },
        { actor: 'emporio', x: 190, facing: 1 },
        { actor: 'jotaro', x: 235, facing: 1 },
        { actor: 'pucci-heaven-sea', x: 422, facing: -1, name: '普奇神父' },
      ],
      lines: [
        { actor: 'jotaro', text: '天亮得太快。他已经越过了我能停住的那一瞬。我们得给安波里欧争取时间。' },
        { actor: 'jolyne', text: '安波里欧，收好天气的 DISC。沿着水流走，我会让他先看见我。' },
      ],
    },
    encounters: [
      window.P6_ENEMIES['pucci-heaven-sea'],
    ],
    boss: window.P6_ENEMIES['pucci-heaven'],
    outro: {
      cast: [{ actor: 'emporio', x: 281, facing: 1 }],
      lines: [
        { actor: 'emporio', text: '天气让我知道该怎么在这间房里反击。等我能站起来时，脚下的一切又安静了。' },
        { actor: 'emporio', text: '雨里有人招呼我上车。她有一张熟悉的脸，说自己叫艾琳。' },
        { actor: 'emporio', text: '这回我有时间好好告诉她，我叫安波里欧。' },
      ],
    },
    mechanic: '先在海上掩护撤离，再由安波里欧迎战。普奇加速后少留在原地，避开冲线和刀阵再反击。',
  },
);
