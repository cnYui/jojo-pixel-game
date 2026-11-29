// 杜王町成就清单。战斗按完整小节的胜利结算，所有章节按自己的结束点分别记录。
'use strict';
(function () {
  const G = window.G;
  const battles = [
    ['b_pro2_chase', '雨中的追捕', '在雨中追上并抓住安杰罗。'],
    ['b02_badcompany_b', '小小军队', '打赢阁楼里的极恶中队，救下康一。'],
    ['b05_cape', '海岬的回音', '在海岬救下由花子。'],
    ['b08b_hill', '山坡的较量', '在山坡上击倒最后一只老鼠。'],
    ['b11b_sha', '三倍重量', '用回音 ACT3 压制枯萎穿心攻击。'],
    ['b14c_ward', '追到病房', '在病房打倒喷上裕也。'],
    ['b17b_alley', '别回头', '在幽灵小路摆脱背上的替身。'],
    ['b19_kq_d', '并肩到底', '赢下街头与吉良吉影的最终交战。'],
  ];
  const town = [
    ['flowerpot', '窗台上的花', '在序章上学路上按 U，修好窗台下的花盆。'],
    ['vending', '今天运气不错', '调查序章上学路的售货机，找到 10 日元。'],
    ['hair', '谁说了我的头发', '在发型记录里集齐序章的三次事件。'],
    ['tonio', '本日菜单', '在第3章完成东尼欧厨房的四轮小游戏。'],
    ['parry', '看准这一刻', '战斗中按 L，成功弹反一次攻击。'],
    ['graze', '擦身而过', '战斗中按 K，在敌人的攻击下打出一次擦身闪避。'],
  ];
  const entries = rows => rows.map(([id, name, description]) => ({ id, name, description }));
  G.P4_ACH_GROUPS = chapters => [
    { name: '剧情', entries: chapters.filter(c => c.run).map(c => ({
      id: 'chapter_' + c.key, name: c.sub, description: '完成' + c.title.replace('　', '「') + '」的剧情。',
    })) },
    { name: '战斗', entries: entries(battles) },
    { name: '探索与技巧', entries: entries(town) },
  ];
})();
