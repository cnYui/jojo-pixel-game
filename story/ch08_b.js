// ch08.js 按顺序拆成 3 份，这是第 2 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).ch08 || (window.JOJO_PARTS.ch08 = { links: [] });
  const {
    G, M, T, I, CREW5, snd, DD, footY, place,
  } = P;

  // ================================================================ 8-07 第 16 战段 1：盖布神 · 沙地（b16a_geb）
  async function gebSand(S) {
    const pebbles = DD('pebbles');
    await M.scene(S, 'desert_ch8', st => { st.props = []; st.triggers = []; }, 48, 'jotaro');
    S.mark('b16a_geb');
    S.state('smoke', 1); S.state('sunset', 0);
    await M.objectFight(S, {
      id: 'b16a_geb', lead: 'jotaro', swap: false, coverage: false, arena: [0, 640], bench: 'hide', music: 'battle_egypt', par: 90,
      testHint: c => ({ distance: c.data.distance, pebble: c.data.pebble, ignore: c.data.ignore, stones: c.data.stones, loops: c.data.loops }),
      tick(c, dt) {
        const d = c.data, p = c.player;
        if (d.done !== false) return;
        const dx = p.x - d.lastX;
        if (dx > 0 && dx < 30) d.distance = Math.max(2000, d.distance - dx * 2);
        d.lastX = p.x;
        d.quiet = Math.abs(dx) > .05 ? 0 : d.quiet + dt;
        // 伊奇跟在身后 24 px（不打、不会被打）
        if (d.dog) { d.dog.x = G.clamp(p.x - 24, 4, 636); d.dog.y = footY('desert_ch8', p.y + 2); }
        // 地图循环：走到右边淡出淡入回到左边，距离不断，石子重新摆好
        if (p.x >= 600 && !d.looping) {
          d.looping = true;
          M.task(c, async () => {
            p.hold = true;
            await S.fadeOut(.15);
            p.x = 80; d.lastX = 80; if (d.dog) d.dog.x = 56;
            d.stones = pebbles.slice(); d.pebble = false; respawnStones(c, d);
            d.loops++;
            d.sounds = []; d.marks = [];
            S.hint('……还有 ' + Math.ceil(d.distance) + ' 米', 2);
            await S.fadeIn(.18);
            if (!p.remove) p.hold = false;
            d.looping = false;
          });
        }
        // 声圈 → 水爪（提前量 = 往移动方向 速度 × 20f × 0.5）
        const noise = (x, y, r, delay = 20 / 60) => {
          S.fx('shockwave', { x, y, squash: .25, r_max: r, dur: .5, colour: '#b8eaff' });
          if (c.t < d.ignore) return;
          const lead = dx / Math.max(dt, .001) * delay * .5;
          d.sounds.push({ x: G.clamp(x + lead, 8, 632), y, at: c.t + delay });
        };
        M.every(d, 'step', dt, .32, () => { if (Math.abs(dx) > .05) { noise(p.x, p.y, 24); } });
        if (I.hit('attack')) noise(p.x, p.y, 64);
        if (d.quiet >= 3) { d.quiet = 0; noise(p.x, p.y, 24); }
        // E：石子旁捡石子 / 手上有石子就往前扔（扔出去 48 px 声圈，之后 2 s 不理你的声音）
        if (I.okHit()) {
          I.consumeOk();
          if (d.pebble) {
            d.pebble = false;
            const x = G.clamp(p.x + p.facing * 64, 8, 632), y = footY('desert_ch8', p.y);
            S.fx('shockwave', { x, y, squash: .3, r_max: 48, dur: .5, colour: '#fff0b0' });
            S.sfx('pop');
            d.ignore = c.t + 2; d.sounds = [{ x, y, at: c.t + 20 / 60 }];
          } else if (d.stones.some(x => Math.abs(x - p.x) < 26)) {
            const sx = d.stones.find(x => Math.abs(x - p.x) < 26);
            d.stones = d.stones.filter(x => x !== sx);
            d.pebble = true;
            S.word('石子', p);
            if (d.stoneActors) { const a = d.stoneActors.find(q => q.x === sx); if (a) a.remove = true; }
          }
        }
        // 放水可叠加：手工减免统一走 G.combat.assistK，第 1 档与原系数一致
        const warn = c.assist ? 30 / 60 : 20 / 60;
        for (const n of d.sounds.filter(n => n.at <= c.t)) {
          d.marks.push({ x: n.x, y: n.y, at: c.t, warn });
          c.hazard({ shape: 'ellipse', x: n.x, y: n.y, rx: 18, ry: 10, warn, dur: .18,
            dmg: Math.round(20 * G.combat.assistK(c, 12 / 20)), once: true, guard: 'none', fxActive: 'geb_claw', sfx: 'water_jet' });
        }
        d.sounds = d.sounds.filter(n => n.at > c.t);
        d.marks = d.marks.filter(m => c.t - m.at < m.warn + .4);
        // 同伴：第一段画面里看得到四个人在左边原地不动（循环一次后就不画了）
        if (d.loops >= 1 && !d.partyGone) {
          d.partyGone = true;
          for (const cid of ['joseph', 'avdol', 'kakyoin', 'polnareff']) { const a = G.party.get(cid); if (a) { a.visible = false; a.follow = null; } }
        }
        if (d.distance <= 2000) { d.done = true; c.end(); }
      }
    }, c => {
      const p = c.player;
      p.x = 48; p.y = footY('desert_ch8', 163); p.visible = true; p.hold = false;
      Object.assign(c.data, { distance: 4000, lastX: 48, quiet: 0, ignore: 0, pebble: false, sounds: [], marks: [], loops: 0,
        stones: pebbles.slice(), done: false, stoneActors: [], partyGone: false });
      for (const cid of ['joseph', 'avdol', 'kakyoin', 'polnareff']) {
        const a = G.party.get(cid);
        if (a) { a.visible = true; a.follow = null; a.x = 34 + G.rand(0, 40); a.y = footY('desert_ch8', 166); a.facing = 1; a.play('idle'); }
      }
      c.data.dog = c.spawn({ cid: 'iggy', x: 24, y: footY('desert_ch8', 166), team: 'npc', hold: true, untargetable: true });
      respawnStones(c, c.data);
      M.ui(S, g => {
        const d = c.data;
        M.hud(g, ['恩多尔距离 ' + Math.ceil(d.distance) + ' 米',
          d.pebble ? 'E 扔出石子，水爪会去打它' : '向右走；脚步声会引来水爪，K 闪；石子旁 E 捡']);
      });
      M.pixel('geb8_marks', P => {
        const d = c.data, cx = G.cam.x || 0;
        for (const m of d.marks) {   // 湿痕：沙色深一档的椭圆 + 两三个浅蓝水泡（出爪前 20f）
          const x = Math.round(m.x - cx), y = Math.round(m.y), k = G.clamp((c.t - m.at) / m.warn, 0, 1);
          G.px.ellipse(P, x - 12, y - 3, x + 12, y + 3, '#a88a55', null, 1, .5 + k * .3);
          for (let i = 0; i < 3; i++) G.px.rect(P, x - 6 + i * 5, y - 1 - (i % 2), 2, 2, '#bff0ff', .5 + k * .4);
        }
      });
      S.hint('慢慢走、别乱出拳：恩多尔是听着声音打的。', 6);
    });
    S.insertUI(null);
  }
  // 石子重新摆（也用在上面的循环里）
  function respawnStones(c, d) {
    for (const a of d.stoneActors || []) a.remove = true;
    d.stoneActors = [];
    for (const x of d.stones) d.stoneActors.push(c.spawn({ cid: 'prop:pebble', x, y: footY('desert_ch8', 167), team: 'object', untargetable: true }));
  }

  // ================================================================ 8-08 第 16 战段 2：盖布神 · 滑翔（b16b_geb）
  async function gebGlide(S) {
    S.party(CREW5.concat('iggy'), { leader: 'jotaro' });
    await M.scene(S, 'glide_ch8', st => { st.props = []; st.triggers = []; }, 110, 'jotaro');
    S.state('glide', 1); S.state('smoke', 1); S.state('sunset', 0);
    await S.say('jotaro', '伊奇。……变。');
    const fool = S.spawn('fool', 110, 100, { id: 'fool_glide', team: 'npc', untargetable: true, hold: true });
    if (fool) fool.play('glide');
    S.sfx('stand_summon_fool');
    await S.say('iggy', '汪！');
    S.mark('b16b_geb');
    const oldHold = S.player.hold;
    try {
      await M.objectFight(S, {
        id: 'b16b_geb', lead: 'jotaro', swap: false, coverage: false, arena: [0, 640], bench: 'hide', music: 'battle_egypt', par: 60,
        // 测试器直接遍历 columns 读 x / top / hit，所以这里给整张表（以前只给第一根，测试器会当成对象遍历失败）
        testHint: c => ({ distance: Math.round(c.data.distance), height: Math.round(c.data.height), stamina: Math.round(c.data.stamina),
          columns: c.data.columns.map(z => ({ x: Math.round(z.x), top: Math.round(z.top), hit: !!z.hit, fired: !!z.fired })) }),
        tick(c, dt) {
          const d = c.data, p = c.player;
          if (d.done !== false) return;
          const down = I.isDown('down') || (I.isDown('up') && d.collapse > 0) ? 1 : 0;
          const up = I.isDown('up') && d.collapse <= 0 ? 1 : 0;
          d.height = G.clamp(d.height + (down - up) * 74 * dt, 50, 144);
          p.hold = true; p.x = 110; p.y = d.height + 18; p.z = 0; p.play('idle');
          if (d.wing) { d.wing.x = 110 - G.cam.x * 0; d.wing.y = d.height; d.wing.play('glide'); }
          // 愚者体力：飞太高伊奇撑不住，压低一点回体力；撑不住时翼下坠 30 px、1.5 s 内抬不起来
          d.stamina = G.clamp(d.stamina + (d.height < 90 ? -12 : d.height >= 110 ? 10 : 0) * dt, 0, 100);
          if (d.collapse > 0) { d.collapse -= dt; d.height = Math.min(144, d.height - 30 * dt); }
          if (d.stamina <= 0 && d.collapse <= 0) {
            d.collapse = 1.5;
            S.hint('伊奇撑不住了！', 2);
          }
          if (d.collapse > 0 && d.stamina >= 30) d.collapse = Math.max(d.collapse, .4);
          d.distance = Math.max(0, d.distance - 80 * dt); d.scroll += 80 * dt;
          // 沙粒打在翼面上（地面上一个 14 px 声圈）→ 0.67 s 后水柱从下往上冲，柱顶 = 那一刻翼的高度 − 8
          const gap = d.distance < 500 ? (c.assist ? 1.6 : 1.2) : (c.assist ? 2.5 : 2);
          M.every(d, 'wingT', dt, gap, () => {
            S.fx('shockwave', { x: p.x - 20, y: 168, squash: .2, r_max: 14, dur: .4, colour: '#e6d6a8' });
            snd('sand_storm', 'sand_wind', { vol: .4 });
            d.columns.push({ x: 290, at: c.t, top: d.height - 8, fired: false, hit: false });
          });
          for (const col of d.columns) {
            col.x -= 180 * dt;
            if (c.t - col.at > .67 && !col.fired) { col.fired = true; snd('water_jet', 'water_splash', { vol: .7 }); }
            if (col.fired && !col.hit && Math.abs(col.x - 110) < 13 && d.height > col.top - 10) {
              col.hit = true;
              M.damage(c, Math.round(16 * G.combat.assistK(c, 10 / 16)));
            }
          }
          d.columns = d.columns.filter(col => col.x > -40);
          if (d.distance <= 0) { d.done = true; c.end(); }
        }
      }, c => {
        const p = c.player;
        Object.assign(c.data, { distance: 2000, height: 90, stamina: 100, scroll: 0, columns: [], done: false, collapse: 0 });
        p.hold = true; p.y = 108;
        c.data.wing = c.spawn({ cid: 'fool', x: 110, y: 90, team: 'npc', hold: true, untargetable: true, idleAnim: 'glide' });
        if (c.data.wing) c.data.wing.z = 0;
        M.pixel('glide8', P => {
          const d = c.data, cx = G.cam.x || 0;
          // 地面速度线
          for (let i = 0; i < 12; i++) {
            const x = ((i * 31 - d.scroll % 31) + 320) % 320;
            G.px.line(P, x, 168, x + 14, 167, '#d9b474', 1);
          }
          for (const col of d.columns) {
            const x = col.x - cx;
            if (!col.fired) G.px.ellipse(P, x - 12, 160, x + 12, 167, '#a4efff', null, 1, .8);
            else G.FX.geb_column(P, x, 170, G.clk.world, G.clk.world - .12, { top: col.top });
          }
        });
        M.ui(S, g => {
          const d = c.data;
          M.hud(g, ['距离 ' + Math.ceil(d.distance) + ' 米', '愚者体力 ' + Math.max(0, Math.round(d.stamina)) + '%',
            '↑↓ 改变高度：沙粒响了就往上飞']);
        });
      });
    } finally {
      S.player.hold = oldHold;
      S.state('glide', 0);
      const f = S.actor('fool_glide'); if (f) f.remove = true;
    }
    await S.press({ key: 'special', window: 1, label: 'U——把伊奇扔出去！', failOk: true });
    S.state('glide', 0);
  }

  // ================================================================ 8-09 扔出伊奇 → 恩多尔
  async function ndoulEnd(S) {
    const ar = DD('arrive');
    await S.setStage('desert_ch8', { x: 180, y: footY('desert_ch8', ar[1]), music: null });
    S.state('smoke', 1); S.state('sunset', 0);
    const ig = S.actor('iggy');
    const jt = S.player;
    if (ig) { ig.visible = true; ig.x = jt.x - 16; ig.y = footY('desert_ch8', jt.y); ig.facing = 1; }
    await S.say('jotaro', '伊奇——去！');
    if (ig) {
      const dune = DD('dune_ndoul');
      await S.arc(ig, dune[0] - 10, footY('desert_ch8', dune[1]), 34, .6, { anim: 'dodge', spin: 0 });
      ig.x = dune[0] - 10; ig.y = footY('desert_ch8', dune[1]);
    }
    const nd = S.spawn('ndoul', DD('dune_ndoul')[0], footY('desert_ch8', DD('dune_ndoul')[1]), { id: 'ndoul_dune', team: 'npc' });
    if (nd) { nd.facing = -1; nd.play('idle'); }
    S.sfx('cane_tap', .6);
    await S.wait(.5);
    // 承太郎冲到恩多尔面前（260 px/s）
    const target = DD('dune_ndoul')[0] - 26;
    await S.walk(jt, target, footY('desert_ch8', DD('dune_ndoul')[1]), { speed: 260, anim: 'run' });
    S.sfx('punch_heavy'); S.sfx('thud'); S.fx('hit_spark', { x: target + 16, y: 132, size: 18 }); S.shake(3, .2); S.impact('invert', 2 / 24);
    if (nd) { S.pose(nd, 'down', { freeze: 0 }); }
    await S.title('saiki');
    await S.say('ndoul', '……你的脚步声……我记住了。', { name: '恩多尔' });
    await S.say('jotaro', '……DIO 的替身是什么。');
    await S.say('ndoul', '九荣神……还有八个……你们，到不了 DIO 大人身边。', { name: '恩多尔' });
    await S.say('jotaro', '老头子的替身能读出你脑子里的东西。你藏不住的。');
    await S.say('ndoul', '……那就……让它什么都读不到。', { name: '恩多尔' });
    // 承太郎回头看向来路（背对恩多尔）→ 黑屏 1.2 s + 很轻的一声水响（不画）
    if (jt) jt.facing = -1;
    S.fx('shockwave', { x: 90, y: 150, squash: .3, r_max: 30, dur: .5, colour: '#d8eaff' });
    await S.fadeOut(.3);
    S.sfx('water_jet', .25);
    await S.wait(1.2);
    const cane = T.prop(S, 'cane', DD('dune_ndoul')[0] - 18, footY('desert_ch8', DD('dune_ndoul')[1]), { id: 'ndoul_cane', rot: .5 });
    await S.fadeIn(.4);
    if (cane) { cane.rot = 1.35; }
    await S.say('jotaro', '……他自己选了结局。');
    if (ig) { await S.walk(ig, jt.x + 22, footY('desert_ch8', jt.y + 2), { speed: 70, anim: 'walk' }); S.pose(ig, 'sit', { freeze: 0 }); }
    // 淡出 → 夕阳、黑烟灭了 → 淡入：沙丘下的墓
    await S.fadeOut(.8);
    S.state('sunset', 1); S.state('smoke', 0);
    const grave = DD('grave');
    if (nd) nd.remove = true;
    if (cane) { cane.x = grave[0]; cane.y = footY('desert_ch8', grave[1]); cane.rot = 0; }
    if (jt) place(S, 'jotaro', grave[0] - 34, footY('desert_ch8', grave[1]), 1);
    if (ig) place(S, 'iggy', grave[0] - 48, footY('desert_ch8', grave[1] + 2), 1), S.pose(S.actor('iggy'), 'sit', { freeze: 0 });
    M.pixel('ndoul_mound', P => {   // 沙堆：沙色深一档 + 阴影
      const x = grave[0] - (G.cam.x || 0), y = Math.round(footY('desert_ch8', grave[1]));
      G.px.ellipse(P, x - 16, y - 5, x + 16, y + 2, '#c9a86a');
      G.px.ellipse(P, x - 12, y - 7, x + 12, y - 1, '#dcbd80');
      G.px.ellipse(P, x - 18, y + 1, x + 18, y + 4, '#8f7448', null, 1, .6);
    });
    await S.fadeIn(.6);
    await S.say(null, '承太郎把恩多尔埋在沙丘下，插上了他的拐杖。');
    S.flags.ch8GraveSeen = true;
  }

  // ================================================================ 8-10 花京院离队
  async function kakyoinLeave(S) {
    const grave = DD('grave'), y = footY('desert_ch8', grave[1]);
    // 花京院的眼睛缠上绷带（住院中），由 SPW 工作人员扶着站在墓旁
    const kak = G.party.get('kakyoin');
    if (kak) { kak.mem.bandage = true; }
    place(S, 'kakyoin', grave[0] - 140, y, 1);
    if (kak) S.pose(kak, 'hurt', { freeze: 0 });
    const nurse = S.spawn('npc_spw', grave[0] - 154, y, { id: 'spw_nurse', team: 'npc', label: 'SPW 工作人员' });
    if (nurse) nurse.facing = 1;
    place(S, 'joseph', grave[0] - 90, y, 1);
    const av = S.actor('avdol');
    if (av) { place(S, 'avdol', grave[0] - 76, y, 1); S.pose(av, 'hurt', { freeze: 0 }); }
    place(S, 'polnareff', grave[0] - 200, y, 1);
    const pol = S.actor('polnareff');
    if (pol) { S.pose(pol, 'hurt', { freeze: 0 }); S.walk(pol, grave[0] - 112, y, { speed: 60, anim: 'limp_walk' }).catch(G.cancelIgnore); }
    T.prop(S, 'spw_jeep', grave[0] - 180, y, { id: 'leave_jeep', frame: 0 });
    await S.wait(.8);
    await S.say('avdol', '……他到最后，都没有出卖 DIO。', { expr: 'grave' });
    await S.say('joseph', '是个可怕的对手。……也是个忠心的人。', { expr: 'grave' });
    await S.say('npc_spw', '花京院先生的眼睛要马上治疗。我们送他去开罗的医院。', { name: 'SPW 工作人员', actor: nurse });
    await S.say('kakyoin', '……对不起，我先走一步。', { expr: 'hurt' });
    await S.say('polnareff', '说什么傻话！你只是去睡几天觉！', { expr: 'shock' });
    await S.say('kakyoin', '我会回来的。……在 DIO 的馆门口等我。', { expr: 'hurt' });
    await S.say('jotaro', '……嗯。');
    // 花京院上车，吉普开出画面左边
    if (kak) await S.walk(kak, grave[0] - 178, y, { speed: 44, anim: 'walk' });
    if (nurse) { nurse.remove = true; }
    const jeep = S.actor('leave_jeep');
    S.sfx('car_engine', .5);
    if (kak) { kak.remove = true; }
    if (jeep) S.walk(jeep, -60, y, { speed: 150, anim: 'idle' }).catch(G.cancelIgnore);
    await S.wait(.9);
    if (jeep) jeep.remove = true;
    // 花京院离队：灰 + 小绷带
    S.leave('kakyoin', { look: 'gray' });
    await S.notice({ who: 'kakyoin', title: '', text: '花京院 暂时离开了队伍' });
    if (av) S.unpose(av);
    if (pol) S.unpose(pol);
    S.flags.ch8KakyoinLeft = true;
  }

  Object.assign(P, {
    gebSand, gebGlide, ndoulEnd, kakyoinLeave,
  });
})();
