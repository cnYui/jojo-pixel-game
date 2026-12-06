// 第1章保留两种不同的解法：用隐藏触须保护乘客，用地火破解战车的正面架剑。
// ch01.js 按顺序拆成 2 份，这是第 1 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).ch01 || (window.JOJO_PARTS.ch01 = { links: [] });

  const G = window.G, T = G.TPL, F = () => G.flags;
  const crew = ['jotaro', 'joseph', 'avdol', 'kakyoin'];
  const seats = [64, 128, 192, 256, 352, 416, 480, 544];
  const passengerIds = seats.map((_, i) => 'passenger' + i);
  const counted = () => { F().planeTalk = (F().planeTalk || 0) + 1; };
  const lines = async (S, rows) => { for (const [who, text, expr] of rows) await S.say(who, text, expr ? { expr } : {}); };
  // 对话框放上面：人物 / 道具在画面下半（跪地、躺倒、桌面）时用，免得被底部对话框挡住
  const linesTop = async (S, rows) => { for (const [who, text, expr] of rows) await S.say(who, text, Object.assign({ pos: 'top' }, expr ? { expr } : {})); };
  const hot = (id, x, y, label, tags, use, look, o = {}) => Object.assign({ id, x, y, label, tags, r: 24, ry: 120, use, look }, o);
  const sayBy = (S, p, map) => S.say(p.cid, T.by(p, map));
  // 灰塔段 B 的触须网：平时那条半透明细线由 hazard 的 fxActive（fx_mid 的 tendrils_line，alpha .3）画；
  //   这里补两样：刚铺下的 0.4 s 亮一下（让玩家知道网铺在哪）、最后 1 s 闪烁（快消失了），缠住时几根丝收拢到灰塔身上
  const NET_GREEN = '#50e890', NET_LIGHT = '#c0ffd8';
  function thread(P, x0, y0, x1, y1, t, seed, a, colour) {
    const L = Math.max(1, Math.abs(x1 - x0)), n = Math.ceil(L / 1.5);
    for (let i = 0; i <= n; i++) {
      const s = i / n, sag = 3 * 4 * s * (1 - s), w = Math.sin(s * 9 + t * 3 + seed) * 0.8 * Math.sin(Math.PI * s);
      G.px.plot(P, Math.round(x0 + (x1 - x0) * s), Math.round(y0 + (y1 - y0) * s + sag + w), colour, a);
    }
  }
  function drawNets(P, ox, oy, t) {
    const W = G.world, fight = W.fight;
    if (!fight || fight.id !== 'b1b_towergray' || !G.px) return;
    for (const h of W.hazards) {
      if (h.tag !== 'net' || h.dead) continue;
      const age = h.t || 0, left = (h.warn || 0) + (h.dur || 0) - age;
      const fresh = Math.max(0, 1 - age / 0.4), blink = left < 1 && Math.floor(t * 8) % 2 === 0;
      if (fresh <= 0 && !blink) continue;
      const grow = Math.min(1, age / 0.12), x0 = h.x0 + ox, x1 = h.x1 + ox, xm = x0 + (x1 - x0) * grow, yc = (h.y0 + h.y1) / 2 + oy;
      const a = fresh > 0 ? 0.35 + 0.65 * fresh : 0.45, seed = (h.x0 | 0) % 17;
      for (let k = 0; k < 2; k++) thread(P, x0, yc - 4 + k * 8, xm, yc - 3 + k * 8, t, seed + k * 5, a, fresh > 0.5 ? NET_LIGHT : NET_GREEN);
    }
    const b = fight.boss;
    if (b && b.rootT > 0 && !b.remove) {
      const bx = b.x + ox, by = b.y - (b.z || 0) - 4 + oy;
      for (let k = 0; k < 6; k++) {
        const ang = k / 6 * Math.PI * 2 + t * 0.6, r = 16 + (k % 2) * 6;
        thread(P, bx + Math.cos(ang) * r, b.y + oy + Math.sin(ang) * 4, bx, by, t, k * 3, 0.9, k % 2 ? NET_LIGHT : NET_GREEN);
      }
    }
  }
  // 自由走动的去向提示：目标在画面里 → 头顶上下跳的金色箭头；在画面外 → 屏幕边上闪的箭头指过去
  //   target() 返回 { x, y } 或 null（不需要提示）；剧情忙、战斗、对话时不画
  function goalArrow(stageId, target) {
    const GOLD = '#ffd83c', INK = '#2a1a00';
    return { type: 'pixel', id: 'goal_arrow', x: 0, y: 0, draw(P, ox, oy, t) {
      const W = G.world, px = G.px;
      if (!px || !W.stage || W.stage.id !== stageId || !W.free || W.combat || G.S.busy || (G.ui && G.ui.blocking && G.ui.blocking())) return;
      const g = target(); if (!g) return;
      const p = W.player; if (p && Math.abs(p.x - g.x) < 28) return;   // 走到跟前就不挡画面
      const sx = Math.round(g.x + ox), bob = Math.round(Math.sin(t * 6) * 2);
      if (sx >= 10 && sx <= 310) {
        const y = Math.round((g.y - 58) + oy) + bob;
        px.poly(P, [[sx - 6, y - 1], [sx + 6, y - 1], [sx, y + 7]], INK);
        px.poly(P, [[sx - 4, y], [sx + 4, y], [sx, y + 5]], GOLD);
        return;
      }
      if (Math.floor(t * 3) % 3 === 2) return;   // 边上的箭头一闪一闪
      const right = sx > 310, x = right ? 306 + bob : 14 - bob, y = 112, d = right ? 1 : -1;
      for (let k = 0; k < 2; k++) {
        const cx = x - d * k * 7;
        px.poly(P, [[cx - d * 5, y - 7], [cx + d * 3, y], [cx - d * 5, y + 7]], INK);
        px.poly(P, [[cx - d * 4, y - 5], [cx + d * 2, y], [cx - d * 4, y + 5]], GOLD);
      }
    } };
  }
  // 法皇从行李架里取下的毛毯：自己画一条 16 px 的小毛毯（座位上的乘客只露头肩 16×18；原来借的 blanket 道具是 56×14 的床用被子，
  //   掉下来像一块淡绿色的玻璃板，比乘客还宽三倍）。下落时叠成小块左右晃，落地后披在妈妈肩上
  //   2026-10-10 客舱按人的比例重画：乘客坐在远侧座椅里（脚底 y 150、z 15，头肩下沿 y 135）。毛毯 y 141 = 落定时肩线在 y 132–136，
  //   depth 150.7 = 画在椅背（seats 道具 depth 150.5）前面：看起来是披在她肩上、搭在椅背顶上
  const BLK = ['#e6d6aa', '#b8a478', '#7c6a48', '#c85a4a'];
  // 坐姿和座椅（tools\bg_new\plane_cabin_side.py 的 SIT_Y / SIT_Z / SEATS_Y0）：头肩画在座椅后面，椅背 seats 图按 depth 盖住肩膀以下
  const SIT = { y: 150, z: 15 }, SEAT_DEPTH = 150.5;
  const seatsFront = { type: 'image', id: 'seats_front', image: 'bg/plane_cabin_side/seats', x: 0, y: 124, depth: SEAT_DEPTH };
  const blanketProp = { type: 'custom', id: 'blanket_small', x: 192, y: 141, depth: 150.7, z: 76, hidden: true,
    draw(g, x, y) {
      const z = Math.round(this.z || 0), top = y - z;
      if (z > 2) {   // 叠成一小块在空中晃
        const w = 10, x0 = x - 5 + Math.round(Math.sin(z * 0.35) * 2), y0 = top - 16;
        g.fillStyle = BLK[2]; g.fillRect(x0, y0, w, 5);
        g.fillStyle = BLK[0]; g.fillRect(x0 + 1, y0 + 1, w - 2, 3);
        g.fillStyle = BLK[3]; g.fillRect(x0 + 1, y0 + 2, w - 2, 1);
        return;
      }
      // 披在肩上：上窄下宽 5 行（[左缩进, 宽]），两端描深色边，下沿一行深一点，中间一道红条纹、两道褶子
      const rows = [[3, 10], [1, 14], [0, 16], [0, 16], [0, 16]];
      g.fillStyle = BLK[2]; g.fillRect(x - 5, top - 10, 10, 1);
      rows.forEach(([dx, w], i) => {
        const yy = top - 9 + i, x0 = x - 8 + dx;
        g.fillStyle = i === rows.length - 1 ? BLK[1] : BLK[0]; g.fillRect(x0, yy, w, 1);
        g.fillStyle = BLK[2]; g.fillRect(x0, yy, 1, 1); g.fillRect(x0 + w - 1, yy, 1, 1);
      });
      g.fillStyle = BLK[3]; g.fillRect(x - 7, top - 7, 14, 1);
      g.fillStyle = BLK[1]; g.fillRect(x - 3, top - 6, 1, 3); g.fillRect(x + 3, top - 6, 1, 3);
    } };
  function setupPlane() {
    const st = G.STAGES.plane_ch1;
    blanketProp.hidden = !F().blanket; blanketProp.z = F().blanket ? 0 : 76;
    st.props = [{ type: 'pixel', id: 'net_view', x: 0, y: 0, draw: drawNets },
      goalArrow('plane_ch1', () => ((F().planeTalk || 0) >= 3 ? null : { x: 572, y: 160 })), seatsFront, blanketProp];
    // 乘客都朝机头（右）坐着：座椅是朝右的（原来后四个翻成朝左，等于倒着坐）
    st.npcs = seats.map((x, i) => T.npc('npc_passenger_' + 'abcd'[i % 4], passengerIds[i], x, SIT.y,
      { anim: 'seated', facing: 1, z: SIT.z, shadow: false, talkRy: 48, vip: true, talk: async S => {
        counted();
        const n = T.count('seat' + i);
        const text = i === 1 ? (n === 1 ? '去中东出差，第一次坐这么久的飞机……' : '前面那位老爷爷，一直在自己笑。有点怪。')
          : i === 2 ? (F().blanket ? '毛毯……自己飘下来了？谢、谢谢……' : '孩子刚睡着，拜托小声一点哦。')
            : i === 4 ? (n === 1 ? 'Zzz……' : '……炸、炸鸡……Zzz') : '这次旅行，希望平安抵达。';
        await S.say('npc_passenger_' + 'abcd'[i % 4], text);
      } }));
    st.npcs.push(T.npc('grayfly', 'grayfly', 584, SIT.y, { anim: 'seated', facing: 1, z: SIT.z, shadow: false, talkRy: 48,
      talk: async S => { counted(); const n = T.count('grayfly'); await S.say('grayfly', ['嘿嘿……年轻人，旅途愉快啊。', '去开罗？真巧，真巧……嘿嘿嘿。', '这飞机啊，可得好好地飞……嘿嘿。'][(n - 1) % 3]); },
      onStand: async S => { counted(); await S.say('grayfly', '……嘿、嘿嘿。年轻人，手不要乱挥。'); } }));
    st.npcs.push(T.npc('npc_stewardess', 'stewardess', 420, 160, { talk: async S => {
      counted();
      if (T.count('stewardess') === 1) await lines(S, [['npc_stewardess', '本次航班飞往开罗，请系好安全带。……帽子在机舱里也不摘吗？'], ['jotaro', '不摘。']]);
      else await S.say('npc_stewardess', '需要毛毯的话请告诉我。');
    } }));
    const use = text => async (S, h, p) => { counted(); await S.say(p.cid, text); };
    st.hotspots = [
      // 调查点 y 放在过道（选中范围按脚底算），ly = 标签画在东西上面：紧急出口门的圆窗 (304,104)、行李架 (192,66)、两头的门
      hot('window', 304, 158, '舷窗', ['detail'], use('云海。'), async (S, h, p) => { counted(); await sayBy(S, p, { jotaro: '……窗户里面，好像有只虫子一闪而过。', _: '云海里看不出目的地。' }); }, { ly: 92 }),
      hot('bin', 192, 158, '行李架', ['reach'], use('最里面塞着一条毛毯，够不着。'), async (S, h, p) => {
        counted(); F().blanket = true;
        // 毛毯从行李架（y 50–84）飘下来，最后披在妈妈（座位 192）的肩上
        blanketProp.hidden = false; blanketProp.z = 76;
        S.sfx('whoosh', { vol: .4, rate: .7 });
        await S.animate(.8, k => { blanketProp.z = 76 * (1 - k) * (1 - k * .35); });
        blanketProp.z = 0;
        await S.say(p.cid, '法皇的手，比我自己的长一点。');
      }, { ly: 56 }),
      hot('toilet', 24, 158, '洗手间', ['life'], use('有人。'), async (S, h, p) => { counted(); await S.say(p.cid, '里面有一个人……在打瞌睡。'); }, { ly: 96 }),
      hot('cockpit_door', 618, 158, '驾驶舱门', ['life'], use('机组人员专用。'), async (S, h, p) => { counted(); await S.say(p.cid, '门后两个人，呼吸很平稳。'); }, { ly: 96 }),
    ];
    st.onLook = async (S, p) => {
      counted(); if (p.cid === 'avdol') F().sensed = true;
      await sayBy(S, p, { avdol: '……这架飞机上，有一个不属于人的气息。', joseph: '这里没有相机可砸……空姐的相机？不行不行。', jotaro: '……全是普通人。', kakyoin: '触须能伸到行李架上去。' });
    };
  }
  function planeTalks(S) {
    T.memberTalk({
      joseph: async S2 => { counted(); await S2.say('joseph', ['东京到开罗，最快的路线。五十天，绰绰有余！', '坐飞机？我可没什么不好的回忆。……好吧，两次。', 'Holly 那边有 SPW 的人守着。我们只管往前。'][(T.count('joPlane') - 1) % 3]); },
      avdol: async S2 => { counted(); await S2.say('avdol', T.count('avPlane') % 2 ? '乔斯达先生说“没问题”的时候，我反而有点担心。' : '刺客不会只派一个。大家都要小心。'); },
      kakyoin: async S2 => { counted(); if (T.count('kakPlane') % 2) await lines(S2, [['kakyoin', '替身是用塔罗牌起名字的吧？我的是『教皇』，你的呢？'], ['jotaro', '『星星』。……白金之星。']]); else await S2.say('kakyoin', '我从小就有替身，却从来没遇过能看见它的人。……感觉有点奇怪。'); },
      jotaro: async S2 => { counted(); await S2.say('jotaro', '……飞机上不能抽烟。'); },
    });
    S.hint('Q 换队长；E 搭话；U 替身调查。继续往驾驶舱走。', 7);
  }
  async function tower(S) {
    S.hint(null);
    S.music('tension');
    // 玩家可能在过道任何位置触发（搭话 3 次或走到 x ≥ 560）：灰塔登场、段 A 的场地都跟着队长的位置走，不在镜头外演
    const px0 = G.clamp(S.player.x, 140, 500), ax0 = G.clamp(px0 - 120, 16, 384);
    const bug = S.spawn('towergray', px0 + 150, 160, { id: 'gray_intro', z: 24, shadow: false, anim: 'fly', pivot: 'center' });
    // 跟随的三个人原来叠在队长身后一团（替身也亮着），对话时看不清谁在说话：散开站到队长身后一字排开（灰塔从右边来）
    crew.filter(cid => cid !== S.player.cid).forEach((cid, i) => {
      const a = S.actor(cid); if (!a) return;
      a.follow = null; if (a.stand && a.stand.visible) a.stand.recall();
      S.walk(a, G.clamp(px0 - 30 - i * 24, 20, 600), 157 + (i % 2) * 7, { speed: 110 }).then(() => { a.facing = 1; }, G.cancelIgnore);
    });
    const buzz = G.audio.loop('insect_buzz_loop', { vol: .35 });
    // 空姐听见怪声躲进前面的乘务间：两场战斗都不让她站在过道中间挡画面
    const sw = S.actor('stewardess');
    if (sw) { sw.talk = null; S.walk(sw, 636, 160, { speed: 110 }).then(() => { sw.visible = false; }, G.cancelIgnore); }
    try {
      await S.animate(.8, k => { bug.x = px0 + 150 - k * 110; bug.z = 24 + Math.sin(k * 28) * 8; });
      await lines(S, [[null, '然而，DIO的刺客早已潜伏在飞机上……'], ['jotaro', '……虫子？在飞机上？'], ['kakyoin', '承太郎，那不是普通的虫子。']]);
      bug.remove = true;
      S.hint('打它！（J）跟着灰塔挥空六次，或观察八秒。', 8);
      await S.fight({ id: 'b1a_towergray_jotaro', lead: 'jotaro', swap: false, arena: [ax0, ax0 + 240],
        playerMinHp: 40, losable: false, coverage: false, music: 'tension', finish: 'none', dmgScale: .8,
        steps: { n: 6, label: '跟着它挥空' },
        waves: [[{ kit: 'e_towergray_a', actor: 'towergray', id: 'towergray', x: ax0 + 170, y: 160, hp: 300, bodyW: 3, speed: 240, fly: { z: 24, bob: 6 }, pivot: 'center', koStyle: 'none' }]],
        onWave: async (s, wi, es, attempt, ctx) => { ctx.on('whiff', () => { ctx.data.whiffs = (ctx.data.whiffs || 0) + 1; ctx.step(ctx.data.whiffs); }); },
        endWhen: ctx => (ctx.data.whiffs || 0) >= 6 || ctx.t >= 8,
        testHint: ctx => ({ whiffs: ctx.data.whiffs || 0 }),
      });
      const ins = T.insert(S, { bg: 'menace', parts: [
        { cid: 'towergray', anim: 'needle', frame: 0, x: 220, y: 70, scale: 5 },
        { cid: 'starplat', anim: 'reach', frame: 0, x: 90, y: 172, scale: 3 },
      ] });
      S.sfx('stab'); S.fx('hit_spark', { x: 146, y: 94, size: 6 }, { space: 'canvas' });
      await S.wait(.4); ins.close();
      await T.closeup4(S, { cid: 'jotaro', expr: 'angry', dur: .7 });
      S.sfxText('ガキッ', { x: 320, y: 120 });
      S.standCard('towergray');
      await lines(S, [['avdol', '那是……『灰塔』！'], ['avdol', '专门把杀人伪装成事故的替身。去年那起空难，就是它干的。'], ['jotaro', '……连白金之星都抓不住。'], ['kakyoin', '承太郎，这里交给我。']]);
      // 花京院站到过道中间（规划 1-5 第 4 句）：段 B 第一次扑击的红线就在他身边
      const kak = S.actor('kakyoin');
      if (kak) { kak.follow = null; await S.walk(kak, 300, 162, { speed: Math.max(90, Math.abs(kak.x - 300) / 1.4) }); kak.facing = 1; }
      await lines(S, [['kakyoin', '它想让整架飞机的人陪葬。……我不会让它得逞。'], ['jotaro', '……随你。']]);
      await S.summon('kakyoin', { card: true });
      // 段 A 的灰塔是“打不中”招式组建的；段 B 换成新的灰塔角色，免得沿用段 A 的闪避钩子和 0 倍伤害
      const oldBug = S.actor('towergray'); if (oldBug) oldBug.remove = true;
      if (buzz && buzz.stop) buzz.stop(.15);   // 段 B 的嗡嗡声由灰塔自己放（升调提示红线）
      const tips = ['看到红线就走过去，面朝灰塔连按三下 J：第三下把触须网铺在面前。', '缠住时它掉在过道上：赶快对准它连按 J；能量满了趁缠住按 U。', '它刺你之前嘴里会闪光（！）：按 K 闪开，或者按 L 格挡。'];
      await S.fight({ id: 'b1b_towergray', lead: 'kakyoin', swap: false, arena: [16, 624], music: 'battle', dmgScale: .8,
        energy: { start: 0 }, vs: 'towergray', finish: 'none', losable: true,
        bench: { mode: 'stay', at: { jotaro: [596, 160], joseph: [606, 158], avdol: [616, 162] } },
        vips: passengerIds, vipHp: 20,
        kitOverride: { kakyoin: { combo: ['KAK_J1', 'KAK_J2', 'KAK_NET_HIDDEN'] } },
        waves: [[{ kit: 'e_towergray', cid: 'towergray', id: 'towergray', name: '灰塔', x: 340, y: 160, hp: 300, poiseMax: 0, speed: 240, bodyW: 3, fly: { z: 24, bob: 6 }, pivot: 'center', koStyle: 'none', boss: true }]],
        failWhen: ctx => {
          const all = passengerIds.every(id => { const a = S.actor(id); return !a || a.hp <= 0; });
          if (all) ctx.failText = '乘客都倒下了……';
          return all;
        },
        onRetry: async (s, attempt) => { passengerIds.forEach(id => { const a = S.actor(id); if (a) { a.hp = a.maxHp; a.state = 'idle'; a.play('seated'); } }); },
        onWave: async (s, wi, es, attempt, ctx) => {
          // 乘客只会被灰塔的“扑击”刺倒；针刺花京院、俯冲路过时不误伤座位上的人
          passengerIds.forEach(id => { const a = S.actor(id); if (a) { a.evadeWord = null; a.onHitBy = (t, att, m) => (m && m.diveAlongPath && att && att.mem && att.mem.diveTarget === t ? null : 'evade'); } });
          ctx.on('koBlocked', ({ e }) => { if (e === ctx.boss) ctx.data.defeated = true; });
          ctx.on('netCatch', ({ n }) => { if (n <= 2) S.hint(n === 1 ? '缠住了！它现在躲不开——对准它连按 J！' : '每缠住一次都会攒能量。能量满了，趁缠住按 U：绿宝石水花！', 5); });
          S.hint(attempt ? tips[(attempt - 1) % tips.length] : '它太快，平时打不中。它扑向乘客前会拉出红线：站到红线上连按三下 J，把触须网铺在面前，缠住它再打！', attempt ? 7 : 9);
        },
        tick: ctx => {
          const b = ctx.boss, p = ctx.player;
          if (b && b.tele && b.tele.move === 'TG_DIVE_FIRST' && !ctx.data.firstLine) { ctx.data.firstLine = true; S.hint('红线！走到红线上，面朝灰塔连按三下 J！', 3); }
          if (p && p.energy >= 100 && !ctx.data.fullTold) { ctx.data.fullTold = true; S.hint('能量满了！等灰塔被缠住再按 U，绿宝石水花才打得中。', 6); }
        },
        endWhen: ctx => !!ctx.data.defeated,
        testHint: ctx => ({ rooted: !!(ctx.boss && ctx.boss.rootT > 0), passengers: passengerIds.filter(id => S.actor(id) && S.actor(id).hp > 0).length, catches: (ctx.boss && ctx.boss.mem.catches) || 0 }),
      });
    } finally { if (buzz && buzz.stop) buzz.stop(.15); }
    G.hitStopAll(.3); S.impact(['invert', 'green']); S.shake(4, .3);
    // 花京院没有 pose 动作（原来回退成 idle）：用施法动作 cast，法皇在身后同样 cast
    await T.fullbody3(S, { cid: 'kakyoin', anim: 'cast', behind: { cid: 'hiero', anim: 'cast' }, bg: 'radial', colours: ['#126e3c', '#041c14'], dur: .7 });
    const b = S.actor('towergray');
    if (b) { S.fx('shatter', { x: b.x, y: b.y - b.z, pieces: 18, dur: .7, colours: ['#b0e070', '#fff8d0'] }); b.remove = true; }
    S.sfx('glass_break'); S.sfx('punch', { seed: 0 });
    // 格雷·弗莱从座位 584 站起来（规划 1-7：站起，摇晃，倒下）：从座椅后面挪到过道上，晃两下，倒在过道里
    const gray = S.actor('grayfly');
    if (gray) {
      gray.z = 0; gray.y = 159; gray.x = 590; gray.shadow = true; gray.facing = -1;
      S.pose(gray, 'hurt');
      S.shake(1, .2, { dir: 'x' });
    }
    await S.say('grayfly', 'DIO……大人……', { expr: 'scared' });
    if (gray) {
      S.pose(gray, 'idle');
      await S.animate(.5, k => { gray.x = 590 - Math.sin(k * Math.PI * 3) * 2; });
      S.pose(gray, 'down'); S.sfx('thud', .7);
    }
    await S.title('saiki');
    await S.say('avdol', '替身被打碎，本体也撑不住了。');
    passengerIds.forEach(id => { const a = S.actor(id); if (a) { a.state = 'idle'; a.play('seated'); a.hp = a.maxHp; } });
    await S.say('npc_passenger_a', '……我、我怎么睡着了？刚才好像做了个噩梦……');
    S.sfx('rumble'); S.sfx('thud'); S.shake(3, .6);
    // 氧气面罩从镜头里那几排座椅头顶的服务面板（y 84–89）掉出来（原来写死 x 100 / 280 / 450，队伍在机舱后半段时全在画面外）：
    //   面罩图的锚点在上沿；纵深 149 = 坐着的乘客后面；z 从 72 落到 61 → 挂在 y 88–97，正好吊在乘客头顶上方
    const cx0 = G.cam ? G.cam.x : 0;
    const rows = ((G.D && G.D.bg && G.D.bg.plane_cabin_side && G.D.bg.plane_cabin_side.anchors.rows) || [64, 96, 128, 160, 192, 224, 256, 352, 384, 416, 448, 480, 512, 544, 584])
      .filter(r => r + 8 > cx0 + 10 && r + 8 < cx0 + 310);
    rows.forEach((r, i) => { const mx = r + 8, m = T.prop(S, i % 3 === 2 ? 'scene:s06_mask_s' : 'scene:s06_mask', mx, 149, { z: 72 }); if (m) S.arc(m, mx, 149, -2, .3, { z1: 61 }).catch(G.cancelIgnore); });
    await S.say('joseph', '不对……飞机在往下掉！', { expr: 'shock' });
  }
  async function crash(S) {
    // 驾驶舱（2026-10-10 按人的比例重画，tools\bg_new\cockpit.py）：远侧副驾驶歪倒在座位上（画在背景里），
    //   近侧机长座空着——机长倒在座椅后面的地板上（s06_pilot_ko，头朝门口），帽子掉在旁边；警报灯一直闪（state.alarm）
    await S.setStage('cockpit_ch1', { x: 176, y: 172, music: 'tension', ambient: null });
    S.state('alarm', true); S.state('yoke', 0);
    T.prop(S, 'scene:s06_pilot_ko', 132, 174); T.prop(S, 'scene:s06_cap', 166, 175);
    // 底部对话框和 QTE 框会挡住地上的机长和抓着操纵杆的乔瑟夫——对白放上面、QTE 框放上面
    const crewAt = { jotaro: [52, 172], kakyoin: [72, 168], avdol: [92, 175] };
    for (const [cid, [x, y]] of Object.entries(crewAt)) { const a = S.actor(cid); if (a) { a.follow = null; a.x = x; a.y = y; a.facing = 1; } }
    const jo0 = S.actor('joseph'); if (jo0) { jo0.follow = null; jo0.x = 176; jo0.y = 172; jo0.facing = 1; }
    const top = async rows => { for (const [who, text, expr] of rows) await S.say(who, text, Object.assign({ pos: 'top' }, expr ? { expr } : {})); };
    await top([['joseph', '驾驶员……被灰塔下了手！', 'shock'], ['joseph', 'OH MY GOD!', 'shock']]);
    S.setLeader('joseph', { force: true });
    // 换队长会重建跟随：三个人原来跟着冲向操纵杆的乔瑟夫走，站到倒地的驾驶员身上。留在门口原位
    for (const [cid, [x, y]] of Object.entries(crewAt)) { const a = S.actor(cid); if (a) { a.follow = null; a.x = x; a.y = y; a.facing = 1; } }
    // 乔瑟夫冲到操纵杆前抓住（规划 1-8 CK_LUNGE / CK_GRAB）：站在空着的机长座前面、面朝挡风玻璃，双手攥住近侧的羊角盘，QTE 时一直抓着
    const jo = S.actor('joseph');
    if (jo) { jo.follow = null; await S.walk(jo, 228, 172, { speed: 130, anim: 'run' }); jo.facing = 1; S.pose(jo, 'guard'); }
    for (let n = 0; ; n++) {
      S.state('yoke', 0);
      if (!await S.clash({ id: 'ck_pull', label: '拉起来——！！（连按 J）', time: 4, y: 16 })) { await top([['joseph', 'OH NO！再来！']]); continue; }
      S.state('yoke', 1);       // 拉起来了：操纵杆拉到底
      if (await S.timing({ label: '机头对准海面！', speed: 1.1, zone: n ? [.396, .604] : [.42, .58], tries: 2, y: 16 })) break;
      await top([['joseph', 'OH NO！再来！']]);
    }
    if (jo) S.unpose(jo);
    await S.setStage('sky_ch1', { x: 120, y: 166, music: null, ambient: null });
    G.audio.stopMusic(.2);
    const plane = T.prop(S, 'plane_crash', 160, 160, { z: 90 });
    S.sfx('wind'); S.sfxText('呜哇啊啊啊——！！', { x: 320, y: 180 });
    if (plane) await S.animate(.9, k => { plane.x = 150 + k * 60; plane.z = 90 - k * 80; }); else await S.wait(.9);
    await S.setStage('sea_ch1', { x: 160, y: 156, music: null });
    S.impact(['invert', 'blue']); S.sfx('crash'); S.sfx('splash'); S.shake(5, .5);
    // water_splash 的 size 是倍数（1 = 34 px 水柱），原来写 30 = 一千多像素的水柱 + 九百像素的涟漪圈，天空整块被刷成平蓝（2026-10-11 发现）
    [100, 160, 220].forEach(x => S.fx('water_splash', { x, y: 140, size: 1.6 }));
    S.sfxText('扑通——！！', { x: 320, y: 180 });
    for (const [i, cid] of crew.entries()) { const a = S.actor(cid); a.x = 90 + i * 46; a.y = 156; a.follow = null; S.pose(a, 'float'); }
    // 海面只占画面下方，底部对话框会把漂在水上的四个人整个挡住：这一段对话框也放到上面
    await top([['joseph', '这是我人生第三次坠机了！']]);
    if (G.uifx.crashRecord) await G.uifx.crashRecord(2, 3);
    S.sfx('sting_comedy');
    await top([['jotaro', '……我再也不跟你坐同一架飞机了。'], ['kakyoin', '……第三次？'], ['avdol', '……我开始明白，您说的“没问题”是什么意思了。'], ['joseph', '有渔船！喂——！这边——！', 'shock']]);
    crew.forEach(cid => S.unpose(cid)); S.music('daily');
    await S.route(['东京', '香港'], { vehicle: 'plane', day: 1, left: 50 });
  }

  Object.assign(P, {
    G, T, F, crew, lines, linesTop, hot, sayBy, goalArrow, setupPlane, planeTalks, tower, crash,
  });
})();
