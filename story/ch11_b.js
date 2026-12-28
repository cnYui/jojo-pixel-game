// ch11.js 按顺序拆成 3 份，这是第 2 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).ch11 || (window.JOJO_PARTS.ch11 = { links: [] });
  const {
    G, W, T, L, F, X, TEAM_B, lines, snd, footY, GM, IL, HL, CB, party, soulLight, soulToDoll,
    raceDraw,
  } = P;

  function raceUI(g, s) {
    const pct = Math.min(100, Math.floor((s.distance || 0) / 24));
    L.text(g, 'LAP 3 / 3', 96, 46, '#ffe174');
    L.text(g, '赛程 ' + pct + '%', 492, 46, '#ffffff', 'right');
    L.text(g, '名次 ' + (s.enemyAhead > 0 ? '2 / 2' : '1 / 2'), 96, 62, '#b7e6ff');
    if (s.finalBend) L.text(g, '最后的弯道……他提前封住了路线！', 320, 150, '#ffad94', 'center');
    L.text(g, '按住 J 加速；← → 换道', 320, 320, '#ffe3a0', 'center');
  }
  async function race(S) {
    let led = false;
    for (let attempt = 0; attempt < 4; attempt++) {
      S.mark('ch11_race');
      const q = await L.runner(S, { race: true, draw: raceDraw, ui: raceUI });
      if (!led && q.leading > .5) { led = true; await S.say('kakyoin', '承太郎，我领先了！'); }
      if (q.win) break;
    }
    // 输了：灵魂吸进人偶（不画伤口）
    await S.say('telence', '最后一个弯道——你的灵魂，我收下了。', { name: '泰伦斯·T·达比' });
    const slot = GM('doll_slots')[0];
    await soulToDoll(S, 'kakyoin', 'atum_doll_b', slot[0], footY('game_ch11', slot[1]));
    await S.say('jotaro', '……花京院！');
    S.leave('kakyoin', { look: 'gray' });
    await S.wait(.6);
  }

  // ================================================================ 11-07 棒球（CRT，三振 4 次赢）
  //   计分：泰伦斯先拿到 9 分 = 输；承太郎先三振 4 次 = 赢。第 3 局按 Q 把输入交给藤蔓 → 读中率 0（他读的是手柄）。
  function baseballDraw(g, s) {
    T.drawBg(g, 'crt_baseball', s.t, 0, {});
    const mound = CB('mound'), plate = CB('plate'), out = CB('outfield');
    // 球：读中飞向外野，读不中进本垒
    if (s.phase === 'result') {
      const k = Math.min(1, (.8 - s.reveal) / .8);
      const to = s.read ? out : plate;
      T.sprite(g, 'prop:bb_sprites', 'idle', 4, plate[0] + (to[0] - plate[0]) * k, plate[1] - 6 + (to[1] - plate[1]) * k, { scale: 1 });
    }
    // 投手 / 打者：结果帧交替
    T.sprite(g, 'prop:bb_sprites', 'idle', Math.floor(s.t * 6) % 2, mound[0], mound[1], { scale: 1 });
    T.sprite(g, 'prop:bb_sprites', 'idle', s.phase === 'result' ? 3 : 2, plate[0] + 16, plate[1], { scale: 1 });
    if (s.delegated) { g.fillStyle = '#ae78c5'; for (let n = 0; n < 4; n++) g.fillRect(52 + n * 3, 150 + n * 3, 42, 1); }
    // 最上层：CRT 外框
    T.sprite(g, 'prop:crt_bezel', 'idle', 0, 0, 0);
  }
  function baseballUI(g, s) {
    L.text(g, '第 ' + Math.min(3, s.inning) + ' 局　球 ' + s.ball, 96, 46, '#ffe174');
    if (s.phase === 'result') L.text(g, s.read ? 'YES！我读到了你的灵魂。' : 'NO？！灵魂与输入不同……', 320, 120, s.read ? '#ffb0a0' : '#91ffbb', 'center');
    L.text(g, s.inning >= 3 && !s.delegated ? '第 3 局：按 Q，把手柄交给藤蔓！' : 'J / E 投球', 320, 320, '#ffe3a0', 'center');
  }
  async function baseball(S) {
    await S.loadBg('crt_baseball');
    party(S, ['jotaro', 'joseph'], 'jotaro');
    let delegated = false;
    for (let attempt = 0; attempt < 4; attempt++) {
      S.mark('ch11_baseball');
      const q = { type: 'baseball', inning: 1, ball: 0, runs: 0, ks: 0, phase: 'select', reveal: 0, delegated: false, read: false,
        touch: { buttons: ['pad', 'j', 'e', 'swap'], captions: { j: '投球', e: '投球', swap: '藤蔓' } } };
      await L.game(S, q, (s, dt) => {
        if (s.phase === 'result') {
          s.reveal -= dt;
          if (s.reveal > 0) return;
          s.ball++;
          if (s.runs >= 9) { s.done = true; s.win = false; return; }
          if (s.ks >= 4) { s.done = true; s.win = true; return; }
          // 每两球一局：第 5 球就进第 3 局，玩家来得及在被打到 9 分之前把手柄交给藤蔓
          s.inning = Math.min(3, Math.floor(s.ball / 2) + 1);
          s.phase = 'select';
          return;
        }
        // 第 3 局：按 Q 交给藤蔓（之后读中率 0）
        if (s.inning >= 3 && !s.delegated && L.hit('swap')) { s.delegated = true; snd('vine'); }
        if (!(L.hit('attack') || L.hit('ok'))) return;
        s.read = G.rand(0, 1) < (s.delegated ? 0 : .8);
        if (s.read) { s.runs++; snd('baseball_hit'); } else { s.ks++; snd('tv_game'); }
        s.phase = 'result'; s.reveal = .8;
        G.dbg.ev('baseball_pitch', { inning: s.inning, runs: s.runs, ks: s.ks, delegated: s.delegated, read: s.read });
      }, baseballDraw, baseballUI);
      delegated = delegated || q.delegated;
      if (q.win) break;
      if (attempt < 3) await S.say('joseph', '他只能读取拿手柄的人。把第三局的输入交给藤蔓！这几局再来一次。');
    }
    F().baseballDelegated = delegated;
    // 赢：白金之星打穿墙
    await S.say('jotaro', '……读得到我的灵魂？那我就不用手柄了。');
    const hole = GM('wall_hole');
    S.fx('burst', { x: hole[0], y: hole[1], n: 26 });
    snd('wall_slam'); S.shake(3, .3);
    S.state('hole', 1);
    await S.title('saiki');
    // 玻璃柜里的人偶裂开，一道光回花京院
    const doll = S.actor('ch11_doll_kakyoin');
    if (doll) { S.fx('shatter', { src: 'prop:atum_doll_b', logical: 'idle', x: doll.x, y: doll.y - 8, pieces: 16, dur: .8 }); doll.remove = true; }
    snd('glass_break');
    await S.join('kakyoin', { notice: true });
    await S.say('kakyoin', '……回来了。多谢，承太郎。');
    await S.say('telence', '……我的游戏，居然输了。', { name: '泰伦斯·T·达比' });
    await S.wait(.5);
  }

  // ================================================================ 11-08 游戏室（自由走动）
  function setupGameRoom() {
    const st = G.STAGES.game_ch11;
    st.props = []; st.npcs = []; st.hotspots = []; st.triggers = []; st.onLook = null;
    st.state = Object.assign({}, st.state, { crt: 1, hole: 1 });
    const slots = GM('doll_slots');
    // 三个人偶里花京院那个已经裂了 → 只留两个摆回玻璃柜的搁板。
    //   sprite 必须写道具名（drawProp 读 p.sprite || p.id），id 只是给剧情找对象用的
    st.props = [
      { type: 'sprite', id: 'ch11_doll_a', sprite: 'atum_doll_a', frame: 0, x: slots[1][0], y: footY('game_ch11', slots[1][1]), z: 0, shadow: false },
      { type: 'sprite', id: 'ch11_doll_c', sprite: 'atum_doll_c', frame: 0, x: slots[2][0], y: footY('game_ch11', slots[2][1]), z: 0, shadow: false },
    ];
    const arc = GM('arcade'), tv = GM('tv'), hole = GM('wall_hole'), door = GM('door');
    const H = (id, x, y, label, tags, use, look) => ({ id, x, y: footY('game_ch11', y), r: 24, ry: 90, label, tags, use,
      look: look || (tags && tags.length ? use : undefined) });
    const all = ['detail', 'nensha', 'life', 'peek', 'cut', 'scent'];
    st.hotspots = [
      H('tv', tv[0], tv[1], '电视', all, async S => { await S.say(null, '屏幕里还在循环播放赛车的画面。'); }),
      H('dolls', GM('dolls')[0], GM('dolls')[1], '玻璃柜', all, async S => { await S.say(null, '玻璃柜里摆着几个人偶。……其中一个已经裂了。'); }),
      H('arcade', arc[0], arc[1], '街机', all, async S => { await S.say('polnareff', '这种机器，我在巴黎见过。'); }),
      H('hole', hole[0], hole[1], '墙上的洞', all, async S => { await S.say('jotaro', '……墙是空的。'); }),
      X.hot('ch11_telence_pad', arc[0] + 16, footY('game_ch11', arc[1]), {
        label: '街机旁', r: 20, ry: 80, found: async S => S.say(null, '街机旁边扔着一只被藤蔓缠过的手柄。') }),
      H('door', door[0] + 6, door[1], '门', [], async S => { F().ch11GameOut = true; }),
    ];
    st.onLook = async (S, p) => S.say(p ? p.cid : null, '……电视的声音，一直没停。');
  }
  async function gameRoomExplore(S) {
    setupGameRoom();
    await S.setStage('game_ch11', { x: GM('player')[0], y: footY('game_ch11', GM('player')[1]), music: 'ominous' });
    S.state('crt', 1); S.state('hole', 1);
    T.memberTalk({
      joseph: async S => S.say('joseph', '这些游戏……都是他做的？'),
      kakyoin: async S => S.say('kakyoin', '……别再玩第二局了。'),
      polnareff: async S => S.say('polnareff', '我可不想再拿灵魂冒险。'),
    });
    S.free(true);
    S.hint('游戏室：E 调查；从门口出去继续往里走。', 9);
    T.goal(S, { x: GM('door')[0], y: footY('game_ch11', GM('door')[1]), h: 56, label: '门口', delay: 40, every: 22,
      done: () => !!F().ch11GameOut, text: '该往里走了。' });
    await S.until(() => !!F().ch11GameOut && !S.busy);
    S.free(false);
    S.insertUI(null);
  }

  // ================================================================ 11-09 幻觉走廊（b25_tenoresax）
  async function labyrinth(S) {
    party(S, TEAM_B, 'avdol');
    await S.setStage('illusion_ch11', { x: IL('arrive')[0] + 30, y: footY('illusion_ch11', IL('arrive')[1]), music: 'tension' });
    S.state('variant', 0); S.state('cracked', 0); S.state('open', 0); S.state('menace', 0);
    await lines(S, [['avdol', '……又是走廊。'], ['polnareff', '刚才那段，我们不是走过了吗？'], ['iggy', '汪！']]);
    await S.vs({ key: 'tenoresax', hero: 'avdol', enemy: 'kennyg' });
    G.uifx.vsTag(null);
    await S.say('kennyg', '欢迎来到我的演奏厅。', { name: '肯尼·G' });
    const bark = ['喂……这里刚才是不是来过？', '我的头发都乱了！', '阿布德尔，你确定方向吗？'];
    for (let attempt = 0; attempt < 3; attempt++) {
      S.mark('ch11_labyrinth');
      const limit = attempt > 0 && F().ch11LabAssist ? 90 : 60;
      const walls = IL('fake_walls');
      const q = { type: 'labyrinth', variant: 0, found: false, hits: 0, wallX: walls[0][0], loop: 20, limit, left: limit, menace: 0,
        touch: { buttons: ['pad', 'j', 'u', 'swap'], captions: { j: '敲墙', u: '调查', swap: '队长' } } };
      S.state('variant', 0); S.state('cracked', 0); S.state('open', 0); S.state('menace', 0);
      let enemy = null, barkI = 0, barkAt = 12;
      await L.game(S, q, (s, dt) => {
        const p = W.player; L.move(p, dt);
        if (L.hit('swap')) G.party.next();
        // 紫色幻觉每 15 秒加深一档
        const m = Math.min(3, Math.floor(s.t / 15));
        if (m !== s.menace) { s.menace = m; S.state('menace', m); }
        // 走到两端 / 20 秒 → 换一个变体的假墙（裂缝和缺口归零）
        if (p.x > 610 || p.x < 25 || s.t >= s.loop) {
          if (enemy) { enemy.remove = true; enemy = null; }
          p.x = 65; s.variant = (s.variant + 1) % 3; s.wallX = walls[s.variant][0];
          s.found = false; s.hits = 0; s.loop = s.t + 20;
          S.state('variant', s.variant); S.state('cracked', 0); S.state('open', 0);
          snd('sax_melody');
        }
        // 阿布德尔 / 伊奇按 U 指出假墙
        if (L.hit('special')) {
          if (p.cid === 'avdol' || p.cid === 'iggy') { s.found = true; snd(p.cid === 'iggy' ? 'dog_bark' : 'fire_burst'); }
          else S.hint('这里刚才是不是来过？换阿布德尔或伊奇调查。', 2);
        }
        // 靠近假墙按 J 敲：三下裂开，第四下把本体打出来
        if (s.found && Math.abs(p.x - s.wallX) < 35 && L.hit('attack')) {
          s.hits++;
          S.state('cracked', Math.min(3, s.hits));
          snd(s.hits < 3 ? 'punch1' : 'ko_hit'); S.shake(2, .12);
          if (s.hits === 3) {
            S.state('open', 1);
            enemy = S.spawn('kennyg', s.wallX, footY('illusion_ch11', 160), { id: 'ch11_kennyg', hold: true });
            if (enemy) { enemy.facing = -1; enemy.play('sax'); }
          }
          if (s.hits >= 4) { s.done = true; s.win = true; }
        }
        // 波鲁纳雷夫每隔 12 秒抱怨一句
        if (s.t >= barkAt) { barkAt = s.t + 12; S.bark('polnareff', bark[barkI++ % bark.length], { dur: 1.6 }); }
        if (s.t >= s.limit) { s.done = true; s.win = false; }
      }, (g, s) => {
        // 幻觉色是「叠在走廊上」的滤镜，不是整屏换皮：insert 会替掉世界渲染，先把走廊画回来再叠
        L.underWorld(g);
        const camX = G.cam ? G.cam.x : 0;
        // 假墙本身由背景换 key（variant / cracked / open）；这里只画一条指向假墙的线和敲击进度。
        // 插入画面的画布是 320×180（世界层），不是 UI 层的 640×360——坐标写大了会画到画面外。
        if (s.found) {
          const p = W.player, x = s.wallX - camX;
          g.strokeStyle = p.cid === 'iggy' ? '#e8c070' : '#ff9d40'; g.lineWidth = 1;
          g.beginPath(); g.moveTo(p.x - camX, 150); g.lineTo(x, 143); g.stroke();
          L.text(g, s.hits >= 3 ? '肯尼·G 暴露了！再按 J！' : '假墙 ' + s.hits + ' / 3', x, 128, '#ffe174', 'center');
        }
        g.fillStyle = 'rgba(83,25,117,' + (.06 + .2 * Math.min(1, s.t / s.limit)) + ')';
        g.fillRect(0, 0, 320, 180);
      }, (g, s) => {
        L.label(g, '次中音萨克斯 · 幻觉走廊', 'Q 换队长；阿布德尔 / 伊奇按 U 指向假墙，靠近后 J 敲三下，再打本体');
        L.text(g, '剩余 ' + Math.ceil(Math.max(0, s.limit - s.t)) + ' 秒', 22, 313, '#ffe174');
        L.text(g, '假墙变体 ' + (s.variant + 1) + ' / 3', 610, 313, '#c9a8ff', 'right');
      });
      if (q.win) {
        if (enemy) enemy.remove = true;
        if (G.EXTRA && G.EXTRA.markWon) G.EXTRA.markWon('b25_tenoresax', 'ch11');
        await S.title('saiki');
        await S.nameCard('kennyg');
        await S.say('kennyg', '……我的演奏，还没结束……', { name: '肯尼·G' });
        return;
      }
      if (enemy) enemy.remove = true;
      F().ch11LabAssist = true;
      await S.say('avdol', '幻觉又把我们送回了原处。只有这段走廊重来。');
      W.player.x = IL('arrive')[0] + 30;
    }
  }

  // ================================================================ 11-10 大厅：阿布德尔与奶油
  // 柱子上的半圆缺口：光柱里被虚空咬掉的一块（黑洞 + 一圈亮边）
  function pillarNotch(S, x, y, r = 7) {
    return G.MID.pixel('ch11_notch_' + Math.round(x) + '_' + Math.round(y), (P) => {
      const sx = Math.round(x - ((G.cam ? G.cam.x : 0) || 0)), sy = Math.round(y);
      G.px.disc(P, sx, sy, r, '#0a0712', 1);
      G.px.disc(P, sx, sy, Math.max(1, r - 3), '#140c1e', 1);
      G.px.ring(P, sx, sy, r, 1, '#8f7a5a', .8);
    });
  }
  async function gaon(S) {
    party(S, TEAM_B, 'polnareff');
    await S.setStage('hall_ch11', { x: HL('pillar_a')[0] + 10, y: footY('hall_ch11', HL('pillar_a')[1]), music: 'ominous' });
    S.state('breach', 0); S.state('beam', 0);
    S.location('dio_mansion');
    await lines(S, [['avdol', '……这里就是大厅。'], ['polnareff', '光是从上面照下来的。']]);
    // 第 3 根柱子上出现半圆缺口 + 拟声字
    const pc = HL('pillar_c');
    pillarNotch(S, pc[0], HL('pillar_shaft')[1] + 20, 7);
    S.sfxText('ガオン', { x: pc[0], y: 120 });
    snd('metal_crunch', 'teeth_crunch', { vol: .7 });
    await S.say('avdol', '……柱子被咬掉了一块。');
    await S.say('polnareff', '什么东西？！');
    // 阿布德尔把波鲁纳雷夫推开
    const av = S.actor('avdol'), po = S.actor('polnareff');
    if (av) S.pose(av, 'push');
    if (po) { S.pose(po, 'hurt'); S.arc(po, po.x + 60, po.y, 14, .4).catch(G.cancelIgnore); }
    snd('whoosh'); S.shake(2, .2);
    await S.wait(.5);
    await T.closeup4(S, { heads: [{ cid: 'avdol', expr: 'grave' }, { cid: 'polnareff', expr: 'shock' }], dur: 1.0 });
    await S.say('avdol', '波鲁纳雷夫！退后——它的目标是我。');
    // 白光：阿布德尔被抹消（白色碎片往上飘，不画手）
    S.flash(.5, .9);
    snd('void_eat');
    await soulLight(S, 'avdol');
    S.leave('avdol', { look: 'gray' });
    await S.say('polnareff', '阿布德尔——！！');
    await S.standCard('cream', { sfx: 'sting_reveal' });
    await S.say('vanilla', '为了 DIO 大人……');
    await S.nameCard('vanilla');
    if (po) S.unpose(po);
  }

  // ================================================================ 11-11 虚空在走廊里冲刺（b26b_cream）
  // 剧情和试炼共用这份配置；trial 的 lead / swap / allies / bench / vs 由试炼的 wrap 覆盖。
  const STORY_RUN = { trial: false, wrap: s => s };
  function creamHiddenSpec(S, o) {
    return {
      id: 'b26b_cream', lead: 'polnareff', swap: false, allies: ['iggy'], bench: 'hide', finish: 'none',
      arena: [12, 308], vs: 'cream', music: 'battle', losable: true, par: 100,
      waves: [[{ cid: 'vanilla', kit: 'e_vanilla', boss: true, hp: 300, minHp: 1, x: HL('pillar_d')[0], y: footY('hall_ch11', HL('pillar_d')[1]) }]],
      onWave(s, n, es, attempt, c) {
        const d = c.data;
        Object.assign(d, { phase: 'warn', phaseT: 0, rushes: 0, sand: 0, sandNext: c.assist ? 5 : 8,
          cuts: [], voidX: null, voidY: 160, dir: 1, sandX: null, sandUntil: 0, hitCool: 0 });
        const e = c.boss;
        if (e) {
          e.brain = () => true; e.alpha = 0; e.untargetable = true;
          e.onHitBy = () => (d.phase === 'expose' ? null : 'evade');
          e.dmgMul = () => 4;
        }
        S.state('breach', 0); S.state('beam', 0);
        // 虚空：会移动的黑圆 + 边缘白齿；冲过的柱子留半圆缺口（存 d.cuts，重试清空）
        // 重试会再插一层像素道具，先把上一轮的清掉，否则旧闭包会按旧坐标继续画黑圆
        W.stage.props = W.stage.props.filter(p => p.id !== 'ch11_void');
        d.pix = G.MID.pixel('ch11_void', (P, _sx, _sy, t) => {
          for (const cut of d.cuts) {
            const cx = Math.round(cut.x - ((G.cam ? G.cam.x : 0) || 0));
            G.px.disc(P, cx, Math.round(cut.y), cut.r, '#0a0712', 1);
            G.px.ring(P, cx, Math.round(cut.y), cut.r, 1, '#8f7a5a', .8);
          }
          if (d.voidX != null && d.phase !== 'expose') {
            const x = Math.round(d.voidX - ((G.cam ? G.cam.x : 0) || 0)), y = Math.round(d.voidY);
            G.px.disc(P, x, y, 11, '#080510', 1);
            G.px.disc(P, x, y, 7, '#000000', 1);
            for (let k = 0; k < 6; k++) {
              const a = k * 1.05 + t * 6;
              G.px.plot(P, Math.round(x + Math.cos(a) * 11), Math.round(y + Math.sin(a) * 11), '#e8e4f0', 1);
            }
          }
          if (d.sandX != null && d.sandUntil > t) {
            const x = Math.round(d.sandX - ((G.cam ? G.cam.x : 0) || 0));
            G.px.ellipse(P, x - 10, 168, x + 10, 174, '#c8b48a', null, 1, .5);
          }
        });
        G.MID.ui(S, (g, t, fight) => {
          if (!fight) return;
          L.hud(g, ['冲撞 ' + d.rushes, d.phase === 'expose' ? '探头了！按 U 阳光飞踢' : '等它冲过来，别站着不动']);
          L.text(g, '瓦尼拉·艾斯', 630, 24, '#ff9d8a', 'right');
        });
        S.hint('虚空冲刺时上下闪（K）；它探头时按 U 用阳光飞踢', 10);
      },
      tick(c, dt) {
        const d = c.data, e = c.boss;
        if (!e) return;
        const x0 = HL('pillar_a')[0] - 8, x1 = HL('pillar_d')[0];
        if (d.phase === 'warn') {
          d.phaseT += dt;
          e.alpha = 0; e.untargetable = true;
          if (d.phaseT > .34) {
            d.phase = 'dash'; d.phaseT = 0;
            d.voidX = x0; d.voidY = HL('void_path')[d.rushes % 3]; d.dir = 1; d.cutT = 0;
            snd('void_eat');
          }
        } else if (d.phase === 'dash') {
          d.phaseT += dt;
          d.voidX += d.dir * 120 * dt;
          // 虚空的“等价字段”：vx 是速度方向、targetY 是这次冲过的高度（玩家往另一边上下闪）。
          // 测试器和 AI 都按 vx / targetY / e.x 判断，所以这里同步一份，别只留在 d.voidX 里。
          d.vx = d.dir * 120; d.targetY = d.voidY;
          e.x = d.voidX; e.y = d.voidY;
          // 冲过柱子就刻一个缺口
          if (d.cutT <= 0) {
            for (const k of ['pillar_a', 'pillar_b', 'pillar_c', 'pillar_d']) {
              const px = HL(k)[0];
              if (Math.abs(d.voidX - px) < 7 && !d.cuts.some(q => q.k === k + '_' + d.rushes)) {
                d.cuts.push({ k: k + '_' + d.rushes, x: px, y: d.voidY, r: 6 });
                snd('crack', 'clang', { vol: .4 }); d.cutT = .2;
              }
            }
          }
          d.cutT -= dt;
          // 撞到玩家：伤 40%（放水 25%）
          const p = c.player;
          if (d.hitCool <= 0 && Math.abs(p.x - d.voidX) < 12 && Math.abs(p.y - d.voidY) < 13) {
            d.hitCool = .6;
            L.damage(c, Math.round(p.maxHp * (c.assist ? .25 : .4)));
            S.shake(3, .2); snd('thud');
          }
          d.hitCool -= dt;
          if (d.voidX >= x1) {
            d.rushes++; d.voidX = null;
            // 每 3 次冲撞探头一次
            if (d.rushes % 3 === 0) {
              d.phase = 'expose'; d.phaseT = 0;
              e.alpha = 1; e.untargetable = false;
              e.x = G.clamp(HL('pillar_c')[0], 24, 296); e.y = footY('hall_ch11', 160);
              snd('glint', 'sparkle');
            } else { d.phase = 'warn'; d.phaseT = 0; }
          }
        } else if (d.phase === 'expose') {
          d.phaseT += dt;
          if (d.phaseT > 40 / 60) { d.phase = 'warn'; d.phaseT = 0; e.alpha = 0; e.untargetable = true; }
        }
        // 沙尘：每 8 秒（放水 5 秒）地上出现 1.5 秒的轮廓
        d.sand += dt;
        if (d.sand >= d.sandNext) {
          d.sand %= d.sandNext;
          d.sandX = c.player.x + (G.rand(0, 1) < .5 ? -60 : 60);
          d.sandUntil = c.t + 1.5;
          snd('sand_storm', 'sand', { vol: .4 });
        }
        if (e.hp <= 1) c.end();
      },
      after: async (S, es) => {
        S.insertUI(null);
        const e = es[0]; if (e) { e.alpha = 1; e.untargetable = false; }
      },
      testHint: c => ({ phase: c.data.phase, rushes: c.data.rushes, cuts: c.data.cuts.length,
        voidX: c.data.voidX == null ? null : Math.round(c.data.voidX), voidY: c.data.voidY || null }),
    };
  }

  Object.assign(P, {
    race, baseball, gameRoomExplore, labyrinth, gaon, STORY_RUN, creamHiddenSpec,
  });
})();
