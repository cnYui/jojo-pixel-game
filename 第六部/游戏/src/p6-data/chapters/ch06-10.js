// 原作剧情节点据动画官方第 13–26 话核对：https://jojo-portal.com/anime/so/story/
// 对话、敌招名称和阶段判定均为本项目改编。
// 敌人配置在 src/data/enemies/，要排在本文件前面加载。
window.P6_CHAPTERS.push(
  {
    id: 6,
    title: '姐妹的复仇',
    lead: 'ermes',
    party: ['ermes', 'jolyne', 'ff'],
    intro: {
      cast: [
        { actor: 'ermes', x: 280, facing: 1 },
        { actor: 'jolyne', x: 231, facing: 1 },
        { actor: 'ff', x: 252, facing: 1 },
        { actor: 'sports-maxx', name: '运动极限', x: 393, facing: -1 }
      ],
      lines: [
        { actor: 'ermes', text: '格洛丽亚追过那个人。她没能把看到的事说完。我来这里就是为了找他。' },
        { actor: 'jolyne', text: '排水口旁有脚印，水里却没有倒影。艾梅斯，看你左边！' },
        { actor: 'sports-maxx', text: '你盯着我也没用。先猜猜哪一摊水会动。' },
        { actor: 'ff', text: '脚印连成线了。跟着水花贴上你的标记，等它们自己撞回来。' }
      ]
    },
    boss: window.P6_ENEMIES['sports-maxx'],
    mechanic: '看积水中的脚印。艾梅斯用 I 贴上标记，再按 I 让贴纸合拢。',
    outro: {
      cast: [
        { actor: 'ermes', x: 280, facing: 1 },
        { actor: 'jolyne', x: 328, facing: -1 },
        { actor: 'ff', x: 244, facing: 1 }
      ],
      lines: [
        { actor: 'ermes', text: '姐姐，水面终于静了。我还有东西得替活着的人守住。' },
        { actor: 'jolyne', text: '他留下的线索指向特别惩罚房。白蛇让他碰过一块骨头。' }
      ]
    }
  },
  {
    id: 7,
    title: '惩罚房',
    lead: 'jolyne',
    party: ['jolyne', 'ff', 'anasui'],
    intro: {
      cast: [
        { actor: 'jolyne', x: 280, facing: 1 },
        { actor: 'ff', x: 248, facing: 1 },
        { actor: 'anasui', x: 226, facing: 1 },
        { actor: 'westwood', name: '威斯伍德', x: 392, facing: -1 }
      ],
      lines: [
        { actor: 'jolyne', text: '我要找一块骨头。开门前还安安静静的，闸一落下，整排人都扑了过来。' },
        { actor: 'westwood', text: '能走到我面前再说。听见头顶的声音了吗？' },
        { actor: 'ff', text: '徐伦，地上有落点！我盯着后面那个老头，他每一步都落在同一条线上。' },
        { actor: 'anasui', text: '拿不准就站到预警圈外。我把冲击留在地板里，等他露出破绽。' }
      ]
    },
    encounters: [
      window.P6_ENEMIES.westwood
    ],
    boss: window.P6_ENEMIES.kenzo,
    mechanic: '徐伦先躲陨石。换 F.F. 后避开凶位，用 I 让安纳苏蓄击，等健藏进位再反击。',
    outro: {
      cast: [
        { actor: 'jolyne', x: 280, facing: 1 },
        { actor: 'ff', x: 326, facing: -1 },
        { actor: 'anasui', x: 251, facing: 1 }
      ],
      lines: [
        { actor: 'ff', text: '他刚踏进去，整块地板都顶了回来。安纳苏，下次早一点提醒。' },
        { actor: 'anasui', text: '那块骨头已经不在原处。墙上这些根都朝装卸口长过去了。' },
        { actor: 'jolyne', text: '从这边走。有东西正在里面长大。' }
      ]
    }
  },
  {
    id: 8,
    title: '绿婴与白蛇',
    lead: 'jolyne',
    party: ['jolyne', 'anasui', 'ff'],
    prelude: { kind: 'distance', marks: [302, 339, 377], memory: 3, prompt: '绿婴越近越难触及。沿三处距离标记逐步靠近，用 E 确认位置。' },
    intro: {
      cast: [
        { actor: 'jolyne', x: 280, facing: 1 },
        { actor: 'anasui', x: 242, facing: 1 },
        { actor: 'ff', x: 209, facing: 1 },
        { actor: 'green-baby', name: '绿婴', x: 382, facing: -1 }
      ],
      lines: [
        { actor: 'jolyne', text: '我迈了一步，离树根却像是更远了。先看看我们在哪些地方变小。' },
        { actor: 'anasui', text: '那个跟着我们的溜溜马，把绿婴吞下去了。我来拦住它。' },
        { actor: 'ff', text: '我绕过去找它的本体。你们听见天气的声音也先别靠近，让我回来看一眼。' }
      ]
    },
    encounters: [
      window.P6_ENEMIES['dg-yo-yo-ma']
    ],
    boss: window.P6_ENEMIES.whitesnake,
    mechanic: '按标记靠近绿婴。白蛇的幻影有地面预警，决胜时避开牵引，再夺回记忆 DISC。',
    outro: {
      cast: [
        { actor: 'ff', x: 270, facing: 1 },
        { actor: 'jolyne', x: 319, facing: -1 },
        { actor: 'anasui', x: 345, facing: -1 }
      ],
      lines: [
        { actor: 'ff', text: '徐伦，接住你父亲的记忆。安纳苏还能救，用我剩下这点水分。' },
        { actor: 'jolyne', text: '我拿稳了。你听得见我吗？F.F.？' },
        { actor: 'anasui', text: '普奇带着绿婴离开了。我们得出去追他。' }
      ]
    }
  },
  {
    id: 9,
    title: '只记得三件事',
    lead: 'jolyne',
    party: ['jolyne', 'emporio', 'ermes'],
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
      cast: [
        { actor: 'jolyne', x: 280, facing: 1 },
        { actor: 'emporio', x: 315, facing: -1 },
        { actor: 'miu-miu', name: '缪缪', x: 399, facing: -1 }
      ],
      lines: [
        { actor: 'jolyne', text: '我把线缝在掌心。第三件事之后，我连刚从哪扇门出来都忘了。' },
        { actor: 'emporio', text: '徐伦，记住门牌、灯和脚步声。发现新的线索，就把最早那条换掉。' },
        { actor: 'miu-miu', text: '再往前走。你连我为什么站在这里都快忘了。' }
      ]
    },
    boss: window.P6_ENEMIES['miu-miu'],
    mechanic: '场景线索只留最近三条。战斗中以一直可见的危险预警判断走位。',
    outro: {
      cast: [
        { actor: 'jolyne', x: 280, facing: 1 },
        { actor: 'emporio', x: 314, facing: -1 },
        { actor: 'ermes', x: 245, facing: 1 }
      ],
      lines: [
        { actor: 'emporio', text: '最后一道门开了。我把方向留在手边，出去再谈其他的。' },
        { actor: 'ermes', text: '雨把院里的脚印都抹掉了。我们走。' },
        { actor: 'jolyne', text: '天气和安纳苏走另一边。到了公路再找他们。' }
      ]
    }
  },
  {
    id: 10,
    title: '故事跑上公路',
    lead: 'weather',
    party: ['weather', 'anasui'],
    intro: {
      cast: [
        { actor: 'weather', x: 280, facing: 1 },
        { actor: 'anasui', x: 245, facing: 1 },
        { actor: 'bohemian-shadow', name: '狂想曲幻影', x: 401, facing: -1 }
      ],
      lines: [
        { actor: 'anasui', text: '从监狱出来就被故事里的东西追着跑。我刚看见一个转身跑进自己的影子里。' },
        { actor: 'weather', text: '它们在把我们往各自的结局里推。先穿过封路的那一群，我会把雨引下来。' },
        { actor: 'bohemian-shadow', text: '路还没走完。下一页轮到你们。' }
      ]
    },
    boss: window.P6_ENEMIES['bohemian-shadow'],
    mechanic: '先躲过横切和夹击，最后用 I 让天气降雨拦截，再贴身追击。',
    outro: {
      cast: [
        { actor: 'weather', x: 280, facing: 1 },
        { actor: 'anasui', x: 324, facing: -1 }
      ],
      lines: [
        { actor: 'weather', text: '另画一个能把它们送回书页的人。路口的雨先别停，等最后一道影子过去。' },
        { actor: 'anasui', text: '走了，路能通。可天上动的那一点还在往这边来。' }
      ]
    }
  }
);
