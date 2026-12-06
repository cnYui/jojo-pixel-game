// 第8章　埃及沙漠 / 九荣神：沙与预言（规划 §6.7；原著 183–192 话，游戏内第 29–31 天）
//   2026-10-20 照游玩脚本 ch8 整章重写（用户要求：用已交付素材把第5章到终章全部做完）。
//   初版（10 月初，14 KB）的机关写法沿用：盖布神的声圈 / 水爪、滑翔的水柱、托特预言的 30 秒计时；
//   这一版补自由走动（埃及海岸、阿斯旺街市）、投口香糖小游戏、掰手腕、九荣神过场、墓与花京院离队，
//   台词逐字照脚本，坐标全部从背景导出的 anchors 取（bgA 带默认值）。
//
//   流程：篇章卡 → 埃及海岸（SPW 直升机送来伊奇、投口香糖收买它）→ 自由走动 → 埃及九荣神 →
//   沙漠：直升机被击落、花京院 / 波鲁纳雷夫 / 阿布德尔接连倒下 → 第 16 战段 1 盖布 · 沙地（听声辨位 + 石子诱饵）
//   → 段 2 盖布 · 滑翔（↑↓ 躲水柱 + 愚者体力）→ 扔出伊奇、恩多尔自尽、沙丘下的墓 → 花京院住院离队
//   → 阿斯旺（只有伊奇 / 波鲁纳雷夫能当队长；假承太郎、茶馆掰手腕）→ 第 17 战三个托特预言 → 奥因哥现形、TBC
//
//   克制处理（规划 §4.6）：直升机驾驶员只有远景剪影 + 无线电一句；花京院眼伤只捂眼、不画血，之后缠绷带；
//   恩多尔之死只用背对 + 黑屏 + 很轻的水声 + 留白；埋葬只有沙堆和拐杖剪影。
// ch08.js 按顺序拆成 3 份，这是第 1 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).ch08 || (window.JOJO_PARTS.ch08 = { links: [] });

  const G = window.G, J = G.J25, M = G.MID, T = G.TPL, F = () => G.flags, X = G.EXTRA;
  const I = G.input;   // 战斗机关里直接读按键（E / J / K / ↑↓）
  const CREW5 = ['jotaro', 'joseph', 'avdol', 'kakyoin', 'polnareff'];   // 伊奇 8-03 入队；花京院 8-10 离队
  const lines = async (S, rows) => { for (const row of rows) await S.say(row[0], row[1], row[2] ? { expr: row[2] } : {}); };
  const pick = (key, arr) => arr[(T.count(key) - 1) % arr.length];
  const sayBy = (S, p, map) => S.say(p.cid, T.by(p, map));
  // 音效：新合成的还没进数据包时用现成的顶上（直接播不存在的名字会记 missingSfx）
  const hasSnd = n => !!(G.audio && G.audio.has && G.audio.has(n));
  const snd = (name, alt, o = {}) => { if (hasSnd(name)) G.audio.sfx(name, o); else if (alt) G.audio.sfx(alt, o); };
  const amb = (S, name, alt, vol) => { if (hasSnd(name)) S.ambient(name, vol); else if (alt) S.ambient(alt, vol * .6); };
  const calmStands = () => { for (const a of (G.party && G.party.members) || []) if (a.stand && a.stand.visible && a.stand.mode !== 'recall') a.stand.recall({ sfx: false }); };
  const follow = () => { if (G.party && G.party.rebuildFollow) G.party.rebuildFollow(); };

  // ---------------------------------------------------------------- 背景锚点（没有就用背景规格里的默认值）
  const bgA = (bg, k, d) => { const b = G.D && G.D.bg && G.D.bg[bg]; const v = b && b.anchors ? b.anchors[k] : null; return v != null ? v : d; };
  const COd = { arrive: [60, 164], shore: [30, 170], helipad: [200, 162], sign: [124, 150], road: [290, 162], beach: [150, 168] };
  const DDd = { arrive: [40, 164], jeep: [28, 166], crash: [520, 108], rocks: [[120, 160], [300, 158], [470, 162]],
    pebbles: [[136, 166], [214, 171], [318, 163], [402, 170], [490, 166]], dune_ndoul: [600, 150], grave: [560, 164] };
  const ASd = { arrive: [40, 164], orange: [150, 152], orange_vendor: [168, 160], tea_table: [300, 158], tea: [300, 152],
    teahouse_owner: [330, 156], cloth: [420, 150], carriage: [560, 162], boingo: [690, 156], alley: [700, 150], crate: [716, 158],
    fountain: [810, 156], exit: [940, 162], tea_seats: [[286, 158], [314, 158]] };
  const CO = k => bgA('egypt_coast', k, COd[k]);
  const DD = k => bgA('desert_day', k, DDd[k]);
  const AS = k => bgA('aswan_town', k, ASd[k]);
  // 站人的锚点 y 夹进可走带（背景的物件锚点有时给的是物件底，人要站在它前面）
  const footY = (id, y) => { const st = G.STAGES[id]; return G.clamp(y, st.yMin + 2, st.yMax - 2); };
  const at = (id, k, getter) => { const v = getter(k); return [v[0], footY(id, v[1])]; };

  // 世界地图上本章要用的“埃及东部沙漠”（第 30 天在路上；CITIES 里只有大城市，这里补一个坐标给航线用）
  if (!T.CITIES['埃及东部沙漠']) T.CITIES['埃及东部沙漠'] = [54, 77];

  function place(S, cid, x, y = 164, facing = 1) {
    const a = S.actor(cid); if (!a) return null;
    a.visible = true; a.follow = null; a.x = x; a.y = y; a.facing = facing; a.alpha = 1; a.scale = 1; S.unpose(a);
    return a;
  }
  function sit(S, cid, x, y, facing = 1) {
    const a = place(S, cid, x, y, facing);
    if (a) S.pose(a, 'sit', { freeze: 0 });
    return a;
  }
  // 角色原地播一段动作（不挡剧情）
  function act(a, anim, ms) {
    if (!a) return;
    a.hold = true; a.frozen = null; a.play(anim, { restart: true });
    G.defer((ms || 600) / 1000, () => { if (a && !a.remove) { a.hold = false; a.play(a.idleAnim || 'idle'); } }, 'world');
  }
  // 插入画面里的一张漫画格（prop:comic_panel 的帧：0–5 第 8 章三组，12 大问号）
  const comicCell = (g, frame, x, y) => {
    const A = G.propAtlas('comic_panel');
    if (A && A.ready && A.ready()) A.draw(g, 'idle', frame, x + 34, y + 56);
  };

  // ---------------------------------------------------------------- 纪念品（story\extras.js）
  X.souvenir({ id: 'ch8_gum_wrapper', chapter: 'ch8', name: '咖啡味口香糖的包装纸', desc: '银色的包装纸，还有一点咖啡味。伊奇入队的“契约书”。', hint: '海岸，伊奇入队的沙滩上' });
  X.souvenir({ id: 'ch8_comic_page', chapter: 'ch8', name: '托特神漫画的一页', desc: '画着一个被马车撞飞的人。……画得还挺好。', hint: '阿斯旺窄巷的木箱后面（要钻得进去的鼻子）' });
  X.souvenir({ id: 'ch8_teahouse_sign', chapter: 'ch8', name: '阿斯旺茶馆的木牌', desc: '掰手腕赢来的招牌。背面刻着“薄荷茶 两杯起”。', hint: '阿斯旺的茶馆，跟老板比比力气' });

  // ================================================================ 8-02 SPW 的直升机
  async function heliArrive(S) {
    calmStands(); S.party(CREW5, { leader: 'jotaro' });
    const ar = CO('arrive'), hp = CO('helipad');
    await S.setStage('coast_ch8', { x: ar[0], y: footY('coast_ch8', ar[1]), music: 'daily' });
    amb(S, 'sea_loop', 'wind_loop', .18);
    for (const [cid, dx] of [['jotaro', 0], ['joseph', 24], ['avdol', 44], ['kakyoin', -20], ['polnareff', 66]]) place(S, cid, ar[0] + dx, footY('coast_ch8', ar[1]), 1);
    S.location('egypt_coast');
    // 直升机从画面右上飞进来：旋翼两帧交替（不是“会自己播”的 loop 道具，这里按 12 fps 手动换帧）
    const heli = T.prop(S, 'heli', 372, 24, { id: 'spw_heli' });
    await S.wait(.5);
    snd('heli', 'plane_engine', { vol: .5 });
    await S.animate(1.1, k => {
      if (!heli) return;
      heli.x = G.lerp(372, hp[0], k); heli.y = G.lerp(24, hp[1] - 26, k) - Math.sin(k * Math.PI) * 4;
      heli.frozen = Math.floor(G.clk.world * 12) % 2;
    });
    S.sfx('crash', .35); S.shake(1, .25);
    for (let i = 0; i < 3; i++) S.fx('dust', { x: hp[0] - 12 + i * 12, y: footY('coast_ch8', hp[1]), size: 10 }, { life: .6 });
    const pilot = S.spawn('npc_spw', hp[0] - 34, footY('coast_ch8', hp[1]), { id: 'spw_pilot', team: 'npc', label: 'SPW 驾驶员' });
    const dog = S.spawn('iggy', hp[0] - 16, footY('coast_ch8', hp[1]), { id: 'iggy_beach', team: 'npc', label: '伊奇' });
    dog.talk = null;
    await S.walk(pilot, hp[0] - 66, footY('coast_ch8', hp[1]), { speed: 52 });
    await S.say('npc_spw', '乔斯达先生，您要的“援军”送到了。', { name: 'SPW 驾驶员', actor: pilot });
    await S.say('joseph', '来了来了！大家看，这就是我说的替身使者——伊奇！');
    await S.say('polnareff', '……狗？');
    // 伊奇扑到波鲁纳雷夫头上（不画伤口，只演扯头发）
    S.sfx('dog_bark');
    const pol = S.actor('polnareff');
    if (pol) pol.facing = dog.x > pol.x ? 1 : -1;
    await S.arc(dog, pol ? pol.x + 6 : dog.x, pol ? pol.y : dog.y, 26, .32, { anim: 'dodge' });
    dog.y = pol ? pol.y - 40 : dog.y; dog.z = 0;
    act(dog, 'bite', 700); act(pol, 'shock', 800);
    await S.say('polnareff', '哇！别扯我的头发！这是我精心梳了一早上的——！', { expr: 'shock' });
    await S.arc(dog, CO('helipad')[0] - 8, footY('coast_ch8', hp[1]), 18, .28);
    S.word('ふん', dog);
    await S.say('npc_spw', '这只狗……很难搞，祝你们好运。', { name: 'SPW 驾驶员', actor: pilot });
    await S.say('avdol', '它叫伊奇。在纽约的街头，连警察都抓不到它。');
    await S.say('joseph', '放心，我有秘密武器——咖啡味的口香糖！');
    G.flags.ch8HeliSeen = true;
  }

  // ================================================================ 8-03 投口香糖（小游戏，不会失败）
  async function gumToss(S) {
    S.flags.ch8GumTries = 0;
    const dog = S.actor('iggy_beach');
    const beach = CO('beach'), gy = footY('coast_ch8', beach[1]);
    if (dog) { dog.x = beach[0] - 40; dog.y = gy; dog.facing = 1; dog.play('run'); }
    // 伊奇在沙滩上来回跑（3 s 一个来回，到头停 0.3 s 回头看）
    let t = 0, dir = 1, rest = 0;
    T.tick(dt => {
      if (!dog || dog.remove) return true;
      t += dt;
      if (rest > 0) { rest -= dt; return false; }
      dog.x += dir * 26 * dt; dog.facing = dir;
      if (Math.abs(dog.x - (beach[0] + dir * 50)) < 2) { dir = -dir; rest = .3; dog.x = beach[0] - dir * -50; }
      if (t > 90) return true;
      return false;
    });
    const gum = T.prop(S, 'gum', CO('arrive')[0] + 92, footY('coast_ch8', 166), { id: 'gum_box' });
    await S.say('joseph', '咖啡味的！你闻闻——接住！');
    const MISS = {
      1: async () => { await S.say('joseph', '喂！那是付了钱的！……再来一块！'); S.sfx('pop', .5); },
      2: async () => {
        const pol = S.actor('polnareff');
        if (dog && pol) { S.sfx('dog_bark'); await S.arc(dog, pol.x, pol.y - 40, 24, .3, { anim: 'dodge' }); act(pol, 'shock', 700); }
        await S.say('polnareff', '为什么又是我——！', { expr: 'shock' });
        if (dog && pol) { dog.x = beach[0]; dog.y = gy; }
      },
      3: async () => { S.sfx('pop', .5); S.word('ポン', S.actor('avdol')); await S.say('avdol', '……乔斯达先生，再低一点。'); },
      4: async () => { act(dog, 'dodge', 600); await S.say('joseph', '这只狗，在看不起我……！'); },
    };
    let tries = 0, hit = false;
    while (!hit && tries < 5) {
      tries++;
      S.flags.ch8GumTries = tries;
      if (tries >= 5) {   // 第 5 次自动扔中
        hit = true;
        break;
      }
      const ok = await S.aim({ label: '方向键对准伊奇，J 扔口香糖', throw: true, time: 3, r: 16, start: [40, -10], drift: 14 + 4 * tries, jitter: .5 });
      if (ok) { hit = true; break; }
      await MISS[tries]();
    }
    if (gum) gum.remove = true;
    S.sfx('pop', .5);
    if (dog) { act(dog, 'dodge', 500); }
    await S.wait(.4);
    // 伊奇嚼着口香糖，慢吞吞走到乔瑟夫脚边坐下
    if (dog) {
      const jo = S.actor('joseph');
      await S.walk(dog, (jo ? jo.x : CO('arrive')[0]) + 26, gy, { speed: 34, anim: 'walk' });
      S.pose(dog, 'sit', { freeze: 0 });
    }
    await S.say('joseph', '哈哈哈！看见没有？这就是交涉的艺术！');
    await S.say('kakyoin', '……靠口香糖收买的援军。');
    const dogAt = dog ? { x: dog.x, y: dog.y } : { x: beach[0], y: gy };
    if (dog) dog.remove = true;
    // 入队的是队伍里的伊奇（另一个 Actor）：先撤掉海滩上那只 NPC，在它的位置入队，不然会有两只伊奇
    await S.join('iggy', { notice: true, x: dogAt.x, y: dogAt.y });
    S.nameCard('iggy');
    // 测试器用这个旗标判断“口香糖小游戏已经演完”，之后才在海岸自由走动
    F().ch8Gum = true;
  }

  // ================================================================ 8-04 埃及海岸（自由走动）
  function setupCoast(S) {
    const st = G.STAGES.coast_ch8;
    st.props = []; st.triggers = [];
    const pilotAt = [CO('helipad')[0] - 26, footY('coast_ch8', CO('helipad')[1])];
    st.npcs = [
      T.npc('npc_spw', 'spw_pilot', pilotAt[0], pilotAt[1], { facing: -1, label: 'SPW 驾驶员', name: 'SPW 驾驶员', talk: async (S, a) => {
        const p = S.player;
        if (p && p.cid === 'iggy') { S.sfx('dog_bark'); await S.say('iggy', '汪。'); await S.say('npc_spw', '……你别瞪我。口香糖不是我买的。', { name: 'SPW 驾驶员', actor: a }); return; }
        await S.say('npc_spw', pick('c8pilot', ['这只狗……很难搞。', '车给你们备在土路上了。直升机我开回去。', '祝你们好运。']), { name: 'SPW 驾驶员', actor: a });
      } }),
    ];
    const H = (id, k, label, tags, use, look, o = {}) => {
      const v = CO(k);
      return J.hot(id, v[0], footY('coast_ch8', v[1] + (o.dy || 0)), label, tags, use, look, Object.assign({ ry: 90, r: 22 }, o));
    };
    st.hotspots = [
      H('heli', 'helipad', '直升机', [], async (S, h, p) => sayBy(S, p, {
        joseph: '这次的飞机不是我开的！所以绝对不会掉下来！', _: 'SPW 财团的直升机，旋翼还在慢慢转。' }),
      async S => { S.sfx('metal_scrape', .4); await S.say('jotaro', '……旋翼上有沙子。'); }),
      H('sign', 'sign', '路牌', [], async (S, h, p) => sayBy(S, p, {
        avdol: 'EGYPT。……这一次，是真的回来了。', _: '双语的路牌：EGYPT。' }), null, { dy: 10 }),
      H('shore', 'shore', '海浪', [], async (S, h, p) => sayBy(S, p, {
        polnareff: '海水好清……我的头发被那只狗弄得全是沙子。', _: '海浪一下一下拍着沙滩。' })),
      X.hot('ch8_gum_wrapper', CO('beach')[0] + 10, footY('coast_ch8', CO('beach')[1]), { label: '沙上一张银色的包装纸', look: null }),
      M.exit('road', CO('road')[0], '土路（出发）', 'ch8Road'),
    ];
    st.onLook = async (S, p) => S.say(p.cid, T.by(p, {
      iggy: '（伊奇对着大海打了个喷嚏。）', _: '……海风有点咸。' }));
  }
  async function coastExplore(S) {
    calmStands(); S.party(CREW5.concat('iggy'), { leader: 'jotaro' });
    setupCoast(S);
    await S.setStage('coast_ch8', { x: 55, y: footY('coast_ch8', CO('arrive')[1]), music: 'daily' });
    amb(S, 'sea_loop', 'wind_loop', .16);
    T.prop(S, 'spw_jeep', CO('road')[0], footY('coast_ch8', CO('road')[1] + 2), { id: 'coast_jeep', facing: -1, frame: 0 });
    follow();
    T.memberTalk({
      joseph: async s => s.say('joseph', pick('c8talkj', ['伊奇可是我从纽约请来的！', '它喜欢咖啡味……我口袋里还有一整盒。'])),
      avdol: async s => s.say('avdol', pick('c8talka', ['伊奇的替身叫“愚者”，能用沙子变出任何形状。', '别小看它。'])),
      kakyoin: async s => s.say('kakyoin', pick('c8talkk', ['……它刚才对我龇牙了。', '狗也会讨厌人吗？'])),
      polnareff: async s => s.say('polnareff', pick('c8talkp', ['那只狗绝对是故意的！', '我的头发……'])),
      jotaro: async s => s.say('jotaro', pick('c8talkt', ['……', '……狗。'])),
      iggy: s => { s.sfx('dog_bark'); return s.say('iggy', '汪。'); },
    });
    S.free(true);
    S.hint('海岸：E 调查；沿着土路往右走。', 8);
    T.goal(S, { x: CO('road')[0], y: footY('coast_ch8', CO('road')[1]) - 44, label: '出发', delay: 40, every: 25,
      done: () => !!F().ch8Road, text: 'SPW 的车在土路上等着。' });
    await S.until(() => F().ch8Road && !S.busy);
    S.free(false);
  }

  // ================================================================ 8-05 埃及九荣神
  async function nineGods(S) {
    // 先把上一段淡到全黑，再淡回来：神名卡和对白要看得见。
    //   （setStage 的 fade:false 会连淡入一起跳过；黑幕是画在 UI 层之上的，卡片也一起被罩住）
    await S.fadeOut(.5);
    await S.fadeIn(.3);
    await S.title('nine_gods');
    await S.say(null, 'DIO 手下最后的刺客——以埃及九位神明为名的替身使者，正在前方等着。');
    await S.setStage('map_ch8', { x: 100, y: 160, music: 'travel' });
    await S.route(['红海', '埃及东部沙漠'], { vehicle: 'car', day: 30, left: 21,
      history: ['东京', '香港', '新加坡', '加尔各答', '瓦拉纳西', '卡拉奇', '阿拉伯沙漠', '红海'] });
  }

  // ================================================================ 8-06 沙漠里的水声
  async function desertAmbush(S) {
    const ar = DD('arrive');
    await S.setStage('desert_ch8', { x: ar[0], y: footY('desert_ch8', ar[1]), music: null });
    S.state('smoke', 0); S.state('sunset', 0);
    amb(S, 'wind_loop', 'wind', .1);
    S.party(CREW5.concat('iggy'), { leader: 'jotaro' });
    for (const [cid, dx] of [['jotaro', 40], ['joseph', 16], ['avdol', 62], ['kakyoin', 84], ['polnareff', 104], ['iggy', 22]])
      place(S, cid, ar[0] + dx, footY('desert_ch8', ar[1]), 1);
    T.prop(S, 'spw_jeep', DD('jeep')[0], footY('desert_ch8', DD('jeep')[1]), { id: 'desert_jeep', frame: 0 });
    S.location('egypt_desert');
    await S.until(() => !G.uifx.cards.some(k => k.kind === 'loc'));
    await S.say('joseph', '休息一下。SPW 的直升机应该已经飞回去了。');
    snd('water_jet', 'water_splash', { vol: .3 });
    await S.wait(.6);
    // 远处天上：直升机剪影一歪、冒黑烟、落到沙丘后面（只有远景剪影 + 无线电一句）
    const crash = DD('crash');
    const sil = T.prop(S, 'heli', crash[0], crash[1], { id: 'crash_heli', scale: .5, alpha: .7 });
    S.state('smoke', 1);
    snd('crash', 'explosion', { vol: .4 });
    if (sil) await S.animate(.6, k => { sil.x = crash[0] + k * 26; sil.y = crash[1] + k * k * 26; sil.rot = k * .6; sil.frozen = Math.floor(G.clk.world * 10) % 2; });
    else await S.wait(.6);
    if (sil) { sil.remove = true; }
    await S.say('npc_spw', '……来不及了。', { name: '无线电', portrait: false });
    S.sfx('radio_static', .6);
    await S.wait(1);
    await S.say('avdol', '直升机……被打下来了！从那么远的地方？！');
    await S.say('kakyoin', '大家别动！有东西在沙子底下——');
    const kak = S.actor('kakyoin');
    if (kak) {
      S.fx('water_gush', { x: kak.x, y: footY('desert_ch8', kak.y), size: 14 }, { life: .6 });
      S.sfx('water_jet', .7);
      S.pose(kak, 'cover_eyes', { freeze: 0 });
    }
    await S.say('kakyoin', '……看不见了。', { expr: 'hurt' });
    const pol = S.actor('polnareff');
    if (pol) { pol.facing = 1; await S.walk(pol, pol.x + 14, footY('desert_ch8', pol.y), { speed: 90 }); }
    await S.say('polnareff', '花京院！', { expr: 'shock' });
    S.sfx('water_jet', .7);
    if (pol) { S.pose(pol, 'hurt', { freeze: 0 }); pol.y = footY('desert_ch8', pol.y + 2); }
    await S.say('avdol', '它是靠声音找人的！……我来引开它！');
    // 阿布德尔把手镯往右扔出 80 px（落沙的声圈 48 px），0.6 s 什么都没发生
    if (kak) { S.unpose(kak); S.pose(kak, 'cover_eyes', { freeze: 0 }); }
    const av = S.actor('avdol');
    if (av) {
      S.sfx('metal_drop', .8);
      const bx = av.x + 80, by = footY('desert_ch8', av.y);
      S.fx('shockwave', { x: bx, y: by, squash: .3, r_max: 48, dur: .5, colour: '#e8d8a8' });
      await S.wait(.6);
      await S.say('avdol', '……不上当？！');
      S.sfx('water_jet', .7);
      S.pose(av, 'down', { freeze: 0 });
    }
    await S.say('joseph', '阿布德尔！……可恶，谁都不能动了！', { expr: 'shock' });
    await S.say('jotaro', '……老头子，你别出声。');
    // 远处的沙丘上：拄拐杖的人跪坐着、耳朵贴着拐杖
    const ws = await T.showScene(S, { bg: 'desert_day', letterbox: 20, parts: [
      { kind: 'sprite', cid: 'ndoul', anim: 'idle', x: 210, y: 152, scale: 2 }] });
    S.sfx('cane_tap', .8);
    await S.wait(.35);
    S.sfx('cane_tap', .8);
    S.nameCard('ndoul');
    await S.wait(.5);
    await S.say('ndoul', '……五个人、一条狗。声音，已经告诉了我一切。', { name: '恩多尔' });
    ws.close();
    S.letterbox(false);
    await S.vs({ key: 'geb', hero: 'jotaro', enemy: { cid: 'geb', portrait: 'ndoul' } });
    G.uifx.vsTag(null);
    await S.title('god_geb');
    await S.say('joseph', '承太郎……只有你和伊奇了。我们这些人一动，就会被它听见。');
    // 承太郎拿出口香糖晃了晃
    const gum = T.prop(S, 'gum', S.player.x + 12, footY('desert_ch8', S.player.y) - 26, { id: 'jotaro_gum' });
    await S.say('jotaro', '……跟上。');
    if (gum) gum.remove = true;
    const ig = S.actor('iggy');
    if (ig) { await S.walk(ig, S.player.x - 18, footY('desert_ch8', S.player.y + 2), { speed: 60 }); S.pose(ig, 'sit', { freeze: 0 }); await S.say('iggy', '……汪。'); S.unpose(ig); }
    S.flags.ch8AmbushSeen = true;
  }

  Object.assign(P, {
    G, J, M, T, F, X, I, CREW5, pick, sayBy, snd, amb, calmStands, follow, DD, AS, footY, place, sit,
    comicCell, heliArrive, gumToss, coastExplore, nineGods, desertAmbush,
  });
})();
