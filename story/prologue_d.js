// prologue.js 按顺序拆成 5 份，这是第 4 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).prologue || (window.JOJO_PARTS.prologue = { links: [] });
  const {
    G, T, F,
  } = P;

  async function talkNurse(S, me) {
    if (F().sat) { await T().say(S, me, '……'); return; }
    await T().say(S, me, '哎呀，空条同学也会受伤？坐到床边来，我给你消毒。');
    const p = S.player;
    await S.walk(p, 130, 156, { speed: 60 });
    S.face(p, 1);
    S.pose(p, 'sit');
    F().sat = true;
    S.hint('看看花京院给的那张纸巾（按 E）', 30);
  }
  async function infirmaryQte(S) {
    const p = S.player, nurse = S.actor('nurse'), girl = S.actor('girlC');
    S.hint(null);
    // 〔特写〕纸巾上用墨水写着字
    const pn = S.panel('tissue_note', { pop: 0.2 });
    S.mark('pro_tissue_note');
    await S.wait(0.4, 'ui');
    S.cue('sting_shock');
    await S.wait(2.2, 'ui');
    pn.close(0.2);
    await S.wait(0.25, 'ui');
    S.unpose(p);
    // 校医的眼睛变绿，拿起钢笔转向女生 C
    if (nurse) {
      S.pose(nurse, 'possessed');
      S.emote(nurse, '！', 0.6, '#70ffb0');
      const pen = T().prop(S, 'pen', nurse.x - 6, nurse.y + 0.5, { id: 'pen', z: 24 });
      await S.walk(nurse, 112, 152, { speed: 60, anim: 'possessed' });
      S.face(nurse, -1);
      if (pen) { pen.x = nurse.x - 8; pen.y = nurse.y + 0.5; }
      S.pose(nurse, 'stab');
      // QTE 1：0.5 s 内按 L → 白金之星截住钢笔（没按到也会截住，只是承太郎吃 10 伤）
      //   QTE 框放到画面上方（y 44，上面留出“成功！”的位置）：默认在正中，会把钢笔、校医和承太郎整个挡住
      const q1 = await S.press({ key: 'guard', window: 0.5, label: 'L！', failOk: true, y: 44 });
      S.face(p, -1);
      S.summon(p, { dur: 0.12, rise: 4 });
      S.standAct(p, 'block', { dx: 26, hold: true });
      S.fx('hit_spark', { x: 100, y: 128, size: 8, accent: '#b090ff' });
      S.sfxText('ガシッ', { wx: 100, wy: 140, wz: 20 });
      S.sfx('parry', 0.8);
      if (q1 === 'miss') { p.hp = Math.max(1, (p.hp || 130) - 10); p.flash = 1; S.shake(2, 0.2); S.sfx('punch', { vol: 0.6 }); }
      if (girl) { S.emote(girl, '！', 0.5); await S.wait(0.3); S.pose(girl, 'down'); S.sfx('thud', 0.5); }
      await S.wait(0.4);
      if (S.player.stand) S.player.stand.idle();
      // QTE 2：校医转身扎向承太郎（精准格挡教过了；按不准也照样过）
      S.face(nurse, 1);
      await S.walk(nurse, 116, 156, { speed: 80, anim: 'possessed' });
      S.pose(nurse, 'stab');
      const q2 = await S.press({ key: 'guard', window: 0.4, perfect: 0.1, label: 'L——挡住她！', failOk: true, y: 44 });
      S.standAct(p, 'block', { dx: 14, hold: true });
      S.sfxText('ガシッ', nurse);
      S.sfx(q2 === 'perfect' ? 'parry' : 'guard', 0.9);
      if (q2 === 'perfect') S.fx('glint', { x: 120, y: 126, size: 8 });
      if (q2 === 'miss') { p.hp = Math.max(1, (p.hp || 130) - 10); p.flash = 1; S.shake(2, 0.2); }
      if (q2 === 'perfect') await S.say('jotaro', '……慢了。');
      // 从她嘴里扯出一团绿色的触须（原著：从嘴里把法皇扯出来）
      const tn = S.fx('tendrils', { pts: [[nurse.x, nurse.y - 36], [nurse.x + 8, nurse.y - 40], [p.x - 10, p.y - 30]], colour: '#50e890', grow: 0.4 }, { life: 0.6 });
      S.sfx('hiero_tentacle', 0.9);
      await S.wait(0.5);
      S.killFx(tn);
      if (pen) pen.remove = true;
      S.pose(nurse, 'faint');
      S.sfx('thud', 0.6);
      await S.recall(p);
    }
    await S.say('jotaro', '……出来。躲在后面操纵别人的家伙。', { expr: 'angry' });
    // 花京院推开保健室的门走进来（门在右边 x 283–315）
    S.state('door', 1); S.sfx('door', 0.7);
    await S.wait(0.25);
    const kak = S.spawn('kakyoin', 299, 152, { id: 'kakyoin_i', facing: -1 });
    await S.walk(kak, 282, 156, { speed: 40, anim: 'possessed' });   // 别贴着右边缘：最后的推镜要把他的额头放在画面里
    S.pose(kak, 'possessed');
    const mg = S.menacing({ actor: kak, n: 3 });
    S.sfx('menacing', 0.7);
    await S.say('kakyoin', '空条承太郎……DIO大人要你的命。', { expr: 'evil', actor: kak });
    await S.say('kakyoin', '我的『绿色法皇』能钻进任何人的身体。那位老师，只是借来用一下。', { expr: 'evil', actor: kak });
    await S.say('jotaro', '把女人和无关的人扯进来……我饶不了你。', { expr: 'angry' });
    // 〔推镜冲上去〕推到花京院额头：肉芽在扭（承太郎没看见，玩家看见）
    const sayLast = S.say('kakyoin', '那就到外面来吧。在这里打，倒下的可不止你一个。', { expr: 'evil', actor: kak, pos: 'top' });
    await S.punchIn(kak, { k: 3, dur: 0.14, dy: -40 });
    const bud = T().prop(S, 'fleshbud', kak.x + 1, kak.y + 0.6, { id: 'bud_i', z: 40, scale: 0.5 });
    S.mark('pro_fleshbud_peek');
    G.defer(0.5, () => { if (bud) bud.remove = true; });
    await sayLast;
    mg.stop();
    await S.zoom(1, null, null, 0.2);
    await S.walk(kak, 340, 156, { speed: 50 });
    kak.remove = true;
  }

  // ================================================================ 序-10 序2 被操纵的花京院（规划 §5.1.3）
  async function kakyoinPhase2(S, e, ctx) {
    const mg = S.menacing({ actor: e, n: 2, dur: 0.5 });
    await S.say('kakyoin', '别以为抓得住我。', { expr: 'evil', actor: e });
    mg.stop();
  }
  // 阶段 3：花京院站定，W6 切入「绿宝石水花——！」→ 26 颗全力水花；宝石飞到时按着 L（格挡 / 精准格挡）就演完（成功后 ctx.end()）
  function holdBrain(e, dt, ctx) {
    const p = G.world.player;
    if (p) e.facing = p.x > e.x ? 1 : -1;
    if (e.state !== 'hurt' && e.state !== 'broken') { e.state = 'idle'; if (e.anim !== (e.idleAnim || 'idle')) e.play(e.idleAnim || 'idle'); }
    return true;
  }
  // 试炼里只保留机制（预警 → 26 颗水花 → 再放），台词去掉；data.final 仍然要设，e_kakyoin 的 brain 靠它判断“阶段 3 交给剧情”
  function kakyoinPhase3NoTalk(S, e, ctx) {
    ctx.data.final = 1;
    S.hint('全力的绿宝石水花——宝石飞来时按住 L，用替身正面挡下来！', 8);
    finalSplashDirector(S, e, ctx);
  }
  async function kakyoinPhase3(S, e, ctx) {
    ctx.data.final = 1;
    const mg = S.menacing({ actor: e, n: 3 });
    await S.say('kakyoin', '这一击……你躲不开！', { expr: 'evil', actor: e });
    mg.stop();
    S.hint('全力的绿宝石水花——宝石飞来时按住 L，用替身正面挡下来！', 8);
    finalSplashDirector(S, e, ctx);
  }
  function finalSplashDirector(S, e, ctx) {
    const d = ctx.data;
    d.cyc = 0; d.phase3 = 'warn'; d.cycT = ctx.t; d.blocked = false; d.hurt = false; d.dodged = false;
    ctx.on('guard', () => { if (d.phase3 === 'fly') d.blocked = true; });
    ctx.on('parry', () => { if (d.phase3 === 'fly') d.blocked = true; });
    ctx.on('hurt', () => { if (d.phase3 === 'fly') d.hurt = true; });
    ctx.on('evade', () => { if (d.phase3 === 'fly') d.dodged = true; });
    ctx.on('graze', () => { if (d.phase3 === 'fly') d.dodged = true; });
    // 玩家贴脸或绕到他身后时，水花往反方向飞、永远挡不到（自动测试在这里转了 15 分钟）：
    //   预警开始先往空的那一边退开、转向玩家；发射那一刻再转一次
    const ARENA = [40, 440];
    const face = () => { const p = G.world.player; if (p) e.facing = p.x >= e.x ? 1 : -1; };
    const startWarn = () => {
      d.phase3 = 'warn'; d.cycT = ctx.t; d.blocked = false; d.hurt = false; d.dodged = false;
      const p = G.world.player;
      if (p && Math.abs(p.x - e.x) < 70) {
        const tx = (ARENA[1] - p.x) > (p.x - ARENA[0]) ? Math.min(ARENA[1] - 12, p.x + 90) : Math.max(ARENA[0] + 12, p.x - 90);
        Promise.resolve(G.combat.tweenTo(e, tx, p.y, 0.3)).catch(() => {});
        S.sfx('dodge', 0.5);
      }
      face();
      G.TPL.bossCutin({ portrait: 'kakyoin', expr: 'evil', title: 'w6_hg_splash', colours: ['#1c6a40', '#0a3a20'] });
      S.sfx('sting_shock', 0.8);
      S.fx('glow', { x: e.x + e.facing * 20, y: e.y - 30, r: 10, colour: '#70ffb0' }, { life: 1.0, follow: e, dx: 20, dy: -30 });
      S.sfxText('绿宝石水花！', e, { dur: 0.9 });
      if (d.cyc === 0) S.mark('pro_hg_final');
    };
    const fire = () => {
      d.phase3 = 'fly'; d.cycT = ctx.t;
      face();
      S.sfx('emerald', 0.9);
      for (let i = 0; i < 26; i++) {
        const a = (-24 + 48 * (i / 25)) * Math.PI / 180;
        G.defer((i % 6) * 0.05, () => {
          if (!G.world.fight) return;
          ctx.shoot(e, { kind: 'gem', speed: 320, vx: 320 * Math.cos(a) * e.facing, vy: 120 * Math.sin(a), dmg: 4, push: 2, hitR: [3, 3, 18], life: 1.4,
            reflect: false, guard: 'normal', x: e.x + e.facing * 20, y: e.y + Math.sin(a) * 4, z: 20 }, {});
        });
      }
    };
    startWarn();
    T().tick(() => {
      if (G.world.fight !== ctx || d.win) return true;
      const el = ctx.t - d.cycT;
      if (d.phase3 === 'warn' && el >= 1.0) fire();
      else if (d.phase3 === 'fly') {
        if (d.blocked) { d.win = true; return true; }
        // 宝石飞过去了没打中，但玩家一直面朝他按着 L：也算正面挡下（教学步骤，别让人卡住）
        const pl = G.world.player;
        if (el >= 1.3 && !d.hurt && pl && pl.state === 'guard' && (e.x - pl.x) * (pl.facing || 1) > 0) { d.win = true; return true; }
        if (el >= 1.3) {
          d.phase3 = 'rest'; d.cycT = ctx.t; d.cyc++;
          if (!d.hurt) S.hint('这一次，用替身正面挡住它（按住 L）', 4);
        }
      } else if (d.phase3 === 'rest' && el >= 2.0) startWarn();
      return false;
    });
  }
  // 花京院的台词只在这里接试炼的开关：试炼里不播，但两个阶段的机制照样跑。
  //   从 spec 上取（ctx.spec 是 combat 手上那份，两条路径都不改它），省得为这一个开关再克隆一遍 spec
  const isTrial = ctx => !!(ctx && ctx.spec && ctx.spec.trial);
  const phase2Run = async (S, e, ctx) => { if (isTrial(ctx)) return; await kakyoinPhase2(S, e, ctx); };
  const phase3Run = async (S, e, ctx) => {
    // 试炼不播台词，没有 await 隔开：phase() 是在战斗 tick 里同步调到这里的，水花导演的 T().tick 会登记进 world.update 正在 filter 的
    //   那个旧数组，被紧接着的 this.ticks = filter(...) 吞掉（登记了、从没被调用过），试炼第 1 关阶段 3 就永远不放绿宝石水花。
    //   先让出一个微任务，等这一帧的 tick 循环跑完再登记（剧情版先 await 了台词，没有这个问题）。
    if (isTrial(ctx)) { await Promise.resolve(); kakyoinPhase3NoTalk(S, e, ctx); return; }
    await kakyoinPhase3(S, e, ctx);
  };
  // 星尘试炼的 b01：布景（生成花京院、亮替身）和战斗配置拆开，剧情路径和试炼共用同一份。
  //   trial：替身卡（金色神名卡）和 VS 卡一样，试炼里不放——那是名牌之后再一个 1 s 的过场，试炼要快
  const kakSetup = async (S, o) => {
    if (S.actor('kakyoin_e')) return;   // 重试是同一段剧情里重开，门口那个还在，别再放一个
    const trial = !!(o && o.trial);
    const p = S.player;
    const kak = S.spawn('kakyoin', 330, 150, { id: 'kakyoin_e', facing: -1, standPos: { dx: 20, z: 10, link: 'tendril' } });
    p.x = 150; p.y = 150; p.facing = 1;
    G.world.snapCamera && G.world.snapCamera();
    S.pose(kak, 'possessed');
    await S.summon(kak, { rise: 16, dur: 0.35, card: trial ? false : { side: 'right', y: 52 } });   // y 52：开战后不压右上 Boss 血条的尾巴
  };
  const kakSpec = o => ({ trial: !!(o && o.trial),
    id: 'b01_kakyoin', arena: [40, 440], lead: 'jotaro', swap: false, lockMsg: '这一战只能由承太郎应战',
    music: 'battle', after: null, vs: 'hiero', warnTier: 1, dmgScale: 0.8, energy: { start: 0 },
    losable: true, coverage: true, finish: 'none',
    waves: [[{
      kit: 'e_kakyoin', actor: 'kakyoin_e', cid: 'kakyoin', id: 'kakyoin_e', stand: 'hiero', name: '花京院典明', boss: true,
      hp: 600, poiseMax: 50, speed: 66, idle: 'possessed', koStyle: 'none', standPos: { dx: 20, z: 10, link: 'tendril' },
      phases: [
        { at: 0.5, run: phase2Run },
        { at: 0.2, run: phase3Run, set: { brain: holdBrain, moves: [], pattern: null } },
      ],
    }]],
    onWave: async (S2, wi, spawned, attempt, ctx) => {
      S2.unpose(spawned[0]);
      if (attempt === 0) S2.hint('他躲在远处。靠近他的替身，触须甩过来的一瞬间按 L（精准格挡）就能抓住它！', 5);
      else await S2.say('kakyoin', '……再来几次都一样。', { expr: 'evil', actor: spawned[0] });
    },
    testHint: (ctx) => ({ phase: ctx.data.final ? 3 : ((ctx.boss && ctx.boss.phaseI) || 0) + 1, final: ctx.data.phase3 || null }),
    // 原战斗要靠挡下 26 颗宝石才结束；试炼里改成把血打光（两阶段保留），否则这关没有终点
    endWhen: o && o.trial ? null : (ctx) => !!ctx.data.win,
  });
  async function fightKakyoin(S) {
    await kakSetup(S, { trial: false });
    await S.fight(kakSpec({ trial: false }));
  }

  // ================================================================ 序-11 欧拉（照分镜 s04 5.69–8.05）→「胜负已分」→ 扛回家
  async function oraFinish(S) {
    const p = S.player, kak = S.actor('kakyoin_e');
    S.hint(null);
    // 白金之星挡下水花、触须缠拳「ガシッ」、扯回
    if (kak) {
      S.standAct(p, 'block', { dx: 14, hold: true });
      S.sfxText('ガシッ', { wx: p.x + p.facing * 20, wy: p.y, wz: 30 });
      S.sfx('hiero_tentacle', 0.8);
      await S.wait(0.3);
      S.shake(2, 0.2);
      await S.walk(kak, p.x + p.facing * 30, p.y, { speed: 260, anim: 'hurt' });
    }
    // 漫画格 _ora_bg + starplat.rush + 拳影 + 每 0.085 s 一个火花 + ORA ×3
    S.letterbox(34);
    const ora = T().show(S, {
      bg: (P, t) => { const f = G.FX && G.FX.ora_bg; if (f) f(P, t, 160, 100); },
      parts: [{ kind: 'sprite', cid: 'starplat', anim: 'rush', x: 110, y: 168, scale: 2, aura: '#b090ff' },
        { kind: 'sprite', cid: 'kakyoin', anim: 'hurt', x: 238, y: 168, scale: 2, flip: true, jitter: 1.5 }],
    });
    S.fx('rush', { x: 150, y: 106, t1: 1.4, direction: 1, fist: 'starplat', spread: 30, rate: 34, reach: 16 }, { space: 'canvas', tag: 'insert' });
    const L = G.audio && G.audio.loop ? G.audio.loop('ora_loop', { vol: 0.9 }) : null;
    let k = 0;
    T().every(0.085, () => { k++; S.fx('hit_spark', { x: 200 + (k % 3) * 8, y: 96 + (k % 4) * 6, size: 12, accent: '#c080ff', seed: k }, { space: 'canvas', tag: 'insert' }); S.sfx('punch', { vol: 0.5, seed: k, rate: k % 2 ? 1.12 : 1.0 }); }, () => k >= 16);
    for (const [i, x] of [[0, 360], [1, 440], [2, 520]]) G.defer(0.06 + i * 0.3, () => S.sfxText('ORA', { x, y: 120 + i * 30 }, { dur: 0.6, jitter: 2.5 }));
    S.mark('pro_ora_rush');
    await S.wait(1.42);
    if (L && L.stop) L.stop(0.05);
    // 7.111 终结：帧 2、hit_spark 22、shockwave 70、invert → purple、ORA!! 64 号
    ora.parts[0].anim = 'punch'; ora.parts[0].frame = 2;
    S.impact(['invert', 'purple'], 1 / 24, 0.19);
    S.fx('hit_spark', { x: 214, y: 100, size: 22, accent: '#c080ff', dur: 0.3 }, { space: 'canvas', tag: 'insert' });
    S.fx('shockwave', { x: 214, y: 100, r_max: 70, width: 3 }, { space: 'canvas', tag: 'insert' });
    S.sfxText('ORA!!', { x: 430, y: 150 }, { dur: 1.0, jitter: 3 });
    S.sfx('ko_hit', 0.9); S.sfx('crit', 0.8);
    S.shake(4, 0.4);
    S.mark('pro_ora_finish');
    await S.wait(0.2);
    ora.close();
    // 7.30 花京院被打飞（抛物线 + 旋转 0 → −80°）落地、法皇白化消散
    if (kak) {
      if (kak.stand) kak.stand.recall({ dur: 0.25 });
      S.fx('speedlines', { style: 'horizontal', n: 30, inner: 8, alpha: 0.8 }, { space: 'canvas', life: 0.4 });
      await S.arc(kak, G.clamp(kak.x + p.facing * 90, 60, 420), 152, 26, 0.55, { spin: -80 * Math.PI / 180 });
      S.pose(kak, 'down');
      kak.rot = 0;
      S.fx('shockwave', { x: kak.x, y: kak.y, r_max: 30, squash: 0.25, width: 2 });
      S.fx('dust', { x: kak.x, y: kak.y, n: 10 });
      S.shake(3, 0.3);
      S.sfx('thud', 1.0);
    }
    S.letterbox(false);
    await S.title('draw', { y: 230, pop: 0.12, dur: 1.2, sfx: 'ko_hit' });
    S.sfx('jingle_victory', 0.7);
    if (G.input && G.input.lockOk) G.input.lockOk(0.8);
    await S.wait(0.8);
    // 承太郎走近，低头看昏迷的花京院
    if (kak) {
      await S.walk(p, kak.x - p.facing * 18, kak.y, { speed: 50 });
      S.face(p, kak);
    }
    await S.say('jotaro', '……');
    const face = await T().closeup4(S, { cid: 'kakyoin', expr: 'faint', bg: '#1a2a20', lines: false, impact: false, hold: true });
    await S.say('jotaro', '额头上……这是什么。');
    face.close();
    await S.say('jotaro', '带回去，问那个老头。');
    // 扛上肩：花京院倒下的帧旋转 90° 叠在肩上
    if (kak) {
      kak.hold = true;
      T().tick(() => { if (kak.remove) return true; kak.x = p.x - 2 * p.facing; kak.y = p.y + 0.4; kak.z = 34; kak.rot = Math.PI / 2 * -p.facing; return false; });
      await S.walk(p, 20, p.y, { speed: 40 });
    }
    await S.fadeOut(0.8);
  }

  // ================================================================ 序-12 空条家·肉芽（下午）→ 序-13 拔肉芽
  async function budScene(S) {
    const p = S.player;
    S.music('tension', 0.6);
    const holly = S.spawn('holly', 260, 158, { id: 'holly', facing: -1 });
    const kak = S.spawn('kakyoin', 40, 164, { id: 'kakyoin_lie', facing: 1 });
    kak.hold = true; kak.z = 34;
    T().tick(() => { if (kak.remove || F().kakDown) return true; kak.x = p.x - 2 * p.facing; kak.y = p.y + 0.4; kak.z = 34; kak.rot = -Math.PI / 2 * p.facing; return false; });
    const jo = S.actor('joseph'), av = S.actor('avdol');
    if (jo) { jo.x = 230; jo.y = 162; jo.facing = -1; }
    if (av) { av.x = 280; av.y = 154; av.facing = -1; }
    p.x = 20; p.y = 164; p.facing = 1;
    await S.fadeIn(0.6);
    await S.walk(p, 120, 164, { speed: 45 });
    S.emote(holly, '！', 0.6);
    S.sfx('pop', 0.5);
    await S.say('holly', '呀！承太郎带朋友回家了～是同学吗？要不要留下来吃饭？');
    await S.say('jotaro', '……他昏过去了。');
    // 花京院躺在榻榻米上
    F().kakDown = true;
    kak.x = 160; kak.y = 164; kak.z = 0; kak.rot = 0;
    S.pose(kak, 'down');
    S.zoom(1.6, 160, 150, 0.4);
    await S.say('avdol', '额头上……是DIO的肉芽。', { expr: 'grave' });
    await S.say('joseph', 'DIO用自己的细胞做成“芽”，种进人的脑子，人就会对他死心塌地。', { expr: 'grave' });
    await S.say('avdol', '已经扎得很深了。硬拔，触手会钻进拔它的人身体里。不拔……这个少年几天内就会死。', { expr: 'grave' });
    await S.zoom(1, null, null, 0.3);
    await S.say('jotaro', '那就拔。');
    await S.say('joseph', '你没听懂吗！它会钻进你的——', { expr: 'shock' });
    await S.summon(p, { dur: 0.3, rise: 10 });
    S.flash(0.07, 0.35, '#d8c0ff');
    await S.say('jotaro', '我的替身，手很稳。');
    // 序-13 小游戏（操作说明用乔瑟夫的台词讲：提示框在底部会和小游戏自己的“拔出 / 钻入”进度条叠在一起）
    S.hint(null);
    await S.say('joseph', '……好。方向键把替身的手指对准肉芽，按住 J 慢慢拔！手一偏开，触手就会往里钻！', { expr: 'grave' });
    S.mark('pro_pluck');
    await T().pluck(S);
    S.insert(null);
    // 8.77「ズルッ」、粉色碎屑、触手断开钻向承太郎手背
    S.sfxText('ズルッ', { x: 320, y: 140 }, { dur: 0.9, jitter: 2 });
    S.sfx('stab', { vol: 0.8, rate: 0.7 });
    const arm = T().insert(S, {
      bg: 'tatami_top',
      parts: [
        { kind: 'sprite', cid: 'scene:s04_jotarm', anim: 'idle', frame: 0, x: 220, y: 120, scale: 3 },
        { kind: 'sprite', cid: 'prop:fleshbud', anim: 'idle', x: 150, y: 110, scale: 3 },
      ],
    });
    S.fx('burst', { x: 150, y: 96, n: 16, speed: 70, colours: ['#e070b0', '#ffb0d8'], life: 0.5 }, { space: 'canvas', tag: 'insert' });
    await S.wait(0.7);
    arm.close();
    // 〔特写·全身×3〕乔瑟夫：就是现在——波纹！
    const jf = await T().fullbody3(S, { cid: 'joseph', anim: 'point', frame: 0, bg: 'radial', colours: ['#1a3a8a', '#0a1a4a'], aura: '#ffd83c', hold: true, x: 150, y: 176 });
    S.sfx('hamon', 0.6);
    await S.say('joseph', '就是现在——波纹！');
    jf.close();
    // 〔局部 insert〕乔瑟夫的前臂滑入，波纹 3 股 → 肉芽黄闪 → 炸成灰
    const ham = T().insert(S, {
      bg: 'tatami_top',
      parts: [
        { kind: 'sprite', cid: 'scene:s04_josarm', anim: 'idle', frame: 0, x: 340, y: 110, scale: 3 },
        { kind: 'sprite', cid: 'prop:fleshbud', anim: 'idle', x: 150, y: 110, scale: 3 },
      ],
      draw: (wg, t) => {
        if (t > 0.17) T().px(wg, (P) => { const h = G.FX && G.FX.hamon; if (h) h(P, 230, 96, 156, 92, t, { strands: 3, colour: '#ffd83c' }); });
      },
    });
    await S.animate(0.17, (k) => { ham.parts[0].x = 340 - 100 * k; });
    S.sfx('hamon', 0.9);
    await S.wait(0.48);
    ham.parts[1].hidden = true;
    S.fx('shatter', { src: 'prop:fleshbud', anim: 'idle', x: 150, y: 110, pieces: 30, scale: 3, tint_to: '#3a2c30', dur: 0.9 }, { space: 'canvas', tag: 'insert' });
    S.flash(0.1, 0.6, '#fff0a0');
    S.sfxText('バチバチッ', { x: 300, y: 150 }, { dur: 0.9, jitter: 2 });
    S.sfx('fire_burst', { vol: 0.45, rate: 1.6 });
    S.mark('pro_hamon');
    await S.wait(0.8);
    ham.close();
    // 花京院坐起
    kak.remove = true;
    const sit = T().prop(S, 'scene:s04_kaksit', 160, 164, { id: 'kak_sit', facing: 1 });
    await S.say('kakyoin', '……我……怎么在这里……', { actor: sit || undefined });
    await S.say('kakyoin', '为什么……要救我？', { actor: sit || undefined });
    S.pose(p, 'pose');
    await S.say('jotaro', '……谁知道呢。');
    S.unpose(p);
    await S.fadeOut(0.8);
    await S.narrate('那天夜里，什么都没有发生。——直到第二天早上。', { pos: 'center', onBlack: true });
    if (sit) sit.remove = true;
    holly.remove = true;
  }

  Object.assign(P, {
    talkNurse, infirmaryQte, kakSetup, kakSpec, fightKakyoin, oraFinish, budScene,
  });
})();
