// 第3章　海边别墅 / 由花子与意大利菜（G.STORY.ch3，地图后缀 _ch3；开发脚本 第四部/docs/第3章_开发脚本.md）。整章流程：
//   节拍 1 篇章卡 → 日历地图（两枚新图钉 + 红章 1999年5月）→ 2 放学后的教室（告白、亿泰被头发吊起来、爱的豪华）
//   → 3 第二天自由走动（教室 → 走廊尽头的由花子）→ 4 康一不见了 → 5 海边别墅（电椅）→ 第5战段 1 逃脱
//   → 6 门把电由花子、回音 ACT2 → 段 2 别墅 → 7 别墅区（仗助 / 亿泰找「呜呜」）→ 段 3 海岬 → 8 啪嘤岬
//   → 9 英语笔记 → 10 意大利餐厅 → 11 小游戏 东尼欧的晚餐（四道菜）→ 12 电视雪花 → To Be Continued
//   克制：电椅只是绕着电线的椅子，由花子被电只是头发炸起来；悬崖只给剪影；亿泰的毛病全是卡通式（眼泪喷泉、搓泥、蛀牙飞出去、脚气冒烟）。
//   战斗和小游戏在 story/p4_ch3_fights.js（G.P4CH3）。
// p4_ch3.js 按顺序拆成 2 份，这是第 1 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).p4_ch3 || (window.JOJO_PARTS.p4_ch3 = { links: [] });

  const G = window.G;
  const T = () => G.TPL;
  const P4 = () => G.P4;
  const C3 = () => G.P4CH3;
  const F = () => G.P4CH3.F;
  const now = () => (G.clk ? G.clk.world : 0);
  const NAME_TOP = 100;
  const { base, walls } = G.p4Stage;
  const ST = G.STAGES;

  Object.assign(G.NAMES, { yukako: '由花子', tonio: '东尼欧', echoes2: '回音', pearljam: '珍珠果酱', okuyasu: '亿泰', echoes1: '回音' });

  // ================================================================ 地图
  ST.map_ch3 = base('map_ch3', 'morioh_map', 320, { yMin: 160, yMax: 170, music: null, obstacles: [] });
  ST.class_ch3 = base('class_ch3', 'budogaoka_classroom', 320, { obstacles: walls(8, 312, 320) });
  ST.hall_ch3 = base('hall_ch3', 'budogaoka_hall', 640);
  ST.villa_ch3 = base('villa_ch3', 'seaside_villa', 640, {
    music: 'tension', state: { shoebox: 0, chair: 0, hair_walls: 0, hair_door: 0, hair_stairs: 0, hair_window: 0 },
  });
  ST.villa_out_ch3 = base('villa_out_ch3', 'seaside_villa_out', 640, { music: 'tension' });
  ST.cape_ch3 = base('cape_ch3', 'cape_cliff', 320, { music: 'tension', obstacles: walls(8, 234, 320) });
  ST.trattoria_ch3 = base('trattoria_ch3', 'trattoria', 480);
  ST.kitchen_ch3 = base('kitchen_ch3', 'trattoria_kitchen', 480);
  ST.living_ch3 = base('living_ch3', 'higashikata_living', 480, { music: null, state: { fog: 0 }, obstacles: walls(10, 470, 480) });

  // ================================================================ 小工具（写法同序章）
  const pool = (cid) => G.party._actor(cid);
  function place(S, cid, x, y, facing, o = {}) {
    const a = pool(cid), W = G.world;
    Object.assign(a, { x, y, z: 0, facing: facing || 1, follow: null, hold: false, script: null, state: 'idle', remove: false, rot: 0, alpha: 1, tint: null });
    a.visible = o.visible !== false;
    if (W.player !== a) a.team = 'npc';
    a.play(a.idleAnim || 'idle');
    W.stage.add(a);
    return a;
  }
  const focus = (o) => { G.world.focus = o; };
  const snapTo = (o) => { G.world.focus = o; G.world.snapCamera(); };
  const koichi = () => C3().koichiGear(pool('koichi'), 1);

  // ================================================================ 节拍 1 日历地图（第3章自己的红章「1999年5月」，序章的两枚图钉变灰）
  const PINS_OLD = [[170, 70], [118, 126]];
  // 海边别墅的图钉跟杜王町地图的锚点 villa 走（重画的地图上别墅在东北海岬；旧坐标 [266,136] 落在海里、被红章盖住）
  const PINS_NEW = [{ at: 'villa', xy: [266, 136], label: '海边别墅' }, { xy: [146, 98], label: '意大利餐厅' }];
  async function calendar(S) {
    const ui = (G.D && G.D.ui) || {}, m = ui.map || {}, m3 = ui.map_ch3 || {};
    const img = (k) => { const im = k ? G.image(k) : null; return im && G.ready(im) ? im : null; };
    const ease = (u) => 1 - Math.pow(1 - Math.max(0, Math.min(1, u)), 3);
    const an = (G.D && G.D.bg && G.D.bg.morioh_map && G.D.bg.morioh_map.anchors) || {};
    const pins = PINS_NEW.map((p, i) => Object.assign({ t0: 0.5 + i * 0.45 }, p, p.at && an[p.at] ? { xy: an[p.at] } : {}));
    const stampAt = 0.5 + pins.length * 0.45 + 0.25;
    const pin = (g, xy, im, dy) => {
      if (!im) return;
      const meta = m.pin || { ax: 5, ay: 15 };
      g.drawImage(im, Math.round(xy[0] * 2 - meta.ax * 2), Math.round(xy[1] * 2 - meta.ay * 2 + (dy || 0)), im.width * 2, im.height * 2);
    };
    const h = P4().overlay((g, t) => {
      for (const xy of PINS_OLD) pin(g, xy, img(m.pin_gray && m.pin_gray.image));
      for (const q of pins) {
        const u = (t - q.t0) / 0.3;
        if (u < 0) continue;
        const dy = u < 1 ? -60 * (1 - ease(u)) : u < 1.4 ? -Math.round(Math.sin((u - 1) / 0.4 * Math.PI) * 6) : 0;
        pin(g, q.xy, img(m.pin && m.pin.image), dy);
        if (u >= 1) P4().text(g, q.label, Math.round(q.xy[0] * 2 + 12), Math.round(q.xy[1] * 2 - 34), '#fff4d6', 12, 'left', '#2a0a1a');
      }
      if (t >= stampAt) {
        const sm = m3.stamp, sim = sm && img(sm.image);
        if (sim) {
          const u = Math.min(1, (t - stampAt) / 0.14), sc = 1.9 - 0.9 * ease(u);
          const w = Math.round(sm.w * sc), hh = Math.round(sm.h * sc);
          g.save(); g.globalAlpha = Math.min(1, u * 2); g.drawImage(sim, Math.round(534 - w / 2), Math.round(262 - hh / 2), w, hh); g.restore();
        }
      }
      const pl = m.place, plim = pl && img(pl.image);
      if (plim) g.drawImage(plim, 640 - pl.w - 14, 12);
    }, { z: 1 });
    for (const q of pins) G.defer(q.t0 + 0.3, () => { S.sfx('pop', 0.7); S.sfx('thud', 0.4); }, 'ui');
    G.defer(stampAt, () => { S.sfx('thud', 1); S.sfx('card_flip', 0.6); S.shake(2, 0.2); }, 'ui');
    await S.wait(stampAt + 1.8, 'ui');
    return h;
  }
  async function beatCalendar(S) {
    S.player.visible = false;
    await S.setStage('map_ch3', { x: 160, y: 165, music: null });
    const h = await calendar(S);
    S.mark('ch3_calendar');
    await S.fadeOut(0.45);
    h.close();
  }

  // ================================================================ 节拍 2 放学后的教室：告白、亿泰被头发吊起来
  async function beatConfess(S) {
    S.party(['koichi'], { leader: 'koichi' });
    const p = koichi();
    await S.setStage('class_ch3', { x: 200, y: 158, facing: -1, music: 'daily', fade: false });
    p.visible = true;
    snapTo({ x: 160 });
    await S.fadeIn(0.6);
    await S.narrate('五月。我在学校里，第一次被女生叫住。', { pos: 'top' });
    const yk = S.spawn('yukako', -10, 158, { id: 'yukako', facing: 1, name: '山岸由花子' });
    await S.walk(yk, 120, 158, { speed: 46 });
    S.face(p, -1);
    await S.say('yukako', '广濑康一君。……可以占用你一点时间吗？');
    S.nameCard('yukako', { y: NAME_TOP });
    await S.say('koichi', '诶？我、我吗？', { expr: 'shock' });
    await S.say('yukako', '我注意你很久了。你在走廊上说话的声音，我一句都没漏过。', { expr: 'smile' });
    yk.play('blush');
    await S.say('koichi', '（这、这是……告白？！）', { expr: 'smile' });
    await S.say('yukako', '我想和你在一起。从今天起，我会把你照顾好的。', { expr: 'smile' });
    await S.say('koichi', '那个……能先从朋友做起吗？');
    yk.play('idle');
    await S.say('yukako', '朋友？……也好。那明天的便当我来做。你喜欢吃什么，我都知道。');
    S.mark('ch3_confess');
    await S.say('koichi', '（……都、都知道？）', { expr: 'shock' });
    await S.walk(yk, -20, 158, { speed: 50 });
    yk.visible = false;
    // 仗助、亿泰从窗边探头
    const js = place(S, 'josuke', 300, 150, -1), ok = place(S, 'okuyasu', 318, 160, -1);
    await Promise.all([S.walk(js, 238, 150, { speed: 60 }), S.walk(ok, 258, 162, { speed: 60 })]);
    S.face(p, 1);
    await S.say('okuyasu', '哟～康一，艳福不浅啊！', { expr: 'smile' });
    await S.say('josuke', '可那个女生……眼神有点不对劲。');
    await S.say('okuyasu', '交给我。她要是觉得康一不怎么样，自己就会走了吧？');
    // 两人故意走到门口大声说
    await Promise.all([S.walk(js, 70, 152, { speed: 70 }), S.walk(ok, 46, 160, { speed: 70 })]);
    S.face(js, -1); S.face(ok, -1);
    await S.say('okuyasu', '康一那家伙，矮、没胆、还尿过床！', { expr: 'smile' });
    await S.say('josuke', '对对，考试全靠蒙！', { expr: 'smile' });
    // 门“咣”地打开：由花子站在门口，长发像活的一样竖起来，一缕勾住亿泰的领子吊到半空
    yk.visible = true; yk.x = 14; yk.y = 158; yk.facing = 1;
    S.sfx('door', 0.9); S.sfx('sting_shock', 0.8);
    S.sfxText('咣', { wx: 14, wy: 120, wz: 0 }, { dur: 0.7 });
    yk.play('cmd');
    S.fx('wrap', { x: ok.x, y: ok.y, h: 30, w: 12, n: 4, kind: 'tendril', colour: '#1a1024' }, { life: 1.6, follow: ok });
    S.pose(ok, 'hurt');
    await S.animate(0.5, (k) => { ok.z = Math.round(26 * k); });
    S.mark('ch3_hair_lift');
    await S.say('yukako', '谁准你们说康一君的坏话？', { expr: 'rage' });
    S.standCard('lovedeluxe', { y: NAME_TOP });
    S.cue('sting_reveal');
    await S.wait(1.0);
    await S.say('okuyasu', '头、头发？！', { expr: 'shock' });
    // 发丝一松，摔在地上
    await S.animate(0.18, (k) => { ok.z = Math.round(26 * (1 - k)); });
    S.pose(ok, 'down');
    S.sfx('thud', 0.9); S.shake(2, 0.2);
    yk.play('idle');
    await S.wait(0.4);
    await S.say('yukako', '康一君，明天见。', { expr: 'smile' });
    await S.walk(yk, -24, 158, { speed: 50 });
    yk.remove = true;
    S.unpose(ok);
    await S.say('josuke', '……这下麻烦了。');
    await S.fadeOut(0.6);
  }

  // ================================================================ 节拍 3 第二天：自由走动（教室 → 走廊尽头的由花子）
  const KO_TOLD = '（康一的回音能听见墙后的声音：Q 换成康一按 U）';
  async function useBento(S) {
    F().bento = true;
    S.mark('ch3_bento');
    await S.say(null, '便当盒上贴着纸条：『给康一君。全部吃完哦。』');
    await S.say('koichi', '……什么时候放的？', { expr: 'shock' });
  }
  function setupSchoolFree(S) {
    const st = G.world.stage;
    T().prop(S, 'bento', 189, 149, { id: 'bento', frame: 0, z: 15 });   // 课桌面按新比例 11 px
    st.hotspots.push(
      { id: 'desk', x: 189, y: 152, r: 20, label: '康一的课桌', tags: ['erase'], use: useBento,
        look: async (S2, h, p) => {
          if (p.cid !== 'okuyasu') return;
          await S2.say('okuyasu', '这便当……要不我削掉它？');
          await S2.say('koichi', '不行！会被杀掉的！', { expr: 'shock' });
        } },
      { id: 'blackboard', x: 64, y: 150, r: 22, label: '黑板', use: async (S2) => { await S2.say(null, '值日表上，康一的名字旁边被人画了一颗小小的心。'); } },
      { id: 'lockers', x: 220, y: 150, r: 18, label: '储物柜', tags: ['fix'],
        use: async (S2) => { await S2.say(null, '康一的柜门关不严，像是被人撬过。'); },
        look: async (S2, h, p) => {
          if (p.cid !== 'josuke') return;
          F().locker = true;
          await S2.say('josuke', '……锁被弄坏了。谁撬了康一的柜子？');
        } },
      { id: 'window2', x: 270, y: 150, r: 18, label: '窗户', tags: ['listen', 'sound'],
        use: async (S2) => { await S2.say(null, '窗外的树叶在晃。'); },
        look: async (S2, h, p) => {
          if (p.cid !== 'koichi') return;
          F().wind = true;
          S2.sfx('wind', 0.4);
          await S2.say(null, '……沙沙。沙沙。');
          await S2.say(null, '窗外的树上，有头发一样的东西缠着。');
          await S2.say('koichi', '……我什么都没看见。', { expr: 'shock' });
        } },
    );
    st.triggers.push({ x0: -20, x1: 18, run: async () => { F().toHall = true; } });
    T().memberTalk({
      josuke: async (S2) => { await S2.say('josuke', '那个女生……在走廊那头吧。去问问清楚？'); },
      okuyasu: async (S2) => { await S2.say('okuyasu', '便当诶，我还没吃过女生做的便当……', { expr: 'smile' }); },
    });
    T().goal(S, { x: 14, y: 158, label: '走廊', delay: 40, every: 15, done: () => !!F().toHall, text: '去走廊（教室左边的门）' });
  }
  async function talkYukako(S, me) {
    const n = F().yTalk = (F().yTalk || 0) + 1;
    if (n === 1) await T().say(S, me, '康一君，便当好吃吗？', { expr: 'smile' });
    else if (n === 2) await T().say(S, me, '下午的数学，你有两道题空着呢。');
    else {
      await T().say(S, me, '我说了，我会把你照顾好的。', { expr: 'rage' });
      S.mark('ch3_stare');
      await S.say('koichi', '（……她一直盯着我。）', { expr: 'shock' });
      F().stare = true;
    }
  }
  function setupHallFree(S) {
    const st = G.world.stage;
    const yk = S.spawn('yukako', 60, 154, { id: 'yukako', facing: 1, name: '山岸由花子' });
    yk.talk = talkYukako; yk.label = '山岸由花子';
    st.hotspots.push({ id: 'yk_listen', x: 60, y: 154, r: 30, label: '由花子', tags: ['listen', 'sound'],
      look: async (S2, h, p) => {
        if (p.cid !== 'koichi') return;
        S2.sfx('heartbeat', 0.4);
        await S2.say(null, '……康一君、康一君、康一君……');
        await S2.say('koichi', '她一直在小声念我的名字……', { expr: 'shock' });
      } });
    T().goal(S, { x: 60, y: 154, label: '由花子', delay: 60, every: 15, done: () => !!F().stare, text: '走廊尽头站着由花子：走过去按 E' });
  }

  // ================================================================ 节拍 4 康一不见了
  async function beatMissing(S) {
    T().memberTalk({});
    await S.fadeOut(0.5);
    await S.narrate('那天放学，她说要请我去一个安静的地方补课。', { pos: 'top' });
    await S.narrate('然后，我什么都不记得了。', { pos: 'top' });
    S.party(['josuke', 'okuyasu'], { leader: 'josuke' });
    await S.setStage('class_ch3', { x: 160, y: 156, facing: -1, music: 'tension', fade: false });
    const ok = S.actor('okuyasu');
    if (ok) Object.assign(ok, { x: 210, y: 162, follow: null, facing: -1 });
    snapTo({ x: 160 });
    await S.fadeIn(0.5);
    await S.say('josuke', '康一没来？');
    await S.say('okuyasu', '他妈妈打电话问，是不是住在你家……', { expr: 'shock' });
    await S.say('josuke', '那个长发的女生也没来。');
    S.face(S.player, 1);
    if (ok) S.face(ok, -1);
    S.mark('ch3_missing');
    await S.wait(0.8);
    await S.fadeOut(0.6);
    focus(null);
  }

  // ================================================================ 节拍 5 海边别墅（电椅）
  async function beatVilla(S) {
    S.party(['koichi'], { leader: 'koichi' });
    const p = koichi();
    await S.setStage('villa_ch3', { x: 548, y: 156, facing: -1, music: 'tension', fade: false });
    T().prop(S, 'echair', 535, 141, { id: 'vl_chair0' });
    S.pose(p, 'down');
    snapTo({ x: 500 });
    await S.fadeIn(0.8);
    S.location('villa', { y: NAME_TOP });
    await S.wait(0.6);
    S.unpose(p);
    S.face(p, -1);
    S.mark('ch3_villa');
    const yk = S.spawn('yukako', 400, 156, { id: 'yukako', facing: 1, name: '山岸由花子' });
    await S.walk(yk, 500, 156, { speed: 40 });
    await S.say('yukako', '醒了？饭做好了。吃完就开始学习吧。', { expr: 'smile' });
    await S.say('yukako', '这把椅子是给你学习用的。答错一题，就会麻一下。');
    S.fx('lightning', { x0: 528, y0: 104, x1: 542, y1: 136, colour: '#fff4a0' }, { life: 0.3 });
    S.sfx('crossfire', 0.5);
    await S.say('koichi', '这、这是绑架吧！', { expr: 'shock' });
    await S.say('yukako', '我是在帮你。你会变成配得上我的人。', { expr: 'smile' });
    await S.say('yukako', '我去订橄榄油，一会儿就回来。你乖乖把这一页写完。');
    await S.walk(yk, 40, 156, { speed: 70 });
    S.sfx('door', 0.8);
    yk.remove = true;
    S.sfx('clang', 0.6);
    S.sfxText('咔嚓', { wx: 57, wy: 118, wz: 0 }, { dur: 0.7 });
    const c0 = S.actor('vl_chair0');
    if (c0) c0.remove = true;
    focus(null);
  }

  // ================================================================ 节拍 6 门把电由花子 → 回音 ACT2
  async function beatKnob(S) {
    const p = S.player;
    S.hint(null);
    focus({ x: 200 });
    S.sfx('footstep0', 0.6);
    await S.wait(0.4); S.sfx('footstep1', 0.7); await S.wait(0.4); S.sfx('footstep2', 0.8);
    await S.say('koichi', '（脚步声……她回来了！）', { expr: 'shock' });
    // 握住门把：电线连着门把，「滋啦」一声，头发全炸起来
    S.sfx('crossfire', 0.9);
    S.fx('lightning', { x0: 57, y0: 70, x1: 57, y1: 112, colour: '#fff4a0' }, { life: 0.5 });
    S.flash(0.12, 0.6, '#fff4a0');
    S.sfxText('滋啦！', { wx: 57, wy: 110, wz: 0 }, { dur: 1.0 });
    S.shake(3, 0.4);
    S.mark('ch3_knob');
    await S.wait(0.6);
    await S.say('yukako', '……康一君。你居然想逃？', { expr: 'rage' });
    // 头发从门缝钻进来，缠住康一的头，把他拖到门口
    S.state('hair_walls', 1);
    S.sfx('slime', 0.9);
    S.fx('wrap', { x: p.x, y: p.y, h: 30, w: 12, n: 4, kind: 'tendril', colour: '#1a1024' }, { life: 1.6, follow: p });
    S.pose(p, 'hurt');
    await S.animate(0.8, (k) => { p.x = G.lerp(p.x, 170, k * 0.35); });
    p.x = 170;
    for (const id of ['vl_shoe', 'vl_chair']) { const a = S.actor(id); if (a) { S.sfx('crash', 0.7); await S.arc(a, a.x + 60, 168, 12, 0.35, { spin: 1 }); } }
    S.state('hair_door', 1);
    const yk = S.spawn('yukako', 60, 156, { id: 'yukako', facing: 1, name: '山岸由花子' });
    yk.play('cmd');
    S.sfx('sting_shock', 0.7);
    await S.wait(0.5);
    S.unpose(p);
    S.face(p, -1);
    // 回音 ACT1 缩成一团、壳裂开
    const e1 = S.spawn(C3().ECH1(), p.x - 16, 158, { id: 'e1_shell', facing: -1 });
    e1.z = 6;
    e1.play('hatch');
    S.sfx('glass_break', 0.6);
    S.fx('crack', { x: e1.x, y: e1.y - 14, size: 10 }, { life: 1.2 });
    await S.say('koichi', '回音……你别死！', { expr: 'shock' });
    S.flash(0.2, 0.8, '#f4ffd0');
    S.sfx('power_up', 0.9);
    await S.animate(0.4, (k) => { e1.alpha = 1 - k; });
    e1.remove = true;
    C3().koichiGear(p, 2);
    await S.summon(p, { dur: 0.3, rise: 8, card: { y: NAME_TOP } });
    S.mark('ch3_act2');
    await S.say('koichi', '……不是死了。是长大了！');
    yk.play('idle');
    S.music('battle', 0.3);
    await S.vs({ key: 'lovedeluxe', hero: 'koichi', enemy: { cid: 'yukako', anim: 'cmd' } });
    G.uifx.vsTag('lovedeluxe');
    focus(null);
  }

  Object.assign(P, {
    G, T, P4, C3, F, NAME_TOP, pool, place, focus, snapTo, koichi, beatCalendar, beatConfess,
    setupSchoolFree, setupHallFree, beatMissing, beatVilla, beatKnob,
  });
})();
