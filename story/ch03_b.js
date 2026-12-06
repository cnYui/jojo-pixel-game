// ch03.js 按顺序拆成 3 份，这是第 2 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).ch03 || (window.JOJO_PARTS.ch03 = { links: [] });
  const {
    G, T, J, F, crew, lines, hot, sayBy, pick, follow, snd, calmStands, place, hasAnim, drawProp, SS,
    HD, sayAnne, sayDevo, sayFake, anneAt, anneFollow, makeShards, nearWin, intoWater, YELLOW,
  } = P;

  // 星尘试炼里去掉关卡自带的承太郎 U（抱他跳窗）和海里的那两句——J3 把他推到窗边，任意角色都能撞出去
  G.BOSS25.yellow = o => {
    const trial = !!(o && o.trial);
    const spec = YELLOW(trial);
    if (!trial) spec.kitOverride = { jotaro: { special: J.special(0, '抱住他跳窗：U', c => !!nearWin(c) && Math.abs(c.player.x - c.boss.x) <= 34, async (S, p, c) => {
      G.uifx.sfx('ガシッ', p); await intoWater(c);
    }) } };
    return spec;
  };

  // ================================================================ 骑楼街（sg_street_ch3，singapore_street，960 宽）
  const clueN = () => Object.keys(F().c3Clues || {}).length;
  const hasClue = k => !!(F().c3Clues || {})[k];
  function clue(S, k) { const n = J.unique('c3Clues', k); if (n === 2) S.hint('破绽够了。去街尽头的缆车站，当面戳穿他。', 6); return n; }
  // 路边的垃圾桶：到达那天立在那儿；第二天早上不见了，只剩一滩黄色黏液（黄色节制吃掉的——原著吃狗，这里改成垃圾桶）
  function trashProp() {
    const [x, y] = SS('trash');
    return { type: 'custom', id: 'trash', x, y, depth: y - 2, draw(g, sx, sy, t) {
      if (!F().c3Morning) {
        if (!drawProp(g, 'trash_can', sx, sy)) { g.fillStyle = '#4a6a52'; g.fillRect(sx - 6, sy - 16, 12, 16); g.fillStyle = '#6a8a72'; g.fillRect(sx - 7, sy - 18, 14, 3); }
        return;
      }
      if (!drawProp(g, 'slime_pool', sx, sy + 2, Math.floor(t * 2) % 2)) { g.fillStyle = '#e8c830'; g.fillRect(sx - 10, sy - 3, 20, 4); g.fillStyle = '#fff6a0'; g.fillRect(sx - 5, sy - 3, 4, 1); }
    } };
  }
  function memberTalkArrival() {
    T.memberTalk({
      joseph: async S => S.say('joseph', pick('c3joA', ['新加坡！……空气里都是咖喱和海风的味道。', '火车票的事交给 SPW。今晚先好好睡一觉。', '那个警察一直盯着我们。……五个大男人带着一个小姑娘，是挺可疑的。'])),
      avdol: async S => S.say('avdol', pick('c3avA', ['从这里坐火车北上，穿过马来半岛，就是印度。', '这座城市的人，生命之火都烧得很旺。……是座好城市。'])),
      kakyoin: async S => S.say('kakyoin', pick('c3kakA', ['那边的摊子在卖樱桃。……等安顿好了再去买。', '新加坡比我想的干净。地上一张纸屑都没有。'])),
      polnareff: async S => S.say('polnareff', pick('c3polA', ['终于踩到不晃的地面了！地面万岁！', '今晚我要一个人住。谁也别想跟我抢单人间。'])),
      jotaro: async S => S.say('jotaro', pick('c3joA', ['……热。', '……'])),
    });
  }
  function memberTalkMorning() {
    T.memberTalk({
      joseph: async S => S.say('joseph', pick('c3joM', ['花京院今天话真少。……昨晚没睡好？', '火车中午开。别走散了。'])),
      avdol: async S => S.say('avdol', pick('c3avM', ['今天早上抽到的牌是『节制』。……可这张牌，是倒着的。', '花京院身上的气息……说不上来，有点黏。'])),
      polnareff: async S => S.say('polnareff', pick('c3polM', ['我跟花京院打招呼，他瞪了我一眼。……我做错什么了？', '昨晚那个娃娃……我现在看见娃娃就想拔剑。'])),
      jotaro: async S => S.say('jotaro', pick('c3joM', ['……', '……那家伙，从早上起就不对劲。'])),
      // 假花京院（队伍里灰着，不能当队长）：说话很冲
      kakyoin: async S => sayFake(S, pick('c3fakeTalk', ['……早。', '那个小鬼，烦死了。', '……看什么看。', '缆车？……随便。'])),
    });
  }
  function setupArrival() {
    const st = G.STAGES.sg_street_ch3;
    st.props = [trashProp()];
    st.triggers = [];
    const [px, py] = SS('police'), [vx, vy] = SS('vendor'), [tx, ty] = SS('tourist'), [dx, dy] = SS('doorman');
    const bell = hasAnim('npc_bellhop', 'idle') ? 'npc_bellhop' : 'npc_townsfolk';
    st.npcs = [
      T.npc('npc_police', 'police_sg', px, py, { facing: 1, label: '警察', name: '警察', talk: async (S, me) => {
        me = S.actor('police_sg') || me;
        const anne = S.actor('anne'), jos = S.actor('joseph');
        if (!F().c3Morning && T.count('c3police') === 1 && anne && anne.visible && jos) {
          await S.say('npc_police', '那边那个小姑娘。……你的护照呢？', { name: '警察', actor: me });
          anne.follow = null; anne.facing = me.x > jos.x ? -1 : 1;
          await S.walk(anne, jos.x - (me.x > jos.x ? 10 : -10), jos.y + 3, { speed: 130, anim: 'run' });
          S.emote(anne, '……', 1);
          await S.say('joseph', '我孙女。我们是来观光的。');
          S.emote(me, '？', .8);
          await S.say('npc_police', '……孙女？', { name: '警察', actor: me });
          await S.wait(.4);
          await S.say('npc_police', '……偷渡者？没看见，没看见。……乱扔垃圾在这儿可是要罚款的，你们别乱扔就行。', { name: '警察', actor: me });
          anneFollow(S);
          return;
        }
        await S.say('npc_police', pick('c3pol2', F().c3Morning
          ? ['早。……街那头的垃圾桶不见了。谁会偷一个垃圾桶？', '缆车站往前走到头就是。']
          : ['乱扔垃圾要罚款。吐口香糖也是。', '酒店就在前面，白色的那栋。']), { name: '警察', actor: me });
      } }),
      T.npc('npc_townsfolk', 'vendor_sg', vx, vy, { facing: -1, label: '小贩', name: '小贩', talk: async (S, me, p) => {
        me = S.actor('vendor_sg') || me; p = p || S.player;
        if (F().c3Morning) {
          await S.say('npc_townsfolk', '红头发的小哥？天刚亮就来买过一大袋，往酒店后巷那边走了。', { name: '小贩', actor: me });
          await S.say('npc_townsfolk', '……奇怪的是，刚才他又来了一趟，问我“樱桃是什么东西”。', { name: '小贩', actor: me });
          clue(S, 'vendor');
          return;
        }
        await S.say('npc_townsfolk', '樱桃！新鲜的樱桃！从澳洲运来的！', { name: '小贩', actor: me });
        if (p.cid === 'kakyoin') await S.say('kakyoin', '……（咽口水）等安顿好了，再来买。');
      } }),
      T.npc('npc_hk_passer_a', 'tourist_sg', tx, ty, { facing: -1, label: '游客', name: '游客', talk: async (S, me) => {
        await S.say('npc_hk_passer_a', pick('c3tour', F().c3Morning
          ? ['早啊。你们也去坐缆车？从山上一直坐到对面的岛，海是绿色的！', '昨晚那家酒店好像出了什么事，半夜吵吵闹闹的。']
          : ['你们也是来旅游的？鱼尾狮一定要去看看！……什么，赶时间？', '山上那个缆车，可以坐到对面的岛上。明天我也要去。']), { name: '游客', actor: S.actor('tourist_sg') || me });
      } }),
      T.npc(bell, 'bellhop', dx, dy, { facing: -1, label: '门童', name: '门童', talk: async (S, me) => {
        await S.say(bell, F().c3Morning ? '早上好。……昨晚 712 号房的事，经理说不用担心，SPW 的先生们已经处理好了。' : '欢迎光临。SPW 财团的乔斯达先生？房间已经准备好了，请进。',
          { name: '门童', actor: S.actor('bellhop') || me });
        if (!F().c3Morning) F().sgHotel = true;
      } }),
      // 第二天早上：一只猫冲着“花京院”炸毛（第一次搭话算安妮那条破绽的补充，不单独计数）
      T.npc('npc_cat', 'cat_sg', SS('trash')[0] + 16, SS('trash')[1] + 14, { facing: -1, label: '猫', name: '猫', cond: () => !!F().c3Morning, talk: async (S, me, p) => {
        me = S.actor('cat_sg') || me;
        snd('cat_hiss', 'sting_comedy', { vol: .5 }, { vol: .3, rate: 1.8 }); S.emote(me, '！', .8);
        await S.say(null, '猫冲着“花京院”弓起背，全身的毛都炸开了。');
        await sayBy(S, p || S.player, { avdol: '……动物比人敏感。它怕的是他身上的东西。', jotaro: '……', _: '这猫……刚才被谁欺负过？' });
      } }),
    ];
    st.hotspots = [
      hot('merlion', SS('merlion_poster')[0], SS('merlion_poster')[1], '鱼尾狮海报', [],
        async (S, h, p) => {
          if (p.cid === 'polnareff') {
            await S.say('polnareff', 'Magnifique！谁来给我拍一张？');
            S.sfx('camera_shutter'); S.flash(.12, .25, '#ffffff');
            await S.say('polnareff', '……乔斯达先生，你的念写照片能不能把我拍帅一点？');
            return;
          }
          await sayBy(S, p, { joseph: '上半身是狮子，下半身是鱼。……跟我们这群人一样，凑在一起什么都不像。', avdol: '狮子守着港口。……是个好兆头。',
            kakyoin: '鱼尾狮嘴里在喷水。……原来是喷泉的广告。', jotaro: '……', _: '鱼尾狮的海报。' });
        }, null, { ly: 70 }),
      hot('cherry', SS('cherry_stall')[0], SS('cherry_stall')[1], '樱桃摊', [],
        async (S, h, p) => {
          if (!F().c3Morning) {
            await sayBy(S, p, { kakyoin: '……樱桃。红得发亮。……一会儿再来。', polnareff: '樱桃？那是花京院的最爱吧。', _: '一筐红得发亮的樱桃。' });
            return;
          }
          // 第二天：假花京院抓了一把，整颗嚼碎咽下去
          const fk = S.actor('kakyoin');
          if (fk && fk.visible) { fk.follow = null; await S.walk(fk, h.x + 12, h.y + 4, { speed: 110 }); fk.facing = -1; }
          await S.say('npc_townsfolk', '樱桃！小哥，又来啦？', { name: '小贩', actor: S.actor('vendor_sg') });
          await sayFake(S, '……给我。');
          S.sfx('teeth_crunch', { vol: .7 }); S.shake(1, .15); await S.wait(.35); S.sfx('teeth_crunch', { vol: .6, rate: .9 });
          await S.say(null, '“花京院”一把抓起樱桃塞进嘴里，连核一起嚼得咯吱作响，咽了下去。');
          await sayBy(S, p, { jotaro: '……花京院吃樱桃，会先在舌头上转半天。', polnareff: '……喂，花京院，核！核也吃了？', joseph: '……花京院平时吃樱桃，可不是这么吃的。',
            avdol: '……他平时会把樱桃在舌头上转着玩。今天像饿狼一样。', _: '……' });
          follow();
          clue(S, 'cherry');
        }, null, { ly: 104 }),
      hot('trash', SS('trash')[0], SS('trash')[1], '垃圾桶', ['detail', 'life'],
        async (S, h, p) => {
          if (!F().c3Morning) { await sayBy(S, p, { polnareff: '……在新加坡乱扔垃圾要罚款。我忍着。', _: '路边的垃圾桶。干干净净的。' }); return; }
          await S.say(p.cid, '昨天这里的垃圾桶……不见了？地上只剩一滩黄色的、黏糊糊的东西。');
          clue(S, 'trash');
        },
        async (S, h, p) => {
          if (!F().c3Morning) { await S.say(p.cid, '……没什么特别的。'); return; }
          await sayBy(S, p, { jotaro: '……黏液还在动。像是活的。', avdol: '这滩东西……有生命的气息。', _: '……这东西在动。' });
          clue(S, 'trash');
        }, { ly: 112 }),
      hot('trishaw', SS('trishaw')[0], SS('trishaw')[1], '三轮车', [],
        async (S, h, p) => sayBy(S, p, { joseph: '坐这个去酒店？……算了，走两步就到。年轻的时候我在纽约也拉过——……没有，开玩笑的。',
          polnareff: '三轮车！坐上去兜一圈，一定很有情调。……司机呢？', avdol: '车夫去吃饭了吧。座位上还放着一顶草帽。', kakyoin: '这种三轮车，在日本已经很少见了。',
          jotaro: '……', _: '路边停着一辆三轮车。' }), null, { ly: 100 }),
      hot('cable_station', SS('cable_station')[0], SS('cable_station')[1], '缆车站', [],
        async (S, h, p) => {
          if (!F().c3Morning) {
            await S.say(p.cid, '去山上缆车站的楼梯。……从山上能坐缆车到对面的岛。');
            const a = S.actor('anne');
            if (a && a.visible) { await sayAnne(S, '我想坐那个！'); await S.say('joseph', '明天吧。今天先去酒店。'); }
            return;
          }
          if (clueN() < 2) { await S.say('jotaro', '……先弄清楚，他到底哪里不对劲。'); return; }
          F().toCable = true;
        }, null, { ly: 96 }),
      hot('hotel_door', SS('hotel_door')[0], SS('hotel_door')[1], '酒店', [],
        async (S, h, p) => {
          if (F().c3Morning) { await S.say(p.cid, '酒店。……昨晚的事，SPW 已经处理好了。'); return; }
          F().sgHotel = true;
        }, null, { ly: 100 }),
    ];
  }
  async function arrivalIntro(S) {
    calmStands();
    const [ax, ay] = SS('arrive');
    // 左边 x < 24 是前景的雨树树干：人从 x 44 往右排，安妮在最前排
    const order = [['jotaro', 48], ['joseph', 28], ['avdol', 10], ['kakyoin', -8], ['polnareff', -26]];
    for (const [cid, dx] of order) place(S, cid, ax + dx, ay - 4 + (dx % 3), 1);
    anneAt(S, ax - 36, ay + 8);
    S.location('singapore');
    await S.wait(.6);
    S.pose('polnareff', 'kneel'); await S.wait(.3);
    await lines(S, [['polnareff', '终于踩到不晃的地面了！……地面万岁！'], ['joseph', 'SPW 在前面订好了酒店。今晚好好睡一觉，明天坐火车去印度。']]);
    S.unpose('polnareff');
    await lines(S, [['avdol', '从新加坡坐火车北上，穿过马来半岛，就是印度。']]);
    await sayAnne(S, '……我爸爸就在新加坡。我自己去找他。');
    await lines(S, [['joseph', '这么大的城市，你一个小姑娘怎么找？明天让 SPW 帮你查。今晚先跟着我们。']]);
    await sayAnne(S, '……哼。那就再跟你们一天。');
    await lines(S, [['jotaro', '……呀嘞呀嘞。']]);
  }
  // 入住：酒店门口（街上）
  async function checkIn(S) {
    calmStands(); S.hint(null);
    const [hx, hy] = SS('hotel_door'), [dx, dy] = SS('doorman');
    const pos = [['jotaro', -10, 4], ['joseph', -30, 0], ['avdol', -50, 6], ['kakyoin', -70, 2], ['polnareff', 14, 8]];
    for (const [cid, ox, oy] of pos) { const a = S.actor(cid); if (a) { a.follow = null; S.walk(a, hx + ox, hy + oy, { speed: 120 }).catch(G.cancelIgnore); } }
    const anne = S.actor('anne'); if (anne) { anne.follow = null; S.walk(anne, hx - 88, hy + 8, { speed: 120 }).catch(G.cancelIgnore); }
    await S.wait(.8);
    for (const [cid] of pos) { const a = S.actor(cid); if (a) a.facing = a.x < dx ? 1 : -1; }
    const bell = S.actor('bellhop');
    await lines(S, [['joseph', 'SPW 帮我们订了房间。两人一间，安妮跟——'], ['polnareff', '我要单人间！']]);
    S.emote('polnareff', '！', .6);
    await lines(S, [['avdol', '这种时候单独行动，太危险了。'], ['polnareff', '敌人要来就来，我一个人就够了。……再说，跟你们挤一间，我会失眠的。'],
      ['kakyoin', '……你是怕自己打呼噜被我们听见吧。'], ['polnareff', '花京院！']]);
    await sayAnne(S, '我要有空调的房间！');
    await lines(S, [['joseph', '……行行行。都依你们。']]);
    await S.fadeOut(.6);
  }

  // ================================================================ 酒店单人间（sg_hotel_ch3，singapore_hotel，320 单屏，夜里）
  function setupHotel() {
    const st = G.STAGES.sg_hotel_ch3;
    st.npcs = []; st.triggers = [];
    st.props = [makeShards()];
    st.state = Object.assign({}, st.state, { fridge: 0, mess: 0 });
    const reg = id => { J.unique('hotelClues', id); };
    st.hotspots = [
      hot('fridge', HD('fridge')[0], HD('fridge')[1], '冰箱', ['cut'],
        async (S, h, p) => {
          reg('fridge');
          const n = T.count('c3fridge');
          if (n === 1) await S.say('polnareff', '冰箱……嗯？好像比刚才搬进来的时候重？');
          else { await S.say('polnareff', '……里面有东西在动？——不，是压缩机的声音吧。'); F().fridgeKnock = true; }
        },
        async (S, h, p) => { reg('fridge'); await S.say('polnareff', '剑尖敲了敲冰箱门。……咚。里面是实的，不像是空的。'); F().fridgeKnock = true; }, { ly: 120 }),
      hot('bed', HD('bed')[0], HD('bed')[1], '床', ['cut'],
        async (S, h, p) => { reg('bed'); await S.say('polnareff', '床挺软。……睡之前先检查一下。床底下，黑漆漆的。'); },
        async (S, h, p) => { reg('bed'); await S.say('polnareff', '剑尖挑起床单……什么都没有。'); }, { ly: 112 }),
      hot('mirror', HD('mirror')[0], HD('mirror')[1], '梳妆镜', [],
        async (S, h, p) => {
          reg('mirror');
          await S.say('polnareff', T.count('c3mirror') === 1 ? '……我真帅。' : '……嗯？镜子里，床底下好像有什么东西反了一下光。');
        }, null, { ly: 70 }),
      hot('window', HD('window')[0], HD('window')[1], '窗户', [],
        async (S, h, p) => { reg('window'); await S.say('polnareff', '新加坡的夜景，Magnifique！……雪莉要是能看到就好了。'); }, null, { ly: 80 }),
      hot('luggage', HD('luggage')[0], HD('luggage')[1], '旅行箱', [],
        async (S, h, p) => {
          reg('luggage');
          await S.say('polnareff', '旅行箱的最底下，压着一张妹妹的照片。');
          await S.say('polnareff', '……雪莉。再等等。哥哥一定会找到那个两只右手的男人。');
        }, null, { ly: 120 }),
      hot('door', HD('door')[0], HD('door')[1], '房门', [],
        async (S, h, p) => { reg('door'); await S.say('polnareff', '门链挂好了。这下谁也进不来。'); }, null, { ly: 100 }),
    ];
  }
  async function hotelIntro(S) {
    const [dx, dy] = HD('door');
    const pol = place(S, 'polnareff', dx + 8, dy + 6, 1);
    S.sfx('door', { vol: .6 });
    await S.wait(.4);
    if (pol) await S.walk(pol, dx + 70, dy + 8, { speed: 70 });
    await lines(S, [['polnareff', '单人间，万岁。……没有乔斯达先生的呼噜，没有阿布德尔念经。'], ['polnareff', '不过——小心驶得万年船。睡觉之前，先把房间检查一遍。']]);
  }
  async function devoAppear(S) {
    calmStands(); S.hint(null);
    const pol = S.player, [fx, fy] = HD('fridge');
    snd('fridge', 'door', { vol: .9 }, { vol: .6, rate: .7 });
    S.state('fridge', 1);
    S.flash(.06, .2, '#d8f0ff');
    pol.facing = fx > pol.x ? 1 : -1;
    S.emote(pol, '！', .8);
    await lines(S, [['polnareff', '……冰箱门，自己开了？']]);
    S.music('ominous');
    const dv = S.spawn('devo', fx, fy + 6, { id: 'devo_cut', team: 'npc', name: '被诅咒的迪波' });
    dv.facing = -1; dv.alpha = 0; dv.standReact = false; dv.talk = null;
    S.sfx('drain', { vol: .5, rate: .6 });
    await S.animate(.8, k => { dv.alpha = k; dv.x = fx - k * 18; });
    S.pose(dv, 'idle');
    await sayDevo(S, '嘿……嘿嘿嘿。想不到我会在冰箱里吧。');
    await lines(S, [['polnareff', '你、你是怎么塞进去的！？', 'shock']]);
    await sayDevo(S, '我是被诅咒的迪波。DIO 出了一大笔钱，买你们的命。');
    await sayDevo(S, '来，打我啊。……你越恨我，我的恶魔就越强。');
    await lines(S, [['polnareff', '……这家伙脑子不正常。'], ['polnareff', '不过——既然你这么想挨打，就让你尝尝银色战车的剑！']]);
    S.nameCard('devo');
    await S.wait(1.2);
    S.standCard('ebonydevil');
    await S.wait(1.0);
    dv.remove = true;
  }
  async function devoAfter(S) {
    calmStands();
    await S.title('saiki');
    await S.say(null, '诅咒的迪波倒在地上，再也没有醒来。');
    // 大家冲进来
    const [dx, dy] = HD('door');
    S.party(crew, { leader: 'polnareff' });
    S.sfx('door', { vol: .9, rate: .8 }); S.shake(2, .2);
    const pol = place(S, 'polnareff', 150, 164, -1);
    for (const [cid, ox, oy] of [['avdol', 34, 2], ['joseph', 14, 10], ['jotaro', 54, 8], ['kakyoin', 4, 0]]) {
      const a = place(S, cid, dx - 10, dy + oy, 1);
      if (a) S.walk(a, dx + ox + 20, dy + oy, { speed: 150, anim: 'run' }).catch(G.cancelIgnore);
    }
    await S.wait(.6);
    await lines(S, [['avdol', '波鲁纳雷夫！刚才那声音是——'], ['joseph', 'OH MY GOD……这房间是被台风刮过吗？', 'shock']]);
    if (pol) S.pose(pol, 'kneel');
    await lines(S, [['polnareff', '……没事。一个拿剃刀的娃娃而已。'], ['kakyoin', '被子都被割成这样了。……今晚你睡哪？'], ['polnareff', '……'],
      ['polnareff', '我一个人就够了。……下次也是。']]);
    const av = S.actor('avdol'); if (av) S.emote(av, '……', 1);
    await lines(S, [['avdol', '……唉。'], ['joseph', '迪波就交给 SPW 吧。明天中午的火车，都早点睡。'], ['kakyoin', '那我明天一早先去买点樱桃。路上吃。']]);
    if (pol) S.unpose(pol);
    await S.fadeOut(.6);
  }

  // ================================================================ 第二天早上（sg_street_ch3，tint morning）：“花京院”很怪
  // 跟着假花京院走的调查点：U 看他（阿布德尔 生命探测、承太郎 细节、乔瑟夫 念写），E 跟他说话。现场那一份每帧挪到他身上
  function fakeHot() {
    return hot('fake_kak', 0, 0, '花京院', ['life', 'detail', 'nensha', 'cut'],
      async S => sayFake(S, pick('c3fakeE', ['……早。', '那个小鬼，烦死了。', '……干嘛。'])),
      async (S, h, p) => {
        if (p.cid === 'avdol') { await S.say('avdol', '他的生命之火……是两层的。外面裹着的那一层，不是他的。'); clue(S, 'life'); }
        else if (p.cid === 'jotaro') { await S.say('jotaro', '……他的影子，边缘在蠕动。'); clue(S, 'shadow'); }
        else if (p.cid === 'joseph') { await S.say('joseph', '念写出来的照片上……花京院的脸，是一团黄色的东西！？'); clue(S, 'photo'); }
        else await S.say('polnareff', '……拿剑尖戳他一下？算了，会被他骂死。');
      }, { r: 16, ry: 14, ly: 40 });
  }
  function followFakeHot() {
    T.tick(() => {
      const st = G.world.stage, k = st && st.actors.find(a => a.cid === 'kakyoin' && !a.remove), h = st && st.hotspots.find(x => x.id === 'fake_kak');
      if (!k || !h) return !h;
      h.x = k.x; h.y = k.y; h.hidden = !k.visible;
      return false;
    });
  }
  function setupMorning() {
    setupArrival();
    G.STAGES.sg_street_ch3.hotspots.push(fakeHot());
  }

  Object.assign(P, {
    clueN, hasClue, clue, memberTalkArrival, memberTalkMorning, setupArrival, arrivalIntro, checkIn,
    setupHotel, hotelIntro, devoAppear, devoAfter, followFakeHot, setupMorning,
  });
})();
