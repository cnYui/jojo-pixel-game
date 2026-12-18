// 第五部章节 Boss 的血量、阶段阈值、招式组合、出招间隔及专属招式组；排在 story/p5_boss.js 之后加载。
'use strict';
(function () {
  const G = window.G, B = G.P5.boss, M = G.MOVES;
  B.table = {
    b_p5_ch2_2:   [650,  [.5],     ['blink','jab','zones']],
    b_p5_ch3_2:   [650,  [.5],     ['jab','dash','grab']],
    b_p5_ch3_3:   [720,  [.5],     ['shot','zones','sweep']],
    b_p5_ch4_1:   [720,  [.5],     ['jab','rain','dash']],
    b_p5_ch4_3:   [800,  [.5],     ['blink','zones','shot']],
    b_p5_ch5_2:   [830,  [.6,.3],  ['jab','zones','rain']],
    b_p5_ch5_3:   [860,  [.5],     ['grab','sweep','shot']],
    b_p5_ch6_2:   [900,  [.6,.3],  ['zones','blink','jab']],
    b_p5_ch6_3:   [950,  [.6,.3],  ['dash','shot','sweep']],
    b_p5_ch7_2:   [1000, [.5],     ['blink','jab','dash']],
    b_p5_ch7_3:   [1040, [.75],    ['shot','zones','sweep']],
    b_p5_ch7_4:   [1150, [.7],     ['blink','dash','sweep']],
    b_p5_ch8_2:   [1080, [.6,.3],  ['blink','rain','grab']],
    b_p5_final_1: [1150, [.5],     ['rain','shot','zones']],
    b_p5_final_2: [1200, [.5],     ['blink','jab','dash']],
    b_p5_final_5: [1350, [.66,.33],['blink','grab','sweep']],
  };
  B.intervals = [2.6, 2.1, 1.7];
  B.tunedIntervals = {
    b_p5_ch2_2: [2.8, 2.3],
    b_p5_ch3_2: [2.8, 2.3],
    b_p5_ch3_3: [2.8, 2.3],
    b_p5_ch4_1: [2.8, 2.3],
    b_p5_ch4_3: [3.4, 2.8],
  };

  const targetOf = (a, c) => (a === c?.player ? c?.boss : c?.player);
  const aimPath = (e, c) => {
    const t = targetOf(e, c);
    return [[e.x, e.y], [t ? t.x : e.x + (e.facing || 1) * 180, t ? t.y : e.y]];
  };
  const drawBolt = (kind, col) => (P, x, y, s) => {
    const d = s.vx < 0 ? -1 : 1, px = G.px;
    if (kind === 'cube' || kind === 'ice') {
      px.rect(P, x - 3, y - 3, 6, 6, col, .95);
      px.rect(P, x - 1, y - 1, 2, 2, '#ffffff', .9);
    } else if (kind === 'blade' || kind === 'razor' || kind === 'shard') {
      px.line(P, x - d * 5, y - 1, x + d * 4, y + 1, '#ffffff', .95, 1);
      px.rect(P, x - 2, y - 2, 4, 4, col, .9);
    } else if (kind === 'hook' || kind === 'lash') {
      px.line(P, x - d * 9, y, x + d * 2, y, col, .9, 1);
      px.rect(P, x + d * 2, y - 2, 3, 4, '#fff4b8', .95);
    } else if (kind === 'spore' || kind === 'mud') {
      px.rect(P, x - 3, y - 2, 6, 4, col, .95);
      px.rect(P, x - 2, y - 4, 3, 2, '#e8ffd8', .8);
    } else {
      px.rect(P, x - 4, y - 2, 8, 4, col, .95);
      px.rect(P, x + d * 2, y - 1, 3, 2, '#fff5db', 1);
    }
  };
  const meleeMove = (dmg, color, o = {}) => ({
    slot: 'enemy', body: 'attack', stand: 'punch', standDx: 12,
    dur: .42, active: [.12, .22], reach: [0, o.reach || 50], depth: 12,
    dmg, push: o.push ?? 8, guard: 'normal', sfx: 'whoosh', sfxHit: o.sfxHit || 'punch',
    accent: color, tag: o.tag, warn: { tier: 'W1', dur: .34 },
  });
  const shotMove = (dmg, color, drawKind, o = {}) => ({
    slot: 'enemy', body: 'attack', stand: 'punch', standDx: 12, melee: false,
    dur: o.dur || .48, active: [.14, .22], fireAt: [.15], dmg, cd: o.cd || 3.8,
    guard: 'normal', sfx: 'whoosh', fireSfx: { name: o.sfx || 'whoosh', vol: .6 },
    warn: { tier: 'W4', dur: o.warnDur || .42, path: aimPath },
    shot: {
      kind: 'bullet', speed: o.speed || 200, dmg, range: o.range || 240,
      n: o.n || 1, spread: o.spread || 0, homing: o.homing || 0,
      reflect: true, push: 6, hitR: [5, 7, 18], colour: color,
      tag: o.tag, sfxHit: o.sfxHit || 'punch', draw: drawBolt(drawKind, color),
    },
    shotMod: (a, c) => {
      const t = targetOf(a, c);
      return t ? { ang: Math.atan2(t.y - a.y, t.x - a.x), ...(o.homing ? { homingTarget: t } : {}) } : {};
    },
  });

  // 15 个章节 Boss 统一表：[cid, cn, standCN, standEN, color, jName, jDmg, iName, iOpt, uName, uDmg, ultName, ultForm, ultDmg, uShotOpt]
  const defs = [
    ['blacksabbath','黑色安息日','黑色安息日','BLACK SABBATH','#806ca4','暗影穿刺',11,'箭矢暗袭',{dmg:13,kind:'lance',speed:220,cd:4.2,sfxHit:'stab'},'影渊矢贯',24,'黑色安息日·暗影穿刺','cross',20],
    ['zucchero','兹凯罗','柔软机器','SOFT MACHINE','#a79ab7','瘪陷直刺',11,'泄气毒针',{dmg:11,kind:'dart',speed:210,cd:3.8,sfxHit:'stab'},'软化穿刺',23,'柔软机器·甲板瘪陷','pool',20],
    ['sale','沙雷','工艺品','KRAFT WORK','#ffc87a','固定重击',12,'蓄能弹丸',{dmg:8,n:2,spread:10,kind:'bolt',speed:215,cd:3.6},'解禁齐射',10,'工艺品·动能齐射','lanes',18,{n:3,spread:16,speed:215}],
    ['formaggio','霍尔马吉欧','小脚','LITTLE FEET','#c5cb88','缩身剃爪',10,'缩小飞刃',{dmg:10,kind:'razor',speed:215,cd:3.8,tag:'p5_razor',sfxHit:'slash'},'连环剃刃',22,'小脚·剃刀缩身','counter',18,{tag:'p5_razor',sfxHit:'slash'}],
    ['illuso','伊鲁索','镜中人','MAN IN THE MIRROR','#a2dce0','镜隙斜劈',12,'碎镜飞片',{dmg:7,n:2,spread:12,kind:'shard',speed:200,cd:4.0,sfxHit:'slash'},'镜界裂斩',24,'镜中人·双面夹击','walls',21],
    ['prosciutto','普罗修特','壮烈成仁','THE GRATEFUL DEAD','#c6a6db','衰弱重抓',12,'热雾老龄弹',{dmg:11,kind:'spore',speed:185,cd:4.0},'朽蚀冲击',24,'壮烈成仁·加速衰老','age',18],
    ['pesci','贝西','海滩男孩','BEACH BOY','#e6d98f','钓竿挥扫',11,'穿心钓钩',{dmg:12,kind:'hook',speed:210,homing:2.5,cd:3.8,sfxHit:'stab'},'绞喉收线',24,'海滩男孩·钓线收网','pull',20],
    ['babyface','娃娃脸','娃娃脸','BABY FACE','#c389e7','物质咬击',12,'方块分裂弹',{dmg:6,n:3,spread:16,kind:'cube',speed:195,cd:3.8},'同化立方炮',9,'娃娃脸·立方重组','rain',20,{n:3,spread:18,speed:205}],
    ['ghiaccio','加丘','白色相簿','WHITE ALBUM','#82dafa','滑冰冲撞',13,'极寒冰锥',{dmg:8,n:2,spread:10,kind:'ice',speed:225,cd:3.6,sfxHit:'stab'},'哭泣折射冰',9,'白色相簿·凝结冰域','pool',22,{n:3,spread:16,speed:225}],
    ['clash','斯夸罗','冲突','CLASH','#70c7e6','闪现撕咬',13,'激流牙弹',{dmg:13,kind:'fang',speed:230,cd:3.6,sfxHit:'slash'},'狂鲨急袭',25,'冲突·水洼群袭','bubbles',19],
    ['tiziano','提查诺','面部特写','TALKING HEAD','#db9bc2','舌鞭抽击',12,'谎言缚弹',{dmg:11,kind:'lash',speed:205,cd:4.0},'失控绞袭',24,'面部特写·反话指令','counter',18],
    ['diavolo','迪亚波罗','绯红之王','KING CRIMSON','#f26b7d','绯红手刀',15,'断时刃波',{dmg:15,kind:'slash',speed:245,cd:3.4,sfxHit:'slash'},'因果抹除重斩',28,'绯红之王·删时反击','erase',24],
    ['risotto','里苏特','金属制品','METALLICA','#b9ccd5','磁铁剪刃',13,'凝铁飞针',{dmg:6,n:3,spread:14,kind:'blade',speed:225,cd:3.6,sfxHit:'slash'},'血铁齐刃',7,'金属制品·铁刃齐鸣','rain',21,{n:4,spread:18,speed:225}],
    ['cioccolata','乔可拉特','青春岁月','GREEN DAY','#a7dc79','手术刀连砍',13,'绿霉孢弹',{dmg:7,n:2,spread:14,kind:'spore',speed:195,cd:3.8},'腐朽霉雨',9,'青春岁月·霉菌扩散','mold',19,{n:3,spread:18,speed:205}],
    ['secco','塞可','绿洲','OASIS','#cf9c6b','液地肘击',14,'碎石吐弹',{dmg:8,n:2,spread:10,kind:'mud',speed:230,cd:3.4},'泥涌强袭',26,'绿洲·软地潜袭','chase',21],
  ];

  B.kits = {};
  for (const [cid, cn, standCN, standEN, color, jName, jDmg, iName, iOpt, uName, uDmg, ultName, ultForm, ultDmg, uShotOpt] of defs) {
    const jId = 'P5_B_' + cid + '_J';
    const iId = 'P5_B_' + cid + '_I';
    const uId = 'P5_B_' + cid + '_U';
    M[jId] = meleeMove(jDmg, color, { tag: iOpt.tag, sfxHit: iOpt.sfxHit });
    M[iId] = shotMove(iOpt.dmg, color, iOpt.kind, iOpt);
    M[uId] = uShotOpt
      ? shotMove(uDmg, color, iOpt.kind, { ...iOpt, ...uShotOpt, dmg: uDmg, dur: .52 })
      : meleeMove(uDmg, color, { reach: 58, push: 20, sfxHit: iOpt.sfxHit || 'punch_heavy', tag: uShotOpt?.tag || iOpt.tag });
    const iSkill = { name: iName, kind: 'shot', n: iOpt.n || 1, dmg: iOpt.dmg, cd: iOpt.cd || 3.8 };
    B.kits[cid] = {
      color,
      moves: [jId, iId, uId],
      iSkill,
      iSkillMove: iId,
      brawl: {
        cn, standCN, standEN,
        normal: [
          { name: jName, dmg: jDmg },
          { name: iName, dmg: iOpt.n ? iOpt.dmg * iOpt.n : iOpt.dmg },
          { name: uName, dmg: uShotOpt ? uDmg * (uShotOpt.n || 1) : uDmg },
        ],
        iSkill,
        ultimate: { name: ultName, form: ultForm, dmg: ultDmg, energyCost: 100 },
      },
    };
  }
})();
