// p4_ch3.js 按顺序拆成 2 份，这是第 2 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).p4_ch3 || (window.JOJO_PARTS.p4_ch3 = { links: [] });
  const {
    G, T, P4, C3, F, NAME_TOP, pool, place, focus, snapTo, koichi, beatCalendar, beatConfess,
    setupSchoolFree, setupHallFree, beatMissing, beatVilla, beatKnob,
  } = P;

  async function afterLoveDeluxe(S) {
    const p = S.player, yk = S.actor('yukako');
    S.hint(null);
    if (yk) { yk.team = 'npc'; yk.brain = null; yk.atk = null; yk.tele = null; S.pose(yk, 'hurt'); }
    await S.say('yukako', '康一君……为什么不明白我的心意！', { expr: 'rage' });
    await S.say('koichi', '……趁现在！', { expr: 'shock' });
    S.sfx('crash', 0.9); S.sfx('glass_break', 0.8); S.shake(4, 0.4);
    S.fx('burst', { x: 607, y: 116, n: 16, speed: 40, colours: ['#d8f0ff', '#a0c8e0'], gravity: 140, life: 0.8 }, { life: 1 });
    await S.walk(p, 620, 156, { speed: 120, anim: 'walk' });
    await S.fadeOut(0.5);
    focus(null);
  }

  // ================================================================ 节拍 7 别墅区（仗助 / 亿泰）：电话亭、邮箱、「呜呜」
  function setupVillaOut(S) {
    const st = G.world.stage;
    st.hotspots.push(
      { id: 'booth', x: 513, y: 150, r: 20, label: '电话亭', use: async (S2) => {
        F().booth = true;
        await S2.say(null, '听筒还挂在外面晃。');
        await S2.say('okuyasu', '这么远……他是怎么拨的号？', { expr: 'shock' });
      } },
      { id: 'mailbox', x: 135, y: 152, r: 16, label: '邮箱', use: async (S2) => { F().mailbox = true; await S2.say(null, '门牌：山岸。'); } },
      { id: 'gate', x: 170, y: 152, r: 18, label: '铁门', tags: ['fix'],
        use: async (S2) => { await S2.say(null, '铁门的栏杆往外弯着。'); },
        look: async (S2, h, p) => { if (p.cid !== 'josuke') return; await S2.say('josuke', '……是从里面撑开的。'); } },
      { id: 'villa', x: 230, y: 150, r: 24, label: '别墅', tags: ['erase', 'pull'],
        look: async (S2, h, p) => { if (p.cid !== 'okuyasu') return; await S2.say('okuyasu', '我把门口这段空间削掉，一步就过去了！', { expr: 'smile' }); await S2.say('josuke', '……先找到康一在哪间屋再说。'); } },
      { id: 'villa_window', x: 103, y: 152, r: 20, label: '别墅的窗', use: findWuwu },
    );
    T().memberTalk({ okuyasu: async (S2) => { await S2.say('okuyasu', '康一那小子，可别出什么事啊……'); } });
    T().goal(S, { x: 103, y: 152, label: '窗', delay: 40, every: 15, done: () => !!F().wuwu, text: '别墅的窗上贴着什么……走过去按 E' });
  }
  async function findWuwu(S2) {
    if (F().wuwu) return;
    F().wuwu = true;
    S2.sfx('blip', 0.8, 0.7);
    S2.sfxText('呜呜……', { wx: 103, wy: 72, wz: 0 }, { dur: 1.6 });
    await S2.say(null, '墙上贴着一个哭脸一样的字「呜呜……」，一碰就响。');
    S2.mark('ch3_wuwu');
    await S2.say('josuke', '是康一的字！他就在这栋！', { expr: 'shock' });
  }
  async function villaOutIn(S) {
    S.party(['josuke', 'okuyasu'], { leader: 'josuke' });
    await S.setStage('villa_out_ch3', { x: 24, y: 160, facing: 1, music: 'tension', fade: false });
    S.player.visible = true;
    await S.fadeIn(0.5);
    S.mark('ch3_out');
    await S.say('josuke', '康一的电话是从这一带打来的。');
    await S.say('okuyasu', '电话亭就在前面！');
    S.hint('E 调查　U 替身调查　Q 换队长', 6);
  }
  async function windowBurst(S) {
    const p = S.player;
    T().memberTalk({});
    S.sfx('crash', 1); S.sfx('glass_break', 0.9); S.shake(4, 0.4);
    S.fx('burst', { x: 103, y: 70, n: 18, speed: 46, colours: ['#d8f0ff', '#a0c8e0'], gravity: 140, life: 0.8 }, { life: 1 });
    const ko = place(S, 'koichi', 100, 156, 1), yk = S.spawn('yukako', 70, 156, { id: 'yk_run', facing: 1, skin: 'grey', name: '山岸由花子' });
    yk.skin = 'grey';
    S.walk(ko, 700, 156, { speed: 130 }).catch(G.cancelIgnore);
    await S.wait(0.3);
    S.walk(yk, 700, 158, { speed: 120 }).catch(G.cancelIgnore);
    await S.say('josuke', '康一！……往海岬那边跑了！', { expr: 'shock' });
    await S.say('okuyasu', '后面那个……头发怎么变色了？！', { expr: 'shock' });
    await S.fadeOut(0.5);
    ko.remove = false;
  }

  // ================================================================ 节拍 8 海岬（段 3 在 fights）→ 啪嘤岬
  async function capeIn(S) {
    S.party(['koichi'], { leader: 'koichi' });
    const p = C3().koichiGear(pool('koichi'), 2);
    await S.setStage('cape_ch3', { x: 120, y: 160, facing: 1, music: 'tension', fade: false });
    p.visible = true;
    const yk = S.spawn('yukako', 196, 158, { id: 'yukako', facing: -1, name: '山岸由花子' });
    yk.skin = 'white';
    G.world.snapCamera();
    await S.fadeIn(0.5);
    await S.say('yukako', '……跑不掉的。康一君。', { expr: 'wnormal' });
  }
  async function afterCape(S) {
    const p = S.player, yk = S.actor('yukako');
    if (yk) { S.unpose(yk); yk.skin = 'white'; S.face(yk, p); }
    S.recall(p);
    await S.say('yukako', '……为什么救我？', { expr: 'wshock' });
    S.face(p, yk);
    await S.say('koichi', '你一次也没有听我说过话。');
    S.face(p, -1);
    S.walk(p, 30, 162, { speed: 40 }).catch(G.cancelIgnore);
    S.mark('ch3_walkaway');
    const js = place(S, 'josuke', -20, 156, 1), ok = place(S, 'okuyasu', -40, 164, 1);
    await Promise.all([S.walk(js, 70, 156, { speed: 90 }), S.walk(ok, 52, 164, { speed: 90 })]);
    await S.say('okuyasu', '她的头发怎么白了？！', { expr: 'shock' });
    S.music('daily', 1.0);
    await S.narrate('后来，渔民们说看见一个女孩从崖下弹了回来。', { pos: 'top' });
    await S.narrate('那里从此被叫作“啪嘤岬”。', { pos: 'top' });
    await S.fadeOut(0.8);
  }

  // ================================================================ 节拍 9 几天后：英语笔记
  async function beatNotes(S) {
    S.party(['koichi', 'josuke'], { leader: 'koichi' });
    const p = C3().koichiGear(pool('koichi'), 2);
    await S.setStage('class_ch3', { x: 200, y: 158, facing: -1, music: 'daily', fade: false });
    p.visible = true;
    const js = S.actor('josuke');
    if (js) Object.assign(js, { x: 236, y: 152, follow: null, facing: -1 });
    T().prop(S, 'notebook', 189, 149, { id: 'notebook', z: 15 });
    snapTo({ x: 170 });
    await S.fadeIn(0.5);
    await S.say(null, '康一的桌上放着一本笔记，封面写「英语·满分笔记 由花子」。');
    S.mark('ch3_notes');
    await S.say('koichi', '……这是什么意思啊。', { expr: 'shock' });
    await S.say('josuke', '意思是，她还没放弃。', { expr: 'smile' });
    await S.fadeOut(0.6);
    focus(null);
  }

  // ================================================================ 节拍 10 意大利餐厅 → 节拍 11 小游戏
  const TR = { table: 228, seat: 198, seat2: 268 };
  async function trattoriaIn(S) {
    S.party(['josuke', 'okuyasu'], { leader: 'josuke' });
    await S.setStage('trattoria_ch3', { x: 40, y: 158, facing: 1, music: 'daily', fade: false });
    const p = S.player, ok = S.actor('okuyasu');
    p.visible = true;
    if (ok) Object.assign(ok, { x: 20, y: 164, follow: null, facing: 1 });
    G.world.snapCamera();
    await S.fadeIn(0.5);
    S.location('trattoria', { y: NAME_TOP });
    if (ok) await S.walk(ok, 120, 162, { speed: 60 });
    await S.say('okuyasu', '镇上新开的意大利馆子！据说吃了会变健康！', { expr: 'smile' });
    await S.walk(p, 160, 156, { speed: 60 });
    const tn = S.spawn('tonio', 443, 152, { id: 'tonio', facing: -1, name: '东尼欧' });
    await S.walk(tn, 250, 154, { speed: 50 });
    await S.say('tonio', '欢迎光临。我是东尼欧·特拉萨迪。', { expr: 'smile' });
    S.nameCard('tonio', { y: NAME_TOP });
    S.mark('ch3_tonio');
    await S.say('tonio', '请伸出手。……您睡眠不足，肩膀很僵，还有蛀牙。');
    await S.say('okuyasu', '诶？！你是医生吗？', { expr: 'shock' });
    await S.say('tonio', '我是厨师。今天的菜单，由您的身体来决定。', { expr: 'smile' });
    await S.say('josuke', '（……摸一下手就知道？不对劲。）');
    // 亿泰入座，东尼欧回后厨
    if (ok) { await S.walk(ok, TR.seat, 153, { speed: 60 }); S.face(ok, 1); S.pose(ok, 'sit_chair'); }
    await S.walk(tn, 460, 152, { speed: 60 });
    tn.remove = true;
    await S.say('josuke', '亿泰，你先吃着。我去后面看看。');
    await S.say('josuke', '（先在水槽洗手，趁他背对着溜过去。）');
  }
  async function kitchenIn(S, round) {
    S.party(['josuke'], { leader: 'josuke' });
    await S.setStage('kitchen_ch3', { x: 34, y: 158, facing: 1, music: 'daily' });
    S.player.visible = true;
    const tn = S.spawn('tonio', 240, 150, { id: 'tonio_k', facing: 1, name: '东尼欧' });
    tn.team = 'npc';
    G.world.snapCamera();
  }
  // 每轮之后切到前厅：亿泰吃一道菜，演一种毛病好了
  const DISH = [
    { name: '矿泉水', fx: 'tears', lines: [['okuyasu', '眼睛……停不下来啊！', 'shock'], ['okuyasu', '像睡了十个小时一样清醒！', 'smile']] },
    { name: '番茄马苏里拉沙拉', fx: 'dirt', lines: [['okuyasu', '肩膀上……搓下来好多泥！', 'shock'], ['okuyasu', '肩膀好了！胳膊转起来像风车！', 'smile']] },
    { name: '番茄面', fx: 'teeth', lines: [['okuyasu', '噗！牙、牙飞出去了！', 'shock'], ['okuyasu', '……新牙当场长出来了？！', 'smile']] },
  ];
  async function dishScene(S, i) {
    S.party(['josuke', 'okuyasu'], { leader: 'josuke' });
    await S.setStage('trattoria_ch3', { x: 300, y: 158, facing: -1, music: 'daily' });
    const ok = S.actor('okuyasu'), p = S.player;
    p.visible = true;
    if (ok) { Object.assign(ok, { x: TR.seat, y: 153, follow: null, facing: 1 }); S.pose(ok, 'sit_chair'); }
    const d = DISH[i];
    const dish = T().prop(S, 'dish', TR.table, 151, { id: 'dish', frame: i, z: 12 });
    snapTo({ x: 240 });
    await S.say(null, '第' + (i + 1) + '道：' + d.name + '。');
    if (ok) {
      S.unpose(ok);
      if (d.fx === 'tears') {
        S.sfx('water_gush', 0.8);
        for (const dir of [-1, 1]) S.fx('burst', { x: ok.x + dir * 3, y: ok.y - 26, n: 18, speed: 50, colours: ['#a0d8f8', '#e0f4ff'], gravity: 140, angle: 90 - dir * 40, spread: 30, life: 0.9 }, { life: 1.2 });
      } else if (d.fx === 'dirt') {
        S.sfx('sand', 0.7);
        S.fx('burst', { x: ok.x, y: ok.y - 22, n: 16, speed: 30, colours: ['#7a5a3a', '#a07a4a'], gravity: 160, life: 0.8 }, { life: 1 });
        ok.play('dodge'); S.shake(1, 0.4);
      } else {
        S.sfx('pop', 1); S.sfxText('噗！', ok, { dur: 0.7 });
        S.fx('burst', { x: ok.x + 4, y: ok.y - 24, n: 2, speed: 70, colours: ['#fafafa'], gravity: 160, life: 0.8, size: 2 }, { life: 1 });
      }
      await S.wait(0.6);
      for (const l of d.lines) await S.say(l[0], l[1], { expr: l[2] });
      S.pose(ok, 'sit_chair');
    }
    if (dish) dish.remove = true;
  }
  async function caughtScene(S) {
    const p = S.player;
    S.hint(null);
    const tn = S.actor('tonio_k') || S.spawn('tonio', p.x - 22, p.y - 2, { id: 'tonio_k', facing: 1 });
    Object.assign(tn, { x: p.x - 22, y: p.y - 2, facing: 1 });
    tn.play('rage');
    S.sfx('sting_shock', 0.9);
    S.face(p, -1);
    S.mark('mg_caught');
    await S.say('tonio', '……客人。您在我的冰箱前面做什么？', { expr: 'rage' });
    await S.say('josuke', '（什么时候站到我背后的……！）', { expr: 'shock' });
    tn.play('idle');
    await S.say('tonio', '我只是想让客人吃上真正健康的饭。……请回座位吧。', { expr: 'smile' });
    await S.fadeOut(0.4);
    // 前厅：最后一道布丁，菜里的小家伙们；也给仗助端一盘
    S.party(['josuke', 'okuyasu'], { leader: 'josuke' });
    await S.setStage('trattoria_ch3', { x: TR.seat2 + 14, y: 158, facing: -1, music: 'daily' });
    const ok = S.actor('okuyasu');
    S.player.visible = true;
    if (ok) { Object.assign(ok, { x: TR.seat, y: 153, follow: null, facing: 1 }); S.pose(ok, 'sit_chair'); }
    const t2 = S.spawn('tonio', 300, 152, { id: 'tonio', facing: -1, name: '东尼欧' });
    const dish = T().prop(S, 'dish', TR.table, 151, { id: 'dish', frame: 3, z: 12 });
    snapTo({ x: 250 });
    await S.fadeIn(0.4);
    await S.say(null, '第4道：布丁。');
    if (ok) { S.unpose(ok); S.sfx('fire', 0.5); S.fx('smoke', { x: ok.x, y: ok.y, n: 8, rise: 18, colour: '#c8c0a8', life: 1.2 }, { life: 1.4 }); }
    await S.say('okuyasu', '脚底冒烟了……袜子不臭了！', { expr: 'shock' });
    const pj = S.spawn('pearljam', TR.table + 4, 152, { id: 'pj', facing: -1 });
    pj.z = 24;
    S.sfx('pop', 0.6);
    S.standCard('pearljam', { y: NAME_TOP });
    S.cue('sting_reveal');
    await S.say('tonio', '它们叫“珍珠果酱”。会顺着菜，去治客人身上坏掉的地方。', { expr: 'smile' });
    await S.say('tonio', '这一盘，是给您的。', { expr: 'smile' });
    S.face(S.player, -1);
    await S.wait(0.4);
    S.sfx('sparkle', 0.8);
    S.fx('sparkles', { x: S.player.x, y: S.player.y - 30, n: 7, radius: 12, colour: '#ffe9a8', period: 0.5 }, { life: 0.9 });
    await S.say('josuke', 'Great！', { expr: 'smile' });
    S.mark('ch3_great');
    await S.say('okuyasu', '肩膀也好了！我再也不要回家吃泡面了！', { expr: 'smile' });
    pj.remove = true; if (dish) dish.remove = true; t2.remove = true;
    await S.fadeOut(0.6);
  }

  // ================================================================ 节拍 12 那天夜里：电视雪花
  async function beatTv(S) {
    S.party(['josuke'], { leader: 'josuke' });
    await S.setStage('living_ch3', { x: 231, y: 152, facing: -1, music: null, fade: false });
    S.player.visible = true;
    snapTo({ x: 231 });
    await S.fadeIn(0.6);
    await S.say('josuke', '哈啊……都这么晚了。电视怎么只剩雪花了。');
    let flick = -1;
    S.sfx('tv_game', 0.15);
    S.insert({
      draw: (wg, t) => {
        wg.fillStyle = '#16121c'; wg.fillRect(0, 0, 320, 180);
        wg.fillStyle = '#2a2430'; wg.fillRect(40, 18, 240, 144);
        const x0 = 52, y0 = 28, w = 216, h = 120;
        for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 3) {
          const v = 90 + ((Math.sin((x * 12.9898 + y * 78.233 + Math.floor(t * 24) * 37.719)) * 43758.5453) % 1 + 1) % 1 * 150;
          wg.fillStyle = 'rgb(' + (v | 0) + ',' + (v | 0) + ',' + ((v + 10) | 0) + ')'; wg.fillRect(x0 + x, y0 + y, 3, 3);
        }
        // 雪花里闪过一个发光的影子（两下），最后钻进右边的电线
        const on = (t > 1.4 && t < 1.55) || (t > 1.9 && t < 2.1) || (t > 2.6 && t < 3.1);
        if (on) {
          const k = t > 2.6 ? (t - 2.6) / 0.5 : 0, cx = 160 + k * 130, cy = 88;
          wg.fillStyle = '#ffec78';
          wg.fillRect(cx - 3, cy - 14, 6, 6); wg.fillRect(cx - 5, cy - 8, 10, 12); wg.fillRect(cx - 6, cy + 4, 4, 8); wg.fillRect(cx + 2, cy + 4, 4, 8);
          if (flick < 0) flick = t;
        }
        wg.fillStyle = '#0a080e'; wg.fillRect(284, 120, 36, 3);
      },
    });
    await S.wait(3.4);
    S.mark('ch3_tv');
    S.insert(null);
    await S.say('josuke', '……刚才电视里，是不是有什么东西？', { expr: 'shock' });
    S.stopMusic(0.6);
    await S.tbc({ hold: 2.0 });
    S.mark('ch3_tbc');
  }

  // ================================================================ 第3章主流程
  G.STORY.ch3 = async function (S) {
    if (T().resetCounters) T().resetCounters();
    P4().clearOverlays();
    G.P4CH3.F = {};
    await S.chapterCard('ch3');
    S.party(['koichi'], { leader: 'koichi' });
    koichi();
    await S.run(async (S2) => {
      await beatCalendar(S2);
      await beatConfess(S2);
    }, { keepLocked: true });
    // 节拍 3 第二天：教室自由走动 → 走廊
    S.party(['koichi', 'josuke', 'okuyasu'], { leader: 'koichi' });
    koichi();
    await S.run(async (S2) => {
      await S2.setStage('class_ch3', { x: 200, y: 158, facing: -1, music: 'daily', fade: false });
      S2.player.visible = true;
      G.world.snapCamera();
      await S2.fadeIn(0.5);
      S2.mark('ch3_school');
      setupSchoolFree(S2);
      S2.hint('E 调查　Q 换队长：康一按 U 能听到墙后的声音', 8);
    });
    await S.until(() => !!F().toHall && !S.busy);
    await S.run(async (S2) => {
      await S2.setStage('hall_ch3', { x: 600, y: 158, facing: -1, music: 'daily' });
      setupHallFree(S2);
    });
    await S.until(() => !!F().stare && !S.busy);
    // 节拍 4 → 5 → 段 1 → 6 → 段 2
    await S.run(async (S2) => {
      await beatMissing(S2);
      await beatVilla(S2);
      await C3().escape(S2);
      await beatKnob(S2);
      await C3().loveDeluxe(S2);
      await afterLoveDeluxe(S2);
      await villaOutIn(S2);
      setupVillaOut(S2);
    }, { keepLocked: false });
    await S.until(() => !!F().wuwu && !S.busy);
    // 「呜呜」→ 窗户炸开 → 段 3 海岬 → 啪嘤岬 → 笔记 → 餐厅 → 小游戏 → 电视雪花
    await S.run(async (S2) => {
      await windowBurst(S2);
      await capeIn(S2);
      await C3().cape(S2);
      await afterCape(S2);
      await beatNotes(S2);
      await trattoriaIn(S2);
      for (let i = 0; i < 4; i++) {
        await S2.fadeOut(0.4);
        await kitchenIn(S2, i);
        await S2.fadeIn(0.4);
        await C3().tonio(S2, i);
        if (i < 3) await dishScene(S2, i);
      }
      G.p4Ach.unlock('tonio');
      await caughtScene(S2);
      await beatTv(S2);
    }, { keepLocked: true });
  };
  G.STORY.ch3.marks = ['ch3_calendar', 'ch3_confess', 'ch3_hair_lift', 'ch3_school', 'ch3_bento', 'ch3_stare', 'ch3_missing', 'ch3_villa',
    'b05a_start', 'b05a_listen', 'b05a_dial', 'b05a_barricade', 'ch3_knob', 'ch3_act2', 'b05b_start', 'b05b_scalp', 'b05b_trap', 'b05b_white',
    'ch3_out', 'ch3_wuwu', 'b05c_tail', 'b05c_pop', 'b05c_saved', 'ch3_walkaway', 'ch3_notes', 'ch3_tonio', 'mg_round1', 'mg_round2', 'mg_round3',
    'mg_caught', 'ch3_great', 'ch3_tv', 'ch3_tbc'];
})();
