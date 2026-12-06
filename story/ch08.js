// ch08.js 按顺序拆成 3 份，这是第 3 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).ch08 || (window.JOJO_PARTS.ch08 = { links: [] });
  const {
    G, J, M, T, F, X, I, CREW5, pick, sayBy, snd, amb, calmStands, follow, AS, footY, place, sit,
    comicCell, heliArrive, gumToss, coastExplore, nineGods, desertAmbush, gebSand, gebGlide,
    ndoulEnd, kakyoinLeave,
  } = P;

  // ================================================================ 8-11 阿斯旺（自由走动）
  function setupAswan(S) {
    const st = G.STAGES.aswan_ch8;
    st.props = []; st.triggers = [];
    const seat = AS('tea_seats'), fy = footY('aswan_ch8', AS('fountain')[1]);
    const fake = T.npc('fake_jotaro', 'fake_jotaro', AS('fountain')[0], fy, { facing: -1, label: '承太郎？', name: '承太郎？', z: 6,
      talk: async (S, a) => {
        const p = S.player;
        const n = T.count('c8fake');
        if (p && p.cid === 'iggy') {
          S.sfx('dog_bark'); S.sfx('dog_bark');
          await S.say('iggy', '汪！汪！');
          await S.say('fake_jotaro', n > 1 ? '……呀、呀嘞呀嘞～' : '……这、这只狗怎么回事。呀嘞呀嘞。', { name: '承太郎？', actor: a });
          return;
        }
        F().ch8FakeSeen = true;
        await S.say('polnareff', pick('c8fakep', ['承太郎？你站在那上面干什么？']));
        await S.say('fake_jotaro', n > 1 ? '……呀、呀嘞呀嘞～' : '……我、我在看风景。呀嘞呀嘞～', { name: '承太郎？', actor: a });
      } });
    st.npcs = [
      T.npc('npc_merchant', 'orange_vendor', AS('orange_vendor')[0], footY('aswan_ch8', AS('orange_vendor')[1]), { facing: -1, label: '橘子摊老板', name: '橘子摊老板', talk: async (S, a) => {
        const p = S.player;
        if (p && p.cid === 'iggy') { S.sfx('dog_bark'); await S.say('iggy', '汪。'); await S.say('npc_merchant', '哪来的小狗？别偷我的橘子！', { name: '橘子摊老板', actor: a }); return; }
        await S.say('npc_merchant', '橘子！又甜又便宜！', { name: '橘子摊老板', actor: a });
        S.sfx('coin', .5);
        await S.say('polnareff', '来两个！……一个给伊奇？它吃橘子吗？');
      } }),
      T.npc('npc_townsfolk', 'teahouse_owner', AS('teahouse_owner')[0], footY('aswan_ch8', AS('teahouse_owner')[1]), { facing: -1, label: '茶馆老板', name: '茶馆老板',
        talk: (S, a) => armWrestle(S, a) }),
      T.npc('npc_townsfolk', 'carriage_driver', AS('carriage')[0] + 20, footY('aswan_ch8', AS('carriage')[1]), { facing: -1, label: '马车夫', name: '马车夫', talk: async (S, a) => {
        const p = S.player;
        if (p && p.cid === 'iggy') await S.say('npc_townsfolk', '狗不能上车！……好吧，你别咬我。', { name: '马车夫', actor: a });
        else await S.say('npc_townsfolk', '去车站吗？……这匹马脾气不好，坐稳了。', { name: '马车夫', actor: a });
      } }),
      T.npc('boingo', 'boingo', AS('boingo')[0], footY('aswan_ch8', AS('boingo')[1]), { facing: -1, label: '看漫画的男孩', name: '看漫画的男孩', talk: async (S, a) => {
        const p = S.player;
        if (p && p.cid === 'iggy') { S.sfx('dog_bark'); await S.say('boingo', '狗、狗……走开……', { name: '看漫画的男孩', actor: a }); return; }
        await S.say('boingo', pick('c8boingo', ['……预、预言是绝对的。', '别、别看我的漫画！', '哥哥会……会让它应验的……']), { name: '看漫画的男孩', actor: a });
      } }),
      fake,
    ];
    const H = (id, k, label, tags, use, look, o = {}) => {
      const v = AS(k);
      return J.hot(id, v[0], footY('aswan_ch8', v[1]), label, tags, use, look, Object.assign({ r: 22, ry: 90 }, o));
    };
    st.hotspots = [
      H('orange_heap', 'orange', '橘子', ['scent'], async (S, h, p) => sayBy(S, p, { _: '堆成小山的橘子，个个金黄。' }),
        async S => { F().ch8OrangeSniff = true; S.sfx('dog_bark', .4); await S.say(null, '（伊奇嗅了嗅橘子堆，打了个喷嚏。）'); await S.say(null, '……有一颗的味道，像火药。'); }),
      M.exit('tea_table', AS('tea_table')[0] - 10, '茶桌（歇脚）', 'ch8Tea'),
      H('cloth', 'cloth', '布店', [], async (S, h, p) => {
        if (p && p.cid === 'iggy') { await S.say(null, '（伊奇钻到挂布底下，又钻了出来。）'); return; }
        await sayBy(S, p, { polnareff: '这块红布……做成头巾一定很衬我。', _: '挂布被风吹得鼓起来。' });
      }),
      H('carriage', 'carriage', '马车', ['cut'], async (S, h, p) => S.say(p.cid, '一辆两轮的马车，马在甩尾巴。'),
        async S => { F().ch8Reins = true; await S.say('polnareff', '缰绳有点旧……一剑就能割断。'); }),
      H('crate', 'crate', '巷口木箱', ['scent', 'hole'], async (S, h, p) => S.say(p.cid, '巷口堆着几只木箱。'),
        async (S, h) => { await S.say(null, '（伊奇钻进木箱后面，叼出一张纸）'); await X.give(S, 'ch8_comic_page', { x: h.x, y: h.y }); }),
      H('fountain', 'fountain', '喷泉', [], async (S, h, p) => { S.sfx('bat_flap', .6); await S.say(p.cid, '鸽子从喷泉边飞起来。'); }),
      H('fake_scent', 'fountain', '奇怪的气味', ['scent', 'cut'], null, async (S, h, p) => {
        F().ch8FakeSeen = true;
        if (p && p.cid === 'iggy') { snd('dog_bark', 'dog_bark', {}); S.sfx('dog_bark'); S.sfx('dog_bark'); await S.say(null, '（气味线从伊奇连到“承太郎”身上；伊奇狂叫三声。）'); await S.say(null, '……这个人的味道，不对。'); }
        else await S.say('polnareff', '……承太郎的帽子，什么时候变成这个形状了？');
      }),
    ];
    st.onLook = async (S, p) => S.say(p.cid, T.by(p, { iggy: '（伊奇抬头嗅了嗅风。到处都是香料的味道。）', polnareff: '……热闹得很。', _: '……香料、干果、马粪。阿斯旺的午后。' }));
  }
  async function armWrestle(S, a) {
    const p = S.player;
    if (p && p.cid === 'iggy') {
      S.sfx('dog_bark'); await S.say('iggy', '汪。');
      await S.say('npc_townsfolk', '你是想喝茶吗？狗可不能喝茶。', { name: '茶馆老板', actor: a });
      return;
    }
    if (F().ch8ArmWin) {
      await S.say('npc_townsfolk', pick('c8armw', ['你的手腕……是练剑的吧？', '茶管够！']), { name: '茶馆老板', actor: a });
      return;
    }
    await S.say('npc_townsfolk', '外国人，敢不敢跟我掰手腕？赢了我，这块招牌送你！', { name: '茶馆老板', actor: a });
    const sel = await S.choice(['来！', '下次吧'], '茶馆老板');
    if (sel === 1) { await S.say('npc_townsfolk', '哈哈，怕了吧？', { name: '茶馆老板', actor: a }); return; }
    await S.say('polnareff', '银色战车的主人，会输给你？');
    const ok = await S.clash({ label: '连按 J！掰倒他！', time: 4, push: .07, rate: .2, start: .5 });
    if (ok) {
      snd('wall_slam', 'thud', { vol: .5 });
      await S.say('npc_townsfolk', '……哎哟！好、好家伙！', { name: '茶馆老板', actor: a });
      await X.give(S, 'ch8_teahouse_sign', { x: a ? a.x : AS('teahouse_owner')[0], y: footY('aswan_ch8', AS('teahouse_owner')[1]) });
      await S.say('npc_townsfolk', '招牌拿去！再请你喝一杯！', { name: '茶馆老板', actor: a });
      await S.say('polnareff', 'Magnifique！');
      F().ch8ArmWin = true;
    } else {
      await S.say('npc_townsfolk', '哈哈哈哈！再练练吧，小伙子！', { name: '茶馆老板', actor: a });
      await S.say('polnareff', '刚、刚才是我的头发挡住了视线！再来！');
    }
  }
  async function aswanExplore(S) {
    calmStands();
    S.party(['jotaro', 'joseph', 'avdol', 'polnareff', 'iggy'], { leader: 'polnareff' });
    const kak = G.party.get('kakyoin');
    if (kak) { kak.mem.bandage = true; }
    S.leadable('jotaro', false, { look: 'gray', msg: '承太郎去买东西了。' });
    for (const cid of ['joseph', 'avdol']) S.leadable(cid, false, { msg: '这次由伊奇和波鲁纳雷夫行动。' });
    setupAswan(S);
    const ar = AS('arrive');
    await S.setStage('aswan_ch8', { x: ar[0], y: footY('aswan_ch8', ar[1]), music: 'daily' });
    amb(S, 'bazaar_loop', 'crowd_loop', .16);
    S.setLeader('polnareff', { force: true, silent: true });
    for (const [cid, dx] of [['polnareff', 40], ['iggy', 18], ['joseph', 0], ['avdol', -20]]) place(S, cid, ar[0] + dx, footY('aswan_ch8', ar[1]), 1);
    S.location('aswan');
    await S.until(() => !G.uifx.cards.some(k => k.kind === 'loc'));
    await S.say('joseph', '阿斯旺。坐火车去卢克索之前，在这里补点东西。');
    await S.say('polnareff', '承太郎说他去买东西了……那家伙，一句话就走。');
    await S.say('joseph', '我的腰……阿布德尔也伤着。这一段，就交给你和伊奇了。');
    follow();
    T.memberTalk({
      joseph: async s => s.say('joseph', pick('c8aswj', ['腰……年纪大了，坐车坐得腰疼。', '茶馆的薄荷茶，我请客！'])),
      avdol: async s => s.say('avdol', pick('c8aswa', ['阿斯旺的市场，我小时候来过。', '……承太郎去哪儿买东西了？'])),
      polnareff: async s => s.say('polnareff', pick('c8aswp', ['伊奇，你别乱跑！', '你闻什么呢？'])),
      iggy: s => { s.sfx('dog_bark'); return s.say('iggy', '……汪。'); },
    });
    S.free(true);
    S.hint('阿斯旺：E 搭话、调查；累了就去茶馆的茶桌歇脚。', 10);
    T.goal(S, { x: AS('tea_table')[0], y: footY('aswan_ch8', AS('tea_table')[1]) - 44, label: '茶桌', delay: 60, every: 25,
      done: () => !!F().ch8Tea, text: '乔瑟夫想喝杯茶。' });
    await S.until(() => F().ch8Tea && !S.busy);
    S.free(false);
    S.flags.ch8Aswan = true;
  }

  // ================================================================ 8-12 / 8-13 托特漫画与三个预言
  const PHASE_TEXT = { 1: '乔瑟夫喝下了下毒的茶！', 2: '一辆马车撞飞了波鲁纳雷夫！', 3: '橘子在承太郎的脸上爆炸！' };
  async function comicPanel(S, phase) {
    const base = (phase - 1) * 2;
    const v = T.show(S, { bg: 'black', letterbox: 18, draw(g, t) {
      // 三个格子（68×56，间隔 4）＋标题＋预言大字 ＋ 小字 ＋ 右下的漫画本
      const ys = 46;
      for (let i = 0; i < 3; i++) {
        const x = 44 + i * 72;
        g.fillStyle = '#fff4ce'; g.fillRect(x, ys, 68, 56);
        g.strokeStyle = '#20152b'; g.lineWidth = 2; g.strokeRect(x + 1, ys + 1, 66, 54);
        comicCell(g, i < 2 ? base + i : 12, x, ys);
      }
      const F = G.f12;
      if (!F) return;
      ['危险靠近', '预言兑现', '命运拐弯'].forEach((s, i) => F.draw(g, s, 78 + i * 72, 108, '#e8dcc0', { align: 'center', outline: '#100c18' }));
      F.draw(g, PHASE_TEXT[phase], 160, 128, '#ffe9a8', { align: 'center', outline: '#100c18' });
      F.draw(g, '托特神：三个画格，三十秒改变结局。', 160, 142, '#bdb0c8', { align: 'center', outline: '#100c18' });
      const A = G.propAtlas('manga');
      if (A && A.ready && A.ready()) { A.draw(g, 'idle', 0, 272, 150, { scale: 2 }); A.draw(g, 'idle', 1, 292, 158, { scale: 2 }); }
    } });
    try { await S.wait(2.5); } finally { v.close(); S.letterbox(false); }
    await S.say('boingo', PHASE_TEXT[phase], { name: '波因哥' });
  }
  async function prophecyFight(S, phase) {
    const seat = AS('tea_seats').map(v => [v[0], footY('aswan_ch8', v[1])]);
    const tea = AS('tea'), table = AS('tea_table');
    const targetX = phase === 1 ? table[0] : phase === 2 ? AS('carriage')[0] : null;
    S.mark('b17_prophecy' + phase);
    await M.objectFight(S, {
      id: 'b17_prophecy' + phase, lead: phase === 1 ? 'iggy' : 'polnareff', swap: true,
      allies: ['iggy', 'polnareff'], bench: { mode: 'stay', at: { joseph: seat[0], avdol: seat[1] } },
      arena: [0, 960], music: 'comedy', par: 25, timer: { until: 30, label: '预言' },
      // targetX / cartX / orangeX / dropX 都给出去：测试器按锚点走位，不再依赖写死的 x
      testHint: c => ({ phase, targetX: c.data.targetX, cartX: c.data.cart ? Math.round(c.data.cart.x) : c.data.targetX,
        orangeX: Math.round(AS('orange')[0]), dropX: Math.round(AS('tea_table')[0] + 60),
        orange: c.data.orange, left: Math.max(0, 30 - c.t), solved: c.data.solved }),
      tick(c, dt) {
        const d = c.data, p = c.player;
        if (d.solved) { if (!d.ended) { d.ended = true; c.end(); } return; }
        // 预言 2：第 10 秒起马车慢慢往左挪（10 px/s，冲着波鲁纳雷夫的方向）
        if (phase === 2 && c.t > 10 && d.cart && !d.cut) d.cart.x = Math.max(200, d.cart.x - 10 * dt);
        if (phase === 2 && d.horse && !d.cut) d.horse.x = (d.cart ? d.cart.x : AS('carriage')[0]) + 40;
        if (I.okHit()) {
          I.consumeOk();
          const near = (x, pad = 34) => Math.abs(p.x - x) < pad;
          if (phase === 1) {
            if (p.cid === 'iggy' && near(tea[0] - 5)) {
              // 伊奇跳上桌撞翻茶杯：乔瑟夫、阿布德尔起身追
              S.sfx('splash');
              S.word('搅局成功！', p);
              d.solved = true;
              if (d.cup) { d.cup.rot = Math.PI; d.cup.y = footY('aswan_ch8', tea[1]); }
              M.pixel('c8_bubble', P => { const x = tea[0] - (G.cam.x || 0), y = footY('aswan_ch8', tea[1]); for (let i = 0; i < 3; i++) G.px.disc(P, x - 3 + i * 4, y - 2 - i, 2, '#f2f2e2', .7); });
              M.task(c, async () => { await S.say('joseph', '伊奇！你这只臭狗！……嗯？桌布怎么在冒泡？'); });
            } else if (p.cid === 'iggy' && near(tea[0] + 6)) {
              S.sfx('pop', .6);
              S.word('搅局成功！', p);
              d.solved = true;
              if (d.cake) d.cake.remove = true;
              M.task(c, async () => {
                await S.say('joseph', '伊奇！那是我的蛋糕！');
                await S.say('avdol', '乔斯达先生……茶杯，没人碰过。');
              });
            } else if (near(tea[0] - 5) || near(tea[0] + 6)) {
              M.task(c, async () => { await S.say('polnareff', '这杯是乔斯达先生的……我替他尝一口？'); S.hint('让伊奇去搅局吧（Q 换人）。', 3); });
            }
          } else if (phase === 2) {
            if (p.cid === 'polnareff' && near(d.cart ? d.cart.x : targetX, 40)) {
              S.sfx('slash');
              S.word('割断缰绳！', p);
              d.cut = true; d.solved = true;
              if (d.horse) { d.horse.frozen = 2; M.task(c, () => S.walk(d.horse, -60, footY('aswan_ch8', AS('carriage')[1]), { speed: 150, anim: 'idle' })); }
              if (d.cart) { d.cart.frozen = 1; }
              const fake = d.fake;
              M.task(c, async () => {
                if (fake) await S.arc(fake, 820, footY('aswan_ch8', 160), 26, .55, { anim: 'hurt', spin: 0 });
                S.sfx('thud'); S.fx('stars', { x: 820, y: 130, size: 14 });
                await S.say('fake_jotaro', '呜哇——！为、为什么是我？！', { name: '承太郎？', actor: fake });
              });
            } else if (near(d.cart ? d.cart.x : targetX, 40)) {
              M.task(c, async () => { S.sfx('dog_bark'); await S.say(null, '（伊奇冲马叫了一声，马更躁了。）'); S.hint('让波鲁纳雷夫用剑割断缰绳（Q 换人）。', 3); });
            }
          } else if (phase === 3) {
            if (!d.orange && near(AS('orange')[0], 36)) {
              d.orange = true; S.word('拿起橘子', p); S.sfx('pop', .5);
              if (d.orangeProp) { d.orangeProp.x = p.x + p.facing * 7; d.orangeProp.y = footY('aswan_ch8', p.y) - (p.cid === 'iggy' ? 8 : 24); }
            } else if (d.orange && near(table[0] + 60, 36)) {
              d.solved = true;
              S.sfx('explosion');
              S.fx('explosion', { x: table[0] + 60, y: footY('aswan_ch8', 148), size: 22 });
              S.shake(3, .3);
              M.task(c, async () => { await S.say('fake_jotaro', '……谢、谢谢？', { name: '承太郎？' }); await S.wait(.3); await S.say(null, '（橘子在“承太郎”的脸上炸开了。）'); });
            }
          }
        }
        // 橘子跟着操作的人
        if (phase === 3 && d.orange && d.orangeProp) { d.orangeProp.x = p.x + p.facing * 7; d.orangeProp.y = footY('aswan_ch8', p.y) - (p.cid === 'iggy' ? 8 : 24); }
        if (c.t >= 30 && !d.solved) {
          const msg = phase === 1 ? '毒茶喷了一脸……从这一格漫画重来。' : phase === 2 ? '马车撞飞了你……从这一格漫画重来。' : '橘子爆了！……从这一格漫画重来。';
          if (phase === 1) { S.sfx('splash'); if (M.dashTo) {} }
          c.fail(msg);
        }
      }
    }, c => {
      const p = c.player;
      // 开始站位照脚本：预言 1 队长在茶桌左侧；预言 2 在马车左侧；预言 3 在茶桌
      const sx = phase === 1 ? table[0] - 100 : phase === 2 ? AS('carriage')[0] - 120 : table[0];
      p.x = sx; p.y = footY('aswan_ch8', 162);
      Object.assign(c.data, { phase, targetX: targetX, orange: false, solved: false, ended: false, cut: false,
        cart: null, horse: null, cup: null, cake: null, orangeProp: null, fake: null });
      // 坐着的两个人（重试时也复原）
      for (const [cid, i, face] of [['joseph', 0, 1], ['avdol', 1, -1]]) {
        const a = G.party.get(cid);
        if (a) { a.x = seat[i][0]; a.y = seat[i][1]; a.facing = face; S.pose(a, 'sit', { freeze: 0 }); }
      }
      // 假承太郎（NPC，不打人也不会被打）
      const fakeAt = phase === 1 ? [table[0] + 40, 160] : phase === 2 ? [AS('carriage')[0] + 70, 160] : [table[0] + 60, 160];
      c.data.fake = c.spawn({ cid: 'fake_jotaro', x: fakeAt[0], y: footY('aswan_ch8', fakeAt[1]), team: 'npc', hold: true, untargetable: true, facing: -1 });
      // 道具（预言 1 茶杯/蛋糕在桌面 @tea；预言 2 马车+马；预言 3 橘子）
      if (phase === 1) {
        c.data.cup = c.spawn({ cid: 'prop:tea_cup', x: tea[0] - 5, y: footY('aswan_ch8', tea[1]), team: 'object', untargetable: true });
        c.data.cake = c.spawn({ cid: 'prop:cake', x: tea[0] + 6, y: footY('aswan_ch8', tea[1]), team: 'object', untargetable: true });
      } else if (phase === 2) {
        c.data.cart = c.spawn({ cid: 'prop:carriage', x: AS('carriage')[0], y: footY('aswan_ch8', AS('carriage')[1]), team: 'object', untargetable: true });
        c.data.horse = c.spawn({ cid: 'prop:horse', x: AS('carriage')[0] + 40, y: footY('aswan_ch8', AS('carriage')[1]), team: 'object', untargetable: true });
      } else {
        c.data.orangeProp = c.spawn({ cid: 'prop:orange', x: AS('orange')[0], y: footY('aswan_ch8', AS('orange')[1]), team: 'object', untargetable: true });
      }
      M.ui(S, g => {
        const d = c.data;
        const tip = phase === 1 ? '伊奇：到茶杯 / 蛋糕旁按 E 搅局（Q 换人）'
          : phase === 2 ? (d.cut ? '马跑了！' : '波鲁纳雷夫：到马车旁按 E 割断缰绳')
          : d.orange ? '把橘子递给“承太郎”：E' : '左边拿起橘子（E），递给“承太郎”';
        M.hud(g, ['托特预言：' + PHASE_TEXT[phase] + '　' + Math.ceil(Math.max(0, 30 - c.t)) + ' 秒', tip]);
        const A = G.propAtlas('manga');
        if (A && A.ready && A.ready()) A.draw(g, 'idle', 0, 600, 120, { scale: 2 });
      });
    });
    S.insertUI(null);
    F().ch8Solved = (F().ch8Solved || 0) + 1;
    S.flags['ch8Solved' + phase] = true;
  }
  async function teaHouse(S) {
    const seat = AS('tea_seats').map(v => [v[0], footY('aswan_ch8', v[1])]);
    const table = AS('tea_table');
    sit(S, 'joseph', seat[0][0], seat[0][1], 1);
    sit(S, 'avdol', seat[1][0], seat[1][1], -1);
    const lead = S.player;
    place(S, lead.cid, table[0] - 100, footY('aswan_ch8', 162), 1);
    const other = lead.cid === 'iggy' ? 'polnareff' : 'iggy';
    place(S, other, table[0] - 120, footY('aswan_ch8', 164), 1);
    const fake = S.actor('fake_jotaro');
    if (fake) { fake.hold = true; await S.walk(fake, table[0] + 40, footY('aswan_ch8', 158), { speed: 52, anim: 'walk' }); fake.facing = -1; }
    await S.say('joseph', '啊——总算能坐下了。老板，四杯薄荷茶！……伊奇，你也要？');
    await S.say('fake_jotaro', '……我、我也坐。呀嘞呀嘞～', { name: '承太郎？', actor: fake });
    await S.say(null, '（窄巷那边：波因哥翻开漫画。）');
    S.flags.ch8Tea = true;
  }
  async function prophecies(S) {
    for (let phase = 1; phase <= 3; phase++) {
      await comicPanel(S, phase);
      await prophecyFight(S, phase);
    }
  }

  // ================================================================ 8-14 预言应验
  async function ending(S) {
    const table = AS('tea_table');   // 茶桌锚点：真承太郎从左边走进来，停在茶桌左边
    // 假承太郎的脸被炸黑，烟散开：变回奥因哥
    const fake = S.actor('fake_jotaro');
    const fakeAt = fake ? [fake.x, fake.y] : [table[0] + 60, footY('aswan_ch8', 158)];
    if (fake) fake.remove = true;
    const oi = S.spawn('oingo', fakeAt[0], fakeAt[1], { id: 'oingo_boom', team: 'npc' });
    if (oi) { oi.facing = -1; oi.play('boom'); }
    S.sfx('explosion', .5); S.fx('smoke', { x: fakeAt[0], y: fakeAt[1] - 26, size: 16 });
    S.nameCard('oingo');
    await S.say('polnareff', '……你不是承太郎？！', { expr: 'shock' });
    await S.say('oingo', '预言……为什么总是落到我头上？！');
    const bo = S.spawn('boingo', AS('boingo')[0] - 10, footY('aswan_ch8', AS('boingo')[1]), { id: 'boingo_run', team: 'npc' });
    if (bo) { bo.facing = 1; bo.play('scared'); }
    S.nameCard('boingo');
    await S.say('boingo', '哥、哥哥！漫画上画的是……“承太郎的脸”……就是你现在的脸……', { name: '波因哥' });
    await S.say('oingo', '你怎么不早说！！');
    await S.title('god_khnum');
    await S.wait(.8);
    await S.title('god_thoth');
    // 三个客人追出来
    for (let i = 0; i < 3; i++) {
      const cu = S.spawn('npc_townsfolk', AS('tea_table')[0] + 10 + i * 16, footY('aswan_ch8', 166), { id: 'c8_customer' + i, team: 'npc' });
      if (cu) cu.facing = 1;
    }
    await S.say(null, '（茶馆里被泼了一桌子茶的三个客人站起来。）');
    await S.say('npc_townsfolk', '是你们两个！把我们的茶都打翻了！', { name: '客人', actor: S.actor('c8_customer0') });
    await S.say('oingo', '快、快跑！');
    S.sfx('whoosh');
    if (oi) S.walk(oi, 980, footY('aswan_ch8', 166), { speed: 180, anim: 'run' }).catch(G.cancelIgnore);
    if (bo) S.walk(bo, 1000, footY('aswan_ch8', 166), { speed: 180, anim: 'run' }).catch(G.cancelIgnore);
    for (let i = 0; i < 3; i++) { const cu = S.actor('c8_customer' + i); if (cu) S.walk(cu, 1010 + i * 6, footY('aswan_ch8', 166), { speed: 180, anim: 'run' }).catch(G.cancelIgnore); }
    await S.wait(1.2);
    if (oi) oi.remove = true;
    if (bo) bo.remove = true;
    for (let i = 0; i < 3; i++) { const cu = S.actor('c8_customer' + i); if (cu) cu.remove = true; }
    await S.say('boingo', '绝、绝对会应验的……！', { name: '波因哥' });
    // 真承太郎拎着纸袋从左边走进来
    S.leadable('jotaro', true);
    const jt = G.party.get('jotaro');
    if (jt) { jt.visible = true; jt.x = -20; jt.y = footY('aswan_ch8', 162); jt.facing = 1; }
    const bag = T.prop(S, 'suitcase', -26, footY('aswan_ch8', 162) - 18, { id: 'c8_bag' });
    if (jt) { S.walk(jt, table[0] - 40, footY('aswan_ch8', 162), { speed: 60, anim: 'walk' }).catch(G.cancelIgnore); }
    if (bag) S.walk(bag, table[0] - 46, footY('aswan_ch8', 162) - 18, { speed: 60, anim: 'idle' }).catch(G.cancelIgnore);
    await S.wait(1.6);
    if (bag) bag.remove = true;
    await S.say('jotaro', '……你们在干什么。');
    await S.say('polnareff', '承太郎！你、你是真的吧？给我看看你的帽子！', { expr: 'shock' });
    await S.say('jotaro', '……？');
    await S.say('iggy', '汪。');
    S.flags.ch8Ending = true;
    await M.end(S, 'ch8_complete');
  }

  // ================================================================ 本章入口
  G.STORY.ch8 = async S => {
    T.resetCounters();
    for (const key of ['ch8Gum', 'ch8Road', 'ch8Tea', 'ch8GumTries', 'ch8OrangeSniff', 'ch8Reins', 'ch8FakeSeen', 'ch8ArmWin',
      'ch8Solved1', 'ch8Solved2', 'ch8Solved3', 'ch8Solved', 'ch8HeliSeen', 'ch8AmbushSeen', 'ch8GraveSeen', 'ch8KakyoinLeft',
      'ch8Aswan', 'ch8Ending']) delete F()[key];
    await M.ensureBg('_ch8');
    S.party(CREW5, { leader: 'jotaro' });
    await S.chapterCard('ch8');
    await S.run(async s => { await heliArrive(s); });
    await S.run(async s => { await gumToss(s); });
    await coastExplore(S);
    await S.run(async s => { await nineGods(s); await desertAmbush(s); });
    await S.run(async s => { await gebSand(s); await gebGlide(s); await ndoulEnd(s); await kakyoinLeave(s); });
    await aswanExplore(S);
    await S.run(async s => { await teaHouse(s); await prophecies(s); await ending(s); });
  };

  // ================================================================ 单战入口（开发调参 G.DEV / 标题「挑战」）
  G.DEV = G.DEV || {};
  G.DEV.ch8Geb = async S => {
    await M.ensureBg('_ch8'); S.party(CREW5.concat('iggy'), { leader: 'jotaro' });
    S.state('smoke', 1); S.state('sunset', 0);
    await S.run(async s => { await gebSand(s); await gebGlide(s); await ndoulEnd(s); });
  };
  G.DEV.ch8Prophecy = async S => {
    await M.ensureBg('_ch8');
    S.party(['jotaro', 'joseph', 'avdol', 'polnareff', 'iggy'], { leader: 'polnareff' });
    S.leadable('jotaro', false, { look: 'gray', msg: '承太郎去买东西了。' });
    for (const cid of ['joseph', 'avdol']) S.leadable(cid, false, { msg: '这次由伊奇和波鲁纳雷夫行动。' });
    setupAswan(S);
    await S.setStage('aswan_ch8', { x: AS('tea_table')[0] - 100, y: footY('aswan_ch8', 162), music: 'comedy' });
    await S.run(async s => { await teaHouse(s); await prophecies(s); });
  };
  X.challenge({ id: 'b16a_geb', chapter: 'ch8', title: 'VS 盖布神（承太郎）', par: 150, run: S => G.DEV.ch8Geb(S) });
  X.challenge({ id: 'b17_prophecy1', chapter: 'ch8', title: '托特神的三个预言（伊奇 / 波鲁纳雷夫）', par: 75, run: S => G.DEV.ch8Prophecy(S) });
})();
