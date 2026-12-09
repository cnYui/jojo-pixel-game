// ch02.js 按顺序拆成 3 份，这是第 3 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).ch02 || (window.JOJO_PARTS.ch02 = { links: [] });
  const {
    G, T, J, F, crew, lines, linesTop, hot, sayBy, pick, snd, ape, seaAmbient, gullsOn, creaksOn,
    calmStands, place, bgA, Y, Fr, saySailor, anneFollow, RUSTY_SEATS, seat, bulkheads, clueN,
    hasClue, memberTalkYacht, memberTalkClues, setupYacht, boatIntro, anneReveal, anneJoins,
    afterDarkMoon, drift,
  } = P;

  // ================================================================ 无人货轮（freighter_ch2，freighter_deck，640 宽）
  const FSEARCH = ['galley', 'bridge', 'crane', 'cage', 'log'];
  const searched = () => Object.keys(F().shipInvestigations || {}).filter(k => FSEARCH.includes(k)).length;
  function memberTalkFreighter() {
    T.memberTalk({
      joseph: async S => S.say('joseph', pick('c2joFr', ['这么大的船，一个人都没有？……OH MY GOD，我最讨厌鬼故事了。', 'SPW 的人呢？不对……这艘船，到底是谁的？'])),
      avdol: async S => S.say('avdol', pick('c2avFr', ['这艘船上的生命……很奇怪。到处都有，又到处都没有。', '大家别走散。'])),
      kakyoin: async S => S.say('kakyoin', pick('c2kakFr', ['机器都开着，船却没有人开。……它是怎么动的？', '安妮，跟紧我们。'])),
      polnareff: async S => S.say('polnareff', pick('c2polFr', ['有吃的吗？……厨房！厨房在哪？', '喂喂，这船是不是有点太安静了？'])),
      jotaro: async S => S.say('jotaro', pick('c2joFr2', ['……', '……别乱碰东西。'])),
    });
  }
  // 铁笼的正面铁栏（freighter_deck 导出的 anchors.cage_front：两张图 + depth 144.5）：背景里已经画着整只笼子，
  //   这里再按纵深叠一层铁栏——笼子里的猩猩（脚底 y 140）在铁栏后面，可走带上的人（≥ 146）在铁栏前面。按 state.cage_open 选图
  function cageFront() {
    const cf = bgA('freighter_deck', 'cage_front', null);
    if (!cf || !cf.images) return null;
    return { type: 'custom', id: 'cage_front', x: 0, y: 0, depth: cf.depth || 144.5, draw(g, sx, sy) {
      const st = G.world.stage, im = G.image ? G.image(cf.images[st && st.state && st.state.cage_open ? 1 : 0]) : null;
      if (im && G.ready && G.ready(im)) g.drawImage(im, Math.round((cf.x || 0) + sx), Math.round((cf.y || 0) + sy));
    } };
  }
  function setupFreighter() {
    const st = G.STAGES.freighter_ch2;
    st.props = [cageFront()].filter(Boolean); st.triggers = [];
    const [gx, gy] = Fr('gangway'), [ix, iy] = Fr('cage_inside'), [crx, cry] = Fr('crane');
    st.npcs = [
      T.npc('npc_sailor', 'fsailor_a', gx + 40, gy + 2, { facing: 1, label: '船员', name: '船员', cond: () => !F().pipesMoved,
        talk: async S => saySailor(S, 'fsailor_a', pick('c2fsa', ['有人吗——？……喂，有人吗？', '这船的漆是新的，锈却是旧的。怪了。'])) }),
      T.npc('npc_sailor', 'fsailor_b', gx + 70, gy + 10, { facing: 1, label: '船员', name: '船员', cond: () => !F().pipesMoved,
        talk: async S => saySailor(S, 'fsailor_b', pick('c2fsb', F().sailorGone
          ? ['老张不见了……就在吊车底下，一眨眼的工夫。', '我、我想回救生艇上去……']
          : ['我跟船跑了十五年，从没见过开着引擎、一个人都没有的船。', '吊车那边是老张。他说要去找船员名单。'])) }),
      T.npc('npc_sailor', 'fsailor_c', crx + 6, cry + 8, { facing: -1, label: '船员', name: '船员', cond: () => !F().sailorGone,
        talk: async S => saySailor(S, 'fsailor_c', pick('c2fsc', ['我去吊车的操纵室看看，说不定能找到船员名单。', '这吊车……刚才是不是自己动了一下？'])) }),
      // 笼子里的猩猩：翻着一张报纸。普通人看不见替身——它看得见（亮替身时它的眼睛跟着转）
      T.npc('strength', 'ape', ix, iy, { facing: -1, label: '猩猩', name: '猩猩', anim: 'idle', shadow: false, cond: () => !F().pipesMoved,
        talk: async (S, a, p) => { S.emote(a, '…', 1.0); ape(.5); await S.say(null, T.by(p, { polnareff: '（猩猩咧开嘴，冲波鲁纳雷夫笑了一下。）', _: '（猩猩把报纸翻了一页。）' })); },
        onStand: async (S, a, p) => {
          S.emote(a, '！', .8); ape(.6);
          await S.say(null, '（猩猩的眼睛……跟着替身转了一圈。）');
          F().apeSaw = true;
          await S.say(p.cid, T.by(p, { polnareff: '喂……这只猩猩，看得见替身？！', avdol: '……普通的动物，是看不见替身的。', kakyoin: '它看见法皇了。……这只猩猩，不简单。', joseph: 'OH MY GOD，猩猩看得见我的藤蔓？', _: '……它看得见。' }));
        } }),
    ];
    const say = (S, p, text) => S.say(p.cid, text);
    const mark = async (S, id) => { J.unique('shipInvestigations', id); await freighterEvents(S); };
    const photoImg = G.D && G.D.props && G.D.props.photo_ape_helm ? G.D.props.photo_ape_helm.image : null;
    st.hotspots = [
      hot('galley', Fr('galley')[0], Fr('galley')[1], '厨房', ['detail'],
        async (S, h, p) => { await sayBy(S, p, { polnareff: '吃的！……锅里的汤还是热的。可是一个人都没有。', _: '厨房。锅里的汤还是热的。' }); await mark(S, 'galley'); },
        async (S, h, p) => { await say(S, p, '饭菜还冒着热气。……人刚走不久。可是甲板上没有一个脚印。'); await mark(S, 'galley'); }, { ly: 110 }),
      hot('bridge', Fr('bridge')[0], Fr('bridge')[1], '舰桥', ['life'],
        async (S, h, p) => { await sayBy(S, p, { joseph: '舰桥。仪表都亮着，舵……自己在转！', _: '舰桥。仪表都亮着，舵自己在转。' }); await mark(S, 'bridge'); },
        async (S, h, p) => { await lines(S, [['avdol', '舰桥里一个人也没有……可是……'], ['avdol', '……整艘船，都在呼吸。']]); await mark(S, 'bridge'); }, { ly: 96 }),
      hot('crane', crx, cry, '吊车', ['detail', 'reach'],
        async (S, h, p) => { await say(S, p, '吊车。操纵室里没人，钥匙还插着。'); await mark(S, 'crane'); },
        async (S, h, p) => { await say(S, p, T.by(p, { kakyoin: '触须够得着操纵室……操纵杆是温的。', _: '……吊臂上的钢缆，刚刚还在晃。' })); await mark(S, 'crane'); }, { ly: 70 }),
      hot('cage', Fr('cage')[0], Fr('cage')[1], '笼子', ['detail', 'life'],
        async (S, h, p) => { await sayBy(S, p, { polnareff: '一只猩猩？你好啊，大个子～', joseph: '货船上运猩猩？……看起来倒挺老实。', _: '笼子里关着一只猩猩。在看报纸。' }); await mark(S, 'cage'); },
        async (S, h, p) => { await say(S, p, T.by(p, { jotaro: '……它在看报纸。还会翻页。', avdol: '这只猩猩的气息……和这艘船连在一起。', _: '……这只猩猩不对劲。' })); await mark(S, 'cage'); }, { ly: 110 }),
      hot('log', Fr('log')[0], Fr('log')[1], '航海日志', ['nensha'],
        async (S, h, p) => { await sayBy(S, p, { joseph: '航海日志……最后一页是空的。墨水还没干。', _: '航海日志。最后一页是空的，墨水还没干。' }); await mark(S, 'log'); },
        async (S, h, p) => { await lines(S, [['joseph', '照片上……是一只猩猩在掌舵？！', 'shock'], ['joseph', 'OH MY GOD！开这艘船的，是那只猩猩！']]); F().apeSaw = true; await mark(S, 'log'); },
        Object.assign({ ly: 110 }, photoImg ? { photo: { image: photoImg } } : {})),
      hot('hold_door', Fr('hold_door')[0], Fr('hold_door')[1], '货舱口', [],
        async (S, h, p) => say(S, p, searched() >= 2 ? '下面黑漆漆的。……有什么东西在下面动。' : '通往货舱的楼梯。下面黑漆漆的。'), null, { ly: 110 }),
    ];
    st.onLook = async (S, p) => sayBy(S, p, {
      avdol: '……到处都是生命的气息。墙里、地板下面、管子里。', jotaro: '……太安静了。', kakyoin: '触须探不到船员。', joseph: '这里没有相机……', polnareff: 'Voilà～……没人鼓掌。',
    });
  }
  // 调查到第 2 处：吊车自己转了一下，吊车下面的船员不见了（只剩一顶帽子）；第 3 处：管道动了 → 掉进货舱
  async function freighterEvents(S) {
    const n = searched();
    if (n >= 2 && !F().sailorGone) {
      F().sailorGone = true;
      calmStands();
      const sc = S.actor('fsailor_c');
      S.sfx('metal_scrape', { rate: .7 }); S.state('crane', 1);
      await S.wait(.5);
      snd('creak', 'door', { vol: .8 }, { rate: .5, vol: .7 });
      await saySailor(S, 'fsailor_c', '哇——！', { pos: 'top' });
      S.flash(.1, .5, '#ffffff');
      if (sc) { T.prop(S, 'hat', sc.x, sc.y + 1, { id: 'sailor_hat' }); sc.remove = true; }
      await S.wait(.4);
      await saySailor(S, 'fsailor_b', '老、老张呢？刚才还在吊车下面！');
      await lines(S, [['avdol', '……他还活着。气息……在这艘船的下面。'], ['jotaro', '……大家别离开彼此的视线。']]);
    }
    if (n >= 3 && !F().pipesMoved) await pipesGrab(S);
  }
  async function pipesGrab(S) {
    calmStands();
    S.music('ominous');
    S.sfx('metal_crunch', { rate: .7 }); S.shake(2, .6);
    await lines(S, [['kakyoin', '……墙上的管子，自己在动！'], ['avdol', '这艘船……就是替身！']]);
    S.sfxText('メキメキッ', { x: 320, y: 160 });
    S.sfx('metal_crunch'); S.shake(4, .5); S.flash(.12, .6, '#ffffff');
    // 管道把大家缠住：承太郎脚下的甲板裂开，掉进货舱
    for (const cid of crew) { const a = S.actor(cid); if (a) { a.follow = null; S.pose(a, 'hurt'); } }
    const an = S.actor('anne'); if (an) { an.follow = null; S.pose(an, 'shock'); }
    for (const id of ['fsailor_a', 'fsailor_b']) { const a = S.actor(id); if (a) { S.emote(a, '！', .6); a.remove = true; } }
    await lines(S, [['joseph', '我的藤蔓都扯不断……！', 'shock'], ['polnareff', '承太郎——！脚下！']]);
    const jo = S.actor('jotaro');
    if (jo) { S.sfx('crash'); S.fx('crack', { x: jo.x, y: jo.y - 2, size: 18 }, { life: 1 }); await S.wait(.25); S.sfx('whoosh'); await S.animate(.35, k => { jo.z = -k * 40; jo.alpha = 1 - k; }); jo.visible = false; jo.alpha = 1; jo.z = 0; }
    F().pipesMoved = true;
    await S.fadeOut(.4);
    S.sfx('thud');
  }

  // ---------------------------------------------------------------- 货舱：猩猩现身 → 第 4 战
  async function holdIntro(S) {
    calmStands();
    await S.setStage('hold_ch2', { x: 120, y: 162, fade: false, music: null });
    for (const cid of crew) { const a = S.actor(cid); if (a) { S.unpose(a); a.visible = cid === 'jotaro'; a.follow = null; } }
    const jo = place(S, 'jotaro', 120, 162, 1);
    if (jo) S.pose(jo, 'down');
    await S.fadeIn(.5);
    await S.wait(.4);
    if (jo) S.unpose(jo);
    await lines(S, [['jotaro', '……货舱。']]);
    const apeA = S.spawn('strength', 520, 160, { id: 'ape_intro', team: 'npc', name: '猩猩' });
    apeA.facing = -1; apeA.alpha = 0;
    ape(.8);
    await S.animate(.6, k => { apeA.alpha = k; });
    S.camera(apeA); await S.wait(.6);
    const men = S.menacing({ x: 470, y: 130, dur: 1.6 });
    await lines(S, [['jotaro', '……猩猩。'], ['jotaro', '替身使者是你吗。']]);
    ape(1); S.shake(2, .3); S.emote(apeA, '！', .8);
    await S.say(null, '（猩猩咧开嘴，露出一整排牙齿。整个货舱的墙壁，跟着它一起“笑”了。）', { pos: 'top' });
    if (men && men.stop) men.stop();
    S.camera(null);
    apeA.remove = true;
  }

  // ---------------------------------------------------------------- 结尾：货轮缩回生锈的小破船
  async function ending(S) {
    calmStands();
    // 欧拉连打把猩猩打出舱外 → 一阵剧烈的摇晃 → 甲板、墙壁、管道一起缩小
    S.impact(['invert', 'purple']); S.shake(6, .8); S.sfx('metal_crunch', { rate: .5 });
    await S.title('saiki');
    await S.fadeOut(.5);
    await S.setStage('sea_ch2', { x: 160, y: 170, fade: false, music: null });
    seaAmbient(S, .3);
    for (const cid of crew) { const a = S.actor(cid); if (a) { a.visible = false; a.follow = null; S.unpose(a); } }
    const big = T.prop(S, 'rusty_freighter', 168, 150, { id: 'freighter_far', alt: 'prop:ship' });
    await S.fadeIn(.4);
    S.sfx('metal_crunch', { rate: .4 }); S.shake(3, 1);
    if (big) await S.animate(1.4, k => { big.scale = 1 - k * .8; big.alpha = 1 - k * .9; big.y = 150 + k * 18; });
    if (big) big.remove = true;
    seat(S, 162, 179, RUSTY_SEATS, 8);
    T.prop(S, 'rusty_boat', 162, 179, { id: 'rusty_boat' });
    S.sfx('splash');
    await linesTop(S, [['polnareff', '船……变小了？', 'shock'], ['joseph', 'OH MY GOD! 我们刚才站在一只猩猩的替身上？！', 'shock'],
      ['avdol', '本体被打倒，替身就撑不住那么大的样子了。']]);
    // 船员从小破船的船舱里钻出来——都没事
    // 船和人物已经一起缩放；舱口位置和屋顶高度也按船心缩放，否则水手会悬在船外。
    const boatK = (G.D && G.D.ck) || 1;
    for (const [id, x] of [['esailor_a', 112], ['esailor_c', 126]]) {
      const s = S.spawn('npc_sailor', 162 + (x - 162) * boatK, 179 - 8 * boatK, { id, team: 'npc', name: '船员', shadow: false });
      s.facing = 1; s.z = 0; S.sfx('door', { vol: .4, rate: 1.4 });
      await S.animate(.35, k => { s.z = 26 * boatK * k; });
    }
    await S.say('npc_sailor', '我们被关在一个很黑的地方……醒过来就在这儿了。幸好都没事。', { name: '船员', pos: 'top', actor: S.actor('esailor_a') });
    await S.say('npc_sailor', '……我的帽子呢？我的帽子掉哪儿去了？', { name: '船员（老张）', pos: 'top', actor: S.actor('esailor_c') });
    await linesTop(S, [['kakyoin', '被替身吞进去的人，都放出来了。'], ['jotaro', '……那只猩猩呢。'], ['polnareff', '晕在船尾。……让 SPW 送它去动物园吧。']]);
    const ship = T.prop(S, 'ship', 330, 128, { id: 'spw_ship' });
    snd('ship_horn', 'train_horn', { vol: .5, rate: 1.3 }, { rate: .7, vol: .6 });
    if (ship) await S.animate(1.2, k => { ship.x = 330 - k * 70; });
    await linesTop(S, [['joseph', 'SPW 的船来了！……这回总该能到新加坡了。']]);
    await S.say('anne', '……新加坡。爸爸，我来了。', { name: '安妮', pos: 'top' });
    await linesTop(S, [['jotaro', '……呀嘞呀嘞daze。']]);
    S.sfxText('呀嘞呀嘞daze', S.actor('jotaro') || 'player');
    await S.fadeOut(.5);
    await S.setStage('map_ch2', { x: 100, y: 160, fade: false, music: 'travel' });
    await S.fadeIn(.3);
    await S.route(['香港', '新加坡'], { vehicle: 'ship', day: 5, left: 46, history: ['东京', '香港'] });
    await S.narrate('第五天，一行人终于踏上了新加坡的土地。', { pos: 'center' });
    await S.tbc(); S.mark('ch2_tbc');
  }

  // ================================================================ 章节流程
  G.STORY.ch2 = async S => {
    T.resetCounters();
    S.party(crew, { leader: 'jotaro' });
    for (const k of ['anneFound', 'anneJoined', 'anneNamed', 'anneLeft', 'captainClues', 'captainLied', 'captainCaught', 'cigDropped',
      'shipInvestigations', 'sailorGone', 'pipesMoved', 'apeSaw']) delete F()[k];
    F().anneLeft = false;
    await S.chapterCard('ch2');
    await S.setStage('map_ch2', { x: 100, y: 160, music: 'travel' });
    await S.run(async s => {
      await s.route(['香港', '新加坡'], { vehicle: 'ship', day: 2, left: 49, cut: .6, history: ['东京', '香港'] });
      await s.narrate('为了不连累别的乘客，一行人改走海路。SPW 财团包下一艘船，驶向新加坡。', { pos: 'center' });
    });
    // 甲板：开场 → 自由（找偷渡者）
    setupYacht();
    await S.setStage('boat_ch2', { x: 140, y: 156, music: 'daily' });
    seaAmbient(S, .3); gullsOn();
    S.state('tarp', 0);
    S.location('south_sea');
    await S.run(boatIntro);
    memberTalkYacht();
    S.hint('在甲板上逛逛：E 搭话 / 调查，U 替身调查，Q 换队长。', 8);
    const [lx, ly] = Y('lifeboat');
    T.goal(S, { x: lx, y: ly, h: 52, label: '救生艇', delay: 40, every: 20, done: () => !!F().anneFound, text: '救生艇的帆布……好像在动。去看看。' });
    const t0 = G.clk.world;
    await S.until(() => (F().anneFound && !S.busy) || (!S.busy && G.world.free && G.clk.world - t0 > 90));
    // 卡住太久（90 s）：替玩家做完——换成阿布德尔、走到救生艇前、探一下（规划 §1.3 第 2 条）
    if (!F().anneFound) await S.run(async s => {
      s.setLeader('avdol', { force: true });
      await s.walk(s.player, lx + 10, ly + 4, { speed: 90 });
      await G.LOOK.avdol.run(s, s.player, { x: lx, y: ly - 30 });
      await s.say('avdol', '帆布下面……有一个很小的生命，在发抖。');
      F().anneFound = true;
    });
    await S.run(anneReveal);
    await S.run(anneJoins);
    memberTalkClues();
    S.hint('那个船长有点不对劲。查一查甲板上的东西（烟头、舱盖），再去找他谈谈。', 10);
    const [cx, cy] = Y('captain');
    T.goal(S, { x: cx, y: cy, h: 54, label: '船长', delay: 20, every: 20, when: () => clueN() >= 2, done: () => !!F().captainCaught, text: '线索够了。去找船长对质。' });
    T.goal(S, { x: Y('hatch')[0], y: Y('hatch')[1], h: 30, label: '舱盖', delay: 45, every: 25, done: () => hasClue('hatch'), text: '舱盖下面好像有声音。花京院的触须能钻进去（Q 换队长，U）。' });
    const t1 = G.clk.world;
    let helped = false;
    await S.until(() => {
      if (F().captainCaught && !S.busy) return true;
      // 卡住太久（80 s）：替玩家查完剩下的线索
      if (!helped && !S.busy && G.world.free && G.clk.world - t1 > 80 && clueN() < 2) {
        helped = true;
        S.run(async s => {
          if (!hasClue('hatch')) {
            s.setLeader('kakyoin', { force: true });
            await s.walk(s.player, Y('hatch')[0], Y('hatch')[1] + 4, { speed: 90 });
            await G.LOOK.kakyoin.run(s, s.player, { x: Y('hatch')[0], y: Y('hatch')[1] });
            J.unique('captainClues', 'hatch'); await s.say('kakyoin', '舱底有个绑着电线的箱子……在滴答响。');
          }
          if (!hasClue('cigarette')) {
            s.setLeader('jotaro', { force: true });
            await s.walk(s.player, Y('cigarette')[0] - 8, 156, { speed: 90 });
            J.unique('captainClues', 'cigarette'); await s.say('jotaro', '烟头的滤嘴上有很深的牙印。……船长。');
          }
          s.hint('线索够了。去找船长对质。', 6);
        }).catch(G.cancelIgnore);
      }
      return false;
    });
    // 第 3 战 → 炸船 → 漂流
    await S.run(async s => {
      s.standCard('darkbluemoon');
      await s.wait(1.0);
      await s.setStage('underwater_ch2', { x: 150, y: 168, fade: true, music: 'battle' });
      await s.fight(G.BOSS25.darkmoon());
      await afterDarkMoon(s);
      await drift(s);
    });
    // 货轮：自由（三处调查）
    setupFreighter();
    await S.setStage('freighter_ch2', { x: Fr('gangway')[0] + 20, y: 156, music: 'tension' });
    seaAmbient(S, .12); creaksOn();
    S.state('crane', 0);
    anneFollow(S);
    memberTalkFreighter();
    S.hint('空无一人的货轮。调查船上的东西（至少三处）。', 10);
    T.goal(S, { x: Fr('galley')[0], y: Fr('galley')[1], h: 50, label: '厨房', delay: 35, every: 25, done: () => searched() >= 1, text: '先看看厨房。' });
    T.goal(S, { x: Fr('cage')[0], y: Fr('cage')[1], h: 56, label: '笼子', delay: 40, every: 25, when: () => searched() >= 1, done: () => searched() >= 2, text: '甲板中间有个铁笼子。' });
    T.goal(S, { x: Fr('bridge')[0], y: Fr('bridge')[1], h: 60, label: '舰桥', delay: 40, every: 25, when: () => searched() >= 2, done: () => searched() >= 3, text: '去舰桥看看。' });
    await S.until(() => F().pipesMoved && !S.busy);
    // 第 4 战 → 结尾
    await S.run(async s => {
      await holdIntro(s);
      s.standCard('strength');
      await s.wait(1.0);
      await s.fight(G.BOSS25.strength());
      await ending(s);
    });
  };

  // 开发调参入口（只给 tools\dev\full\dev_fight.py 用，正常游戏不调用）：直接开打这一章的某一战，战斗配置和正式剧情是同一份。
  //   验收一律跑整章（test_mid_early.py），这个入口的结果不当通关证据
  G.DEV = G.DEV || {};
  // 布景和战斗配置都走 G.TRIAL_SRC（和星尘试炼共用同一份）；这里只保留 DEV 入口自己的站位
  G.DEV.ch2Darkmoon = async S => {
    S.party(crew, { leader: 'jotaro' });
    await G.TRIAL_SRC['b03_darkbluemoon'].setup(S);
    await S.setStage('underwater_ch2', { x: 150, y: 168, music: 'battle' });
    await S.run(async s => { await s.fight(G.TRIAL_SRC['b03_darkbluemoon'].spec({ trial: false })); });
  };
  G.DEV.ch2Strength = async S => {
    S.party(crew, { leader: 'jotaro' });
    await G.TRIAL_SRC['b04_strength'].setup(S);
    await S.setStage('hold_ch2', { x: 100, y: 160, music: 'tension' });
    await S.run(async s => { await s.fight(G.TRIAL_SRC['b04_strength'].spec({ trial: false })); });
  };
  // 第 4 战的隔舱壁画在货舱地图上（地图定义在 stages_ch02_05.js；进图时复制，draw 只读 W.fight）
  if (G.STAGES.hold_ch2) G.STAGES.hold_ch2.props = [bulkheads];

  // 星尘试炼的关卡工厂（剧情入口 G.DEV.ch2Xxx 和试炼共用下面的布景 / 配置）
  G.TRIAL_SRC = G.TRIAL_SRC || {};
  // 暗蓝之月：stage 是 640 宽的水下，氧气槽和气泡柱都写在战斗 tick 里，布景只有这句话
  G.TRIAL_SRC['b03_darkbluemoon'] = {
    chapter: 'ch2', pack: '_ch2',
    setup: async (S, o) => {
      await G.MID.ensureBg('_ch2');
      // 试炼没有 G.DEV 替它进图
      if (o && o.trial) await S.setStage('underwater_ch2', { x: 150, y: 168, music: 'battle' });
    },
    spec: o => G.BOSS25.darkmoon(o),
  };
  // 力量：货舱 640 宽。bulkheads 是地图级道具（上面进图时复制），这里把现场的挤墙进度和墙面状态复位
  G.TRIAL_SRC['b04_strength'] = {
    chapter: 'ch2', pack: '_ch2',
    setup: async (S, o) => {
      await G.MID.ensureBg('_ch2');
      if (G.STAGES.hold_ch2) G.STAGES.hold_ch2.props = [bulkheads];
      if (o && o.trial) await S.setStage('hold_ch2', { x: 100, y: 160, music: 'tension' });
      const st = G.world.stage;
      if (st) { st.props = st.props.filter(p => p.id !== 'squeeze_walls'); st.state = Object.assign({}, st.state, { flesh: 0 }); }
      G.world.snapCamera && G.world.snapCamera();
    },
    spec: o => G.BOSS25.strength(o),
  };
  for (const link of P.links) link();
})();
