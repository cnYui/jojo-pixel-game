// p4_ch7.js 按顺序拆成 3 份，这是第 3 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).p4_ch7 || (window.JOJO_PARTS.p4_ch7 = { links: [] });
  const {
    G, T, P4, R, F, now, clearStage, anc, beatCalendar, beatSalon, RIGHT, gotN, dateIn, beatLipstick,
    beatMasked, puzzleIn, faceBack, beatTailor, beatShield, beatAct3, beatKiraPulled, beatSeesStand,
    trailIn, trailEnd, beatKiraPov, beatWalkout,
  } = P;

  // ================================================================ 第7章主流程
  G.STORY.ch7 = async function (S) {
    if (T().resetCounters) T().resetCounters();
    P4().clearOverlays();
    P.mem = null; P.puzzle = null;
    for (const id of ['salon_ch7', 'date_ch7', 'tailor_ch7', 'street_ch7']) clearStage(id);
    await S.chapterCard('ch7');
    S.party(['koichi'], { leader: 'koichi' });
    await S.run(async (S2) => {
      await beatCalendar(S2);
      await beatSalon(S2);
      await dateIn(S2);
    }, { keepLocked: true });
    // 节拍 3 自由走动：四条线索全齐，或者 70 s
    await S.run(async () => {});
    const t3 = now();
    const nextClue = () => {
      const t1 = anc('morioh_grand_hotel', 'table1', [344, 150]), t2 = anc('morioh_grand_hotel', 'table2', [398, 150]);
      if (!P.mem || !P.mem.got[0]) return [300, '由花子'];
      if (!P.mem.got[1]) return [t1[0], '露天座'];
      if (!P.mem.got[2]) return [t2[0], '露天座'];
      return [300, '由花子'];
    };
    let g3 = null, g3k = null;
    T().tick(() => {
      const [x, lb] = nextClue();
      if (g3k !== x + lb) { if (g3) g3.stop(); g3k = x + lb; g3 = T().goal(S, { x, y: 156, label: lb, delay: 25, every: 15, done: () => gotN() >= 4, text: '去' + lb + '那边看看' }); }
      return gotN() >= 4;
    });
    await S.until(() => (gotN() >= 4 || now() - t3 > 70) && !S.busy);
    if (g3) g3.stop();
    clearStage('date_ch7');
    // 节拍 4–5 → 节拍 6 解谜
    await S.run(async (S2) => {
      await beatLipstick(S2);
      await beatMasked(S2);
      await puzzleIn(S2);
    }, { keepLocked: true });
    await S.run(async () => {});
    const f4 = anc('cinderella_salon', 'face4', [412, 70]);
    T().goal(S, { x: f4[0], y: 146, label: '……刘海。', delay: 90, every: 20, done: () => !!(P.puzzle && P.puzzle.done),
      text: '辻彩指了指第 4 张脸：「……刘海。」' });
    const t6 = now();
    T().tick(() => { if (P.puzzle && !P.puzzle.done && now() - t6 > 90) { P.puzzle.last = RIGHT; return true; } return !!(P.puzzle && P.puzzle.done); });
    await S.until(() => !!(P.puzzle && P.puzzle.done) && !S.busy);
    // 节拍 6 收尾 → 7–8 裁缝店 → 第 11 战
    await S.run(async (S2) => {
      await faceBack(S2);
      await beatTailor(S2);
      S2.mark('b11a_start');
      await R().fightA(S2);
      await beatShield(S2);
      await beatAct3(S2);
      S2.mark('b11b_start');
      await R().fightB(S2);
      S2.setLeader('jotaro4', { force: true, silent: true });
      await beatKiraPulled(S2);
      S2.mark('b11c_start');
      await R().fightC(S2);
      await beatSeesStand(S2);
      await trailIn(S2);
    }, { keepLocked: true });
    // 节拍 15 修复光自由走动
    await S.run(async () => {});
    await S.until(() => !!F().trailEnd && !S.busy);
    await S.run(async (S2) => {
      await trailEnd(S2);
      S2.leave('jotaro4', { drop: true });
      await beatKiraPov(S2);
      await beatWalkout(S2);
    }, { keepLocked: true });
  };
  G.STORY.ch7.marks = ['ch7_calendar', 'ch7_salon', 'ch7_makeover', 'ch7_date', 'ch7_clues', 'ch7_lipstick', 'ch7_hug', 'ch7_masked',
    'ch7_faces', 'ch7_choose', 'ch7_face_back', 'ch7_tailor', 'ch7_blast', 'ch7_sha_card', 'b11a_start', 'b11a_cig', 'b11a_shield', 'ch7_act3',
    'b11b_start', 'b11b_freeze', 'ch7_kira_pulled', 'ch7_refuse', 'b11c_start', 'b11c_ora', 'ch7_sees_stand', 'ch7_hand', 'ch7_trail',
    'ch7_trail_end', 'ch7_new_face', 'ch7_walkout', 'ch7_tbc'];
})();
