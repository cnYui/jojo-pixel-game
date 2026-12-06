// ch04.js 按顺序拆成 2 份，这是第 2 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).ch04 || (window.JOJO_PARTS.ch04 = { links: [] });
  const {
    G, J, T, F, crew, lines, hot, follow, snd, amb, calmStands, place, hasAnim, drawProp, CA, AL, VS,
    GH, sayHH, sayEmp, sayNena, anneFollow, hangedSpec, HANGED, EMP_SCALE, EMP_DX,
    memberTalkCalcutta, setupCalcutta,
  } = P;

  async function arrivalIntro(S) {
    calmStands();
    const [ax, ay] = CA('arrive');
    const order = [['jotaro', 60], ['joseph', 40], ['avdol', 22], ['kakyoin', 4], ['polnareff', -14]];
    for (const [cid, dx] of order) place(S, cid, ax + dx, ay - 4 + (dx % 3), 1);
    const anne = S.actor('anne') || S.spawn('anne', ax - 26, ay + 6, { id: 'anne', team: 'npc', label: '安妮', name: '安妮' });
    anne.follow = null; anne.x = ax - 26; anne.y = ay + 6; anne.facing = 1; anne.visible = true;
    S.location('calcutta');
    await S.wait(.6);
    await lines(S, [['polnareff', 'Oh la la……这么多人！'], ['joseph', '加尔各答。……这里的人比香港还多。']]);
    // 一群小孩围住乔瑟夫（规划：只做围上来、乔瑟夫撒钱跑路）
    const jos = S.actor('joseph');
    const kids = [];
    for (let i = 0; i < 3; i++) {
      const k = S.spawn('npc_kid', jos.x + 70 + i * 16, jos.y + (i - 1) * 4, { id: 'c4kid' + i, team: 'npc', name: '小孩' });
      k.facing = -1; k.standReact = false; k.talk = null; kids.push(k);
    }
    // 围在乔瑟夫跟前（站在他前面一排，别叠到承太郎身上）
    const ring = [[-12, 8], [6, 10], [22, 7], [-26, 12], [16, 14], [34, 11]];
    await Promise.all(kids.map((k, i) => S.walk(k, jos.x + ring[i][0], jos.y + ring[i][1], { speed: 120, anim: 'run' })));
    await S.say('npc_kid', '先生！先生！给一点零钱吧！', { name: '小孩', actor: kids[0] });
    S.sfx('coin'); jos.facing = 1;
    await lines(S, [['joseph', '好好好，一人一个——']]);
    for (let i = 3; i < 6; i++) {
      const k = S.spawn('npc_kid', jos.x + 120 + i * 10, jos.y + (i % 3 - 1) * 4, { id: 'c4kid' + i, team: 'npc', name: '小孩' });
      k.facing = -1; k.standReact = false; k.talk = null; kids.push(k);
      S.walk(k, jos.x + ring[i][0], jos.y + ring[i][1], { speed: 140, anim: 'run' }).catch(G.cancelIgnore);
    }
    await S.wait(.6);
    await lines(S, [['joseph', 'OH MY GOD！怎么一下子来了这么多！', 'shock']]);
    S.sfx('coin', { rate: 1.2 }); S.fx('burst', { x: jos.x + 10, y: jos.y - 30, n: 12, speed: 60, colours: ['#ffe273', '#d8b040'] });
    await lines(S, [['joseph', '……都拿去！快走快走！']]);
    for (const k of kids) S.walk(k, k.x + 40 + Math.random() * 40, k.y, { speed: 110, anim: 'run' }).catch(G.cancelIgnore);
    await S.wait(.7);
    for (const k of kids) k.remove = true;
    await lines(S, [['avdol', '印度就是这样。……第一次来的人，不是爱上她，就是受不了她。'], ['jotaro', '……呀嘞呀嘞。']]);
  }
  // 巷口：荷尔·荷斯 → 波鲁纳雷夫冲进巷子
  async function holhorseAppears(S) {
    calmStands(); S.hint(null);
    S.state('roof_hh', 0);
    const [mx, my] = CA('alley_mouth');
    const p = S.player;
    for (const cid of crew) { const a = S.actor(cid); if (a) a.follow = null; }
    const anne = S.actor('anne'); if (anne) anne.follow = null;
    const hh = S.spawn('holhorse', mx + 6, my + 6, { id: 'holhorse_cut', team: 'npc', name: '荷尔·荷斯' });
    hh.facing = -1; hh.alpha = 0; hh.standReact = false; hh.talk = null;
    S.music('tension');
    await S.animate(.6, k => { hh.alpha = k; hh.x = mx + 6 - k * 14; });
    S.nameCard('holhorse');
    await sayHH(S, '哟。可让我好等。');
    await sayHH(S, '比起当老大，我更适合当老二。');
    await sayHH(S, '我的搭档，你们应该听说过——两只手都是右手的那位。');
    const pol = S.actor('polnareff');
    if (pol) { pol.facing = 1; S.emote(pol, '！', .8); }
    await T.closeup4(S, { cid: 'polnareff', expr: 'shock', dur: 1.0 });
    await lines(S, [['polnareff', '……J·凯尔在哪？！']]);
    await sayHH(S, '就在这附近。想见他的话——一个人来。');
    hh.facing = 1; await S.walk(hh, mx + 40, my, { speed: 90 }); hh.remove = true;
    await lines(S, [['polnareff', '这是我妹妹的仇！谁都别插手！']]);
    if (pol) await S.walk(pol, mx + 30, my, { speed: 150, anim: 'run' });
    await lines(S, [['avdol', '波鲁纳雷夫！一个人去太危险了——！']]);
    const av = S.actor('avdol'); if (av) await S.walk(av, mx + 30, my, { speed: 150, anim: 'run' });
    await lines(S, [['joseph', '等等！阿布德尔！'], ['jotaro', '……下雨了。']]);
    S.state('rain', 1); amb(S, 'rain_loop', 'wind_loop', .3);
    await S.fadeOut(.5);
  }
  // 后巷：镜子里的倒吊人、荷尔·荷斯的枪、阿布德尔倒下（剪影）→ 花京院：一起去
  function setupAlley() {
    const st = G.STAGES.alley_ch4;
    st.npcs = []; st.hotspots = []; st.triggers = [];
    st.state = Object.assign({}, st.state, { rain: 1, mirror: 0, window: 0, sunbeam: 0 });
    // 过场里镜子中的倒吊人（战斗里由 drawHanged 画）
    st.props = [{ type: 'custom', id: 'mirror_hm', x: 0, y: 0, depth: 60, draw(g, ox, oy, t) {
      if (!F().c4MirrorHM || G.world.fight || !G.atlas) return;
      const b = AL('mirror_box'), A = G.atlas('hangedman');
      g.save(); g.beginPath(); g.rect(b[0] + ox, b[1] + oy, b[2] - b[0], b[3] - b[1]); g.clip();
      g.globalAlpha = .55 + .2 * Math.sin(t * 5);
      if (A && A.draw) A.draw(g, F().c4MirrorHM === 2 ? 'attack' : 'idle', 0, Math.round((b[0] + b[2]) / 2 + ox), b[3] - 4 + oy, { scale: .8 });
      g.restore();
    } }];
  }
  async function alleyAmbush(S) {
    S.party(['polnareff', 'avdol', 'kakyoin', 'jotaro', 'joseph'], { leader: 'polnareff' });
    await S.setStage('alley_ch4', { x: 100, y: 164, fade: false, music: 'tension' });
    amb(S, 'rain_loop', 'wind_loop', .35);
    for (const cid of ['jotaro', 'joseph', 'kakyoin']) { const a = S.actor(cid); if (a) a.visible = false; }
    const [mx] = AL('mirror'), [ex, ey] = AL('entrance');
    const pol = place(S, 'polnareff', mx + 40, 164, -1);
    const av = place(S, 'avdol', ex + 30, ey + 2, -1);
    await S.fadeIn(.5);
    await lines(S, [['polnareff', '出来！J·凯尔！……我知道你在这里！']]);
    const hh = S.spawn('holhorse', ex - 10, ey - 2, { id: 'holhorse_cut', team: 'npc', name: '荷尔·荷斯' });
    hh.facing = -1; hh.standReact = false; hh.talk = null;
    await sayHH(S, '他早就在你身边了哦。……看看镜子。');
    if (pol) pol.facing = -1;
    F().c4MirrorHM = 1; snd('mirror_flash', 'glint', { vol: .8 });
    await lines(S, [['polnareff', '……镜子里？！', 'shock']]);
    if (av) { await S.walk(av, (pol ? pol.x : 120) + 22, 164, { speed: 160, anim: 'run' }); av.facing = -1; }
    F().c4MirrorHM = 2; snd('mirror_flash', null, { vol: .9, rate: .8 });
    if (hasAnim('holhorse', 'shoot')) S.pose(hh, 'shoot');
    await lines(S, [['avdol', '波鲁纳雷夫，后面——！']]);
    // 〔剪影〕阿布德尔把波鲁纳雷夫推开，背对镜头，一道反光一闪，一声枪响，他慢慢倒下；不画血（规划 §6.3 节拍 3）
    const h = T.show(S, { bg: 'black', parts: [{ kind: 'sprite', cid: 'avdol', anim: 'idle', x: 160, y: 175, scale: 3, alpha: .5 }, { kind: 'sprite', cid: 'polnareff', anim: 'hurt', x: 255, y: 175, scale: 2, alpha: .3 }] });
    await S.wait(.5);
    S.fx('glint', { x: 165, y: 95, size: 22 }, { space: 'canvas' }); S.sfx('gunshot'); S.impact('invert', 1 / 24);
    await S.wait(.4);
    h.parts[0].anim = 'hurt';
    await S.animate(1.0, k => { h.parts[0].y = 175 + k * 18; h.parts[0].alpha = .5 * (1 - k * .6); });
    await S.wait(.6);
    h.close();
    F().c4MirrorHM = 0; F().c4AvdolDown = true;
    if (av) { S.pose(av, 'down'); }
    await T.closeup4(S, { cid: 'polnareff', expr: 'shock', dur: 1.2 });
    await lines(S, [['polnareff', '阿布德尔——！']]);
    await sayHH(S, '一枪搞定。……No.2 的活儿干完了，剩下的交给 J·凯尔。');
    S.pose(hh, 'idle'); hh.facing = 1; S.walk(hh, ex + 60, ey, { speed: 100 }).catch(G.cancelIgnore);
    await S.wait(.4); hh.remove = true;
    // 花京院追进来；承太郎、乔瑟夫留下照看阿布德尔（画外）
    const kak = place(S, 'kakyoin', ex + 20, ey + 4, -1);
    if (kak) await S.walk(kak, (pol ? pol.x : 120) + 26, 166, { speed: 150, anim: 'run' });
    await lines(S, [['polnareff', '……是我。是我害了他……'], ['kakyoin', '波鲁纳雷夫，冷静！……现在不是哭的时候。'],
      ['kakyoin', '承太郎和乔斯达先生在照看阿布德尔。……我们一起去。'], ['polnareff', '……花京院。'], ['polnareff', '……拜托了。']]);
    if (av) av.visible = false;
    G.party.remove('avdol', { look: 'unknown' });
    S.standCard('hangedman');
    await S.wait(1.0);
  }
  // 第 7 战之后：雨停、一道光、帽子落地 → 荷尔·荷斯拿奈娜挡剑逃走 → 奈娜抓着乔瑟夫的手臂（一滴血）
  async function afterHanged(S, c) {
    calmStands();
    // 战斗结束时把地图边界还原成开打那张图（后巷 0–320）的：在 1280 宽的加尔各答街上镜头被夹在 x 0，
    //   波鲁纳雷夫、荷尔·荷斯、奈娜全在画面外（2026-10-11 整章测试截图）——按这张图的定义还原
    { const st = G.world.stage, def = st && G.STAGES[st.id]; if (def) { st.x0 = def.x0; st.x1 = def.x1; } S.camera(null); }
    // 战斗结束会把藏起来的队员都显示出来；承太郎、乔瑟夫还在照看阿布德尔，等“大家赶到”再出场
    for (const cid of ['jotaro', 'joseph']) { const a = S.actor(cid); if (a) { a.visible = false; a.follow = null; } }
    const jx = (c && c.data && c.data.jgeilX) || 640;
    await lines(S, [['polnareff', '……为了雪莉。']]);
    // 雨停：云裂开一道口子、一道暖光照下来（背景 sunbeam；地面还是湿的）
    S.state('rain', 0); S.state('sunbeam', 1); S.ambient(null);
    S.flash(.3, .5, '#fff4d0');
    S.fx('speedlines', { cx: 180, cy: 20, colour: '#fff0bf', n: 16 }, { space: 'canvas', life: .8 });
    // J·凯尔倒在雨水里（down 帧，不画血，压暗）；规划写的“只看到帽子落地”——他原图不戴帽子，原片 s09 落下的帽子是荷尔·荷斯的（见下）
    const jg = S.spawn('jgeil', jx, 166, { id: 'jgeil_down', team: 'npc', name: 'J·凯尔' });
    jg.standReact = false; jg.talk = null; jg.alpha = .75; S.pose(jg, hasAnim('jgeil', 'down') ? 'down' : 'hurt');
    await S.title('saiki');
    await S.say(null, 'J·凯尔倒在雨水里，再也没有起来。');
    // 荷尔·荷斯 + 奈娜
    const pol = S.player;
    const hh = S.spawn('holhorse', pol.x + 90, 164, { id: 'holhorse_cut', team: 'npc', name: '荷尔·荷斯' });
    hh.facing = -1; hh.standReact = false; hh.talk = null;
    await sayHH(S, '啧……J·凯尔这个废物。');
    await lines(S, [['polnareff', '荷尔·荷斯！下一个就是你！']]);
    const nena = S.spawn('nena', hh.x + 20, 166, { id: 'nena_cut', team: 'npc', name: '奈娜' });
    nena.facing = -1; nena.standReact = false; nena.talk = null;
    await sayNena(S, '荷尔·荷斯！你答应过我的——');
    await sayHH(S, '对不起啦，宝贝。');
    nena.x = hh.x - 12; S.sfx('whoosh');
    await lines(S, [['polnareff', '——！', 'shock']]);
    hh.facing = 1;
    if (hasAnim('holhorse', 'flee')) S.pose(hh, 'flee');
    S.walk(hh, hh.x + 220, 164, { speed: 170 }).catch(G.cancelIgnore);
    await sayHH(S, 'Bye-bye～！');
    // 跑得太急，牛仔帽掉在路上（原片 s09 那顶飘落的帽子）
    T.prop(S, 'hat', hh.x - 10, 170, { id: 'hh_hat' }); S.sfx('whoosh', { vol: .4, rate: .7 });
    await S.wait(.6); hh.remove = true;
    // 大家赶到；奈娜抓着乔瑟夫的手臂哭——一滴血
    S.party(crew, { leader: 'polnareff' });
    G.party.remove('avdol', { look: 'unknown' });
    const jos = place(S, 'joseph', pol.x - 60, 166, 1), jo = place(S, 'jotaro', pol.x - 80, 160, 1), kak = place(S, 'kakyoin', pol.x - 30, 162, 1);
    for (const a of [jos, jo, kak]) if (a) S.walk(a, a.x + 30, a.y, { speed: 120 }).catch(G.cancelIgnore);
    await S.wait(.5);
    if (jos) await S.walk(nena, jos.x + 16, 166, { speed: 80 });
    nena.facing = -1;
    await sayNena(S, '他……他拿我挡剑……');
    await lines(S, [['joseph', '没事了，小姐。……你没受伤吧？']]);
    await sayNena(S, '……谢谢你，老先生。');
    S.fx('burst', { x: jos ? jos.x + 6 : pol.x, y: 140, n: 1, speed: 10, colours: ['#8a1830'] });
    await S.say(null, '奈娜抓着乔瑟夫的手臂哭了一会儿。没有人注意到，她的指尖在他的手臂上留下了一滴血。');
    nena.facing = 1; S.walk(nena, nena.x + 120, 166, { speed: 70 }).catch(G.cancelIgnore);
    await S.wait(.8); nena.remove = true;
    { const jg2 = S.actor('jgeil_down'); if (jg2) jg2.remove = true; }
    // 街角：没有葬礼
    S.music('sad'); S.state('sunbeam', 0);
    await lines(S, [['polnareff', '……都是因为我。'], ['jotaro', '……'], ['joseph', '……走吧。阿布德尔不会希望我们停下来。']]);
    await S.say(null, '乔瑟夫偷偷看了一眼怀表，什么也没说。');
    await S.fadeOut(.6);
  }
  // ================================================================ 贝拿勒斯老城（varanasi_st_ch4，varanasi_street，640）：只有乔瑟夫
  // 手臂上的女帝：自由走动时也画在乔瑟夫的左前臂上（战斗里由 d.draw 画）
  const empArm = { type: 'custom', id: 'empress_arm', x: 0, y: 0, depth: 179, draw(g, ox, oy, t) {
    const p = G.world.player;
    if (!p || p.cid !== 'joseph' || G.world.fight || !G.atlas || !F().c4EmpressArm) return;
    const A = G.atlas('empress'), lv = Math.min(2, Math.floor(F().c4EmpressLv || 0)), f = p.facing || 1;
    if (A && A.draw) A.draw(g, 'l' + lv + '_idle', Math.floor(t * 3) % 2, Math.round(p.x + ox - f * EMP_DX[lv]), Math.round(p.y + oy - (p.z || 0) - 14), { scale: EMP_SCALE[lv], flip: f < 0 });
  } };
  const growEmpress = n => { F().c4EmpressLv = Math.min(2, (F().c4EmpressLv || 0) + n); F().empressFruit = true; };
  function setupVaranasi() {
    const st = G.STAGES.varanasi_st_ch4;
    const [fx0, fy0] = VS('fruit');
    const basket = { type: 'custom', id: 'fruit_basket', x: fx0 - 6, y: fy0 + 2, depth: fy0 - 2, draw(g, sx, sy) { drawProp(g, 'fruit_basket', sx, sy, F().c4Fruit ? 1 : 0); } };
    st.props = [empArm, basket]; st.triggers = [];
    const india = hasAnim('npc_police', 'india_idle');
    const [px, py] = VS('police');
    st.npcs = [
      T.npc('npc_police', 'varanasi_police', px, py, { facing: -1, label: '警察', name: '警察', skin: india ? 'india' : null, talk: async S => {
        const me = S.actor('varanasi_police');
        if (me && india) me.skin = 'india';
        await S.say('npc_police', '外国人，你的手臂上那是什么？……肿了？', { name: '警察', actor: me, expr: india ? 'india' : undefined });
        await lines(S, [['joseph', '没、没什么！蚊子咬的！哈哈哈……']]);
        await sayEmp(S, '……嘻嘻。');
      } }),
      T.npc('npc_merchant', 'fruit_seller', VS('fruit')[0] + 18, VS('fruit')[1] + 2, { facing: -1, label: '水果摊老板', name: '水果摊老板', talk: async S => {
        await S.say('npc_merchant', '芒果、香蕉、石榴！先生，来一个？', { name: '水果摊老板', actor: S.actor('fruit_seller') });
      } }),
    ];
    st.hotspots = [
      hot('fruit', VS('fruit')[0], VS('fruit')[1], '水果摊', [],
        async S => {
          if (F().c4Fruit) { await lines(S, [['joseph', '……不能再让它吃了。']]); return; }
          F().c4Fruit = true;
          await sayEmp(S, 'Baby～肚子饿了～');
          S.sfx('teeth_crunch', { vol: .6 }); S.shake(1, .15); growEmpress(.6);
          await lines(S, [['joseph', '喂！别偷吃——！……老板，我付钱，我付钱！'], ['joseph', '……它又长大了一圈。']]);
        }, null, { ly: 100 }),
      hot('newspaper', VS('newspaper')[0], VS('newspaper')[1], '报纸摊', [],
        async S => {
          await lines(S, [['joseph', '……“通缉：手臂上长着怪物的外国老头”。'], ['joseph', 'OH MY GOD！这不就是我吗！', 'shock']]);
          await sayEmp(S, '嘻嘻嘻，通缉犯～');
        }, null, { ly: 100 }),
      hot('sweets', VS('sweets')[0], VS('sweets')[1], '甜食摊', [],
        async S => { await lines(S, [['joseph', '印度的甜食，甜得发齁。……别看了，不给你吃。']]); await sayEmp(S, '小气！'); }, null, { ly: 100 }),
      hot('temple', VS('temple')[0], VS('temple')[1], '小神庙', [],
        async S => {
          snd('temple_bell', 'ding', { vol: .7 });
          await lines(S, [['joseph', '……神啊，让这东西从我手上掉下去吧。']]);
          await sayEmp(S, '不——要～');
        }, null, { ly: 100 }),
      hot('ghat_stairs', VS('ghat_stairs')[0], VS('ghat_stairs')[1], '去河坛的台阶', [],
        async () => { F().empressArena = true; }, null, { ly: 96 }),
    ];
  }
  async function varanasiIntro(S) {
    calmStands();
    const [ax, ay] = VS('arrive');
    const jos = place(S, 'joseph', ax + 20, ay, 1);
    F().c4EmpressArm = true; F().c4EmpressLv = 0;
    S.location('varanasi');
    await S.wait(.5);
    await lines(S, [['joseph', '大家在旅馆歇着，我出来买点东西……'], ['joseph', '……手臂上这个肿块，从早上起就一直在跳。']]);
    snd('empress_voice', null, { vol: .7, rate: .9 + Math.random() * .2 }); if (jos) S.emote(jos, '！', .8);
    await sayEmp(S, 'Baby～');
    await lines(S, [['joseph', '它、它说话了？！', 'shock']]);
    F().c4EmpressLv = 1;
    S.sfx('heartbeat', { vol: .5 });
    await sayEmp(S, '我是「女帝」。从今天起，这只手归我了～');
    await lines(S, [['joseph', '……奈娜的那一滴血。是那个女人！']]);
  }
  async function policeChase(S) {
    calmStands(); S.hint(null);
    const p = S.player, me = S.actor('varanasi_police');
    await sayEmp(S, '救命啊——！杀人犯！这个外国老头是杀人犯——！');
    snd('police_whistle', 'sting_shock', { vol: .8 });
    if (me) { me.facing = p.x > me.x ? 1 : -1; S.emote(me, '！', .8); }
    await S.say('npc_police', '站住！', { name: '警察', actor: me, expr: hasAnim('npc_police', 'india_idle') ? 'india' : undefined });
    await lines(S, [['joseph', '冤枉啊——！']]);
    if (me) S.walk(me, p.x - 20, p.y, { speed: 140, anim: hasAnim('npc_police', 'india_run') ? 'run' : 'walk' }).catch(G.cancelIgnore);
    await S.walk(p, VS('ghat_stairs')[0] + 30, p.y, { speed: 150, anim: 'run' });
    await S.fadeOut(.4);
  }
  async function ghatEnding(S) {
    calmStands();
    // 念写 / 波纹的藤蔓特效默认不会自己消失（fx.js：vines 由创建者收），结尾前清掉战斗里留下的
    if (G.fx && G.fx.clear) G.fx.clear();
    G.audio.sfx('hamon');
    await S.title('saiki');
    await S.say(null, '女帝缩成了一滴血，从乔瑟夫的手臂上掉了下去。');
    F().c4EmpressArm = false;
    // 奈娜的真面目：只用剪影（规划 §6.3 克制处理）
    const h = T.show(S, { bg: 'black', parts: [{ kind: 'sprite', cid: 'nena', anim: 'true_form', x: 160, y: 170, scale: 2, o: { sil: '#24162e' } }] });
    await S.wait(.6);
    await lines(S, [['joseph', '……原来她一直戴着别人的样子。']]);
    h.close();
    // 会合
    S.party(crew, { leader: 'jotaro' });
    G.party.remove('avdol', { look: 'unknown' });
    const jos = S.actor('joseph'), jx = jos ? jos.x : 300;
    place(S, 'joseph', jx, 164, -1);
    for (const [cid, dx] of [['jotaro', -60], ['kakyoin', -80], ['polnareff', -100]]) { const a = place(S, cid, jx + dx - 60, 162, 1); if (a) S.walk(a, jx + dx, a.y, { speed: 130, anim: 'run' }).catch(G.cancelIgnore); }
    const anne = S.actor('anne') || S.spawn('anne', jx - 180, 168, { id: 'anne', team: 'npc', name: '安妮' });
    anne.visible = true; anne.follow = null; anne.x = jx - 180; S.walk(anne, jx - 120, 168, { speed: 130, anim: 'run' }).catch(G.cancelIgnore);
    await S.wait(.8);
    await lines(S, [['polnareff', '乔斯达先生！警察满城在找一个“手臂上长着怪物的外国老头”……'], ['jotaro', '……老头子，你手臂上那东西呢。'],
      ['joseph', '没了。用波纹烧掉了。……是奈娜，那个女人也是替身使者。'], ['kakyoin', '荷尔·荷斯的同伴……一个接一个地来。']]);
    S.music('sad'); amb(S, 'ghat_loop', 'sea_loop', .3);
    await lines(S, [['joseph', '……阿布德尔。']]);
    await S.say(null, '恒河的水，静静地流着。');
    await lines(S, [['polnareff', '……下一个是荷尔·荷斯。这次，我不会再一个人冲出去了。'], ['jotaro', '……呀嘞呀嘞daze。']]);
    S.sfxText('呀嘞呀嘞daze', S.actor('jotaro') || 'player');
    await J.end(S, 'ch4_tbc');
  }

  // ================================================================ 章节流程
  G.STORY.ch4 = async S => {
    T.resetCounters();
    for (const k of ['ch4Alley', 'empressArena', 'empressFruit', 'c4Roof', 'c4MirrorHM', 'c4AvdolDown', 'c4EmpressArm', 'c4EmpressLv', 'c4Fruit']) delete F()[k];
    // 安妮跟到第5章送上飞机（规划 §6.1）；从“选择章节”直接进第4章也一样
    Object.assign(F(), { anneJoined: true, anneNamed: true, anneLeft: false });
    await G.MID.ensureBg('_ch4');
    S.party(crew, { leader: 'jotaro' });
    await S.chapterCard('ch4');
    await S.setStage('map_ch4', { x: 100, y: 160, music: 'travel' });
    await S.run(s => s.route(['新加坡', '加尔各答'], { vehicle: 'train', day: 9, left: 42, cut: .6, history: ['东京', '香港', '新加坡'] }));
    // 加尔各答街：到站 → 自由走动
    setupCalcutta();
    await S.setStage('calcutta_ch4', { x: CA('arrive')[0] + 40, y: 164, music: 'daily' });
    amb(S, 'bazaar_loop', 'crowd_loop', .3);
    await S.run(arrivalIntro);
    follow(); anneFollow(S);
    memberTalkCalcutta();
    S.hint('加尔各答！往右走，逛逛这条街（E 搭话 / 调查）。', 10);
    // 走过街中间以后，楼顶出现那个人影（承太郎 U 看得出是谁）
    T.tick(() => { if (!F().c4Roof && S.player && S.player.x > 680) { F().c4Roof = true; S.state('roof_hh', 1); G.ui.hint('……楼顶上好像有人。（承太郎 U 看看）', 4); } return !!F().c4Roof; });
    T.goal(S, { x: CA('alley_mouth')[0], y: CA('alley_mouth')[1], h: 56, label: '巷口', delay: 50, every: 25, done: () => !!F().ch4Alley, text: '街的尽头有条巷子。' });
    await S.until(() => F().ch4Alley && !S.busy);
    await S.run(holhorseAppears);
    // 后巷：伏击 → 第 7 战
    setupAlley();
    await S.run(async s => {
      await alleyAmbush(s);
      let fc = null;
      const spec = G.BOSS25.hanged();
      const after0 = spec.after;
      spec.after = async (S2, es, a, c) => { fc = c; await after0(S2, es, a, c); };
      await s.fight(spec);
      await afterHanged(s, fc);
    });
    // 贝拿勒斯：地图 → 乔瑟夫一个人
    await S.setStage('map_ch4', { x: 100, y: 160, fade: false, music: 'travel' });
    await S.fadeIn(.3);
    await S.run(async s => {
      await s.route(['加尔各答', '瓦拉纳西'], { vehicle: 'car', day: 10, left: 41, cut: .6, history: ['东京', '香港', '新加坡', '加尔各答'] });
      await s.narrate('第十天，贝拿勒斯。', { pos: 'center' });
    });
    setupVaranasi();
    S.party(['joseph'], { leader: 'joseph' });
    await S.setStage('varanasi_st_ch4', { x: VS('arrive')[0] + 20, y: 164, music: 'tension' });
    amb(S, 'bazaar_loop', 'crowd_loop', .2);
    await S.run(varanasiIntro);
    S.hint('乔瑟夫一个人。女帝在手上闹……先逛逛这条街，再去河坛。', 10);
    T.goal(S, { x: VS('ghat_stairs')[0], y: VS('ghat_stairs')[1], h: 56, label: '河坛', delay: 50, every: 25, done: () => !!F().empressArena, text: '去河坛的台阶在街的尽头。' });
    await S.until(() => F().empressArena && !S.busy);
    await S.run(async s => {
      await policeChase(s);
      await s.setStage('varanasi_ch4', { x: GH('arrive')[0] + 40, y: 160, fade: false, music: 'battle' });
      amb(s, 'ghat_loop', 'sea_loop', .25);
      await s.fadeIn(.4);
      s.standCard('empress');
      await s.wait(1.0);
      await s.fight(G.BOSS25.empress());
      await ghatEnding(s);
    });
  };

  // 开发调参入口（只给 tools\dev\full\dev_fight.py 用，正常游戏不调用）
  G.DEV = G.DEV || {};
  G.DEV.ch4Hanged = async S => { await G.MID.ensureBg('_ch4'); setupAlley(); S.party(['polnareff', 'kakyoin'], { leader: 'polnareff' }); await S.setStage('alley_ch4', { x: 150, y: 164, music: 'battle' }); await S.run(async s => { await s.fight(HANGED()); }); };
  G.DEV.ch4Empress = async S => { await G.MID.ensureBg('_ch4'); S.party(['joseph'], { leader: 'joseph' }); await S.setStage('varanasi_ch4', { x: 120, y: 160, music: 'battle' }); await S.run(async s => { await s.fight(G.BOSS25.empress()); }); };

  // 星尘试炼的关卡工厂：只取第 2 波 J·凯尔——倒吊人的解谜段（镜像窗、踢沙、硬币光路）不进试炼，见 hangedSpec 的 o.trial 分支
  G.TRIAL_SRC = G.TRIAL_SRC || {};
  G.TRIAL_SRC['b07_hangedman'] = {
    chapter: 'ch4', pack: '_ch4',
    setup: async (S, o) => {
      await G.MID.ensureBg('_ch4');
      // 只打第 2 波：直接进加尔各答街（剧情是在后巷战斗里 transfer 过来的）
      if (o && o.trial) await S.setStage('calcutta_ch4', { x: 430, y: 164, music: 'battle' });
      // 原战斗开打前后巷是下着雨的（雨停要等到赢了的过场里），这里手动把现场那一份补上
      const st = G.world.stage;
      if (st) { st.state = Object.assign({}, st.state, { rain: 1, sunbeam: 0 }); st.npcs = []; st.hotspots = []; st.triggers = []; st.onLook = null; }
      G.world.snapCamera && G.world.snapCamera();
    },
    spec: o => hangedSpec(o),
  };
})();
