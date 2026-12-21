// ch07.js 按顺序拆成 2 份，这是第 2 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).ch07 || (window.JOJO_PARTS.ch07 = { links: [] });
  const {
    G, M, T, W, I, px, F, X, pick, sayBy, lines, amb, calmStands, follow, place, CREW5, party, IS,
    SB, MT, EC, footY, METAL, LABELS, metalSpots, setupIsland, island, lossText, assistScale,
    judgementSpec, judgementInit, judgement, setupSub,
  } = P;

  async function submarine(S) {
    S.free(false);   // 同 island：进自由走动段之前先锁住操作，过场台词放完再由 M.explore 打开
    party(S, 'jotaro');
    await M.scene(S, 'sub_ch7', setupSub, SB('arrive')[0] + 20, 'jotaro');
    amb(S, 'fan_loop', 'wind_loop', .12);
    const ms = metalSpots();
    // 旧背景没画金属物件：摆出 12 件道具当摆设；新背景画在墙上，不再叠一层
    const deco = ms.wall ? [] : METAL.map((id, i) => M.prop(S, 'disguise_' + id, ms.pts[i][0], 162));
    await S.say(null, '第二十五天。SPW 财团准备的潜艇，正潜在红海的深处。');
    await lines(S, [['joseph', '这次是潜艇！总不会坠毁了吧？'], ['avdol', '……乔斯达先生，请不要立这种旗。'], ['kakyoin', '艇里全是金属仪器。……能伪装的东西太多了。']]);
    T.memberTalk({
      joseph: async s => s.say('joseph', pick('c7suJo', ['我来掌舵！……潜艇也算车吧？', '咖啡要不要？我自己煮的。'])),
      avdol: async s => s.say('avdol', pick('c7suAv', ['能回到大家身边，真好。', '金属的味道……太浓了。'])),
      kakyoin: async s => s.say('kakyoin', pick('c7suKa', ['记住每件东西挂在哪里。……总觉得会用得上。', '舷窗外面有一群鱼游过去。'])),
      polnareff: async s => s.say('polnareff', pick('c7suPo', ['阿布德尔！我们来比比谁先找到厕所！', '潜艇里的厕所……我想起了那家旅馆。'])),
      jotaro: async s => s.say('jotaro', pick('c7suJt', ['……', '……这里太挤了。'])),
    });
    follow();
    T.goal(S, { x: SB('helm')[0], y: footY('sub_ch7', SB('helm')[1] + 4), h: 50, label: '操舵台', delay: 50, every: 25, done: () => !!F().ch7Helm, text: '去操舵台找乔瑟夫。' });
    await M.explore(S, 'ch7Helm', '潜艇：E 先看熟每件金属物件，再去操舵台找乔瑟夫。');
    for (const a of deco) if (a) a.remove = true;
    W.stage.props = [];
  }
  // 乔瑟夫的咖啡杯突然变形，咬掉了他的义手（〔局部 insert〕义手掉在地上冒火花，不是真手）
  async function handCut(S) {
    calmStands();
    const jo = S.actor('joseph');
    if (jo) place(S, 'joseph', SB('helm')[0] + 10, footY('sub_ch7', SB('helm')[1] + 4), 1);
    await S.say('joseph', '来，咖啡——咦？这杯子……刚刚眨了一下眼？');
    S.sfx('metal_crunch'); S.shake(3, .3); S.flash(.1, .6, '#ffffff');
    const ins = T.show(S, { bg: 'black', parts: [{ cid: 'prop:joseph_hand', x: 160, y: 120, scale: 3 }], draw: (g, t) => {
      // T.show 的 draw 回调拿到的是 CanvasRenderingContext2D，不是像素工具的图层对象。
      if (Math.floor(t * 14) % 2 === 0) { g.fillStyle = '#ffe070'; g.fillRect(168, 112, 3, 2); g.fillStyle = '#fff6b0'; g.fillRect(172, 108, 2, 2); }
    } });
    await S.wait(1); ins.close();
    await lines(S, [['joseph', 'OH MY GOD！我的手——！……还好，是义手。'], ['avdol', '是替身！它伪装成了艇里的东西！'], ['jotaro', '……出来。我要一件一件找。']]);
    S.state('alarm', 1); S.sfx('sub_alarm', .6);
    S.mark('b15a_highpriestess');
  }
  // 第 15 战段 1：漏水倒计时 90 s；12 件金属里有一件是女教皇，每 5 s 换一件，会“眨眼”（闪一帧）；面朝它 J 打中 → 现形，打中 3 下缩回去换位置；
  //   打错 → 艇体破损 −10 s；识破 3 次（或倒计时到 0，带着 −20 HP）进段 2。阿布德尔每 20 s 用生命探测报方向。
  // 第 15 战段 1 的小地图条（7-10）：HUD 下方居中一条 200×6；12 个点按 obj_* 的 x 映射到条上，
  //   看过的白、没看过的灰（12 件都看过 ch7AllSeen 时全白）、打错过的红；承太郎的位置用黄色小三角。
  //   潜艇里来回找一件“会眨眼的金属”纯靠记忆太苦，这条让人一眼看出还有哪几件没看过。
  function drawMetalMap(g, c, ms) {
    const x0 = 220, y0 = 84, w = 200, h = 6;
    g.fillStyle = '#0c0a14'; g.fillRect(x0 - 1, y0 - 1, w + 2, h + 2);
    g.fillStyle = '#2a2030'; g.fillRect(x0, y0, w, h);
    const xs = ms.pts.map(p => p[0]), lo = Math.min.apply(null, xs), hi = Math.max.apply(null, xs);
    const mapX = x => Math.round(x0 + 4 + (w - 8) * (hi === lo ? .5 : (x - lo) / (hi - lo)));
    const all = !!F().ch7AllSeen, wrong = c.data.wrong || {};
    for (let i = 0; i < ms.pts.length; i++) {
      const seen = all || !!F()['metal_seen_' + i];
      g.fillStyle = wrong[i] ? '#e04050' : seen ? '#f0f0f0' : '#706878';
      g.fillRect(mapX(ms.pts[i][0]) - 1, y0 + 1, 2, h - 2);
    }
    const px2 = mapX(c.player.x);
    g.fillStyle = '#ffd83c';
    g.beginPath(); g.moveTo(px2, y0 - 6); g.lineTo(px2 - 3, y0 - 1); g.lineTo(px2 + 3, y0 - 1); g.closePath(); g.fill();
  }
  async function disguiseFight(S) {
    let penalty = false;
    const ms = metalSpots();
    // 同伴不做 AI 战友：他们会去打 12 个物件（可攻击的道具），把“打错扣 10 秒”和现形判定搅乱；留在原地当观众
    await M.objectFight(S, { id: 'b15a_highpriestess', lead: 'jotaro', swap: false, bench: 'stay', vs: 'highpriestess', par: 80,
      arena: [0, 640], coverage: false,
      tick(c, dt) {
        const d = c.data;
        assistScale(c);
        if (!d.body) M.every(d, 'shift', dt, 5, () => { d.target = (d.target + 5) % 12; S.sfx('metal_scrape'); });
        M.every(d, 'hint', dt, 20, () => S.hint('阿布德尔：生命探测——它在' + (ms.pts[d.target][0] > c.player.x ? '右边！' : '左边！'), 4));
        // 眨眼周期：放水 1 s 一次（默认 1.5 s）
        const per = c.assist ? 1 : 1.5;
        for (let i = 0; i < d.props.length; i++) {
          const blink = !d.body && i === d.target && c.t % per < .22;
          d.props[i].frozen = blink ? 1 : 0;
          // 新背景墙上画着“正常版”的物件：道具平时透明，只在眨眼那一帧露出来（旧背景就一直显示道具）
          if (ms.wall) d.props[i].alpha = blink ? 1 : 0;
        }
        if (!d.mapMark && c.t > 1.5) { d.mapMark = true; S.mark('c7_minimap'); }
        if (I.okHit()) {
          I.consumeOk();
          const pick2 = ms.pts.findIndex(([x]) => Math.abs(c.player.x - x) < 20);
          if (pick2 >= 0) S.hint(LABELS[pick2] + (pick2 === d.target && !d.body ? '……刚才眨了眼！站到它下面按 J！' : '：暂时看不出破绽。'), 3);
        }
        M.every(d, 'alarm', dt, 12, () => S.sfx('sub_alarm'));
        if (c.t + d.penalty > 45) G.S.state('leak', 1);
        if (d.found >= 3 || c.t + d.penalty >= 90) { penalty = d.found < 3; c.end(); }
      },
      testHint: c => ({ target: c.data.target, found: c.data.found, exposed: !!c.data.body, hits: c.data.hits, penalty: c.data.penalty, left: Math.max(0, 90 - c.t - c.data.penalty),
        targetX: ms.pts[c.data.target][0], wall: ms.wall }),
    }, c => {
      Object.assign(c.data, { target: 3, found: 0, penalty: 0, props: [], body: null, hits: 0, strike: null, wrong: {}, mapMark: false });
      lossText(c, '……被它……钻了空子……');
      for (const [i, id] of METAL.entries()) {
        const [x, y] = ms.pts[i];
        // 墙上的物件：人站在可走带后沿（y 152）打它，物件画在墙上（z = 离地高度）；upward = 往上打得到（|dx| ≤ 24）
        const a = c.spawn({ cid: 'prop:disguise_' + id, x, y: ms.wall ? 152 : 164, z: ms.wall ? Math.max(0, 152 - y - 5) : 0, team: 'object', hp: 9999 });
        c.data.props.push(a);
        a.breakable = { upward: ms.wall, slots: ['J1', 'J2', 'J3', 'rush', 'special'], filter: () => false, onHit() {
          const d = c.data, p = c.player, strike = p.atk || p.rush;
          if (d.body || !strike || d.strike === strike) return;
          // 一招只算离拳头最近的那一件（相邻物件间距比拳头范围小）
          const aim = ms.wall ? p.x : p.x + p.facing * 30;
          const near = d.props.filter(o => ms.wall || (o.x - p.x) * p.facing >= -8).sort((u, v) => Math.abs(u.x - aim) - Math.abs(v.x - aim))[0];
          if (near !== a) return;
          d.strike = strike;
          if (i !== d.target) { d.penalty += 10; d.wrong[i] = true; S.sfx('metal_crunch'); S.hint('打错了！艇体受损，少了十秒。', 3); return; }
          a.visible = false; d.hits = 0;
          d.body = c.spawn({ cid: 'highpriestess', kit: 'highpriestess', x: a.x, y: 164, hp: 9999 });
          S.fx('burst', { x: a.x, y: (ms.wall ? y : 150), n: 14, colours: ['#c8d0e0', '#8a96a8'] });
          S.word('现形！', d.body); S.hint('女教皇现形了！K / L 躲扑击，J 打中三下。', 4);
        } };
      }
      c.on('hit', h => {
        const d = c.data;
        if (h.t !== d.body || h.att !== c.player || h.dmg <= 0) return;
        if (++d.hits < 3) return;
        d.body.remove = true; d.body = null; d.found++; d.shift = 0; d.target = (d.target + 7) % 12;
        for (const a of d.props) a.visible = true;
        S.sfx('metal_scrape'); S.word('缩回去了！', c.player);
      });
      M.ui(S, g => {
        M.hud(g, ['识破 ' + c.data.found + '/3　漏水 ' + Math.ceil(Math.max(0, 90 - c.t - c.data.penalty)) + ' 秒',
          c.data.body ? '现形了！再打中 ' + (3 - c.data.hits) + ' 下' : '盯住会眨眼的金属，站到它下面按 J；E 只观察']);
        drawMetalMap(g, c, ms);
      });
    });
    return penalty;
  }
  async function sinking(S) {
    S.state('leak', 1); S.state('alarm', 1); S.shake(4, 1);
    S.sfx('water_gush', .6);
    await lines(S, [['avdol', '它钻进管道逃出去了！艇体被它咬穿了！'], ['joseph', '进水了！大家穿好潜水服——快！']]);
    // 坠毁记录牌和后面两句都在 UI 层，而黑幕画在 UI 层之上：先 fadeOut 再放牌 = 几秒纯黑、牌子和台词全看不见。
    //   所以这里不淡出，牌子直接盖在进水的艇体上（下一段 setStage 自己会淡入）。
    //   牌子只挂约 2.7 s 就自己收掉，而 STORY_SHOTS 只按台词触发（后面那两句已经在牌子收掉之后），
    //   所以这里补一个 S.mark 单独拍一张牌——不然“牌子到底有没有被黑幕盖住”永远没有截图证据。
    const rec = S.crash(4, 5);
    await S.wait(.6);        // 牌 0.2 s 滑入、hold 2 s：等它停稳再拍。总时长仍由 rec 决定，不会变长
    S.mark('c7_crash');
    await rec;
    await S.say('joseph', '……这个也算我的吗？！');
    await S.say('polnareff', '算。');
  }

  // ================================================================ 第 15 战段 2：海底巨嘴（seabed_ch7，seabed_mouth）
  //   舌头往喉咙卷（往左 40 px/s，放水 28）：卷到喉咙口会被咽下去一次（扣血、退回中间）；
  //   上颚每 2.5 s 压下来（预警 45f，伤 10；key bite）：咬下来那一刻精准格挡 = 白金之星顶住牙 → 看准时机 J 打碎上排一颗；
  //   下排牙 J3 / 连打 / U 打碎；12 颗全碎就被吐出来。氧气 120 s（放水 160 s）。
  // 巨嘴的布景（剧情 / 试炼共用）：lead 只给剧情路径；试炼的队长由试炼统一决定，这里不设。
  async function mouthSetup(S, lead) {
    await M.ensureBg('_ch7');
    await M.scene(S, 'seabed_ch7', st => { st.state = Object.assign({}, st.state, { bite: 0, spit: 0 }); }, MT('arrive')[0], lead);
  }
  // 段 2 的战斗配置（剧情 / 试炼共用）：氧气、牙数、咬合都在这一份里改。
  function mouthSpec(S) {
    const ax = MT('arrive')[0], throatX = MT('throat')[0];
    // 上排咬合和舌头推移同时生效，环境战没有可站到屏外的安全区；保留 20 点基础伤害，
    // 只在本段统一缩放敌方伤害，避免一次漏挡直接把氧气战变成反复读档。
    return { id: 'b15b_highpriestess', lead: 'jotaro', swap: false, coverage: false, par: 90, dmgScale: .75,
      // 同伴在 @arrive 右边一字排开（原来 +80 = 330 出了 320 宽的图），朝左看承太郎打牙
      bench: { mode: 'stay', at: { joseph: [ax + 12, 160], avdol: [ax + 26, 158], kakyoin: [ax + 40, 162], polnareff: [ax + 54, 160] } },
      tick(c, dt) {
        const d = c.data;
        assistScale(c, .75);
        d.oxygen = Math.max(0, d.oxygen - dt);
        // 舌头持续把人往喉咙卷：40 px/s（放水 28），卷到喉咙口就被咽下去一次（7-12）
        c.player.x = Math.max(8, c.player.x - (c.assist ? 28 : 40) * dt);
        if (c.player.x <= throatX + 10) {
          // 放水可叠加：手工减免统一走 G.combat.assistK，第 1 档与原系数一致
          // 放水时 M.damage 传的攻击者是 null，引擎的放水倍率不会作用，所以这里手工乘
          M.damage(c, Math.round(8 * G.combat.assistK(c, .6)));
          S.hint('被卷进喉咙！', 1.5);
          c.player.x = 120;
          S.fx('bubbles', { x0: throatX - 4, y0: 108, x1: throatX + 18, y1: 168, n: 14 });
          if (!d.throatMark) { d.throatMark = true; S.mark('c7_throat'); }
        }
        M.every(d, 'bite', dt, 2.5, () => {
          const warn = 45 / 60;
          // 放水时这类剧情危险区没有 owner，引擎的放水倍率不会作用，所以这里手工乘
          c.hazard({ shape: 'rect', x0: 0, x1: 320, y0: 145, y1: 176, warn, dur: .12, dmg: Math.round(10 * G.combat.assistK(c, .6)), once: true, guard: 'normal', parry: true, tag: 'upper_bite', sfx: 'teeth_crunch',
            onActive: () => { G.S.state('bite', 1); G.S.shake(3, .2); } });
          d.biteAt = c.t + warn; d.biteOff = d.biteAt + .4;
        });
        // 咬合时背景整个上颚往下压 12 px，牙是道具不会跟着动（看着像被压进牙龈）：
        //   bite 开着的 0.4 s 里活着的上排牙 z −= 12，回 0 时加回来（重试时牙是新生成的，天然复原）
        const biting = !!d.biteAt && c.t >= d.biteAt && c.t < d.biteOff;
        if (biting !== !!d.biting) {
          d.biting = biting;
          for (let i = 0; i < 6; i++) { const a = d.teeth[i]; if (a && !a.dead && a.hp > 0) a.z += biting ? -12 : 12; }
        }
        if (d.biteOff && c.t >= d.biteOff) { d.biteOff = 0; d.biteAt = 0; G.S.state('bite', 0); }
        d.broken = d.teeth.filter(a => a.dead || a.hp <= 0).length;
        if (d.broken === 12) c.end();
        else if (d.oxygen <= 0) c.fail('氧气耗尽了……再来一次。');
      }, testHint: c => ({ broken: c.data.broken, oxygen: c.data.oxygen, throatIn: Math.round(c.player.x - throatX) }),
    };
  }
  // penalty = 段 1 没识破，带着 −20 HP 进水：只有剧情路径会传 true。
  function mouthInit(S, c, penalty) {
    const up = MT('upper'), lo = MT('lower');
    Object.assign(c.data, { oxygen: c.assist ? 160 : 120, broken: 0, teeth: [], biteOff: 0, biteAt: 0, biting: false, throatMark: false });
    lossText(c, '……还……没完……');
    // 放水时剧情直接扣血绕过 hit()，引擎的放水倍率不会作用，所以这里手工乘；保底 1 点，别让重试惩罚直接扣成 0 血
    if (penalty) c.player.hp = Math.max(1, c.player.hp - Math.round(20 * G.combat.assistK(c, .6)));
    for (const a of G.party.members) if (a !== c.player) a.facing = -1;
    for (let i = 0; i < 12; i++) {
      const upper = i < 6, [x, gy] = upper ? up[i] : lo[i - 6];
      // 上排：牙根在上颚（gy），牙尖朝下 27 px；人站在可走带后沿（152）打它 → z = 152 − 牙尖 y。下排：牙根在下颚牙床上，立在可走带后沿
      const a = c.spawn({ cid: upper ? 'prop:upper_tooth' : 'prop:lower_tooth', id: 'tooth_' + i, x, y: upper ? 152 : Math.max(152, gy + 4),
        hp: 80, team: 'object', z: upper ? Math.max(30, 152 - (gy + 27)) : 0 });
      // 下排牙允许连段中的任意一拳登记命中；J3、连打和 U 仍是推荐解法，
      // 但 J1/J2 也能稳定推进，避免玩家在舌头推移下因连段断开而原地耗血。
      a.breakable = { anim: 'idle', frames: [0, 1], upward: upper, filter: m => !upper && ['J1', 'J2', 'J3', 'rush', 'special'].includes(m.slot) };
      c.data.teeth.push(a);
    }
    c.on('parry', h => {
      if (h.move && h.move.tag === 'upper_bite' && !c.data.cine) M.task(c, async () => {
        const t = c.data.teeth.slice(0, 6).filter(a => a.hp > 0).sort((a, b) => Math.abs(a.x - c.player.x) - Math.abs(b.x - c.player.x))[0];
        const ok = await S.timing({ label: '顶住上颚，J 击碎牙齿！', zone: [.38, .62], limit: 3 });
        // 失败的精准格挡仍扣血，但只留一小段惩罚；上排每 2.5 秒出招，连续失误不应瞬间清空整条生命。
        if (ok && t) M.toothHit(c, t); else M.drain(c, 4);
      });
    });
    M.ui(S, g => M.hud(g, ['牙齿 ' + c.data.broken + '/12　氧气 ' + Math.ceil(c.data.oxygen) + ' 秒',
      '上排：咬下来那一刻按 L 顶住，再按 J', '下排：J 三连第三下 / 连打 / U']));
    // 旧背景没画上颚：补一条牙床；新背景（有 upper 锚点）画好了
    const hasJaw = !!(G.D && G.D.bg && G.D.bg.seabed_mouth && G.D.bg.seabed_mouth.anchors && G.D.bg.seabed_mouth.anchors.upper);
    if (!hasJaw) M.pixel('mouth_ceiling', P => { px.rect(P, 0, 64, 320, 10, '#795353'); });
    M.pixel('dive_helmets', P => {
      for (const a of W.stage.actors) if (CREW5.includes(a.cid) && !a.remove && a.visible !== false) {
        // 波鲁纳雷夫的头顶是高发，按头顶挂面罩会扣在头发上，往下挪到脸上；面罩尺寸与下移量随人物人景比例同步缩放
        const sc = G.actorScale ? G.actorScale(a) : 1;
        px.blitFrame(P, 'prop:dive_helmet', 'idle', 0, a.x - G.cam.x, a.headY() + Math.round((14 + (a.cid === 'polnareff' ? 5 : 0)) * sc) - G.cam.y, { scale: sc });
      }
    });
  }
  async function mouth(S, penalty) {
    party(S, 'jotaro');
    await mouthSetup(S, 'jotaro');
    S.mark('b15b_highpriestess');
    await lines(S, [['kakyoin', '这里是……海底的岩洞？不对，地面在动！'], ['avdol', '是嘴！我们被吞进了一张巨大的嘴里！'], ['jotaro', '……坚硬如钻石？那就一颗一颗打碎。']]);
    await M.objectFight(S, mouthSpec(S), c => mouthInit(S, c, penalty));
    S.state('bite', 0); S.state('spit', 1);
    S.sfx('water_splash'); S.shake(4, .5);
    await S.say(null, '最后一颗牙碎了。巨嘴猛地张开，把五个人吐了出去——');
  }
  // 被吐到埃及海岸：米朵拉满嘴碎牙趴在沙滩上（只画背影）→ 纪念品金属的牙 → 地图（潜艇 42% 沉没，第 29 天）→ 埃及
  async function coast(S) {
    S.free(false);   // 同 island：进自由走动段之前先锁住操作，过场台词放完再由 M.explore 打开
    party(S, 'jotaro');
    await M.scene(S, 'coast_ch7', st => {
      st.state = Object.assign({}, st.state, { dusk: 0 });
      const [sx, sy] = EC('shore'), [nx, ny] = EC('sign');
      st.hotspots = [
        X.hot('ch7_metal_tooth', sx + 30, footY('coast_ch7', sy), { label: '沙滩上闪着金属光' }),
        Object.assign(M.hot('sign', nx, '路牌', [], '', async (S, h, p) => sayBy(S, p, { avdol: '……EGYPT。终于回来了。', joseph: 'EGYPT！我们到了！', _: '双语的路牌：EGYPT。' })), { y: footY('coast_ch7', ny + 10) }),
        M.exit('road', EC('road')[0], '去小镇的路', 'ch7Road'),
      ];
    }, EC('arrive')[0], 'jotaro');
    amb(S, 'sea_loop', 'wind_loop', .2);
    const [mx, my] = EC('midler');
    const mid = S.spawn('midler_back', mx, footY('coast_ch7', my), { id: 'midler', team: 'npc', name: '米朵拉' }); mid.facing = -1; mid.standReact = false; mid.talk = null;
    S.nameCard('midler');
    await S.say(null, '女教皇的替身使者米朵拉，满嘴碎牙趴在沙滩上，再起不能。');
    await lines(S, [['polnareff', '……从背影看，好像是个美人？'], ['jotaro', '……走了。']]);
    mid.remove = true;
    S.location('egypt_coast');
    await lines(S, [['avdol', '这里就是埃及。……DIO 就在这片土地的某个地方。'], ['joseph', '第二十九天。荷莉，再等等我们。']]);
    // 海岸的同伴搭话（7-13）：全员刚被吐出来，聊的都是这一路报废的交通工具和之后的打算
    T.memberTalk({
      joseph: async s => s.say('joseph', pick('c7coJo', ['埃及！……飞机、汽车、潜艇，全都报废了。', '接下来走路也行！'])),
      avdol: async s => s.say('avdol', pick('c7coAv', ['这里的空气，我很熟悉。', '先去找 SPW 的人。'])),
      kakyoin: async s => s.say('kakyoin', pick('c7coKa', ['海水把一切都冲干净了。', '……还剩二十二天。'])),
      polnareff: async s => s.say('polnareff', pick('c7coPo', ['头盔里全是水，我的发型……', '阿布德尔，晚上请我吃饭，这是罚你的！'])),
      jotaro: async s => s.say('jotaro', pick('c7coJt', ['……', '……走吧。'])),
    });
    follow();
    await M.explore(S, 'ch7Road', '埃及的海岸：E 调查；沿着土路往右走。');
  }

  // ================================================================ 本章入口
  G.STORY.ch7 = async S => {
    T.resetCounters();
    S.free(false);   // 篇章卡 / 航线 / 进岛过场期间不给操作（理由见 island 顶部）
    for (const key of ['ch7Lamp', 'ch7Wish', 'ch7AvdolBack', 'ch7Helm', 'ch7Fished', 'ch7Road', 'ch7AllSeen']) delete F()[key];
    for (let i = 0; i < 12; i++) delete F()['metal_seen_' + i];
    await M.ensureBg('_ch7');
    party(S, 'polnareff');
    await S.chapterCard('ch7');
    await S.setStage('map_ch7', { x: 100, y: 160, music: 'travel' });
    await S.route(['阿拉伯沙漠', '红海'], { vehicle: 'ship', day: 22, left: 28, history: ['东京', '香港', '新加坡', '加尔各答', '瓦拉纳西', '卡拉奇', '阿拉伯沙漠'] });
    // 自由走动段不能包在 S.run 里：M.explore 等的条件是 !S.busy，S.run 期间 busy 一直是 true，会卡死。
    //   直接调用时 S.busy 为 false，M.explore 自己开 free、等旗标、再关掉（同第6章的 village / camp）。
    await island(S);
    await S.run(async s => { await judgement(s); });
    await submarine(S);
    await S.run(async s => {
      await handCut(s);
      const penalty = await disguiseFight(s);
      await sinking(s);
      await mouth(s, penalty);
    });
    await coast(S);
    await S.run(async s => {
      await s.setStage('map_ch7', { x: 100, y: 160, music: 'travel' });
      // 潜艇图标开到 42% 沉没（规划照分镜 s11）；地图图标名是 map_sub
      await s.route(['红海', '阿斯旺'], { vehicle: 'sub', cut: .42, day: 29, left: 22, history: ['东京', '香港', '新加坡', '加尔各答', '瓦拉纳西', '卡拉奇', '阿拉伯沙漠', '红海'] });
    });
    await M.end(S, 'ch7_complete');
  };

  // ================================================================ 单战入口（开发调参 G.DEV / 标题「挑战」）
  G.DEV = G.DEV || {};
  G.DEV.ch7Judgement = async S => {
    await M.ensureBg('_ch7'); F().ch7AvdolBack = false; party(S, 'polnareff');
    await M.scene(S, 'island_ch7', setupIsland, IS('arrive')[0], 'polnareff');
    M.prop(S, 'genie_lamp', IS('lamp')[0], footY('island_ch7', IS('lamp')[1]), { id: 'beach_lamp' });
    await S.run(async s => judgement(s));
  };
  G.DEV.ch7Priestess = async S => {
    await M.ensureBg('_ch7'); F().ch7AvdolBack = true; party(S, 'jotaro');
    await M.scene(S, 'sub_ch7', setupSub, SB('arrive')[0] + 20, 'jotaro'); W.stage.props = [];
    await S.run(async s => { const pen = await disguiseFight(s); await mouth(s, pen); });
  };
  X.challenge({ id: 'b14b_judgement', chapter: 'ch7', title: 'VS 审判（波鲁纳雷夫 → 阿布德尔）', run: S => G.DEV.ch7Judgement(S) });
  X.challenge({ id: 'b15b_highpriestess', chapter: 'ch7', title: 'VS 女教皇（承太郎）', run: S => G.DEV.ch7Priestess(S) });

  // ================================================================ 星尘试炼关卡工厂
  //   两关都靠 M.objectFight 开打：它负责 waves / energy / data.ready / init 包装和 midGame 清理，
  //   而试炼的 setup + spec 分支会把 spec 直接交给 S.fight、漏掉这些包装，所以用 run 包一层、仍经它开打。
  G.TRIAL_SRC['b14b_judgement'] = {
    chapter: 'ch7', pack: '_ch7',
    run: async (S, o) => {
      await M.ensureBg('_ch7');
      // 试炼不经过许愿选择：固定第一个愿望（雪莉），阶段 2 的泥偶组合才和剧情里的 pair 逻辑一致。
      //   阿布德尔归队是阶段 2 的前置（剧情里由 avdolReturns 设）
      F().ch7AvdolBack = true; F().ch7Wish = 0;
      // burnt = 1 是阿布德尔那把火烧过之后的背景；setupIsland 每次进关都会把 state 复位，所以摆完景再设
      await M.scene(S, 'island_ch7', st => { setupIsland(st); st.state.burnt = 1; }, IS('arrive')[0]);
      // 阶段 1 的泥偶 / 审判不能带进阶段 2（新场景本来就没有，这里是重复进入时的保险）
      for (const a of G.world.stage.actors) if (a.team === 'enemy') a.remove = true;
      await M.objectFight(S, o.wrap(judgementSpec()), c => judgementInit(S, c));
    },
  };
  G.TRIAL_SRC['b15b_highpriestess'] = {
    chapter: 'ch7', pack: '_ch7',
    run: async (S, o) => {
      await mouthSetup(S);
      // 试炼没有段 1，penalty 恒为 false（不扣那 20 点血）
      await M.objectFight(S, o.wrap(mouthSpec(S)), c => mouthInit(S, c, false));
    },
  };
})();
