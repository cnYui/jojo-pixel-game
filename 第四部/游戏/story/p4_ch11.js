// p4_ch11.js 按顺序拆成 2 份，这是第 2 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).p4_ch11 || (window.JOJO_PARTS.p4_ch11 = { links: [] });
  const {
    G, T, P4, C, F, NAME_TOP, cid, focus, snapTo, npc, setState, kiraView, whiteOut, rewind,
    stoppedClock, memoBoard, remember, showPhotos, beatCalendar, beatSpyIntro, beatSpyAfter,
    beatRohanHouse, streetIn, beatAlleyIn,
  } = P;

  // ================================================================ 节拍 5 照片：铃美认出背影
  async function beatPhotos(S) {
    const ro = cid('rohan'), p = S.player;
    const re = S.actor('c11_reimi') || npc(S, 'reimi', 'c11_reimi', 600, 150, -1);
    Object.assign(re, { x: p.x + 40, y: 150, facing: -1, visible: true, alpha: 0.85 });
    S.face(p, 1);
    S.music('sad', 0.8);
    await S.say(ro, '……总算清净了。');
    await S.say('koichi', '露伴老师！你没事吧！乙先生他……', { expr: 'shock', name: '康一（巷口）' });
    await S.say(ro, '我会把他的事画下来。……一笔都不会画错。');
    await S.say(cid('reimi'), '那些照片，能给我看看吗？', { actor: re });
    await showPhotos(S, [0, 1], 2.6);
    S.mark('ch11_photos');
    await S.say(cid('reimi'), '这个背影。十五年前，那天晚上从我家走出去的，就是这个背影。', { actor: re });
    await S.say(ro, '川尻浩作。……住在这一带的上班族。');
    await S.say(ro, '还有那个举着摄像机的孩子。明天一早，我去见见他。');
    await S.fadeOut(0.6);
    re.remove = true;
  }

  // ================================================================ 节拍 6 那天夜里：吉良、箭、败者食尘
  async function beatNight(S) {
    const hay = cid('hayato');
    S.party([hay], { leader: hay });
    await S.setStage('kawajiri_ch11', { x: 580, y: 160, facing: 1, music: null, fade: false });
    setState(S, { night: 1 });
    const p = S.player;
    T().prop(S, 'tape11', 556, 150, { id: 'c11_tape', z: 6 });
    snapTo({ x: 520 });
    S.stopMusic(0.3);
    await S.fadeIn(0.6);
    await S.title('c11_night', { y: 110 });
    S.mark('ch11_night');
    S.sfx('door', 0.6);
    const ko = npc(S, 'kosaku', 'c11_kosaku', 500, 154, 1);
    kiraView(S, true);
    await S.walk(ko, 540, 156, { speed: 30 });
    S.face(p, -1);
    await S.say(cid('kosaku'), '早人。……你的录像带，拍得很好。', { actor: ko, expr: 'smile', name: '爸爸' });
    await S.say(hay, '爸、爸爸……', { expr: 'shock' });
    S.music('tension', 0.5);
    await S.say(cid('kosaku'), '我的名字是吉良吉影。只想过安静的生活。', { actor: ko, name: '吉良吉影' });
    const kq = npc(S, 'killerq', 'c11_kq', ko.x - 14, ko.y - 1, 1);
    kq.alpha = 0; kq.z = 4;
    S.sfx('menacing', 0.7);
    await S.animate(0.5, (k) => { kq.alpha = 0.9 * k; });
    S.standCard(cid('killerq'), { y: NAME_TOP });
    await S.wait(1.0);
    // 窗外浮着一张旧照片，里面伸出一支箭
    const ph = T().prop(S, 'yphoto11', 613, 150, { id: 'c11_yphoto', z: 70 });
    S.sfx('sting_shock', 0.7);
    await S.wait(0.6);
    const ar = T().prop(S, 'arrow11', 610, 150, { id: 'c11_arrow', z: 72 });
    if (ar) ar.facing = -1;
    S.sfx('whoosh', 0.9);
    if (ar) await S.arc(ar, ko.x + 4, ko.y + 0.5, 4, 0.28, { z1: 20 });
    S.flash(0.4, 1, '#ffffff');
    S.sfx('punch_heavy', 0.7);
    S.shake(4, 0.4);
    if (ar) ar.remove = true;
    S.mark('ch11_arrow');
    await S.wait(0.6);
    await S.say(cid('kosaku'), '……箭。是父亲吗？', { actor: ko, name: '吉良吉影', expr: 'shock' });
    if (ph) ph.remove = true;
    // 杀手皇后的身影变小，钻进早人的眼睛里
    S.sfx('sparkle', 0.8);
    const x0 = kq.x, y0 = kq.y;
    await S.animate(0.9, (k) => { kq.x = G.lerp(x0, p.x, k); kq.y = G.lerp(y0, p.y + 0.5, k); kq.z = 4 + 14 * k; kq.scale = 1 - 0.9 * k; });
    kq.remove = true;
    S.fx('glint', { x: p.x, y: p.y - 22, size: 6 }, { life: 0.4 });
    S.standCard('btd', { y: NAME_TOP });
    S.cue('sting_reveal');
    S.mark('ch11_btd');
    await S.wait(1.2);
    await S.say(cid('kosaku'), '从现在起，你就是一颗炸弹。谁从你这里知道我的事，谁就会被炸掉。', { actor: ko, name: '吉良吉影', expr: 'smile' });
    await S.say(cid('kosaku'), '然后时间会倒回去。……你什么都改变不了。晚安，早人。', { actor: ko, name: '吉良吉影', expr: 'smile' });
    await S.fadeOut(0.6);
    kiraView(S, false);
    ko.remove = true;
    await stoppedClock(S);
  }

  // ================================================================ 第 18 战：每一次早晨
  async function wakeUp(S, title, lines) {
    await S.setStage('kawajiri_ch11', { x: 612, y: 158, facing: -1, music: null, fade: false });
    setState(S, { morning: 1 });
    const p = S.player;
    snapTo(p);
    await S.fadeIn(0.5);
    await S.title(title, { y: 110 });
    S.sfx('clock_tick', 0.7);
    for (const l of lines) await S.narrate(l, { pos: 'top' });
    return p;
  }
  async function loop1(S) {
    const hay = cid('hayato');
    const p = await wakeUp(S, 'c11_loop1', ['……天亮了。昨晚的事，是做梦吗？']);
    S.mark('b18_loop1');
    const ko = npc(S, 'kosaku', 'c11_kosaku', 440, 152, 1);
    await S.walk(p, 470, 160, { speed: 50 });
    S.face(ko, p); S.face(p, ko);
    await S.say(cid('kosaku'), '早上好，早人。……昨晚的事，你都记得吧？', { actor: ko, expr: 'smile', name: '爸爸' });
    await S.say(cid('kosaku'), '去上学吧。路上别跟任何人说话。', { actor: ko, name: '爸爸' });
    await S.fadeOut(0.4);
    ko.remove = true;
    await S.setStage('corner_ch11', { x: 40, y: 160, facing: 1, music: 'daily', fade: false });
    setState(S, { clock: 480 });
    snapTo(p);
    await S.fadeIn(0.4);
    S.location('corner11', { y: NAME_TOP });
    await C().go(S, 400);
    // 8:20 露伴从右边走来
    S.state('clock', 500);
    const ro = npc(S, 'rohan', 'c11_rohan', 660, 152, -1);
    await S.walk(ro, p.x + 40, p.y - 4, { speed: 50 });
    S.face(p, ro);
    await S.say(cid('rohan'), '你就是照片上那个孩子？我是漫画家岸边露伴。有些事想问你。', { actor: ro });
    await S.say(hay, '不、不要过来……！我什么都不能说！', { expr: 'shock' });
    await S.say(cid('rohan'), '不用你说。……天堂之门。', { actor: ro, expr: 'smile' });
    S.sfx('card_flip', 0.9); S.sfxText('天堂之门', p, { dur: 1.0 });
    S.mark('b18_rohan1');
    await S.wait(0.6);
    await S.say(cid('rohan'), '“爸爸的名字是吉良吉影”……？', { actor: ro, expr: 'shock' });
    await whiteOut(S, ro);
    await S.wait(0.6);
    await S.narrate('露伴老师……变成了一片白光。', { pos: 'top' });
    remember(S, '谁从我这里知道，谁就会被炸');
    remember(S, '8:20 露伴老师会来街口');
    await rewind(S, 1);
  }
  async function loop2(S) {
    const hay = cid('hayato');
    await wakeUp(S, 'c11_loop2', ['……又躺在床上。钟是 7:00。', '露伴老师来街口之前，我得先躲起来。']);
    S.mark('b18_loop2');
    await S.fadeOut(0.3);
    await S.setStage('corner_ch11', { x: 240, y: 164, facing: 1, music: 'tension', fade: false });
    setState(S, { clock: 480 });
    const p = S.player;
    snapTo({ x: 320 });
    await S.fadeIn(0.4);
    // 8:13 仗助他们从小路口走出来去上学
    const hooks = {
      init: (S2, c) => { c.data.passed = false; },
      tick: (S2, c) => {
        if (c.t >= 13 && !c.data.passed) {
          c.data.passed = true;
          const g = [npc(S2, 'josuke', 'c11_josuke', 206, 142, -1), npc(S2, 'okuyasu', 'c11_okuyasu', 220, 140, -1), npc(S2, 'koichi', 'c11_koichi', 196, 144, -1)];
          g.forEach((a, i) => S2.walk(a, -40 - i * 20, 150 + i * 6, { speed: 40 }).then(() => { a.remove = true; }, G.cancelIgnore));
          S2.emote(g[0], '今天放学去哪？', 1.6);
          remember(S2, '8:13 仗助他们从小路口经过');
        }
      },
    };
    await C().avoid(S, hooks);
    for (const id of ['c11_josuke', 'c11_okuyasu', 'c11_koichi', 'c11_rohan_walk']) { const a = S.actor(id); if (a) a.remove = true; }
    S.mark('b18_avoid_ok');
    // 8:25 远处：爸爸和露伴擦肩而过 → 白光
    S.state('clock', 505);
    const ro = npc(S, 'rohan', 'c11_rohan', 600, 150, -1), ko = npc(S, 'kosaku', 'c11_kosaku', 660, 152, -1);
    focus({ x: 470 });
    S.walk(ko, 560, 152, { speed: 40 }).catch(G.cancelIgnore);
    await S.wait(1.4);
    await whiteOut(S, ro);
    S.mark('b18_fate');
    await S.narrate('……我明明躲开了。露伴老师还是在同一个时间，变成了白光。', { pos: 'top' });
    await S.walk(ko, p.x + 40, p.y - 4, { speed: 40 });
    S.face(p, ko);
    await S.say(cid('kosaku'), '已经发生过的事，会照样发生。上一次死掉的人，这一次也会在同一个时间死。', { actor: ko, expr: 'smile', name: '吉良吉影' });
    await S.say(cid('kosaku'), '这就是“命运”。好好上学去吧。', { actor: ko, name: '吉良吉影' });
    S.walk(ko, 700, 152, { speed: 46 }).then(() => { ko.remove = true; }, G.cancelIgnore);
    await S.wait(0.8);
    // 仗助他们折回来
    const js = npc(S, 'josuke', 'c11_josuke', 150, 150, 1), ok = npc(S, 'okuyasu', 'c11_okuyasu', 120, 156, 1), kc = npc(S, 'koichi', 'c11_koichi', 96, 162, 1);
    S.walk(ok, p.x - 50, p.y - 2, { speed: 60 }).catch(G.cancelIgnore);
    S.walk(kc, p.x - 70, p.y + 6, { speed: 60 }).catch(G.cancelIgnore);
    await S.walk(js, p.x - 28, p.y - 4, { speed: 60 });
    S.face(p, js);
    await S.say('josuke', '喂，小弟弟。刚才那边一道光……你看见什么了？');
    await S.say(cid('okuyasu'), '你脸色好差啊。出什么事了？', { actor: ok });
    await S.say(hay, '……不能说。说了，你们都会……', { expr: 'shock' });
    await S.say('josuke', '没事，大哥哥们是替身使者。有什么事都告诉我们。');
    await S.fadeOut(0.6);
    await S.narrate('我想到了一个最坏的办法。只要我自己不在了，就没人能从我这里知道——', { pos: 'top' });
    await S.narrate('可是，败者食尘连这个也不允许。', { pos: 'top' });
    for (let i = 0; i < 3; i++) { S.flash(0.25, 0.9, '#ffffff'); S.sfx('void_eat', 0.5); await S.wait(0.4, 'ui'); }
    for (const a of [js, ok, kc]) a.remove = true;
    remember(S, '我自己也逃不掉');
    await rewind(S, 2);
  }
  async function loop3(S) {
    const hay = cid('hayato');
    await wakeUp(S, 'c11_loop3', ['第三次的 7:00。……不说出口的话，总行了吧。']);
    S.mark('b18_loop3');
    await S.fadeOut(0.3);
    await S.setStage('corner_ch11', { x: 260, y: 162, facing: -1, music: 'tension', fade: false });
    setState(S, { clock: 492 });
    const p = S.player;
    const js = npc(S, 'josuke', 'c11_josuke', 206, 146, 1);
    snapTo({ x: 260 });
    await S.fadeIn(0.4);
    await S.say(hay, '仗助哥哥！……我有东西要给你看。');
    await S.say('josuke', '诶？你认识我？');
    F().c11pick = 0;
    const r = await S.choice(['把名字写在纸上给他', '给他看昨晚的录像带'], '怎么告诉他？');
    F().c11pick = null;
    await S.say('josuke', r === 0 ? '“吉良……吉影”？这是谁的名字？' : '录像里这个人……在剪指甲？他是谁？', { expr: 'shock' });
    await whiteOut(S, js);
    js.remove = true;
    await S.narrate('写出来也好，给他看也好。只要是从我这里知道的……都不行。', { pos: 'top' });
    remember(S, '写出来、给他看，也不行');
    await S.narrate('能让大家知道的，只有一个办法：让吉良自己说出他的名字。', { pos: 'top' });
    remember(S, '要让吉良自己说出名字');
    await rewind(S, 3);
  }
  // 拖时间：三轮选择，选让他接着得意的那句
  const STALL = [
    { kira: '想知道我是谁？……小鬼，你听得懂吗？', good: '你这种人，根本不敢说出自己的名字。', bad: '求求你……放过我。', to: 488 },
    { kira: '不敢？我只是喜欢安静的生活。', good: '安静？你只是个躲在爸爸脸后面的胆小鬼。', bad: '……我、我不说了。', to: 490 },
    { kira: '你在拖时间吧？就算拖，又能怎么样。', good: '我只是想知道，做了那么多坏事的人叫什么。', bad: '（哭出来）', to: 493 },
  ];
  async function loop4(S) {
    const hay = cid('hayato');
    await wakeUp(S, 'c11_loop4', ['最后一次的 7:00。……这一次，我不躲了。', '家里有爸爸藏起来的那株猫草。先把它拿出来。']);
    S.mark('b18_loop4');
    await C().cat(S);
    await S.fadeOut(0.4);
    for (const id of ['c11_kosaku', 'c11_shinobu']) { const a = S.actor(id); if (a) a.remove = true; }
    await S.setStage('corner_ch11', { x: 362, y: 160, facing: 1, music: 'tension', fade: false });
    setState(S, { clock: 484 });
    const p = S.player;
    const cat = T().prop(S, C().straycat(), p.x + 6, p.y + 0.5, { id: 'c11_cat', z: 12 });
    T().tick(() => { if (!cat || cat.remove) return true; cat.x = p.x + 6 * p.facing; cat.y = p.y + 0.5; return false; });
    snapTo({ x: 400 });
    await S.fadeIn(0.4);
    await S.narrate('8:04。爸爸每天这个时间从这里经过。', { pos: 'top' });
    const ko = npc(S, 'kosaku', 'c11_kosaku', 660, 152, -1);
    await S.walk(ko, p.x + 60, 154, { speed: 40 });
    // 空气弹：打中也好、没打中也好，都被怀表挡住
    await S.timing({ label: '看准时机按 J：猫草的空气弹！' });
    const b = T().prop(S, 'bubble11', p.x + 8, p.y + 0.5, { id: 'c11_bub', z: 14 });
    S.sfx('whoosh', 0.8);
    if (b) await S.arc(b, ko.x - 4, ko.y + 0.5, 4, 0.35, { z1: 18 });
    S.sfx('clang', 0.9); S.sfxText('叮', ko, { dur: 0.8 });
    if (b) b.remove = true;
    S.mark('b18_bubble');
    S.shake(2, 0.3);
    await S.say(cid('kosaku'), '……怀表。是口袋里的怀表替我挡住了。', { actor: ko, name: '爸爸', expr: 'shock' });
    await S.say(cid('kosaku'), '早人，你连猫草都偷出来了？小鬼的把戏。', { actor: ko, name: '爸爸', expr: 'smile' });
    // 拖到 8:13
    for (let tries = 0; ; tries++) {
      let ok = true;
      S.state('clock', 486);
      for (const q of STALL) {
        await S.say(cid('kosaku'), q.kira, { actor: ko, name: '爸爸', expr: 'smile' });
        const flip = Math.random() < 0.5, opts = flip ? [q.bad, q.good] : [q.good, q.bad];
        F().c11pick = flip ? 1 : 0;
        const r = await S.choice(opts, '让他接着说下去');
        F().c11pick = null;
        if (opts[r] === q.good) { await S.say(hay, q.good, { expr: 'rage' }); S.state('clock', q.to); S.sfx('clock_tick', 0.7); continue; }
        await S.say(hay, q.bad, { expr: 'shock' });
        if (tries >= 1) { S.state('clock', q.to - 1); continue; }      // 放水：选错只是少走一点
        await S.say(cid('kosaku'), '……无聊。', { actor: ko, name: '爸爸' });
        await S.notice({ text: '爸爸不想再说了……重来一次。', minT: 1.0 });
        ok = false;
        break;
      }
      if (ok) break;
    }
    S.state('clock', 493);
    S.mark('b18_stall_ok');
    await S.say(cid('kosaku'), '好啊。反正你什么都改变不了。我的名字是——', { actor: ko, name: '爸爸', expr: 'smile' });
    // 仗助、亿泰从小路口走出来
    const js = npc(S, 'josuke', 'c11_josuke', 206, 142, 1), ok2 = npc(S, 'okuyasu', 'c11_okuyasu', 196, 146, 1);
    S.walk(ok2, p.x - 50, 156, { speed: 56 }).catch(G.cancelIgnore);
    S.walk(js, p.x - 30, 150, { speed: 56 }).catch(G.cancelIgnore);
    await S.say(cid('kosaku'), '吉良吉影。', { actor: ko, name: '吉良吉影', expr: 'smile' });
    S.mark('ch11_name');
    S.music('battle', 0.3);
    await S.say('josuke', '……吉良吉影？', { expr: 'rage' });
    await S.say(cid('okuyasu'), '就是你这家伙！', { actor: ok2, expr: 'rage' });
    await S.say(cid('kosaku'), '什么——', { actor: ko, name: '吉良吉影', expr: 'shock' });
    const kq = npc(S, 'killerq', 'c11_kq', ko.x - 14, ko.y - 1, -1);
    kq.z = 4;
    S.sfx('stand_summon_star', 0.8); S.flash(0.2, 0.6, '#ffc0e0');
    S.fx('glint', { x: p.x, y: p.y - 22, size: 6 }, { life: 0.4 });
    await S.narrate('为了用杀手皇后对付他们，他自己把败者食尘收了回去。……时间不会再倒回去了。', { pos: 'top' });
    await S.say(hay, '他就是吉良吉影！露伴老师就是被他——！', { expr: 'rage' });
    S.state('clock', 505);
    await S.narrate('8:25。……露伴老师，没有出现在白光里。', { pos: 'top' });
    S.state('clock', 506);
    S.face(js, ko);
    await S.say('josuke', '早人，你退后。剩下的交给我们。');
    S.stopMusic(0.6);
    await S.tbc({ hold: 2.0 });
    S.mark('ch11_tbc');
  }

  // ================================================================ 第11章主流程
  G.STORY.ch11 = async function (S) {
    if (T().resetCounters) T().resetCounters();
    P4().clearOverlays();
    P.memo = []; P.memoH = null;
    await S.chapterCard('ch11');
    const hay = cid('hayato');
    S.party([hay], { leader: hay });
    await S.run(async (S2) => {
      await beatCalendar(S2);
      await beatSpyIntro(S2);
      await C().spy(S2);
      await beatSpyAfter(S2);
      await beatRohanHouse(S2);
      await streetIn(S2);
      await C().street(S2);
      await beatAlleyIn(S2);
      await C().alley(S2);
      await beatPhotos(S2);
      await beatNight(S2);
      memoBoard();
      await loop1(S2);
      await loop2(S2);
      await loop3(S2);
      await loop4(S2);
    }, { keepLocked: true });
    if (P.memoH) { P.memoH.close(); P.memoH = null; }
  };
  // 整章测试（tools/dev/p4_play.js --chapter ch11）对照的剧情标记
  G.STORY.ch11.marks = ['ch11_calendar', 'ch11_hayato', 'b11_start', 'b11_ev1', 'b11_ev2', 'b11_ev3', 'ch11_kira_cam', 'ch11_rohan_photo', 'ch11_kinoto',
    'ch11_ct_jump', 'b17a_start', 'b17a_clear', 'ch11_reimi', 'b17b_start', 'b17b_hands', 'ch11_photos', 'ch11_night', 'ch11_arrow',
    'ch11_btd', 'b18_loop1', 'b18_rohan1', 'b18_rewind1', 'b18_loop2', 'b18_avoid_ok', 'b18_fate', 'b18_rewind2', 'b18_loop3', 'b18_rewind3',
    'b18_loop4', 'b18_cat_ok', 'b18_bubble', 'b18_stall_ok', 'ch11_name', 'ch11_tbc'];
})();
