// prologue.js 按顺序拆成 5 份，这是第 2 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).prologue || (window.JOJO_PARTS.prologue = { links: [] });
  const {
    G, T, F, cnt, NAME_TOP, CARD_BELOW_HUD, CORRIDOR, AVDOL_AT, PIPE, pinkyInsert,
  } = P;

  // ================================================================ 序-3 荷莉、乔瑟夫、阿布德尔（照分镜 s02 2.60–10.55）
  async function jailVisitors(S) {
    const p = S.player;
    S.hint(null);
    // 自己调查满了 = 听见脚步声；躺下以后 = 被吵醒
    S.sfx('footstep', { vol: 0.35, seed: 3 });
    G.defer(0.45, () => S.sfx('footstep', { vol: 0.4, seed: 4 }));
    G.defer(0.9, () => S.sfx('footstep', { vol: 0.45, seed: 5 }));
    await S.say('jotaro', F().jailAuto ? '……外面有脚步声。' : '……啧。睡不成了。');
    if (Math.abs(p.x - 148) > 2 || Math.abs(p.y - 124) > 2) await S.walk(p, 148, 124, { speed: 70 });
    S.face(p, -1);
    S.pose(p, 'sit');
    const holly = S.spawn('holly', -16, 166, { id: 'holly', facing: 1 });
    const jo = S.spawn('joseph', -40, 166, { id: 'joseph', facing: 1 });
    const av = S.spawn('avdol', 344, 166, { id: 'avdol', facing: -1, standPos: { dx: -26, z: 22 } });
    S.zoom(1.6, 128, 134, 0.3);
    await S.walk(holly, 104, 166, { speed: 70 });
    S.pose(holly, 'wave');
    T().floater(S, 'scene:s02_heart', 106, 166.5, { z: 44, rise: 18, dur: 1.4, wave: 3 });
    // 名牌默认在左下（UI y 265），会被底部对话框（y 272–352）整个盖住；接底部对话的名牌放左上
    S.nameCard('holly', { y: NAME_TOP });
    await S.say('holly', '承太郎～妈妈来接你啦！');
    // 4.55 承太郎回头吼：怒筋跳动、抖 1 px
    S.face(p, -1);
    T().stick(S, 'scene:s02_vein', p, { dur: 1.4, shake: true, dz: -2 });
    S.shake(1, 0.28, { dir: 'x' });
    await S.say('jotaro', '我被恶灵附身了，别管我！', { expr: 'angry' });
    // 5.75 爱心炸开，承太郎冒汗
    S.sfx('pop', 0.8); S.sfx('sparkle', 0.6);
    S.fx('burst', { x: 106, y: 120, n: 10, speed: 50, colours: ['#ff8ab0', '#ffd0e0'], life: 0.5 }, { space: 'world' });
    T().stick(S, 'scene:s02_sweat', p, { dur: 1.6, dx: 8, dz: -6 });
    await S.say('holly', '呀，承太郎回我话了～');
    S.unpose(holly);
    await S.say('holly', '妈妈今天把你爱吃的都做好了哦！外公也来了！');
    await S.say('jotaro', '……外公？');
    // 6.45 乔瑟夫大步进场，7.20 踏定：顶镜、放射速度线、shake 2、ドドド
    S.zoom(1.25, 120, 130, 0.3);
    await S.walk(jo, 150, 166, { speed: 90 });
    S.bump(0.2, 0.12);
    S.fx('speedlines', { style: 'radial', n: 36, inner: 40, alpha: 0.5, colour: '#ffffff' }, { space: 'canvas', life: 0.33 });
    S.shake(2, 0.3);
    S.sfx('dododo', 0.8);
    S.sfxText('ドドド', jo, { dur: 1.2, jitter: 2 });
    S.nameCard('joseph');
    await S.say('joseph', '我是你外公……乔瑟夫·乔斯达！', { pos: 'top' });
    await S.say('joseph', '从纽约飞了十几个小时，就为了把你从这里拎出来。出来吧，承太郎！', { pos: 'top' });
    S.unpose(p);
    S.face(p, -1);
    await S.say('jotaro', '别过来。……我身上的东西，会伤到你。');
    await pinkyInsert(S);
    const pinky = T().prop(S, 'pinky', 158, 166, { id: 'pinky', z: 26 });
    if (pinky) await S.arc(pinky, 164, 167, 6, 0.3);
    S.sfx('pop', 0.6);
    S.emote(jo, '？', 1.0);
    S.sfxText('？', jo, { dur: 0.8 });
    await S.say('joseph', '……哦？', { expr: 'shock' });
    await S.say('joseph', '别紧张，这是义手。真的那根，五十年前就没了。');
    if (pinky) pinky.remove = true;
    S.sfx('pop', 0.4);
    await S.say('joseph', '……果然是“那个”。阿布德尔，拜托你了。', { expr: 'grave' });
    // 8.60 阿布德尔中景，9.65 加速推镜 + 火焰光环
    await S.walk(av, 262, 166, { speed: 70 });
    S.face(av, -1);
    S.nameCard('avdol', { y: NAME_TOP });
    await S.say('avdol', '交给我吧，乔斯达先生。');
    S.zoom(2.4, av, -26, 0.3);
    await S.say('avdol', '空条承太郎。你不想伤到别人——这份心意，我收下了。');
    av.auraFlame = { colour: '#ff6a28', intensity: 0.4, grow: 3, height: 8, seed: 1 };
    S.fx('sparkles', { x: av.x, y: av.y - 24, n: 6, radius: 14, colour: '#ffb060' }, { follow: av, dy: -24, life: 1.2 });
    S.sfx('charge', 0.8);
    const push = S.zoom(2.95, av, -26, 0.9);
    const aura = S.animate(0.9, (k) => { av.auraFlame = { colour: '#ff6a28', intensity: 0.4 + 0.8 * k, grow: 3, height: 8 + 10 * k, seed: 1 }; });
    await S.say('avdol', '那就由我把你拖出来吧！');
    // 推镜和火焰光环演完再拉回（翻得快时也不会被半截的推镜盖掉）
    await Promise.all([push, aura]);
    // 10.55 音乐切 battle；红色魔术师在走廊升起；替身卡左侧（开战后左上是承太郎的血条面板：卡片放在面板下面）
    S.music('battle', 0.3);
    await S.zoom(1, null, null, 0.3);
    av.auraFlame = null;
    S.sfx('power_up', 0.8);
    await S.summon(av, { rise: 14, dur: 0.35, card: { side: 'left', y: CARD_BELOW_HUD } });
    S.flash(0.12, 0.35, '#ffc060');
    S.unpose(p);
    await S.wait(0.4);
  }

  // ================================================================ 序-4 序1 阿布德尔的试探（教学战，规划 §5.1.2）
  const STEP_HINT = {
    1: '←→↑↓ 在走廊里走动',
    2: '火球来了——按 K 闪避（闪开的一瞬间无敌）',
    3: '火柱躲不开——按住 L，让替身挡住',
    4: '火绳收紧的一瞬间按 L——精准格挡（别乱按：连着乱按不算）',
    5: '左边铁栏前有根水管——对着它按 J 三连，接着连按 J（欧拉连打）',
    6: '能量满了——按 U，替身必杀！',
  };
  function teachNext(S, ctx, k) {
    ctx.data.step = k;
    ctx.data.relax = false;
    ctx.data.stepT0 = ctx.t;
    ctx.data.ok = 0;
    ctx.data.hinted = false;
    // 这一步的提示一直挂着，直到做到（6 s 就消失的话，第一次玩的人还没看懂提示就没了）
    S.hint(STEP_HINT[k], 60);
    if (k === 6) { ctx.fillEnergy(); S.sfx('meter_full', 0.8); }
    if (k === 5 && ctx.data.pipeBroken) ctx.data.ok = 5;   // 早就打爆了：直接算过
  }
  function teachSetup(S, ctx) {
    const p = () => G.world.player;
    ctx.data.evades = 0; ctx.data.guards = 0; ctx.data.guardHold = 0; ctx.data.jetFails = 0; ctx.data.bindFails = 0; ctx.data.rushed = false;
    // 火球从阿布德尔身前飞出；火柱铺满整条走廊（场地 x + 走廊纵深各放宽 4 px，躲不开、只能挡）
    ctx.data.fireX = AVDOL_AT[0] - 20;
    ctx.data.jetBox = [CORRIDOR.arena[0], CORRIDOR.arena[1], CORRIDOR.y[0] - 4, CORRIDOR.y[1] + 4];
    teachNext(S, ctx, 1);
    let lx = p().x, ly = p().y, dist = 0, lastHurt = -9;
    ctx.on('evade', () => { if (ctx.data.step === 2 && ++ctx.data.evades >= 2) ctx.data.ok = 2; });
    ctx.on('graze', () => { if (ctx.data.step === 2 && ++ctx.data.evades >= 2) ctx.data.ok = 2; });
    // 火球飞到跟前（70 px 内、正朝人飞）时按了 K 也算闪开（每个火球只算一次）：教学要的是“看见火球按 K”，
    //   按早了几帧、无敌帧没盖住碰撞也算会了（放宽后火球变慢，早按更常见，以前会一直卡在这一步）
    ctx.on('dodge', (e) => {
      const pl = p();
      if (ctx.data.step !== 2 || !pl || (e && e.who && e.who !== pl)) return;
      const s = (G.world.shots || []).find((q) => !q.dead && !q._taught && q.side === 'enemy' && Math.abs(q.y - pl.y) < 14 &&
        Math.abs(q.x - pl.x) < 70 && (q.x - pl.x) * (q.vx || 0) < 0);
      if (!s) return;
      s._taught = true;
      if (++ctx.data.evades >= 2) ctx.data.ok = 2;
    });
    // 第 3 步：火柱每 10f 烧一下，挡住 3 下（约 0.5 s）或者在火里按住 L 满 1 s（下面的 tick）就算过
    ctx.on('guard', () => { if (ctx.data.step === 3 && ++ctx.data.guards >= 3) ctx.data.ok = 3; });
    ctx.on('parry', () => {
      if (ctx.data.step === 3 && ++ctx.data.guards >= 3) ctx.data.ok = 3;
      if (ctx.data.step === 4) ctx.data.ok = 4;
    });
    // 格挡仍有少量漏伤；只有没挡住的命中才算教学失败，否则连续格挡永远被清零。
    ctx.on('hit', (e) => {
      if (e.t !== p() || e.guard || !e.dmg) return;
      if (ctx.data.step === 3) { ctx.data.guards = 0; ctx.data.guardHold = 0; }
      const t = ctx.t;
      if (t - lastHurt < 1.6) return;      // 同一次火柱 / 束缚只算一次失败
      lastHurt = t;
      if (ctx.data.step === 3) {
        if (++ctx.data.jetFails >= 2 && !ctx.data.relax) { ctx.data.relax = true; S.hint('火柱一亮就按住 L，别松手', 60); }
      } else if (ctx.data.step === 4) {
        if (++ctx.data.bindFails >= 3 && !ctx.data.relax) {
          ctx.data.relax = true; ctx.data.parryWin = 12 / 60;
          S.hint('红圈最亮的时候按一下 L', 60);
        }
      }
    });
    ctx.on('rushStart', () => { if (ctx.data.step === 5) ctx.data.rushed = true; });
    ctx.on('special', () => { if (ctx.data.step === 6) S.hint(null); });     // 必杀切入时收起提示框，别压在招式名上
    ctx.on('break', () => { ctx.data.pipeBroken = true; if (ctx.data.step === 5) ctx.data.ok = 5; });
    T().tick((dt) => {
      if (G.world.fight !== ctx) return true;
      const pl = p();
      const d = ctx.data, el = ctx.t - (d.stepT0 || 0);
      // 第 3 步（规划 §5.1.2 表）：火柱烧着的时候按住 L 满 1 s 就算过，不用等它烧满几下
      if (d.step === 3 && pl && !G.world.cine && pl.state === 'guard' &&
          G.world.hazards.some((h) => h.tag === 'flame_jet' && h.phase === 'active' && !h.dead)) {
        d.guardHold = (d.guardHold || 0) + dt;
        if (d.guardHold >= 1) d.ok = 3;
      }
      if (d.step === 1 && pl) {
        dist += Math.abs(pl.x - lx) + Math.abs(pl.y - ly);
        if (el >= 4 && !d.relax && dist < 40) { d.relax = true; S.hint('按任一方向键，走一小段即可', 60); }
        if (dist >= (d.relax ? 20 : 40)) d.ok = 1;
      }
      if (pl) { lx = pl.x; ly = pl.y; }
      if (d.step === 2 && !d.relax && el > 7.0 && d.evades < 2) { d.relax = true; S.hint('阿布德尔手上的火光一亮就按 K（闪开 2 发）', 60); }
      if (d.step === 5 && !d.relax && el > 20) {
        d.relax = true;
        const pipe = S.actor('pipe');
        if (pipe && pipe.breakable) pipe.breakable.minRushHits = 4;
        S.hint('靠近左边水管，J 三连后继续连按 J；现在四下连打即可破管', 60);
      }
      // 第 6 步开窗那一帧，战斗流程会把提示换成短短的「按 U！」：换回这一步的完整提示（HUD 能量条旁边仍显示「按 U！」）
      if (d.step === 6 && ctx.storyU && !d.u6) { d.u6 = true; S.hint(STEP_HINT[6], 60); }
      if (d.step === 6 && !d.relax && el > 8) { d.relax = true; S.hint('只需按一下 U，白金之星会替你完成这一击', 60); }
      return false;
    });
  }
  const teachEvent = (k, line) => ({
    when: (t, ctx) => ctx.data.step === k && ctx.data.ok === k,
    run: async (S, es, attempt, ctx) => {
      ctx.step(k);
      S.sfx('ding', 0.6);
      if (line) await S.say(line[0], line[1], line[2] || {});
      teachNext(S, ctx, k + 1);
    },
  });
  // 第 5 步水管爆开：喷水、蒸汽、走廊里的火熄掉（「ジュウウ」）
  async function pipeBurst(S) {
    const ctx = G.world.fight;
    if (ctx) ctx.data.pipeBroken = true;
    S.fx('water_gush', { x: PIPE[0] + 2, y: PIPE[1] - 34, direction: 1, strength: 1.0, t1: 2.0 }, { life: 2.4 });
    S.fx('smoke', { x: 150, y: 158, colour: '#e8e8f0', loop: true, rise: 40, t1: 2.0, life: 1.4 }, { life: 3.4 });
    S.sfx('splash', 0.9); S.sfx('water_gush', 0.8);
    S.sfx('fire_burst', { vol: 0.5, rate: 0.6 });
    S.sfxText('ジュウウ', { wx: 170, wy: 160, wz: 30 }, { dur: 1.0 });
    S.shake(2, 0.3);
  }
  async function fightAvdolTest(S) {
    S.hint(null);
    await S.fight({
      id: 'b00_avdol_test', arena: CORRIDOR.arena, lead: 'jotaro', swap: false, lockMsg: '这一战只能由承太郎应战',
      music: null, after: null, warnTier: 1, dmgScale: 0.8,
      playerMinHp: 1, losable: false, coverage: false,
      energy: { start: 0 },
      steps: { n: 6, label: '阿布德尔的试探' },
      // 第 6 步的剧情必杀（必杀替换）：欧拉连打冲到红色魔术师面前，最后一拳停在阿布德尔鼻尖前（finaleOra）→ 序-5「替身」
      //   只在第 6 步开窗：否则开战第一帧就弹「按 U！」把第 1 步的移动提示顶掉，前面攒满能量按 U 还会跳过教学
      kitOverride: { jotaro: { special: { need: 100, title: 'jotaro', bg: 'radial', colours: ['#5a2aa0', '#34146a', '#46208a'],
        window: (c) => c.data.step === 6, prompt: '按 U！', run: finaleOra } } },
      //   阿布德尔站在走廊右边（不写 x / y 时 c.spawn 会把他挪到承太郎身边）；
      //   boss: true 只为不画头顶小血条（他不能被打，HUD 这一战显示的是教学进度格）
      waves: [[{
        kit: 'e_avdol_test', actor: 'avdol', cid: 'avdol', id: 'avdol', stand: 'magred', name: '阿布德尔', x: AVDOL_AT[0], y: AVDOL_AT[1], boss: true,
        untargetable: true, standPos: { dx: -26, z: 22 }, idle: 'idle',
      }]],
      testHint: (ctx) => ({ step: ctx.data.step || 0, relax: !!ctx.data.relax }),
      onWave: async (S2, wi, spawned, attempt, ctx) => { teachSetup(S2, ctx); },
      events: [
        teachEvent(1, null),
        teachEvent(2, ['joseph', '躲得好！……喂，阿布德尔，下手轻点！']),
        teachEvent(3, ['jotaro', '……它，在帮我挡。']),
        teachEvent(4, ['avdol', '挣断了红色束缚？……有意思。']),
        teachEvent(5, ['avdol', '用水灭火？……冷静的家伙。']),
      ],
      endWhen: (ctx) => !!ctx.data.finaleU,
    });
  }
  // 第 6 步 U：白金之星冲到红色魔术师面前欧拉连打（红色魔术师架住），最后一拳停在阿布德尔鼻尖前。阿布德尔不能被打：只演、不判伤
  async function finaleOra(S, p, ctx, C) {
    const av = S.actor('avdol'), f = (n) => n / 60;
    S.hint(null);
    // 朝向直接设：C.aim 对不能被打的人（untargetable）不转身，第 5 步打完水管还朝左，会背对阿布德尔连打
    if (av) { p.facing = av.x < p.x ? -1 : 1; S.standAct(av, 'block', { hold: true }); }
    await C.dash(av ? av.x - 62 : p.x + 40, av ? av.y : p.y, f(8));
    C.stand('rush', { dx: 16, jitter: 1 });
    // 拳影墙只伸到红色魔术师架住的位置（再长会盖住站在阿布德尔身后的乔瑟夫）
    await C.rush(1.1, { dmg: false, tick: f(12), word: 'ORA', visual: { reach: 20, spread: 28, rate: 45, scale: 1.1, big: 0.25 } });
    C.stand('punch', { dx: 28, seq: [[2, 99]] });
    C.sfx('punch_heavy');
    C.impact(['invert', 'purple'], f(2), f(10));
    C.shake(5, f(24));
    if (av) C.fx('shockwave', { x: av.x - 22, y: av.y - 38, r_max: 56, dur: 0.4, colour: '#d8c8ff' });
    C.stopAll(f(12));
    await C.wait(0.7);
    ctx.data.finaleU = true;
    ctx.end();
  }

  // ================================================================ 序-3b 掰铁栏、走出牢房（照分镜 s02 12.86–13.95）
  //   用户 2026-10-09：开打的时候承太郎要从铁栏里出来——掰铁栏挪到开战前，教学战在铁栏外的走廊打（铁栏不再挡住打斗）
  async function breakout(S) {
    const p = S.player, av = S.actor('avdol'), jo = S.actor('joseph'), holly = S.actor('holly');
    S.hint(null);
    // 红色魔术师的火舌舔上铁栏：再不出来就烧进去
    S.face(p, 1);
    S.sfx('fire_burst', { vol: 0.7, rate: 0.9 });
    S.fx('fire_burst', { x: 214, y: 128, size: 24, dur: 0.6 });
    S.shake(1.5, 0.25);
    await S.wait(0.35);
    await S.say('jotaro', '……别小看我。', { expr: 'angry' });
    await S.cutin({ cid: 'jotaro', portrait: 'jotaro', title: 'jail_bars', bg: 'radial', colours: ['#5a2aa0', '#34146a', '#46208a'], dur: 0.92 });
    if (Math.abs(p.x - 160) > 2 || Math.abs(p.y - 128) > 2) await S.walk(p, 160, 128, { speed: 80 });
    S.face(p, 1);
    // 12.86 白金之星带残影扑到铁栏
    p.ghostOn = true;
    S.summon(p, { dur: 0.12, rise: 4 });
    S.standAct(p, 'block', { dx: 186 - p.x, z: 6, hold: true });
    S.sfx('whoosh', { vol: 0.9, rate: 0.85 });
    await S.wait(0.14);
    p.ghostOn = false;
    // 13.00 撑住发抖
    S.state('bend', 0.14);
    S.shake(1.4, 0.4, { dir: 'x' });
    S.sfxText('ギギギ…', { wx: 186, wy: 138, wz: 34 }, { dur: 0.6, jitter: 1.5 });
    S.sfx('rumble', 0.8);
    await S.wait(0.39);
    // 13.39 掰断
    S.impact('invert');
    S.state('bend', 1);
    S.sfxText('メキメキッ', { wx: 186, wy: 138, wz: 40 }, { dur: 0.9, jitter: 2 });
    for (let i = 0; i < 3; i++) G.defer(i * 0.04, () => S.fx('hit_spark', { x: 180 + i * 6, y: 104 + i * 7, size: 14, accent: '#c8a8ff', seed: i }));
    S.fx('shockwave', { x: 186, y: 120, r_max: 60, width: 3 });
    S.fx('smoke', { x: 186, y: 136, n: 10, rise: 26, life: 1.4 });
    S.fx('burst', { x: 186, y: 60, n: 18, speed: 20, colours: ['#a8a090', '#d8d0c0'], gravity: 90, life: 1.0 });
    S.shake(4, 0.5);
    S.sfx('crash', 0.9);
    await S.wait(0.56);
    // 13.95 替身白化收回；承太郎从缺口走出来，站到走廊上（走廊在铁栏的纵深线前面：画在铁栏上面）
    S.recall(p);
    S.zoom(1.25, 182, 140, 0.3);
    await S.walk(p, 182, 130, { speed: 50 });
    await S.walk(p, 182, 160, { speed: 40 });
    S.face(p, 1);
    if (av) S.face(av, -1);
    await S.say('avdol', '……他自己走出来了。');
    // 围观的人让出走廊：荷莉退到狱警旁边，乔瑟夫从前排绕到阿布德尔身后；阿布德尔站到走廊右边
    //   （第 5 步对着左边水管连打时，拳影墙往左伸 50 px 左右，左边别站太多人）
    const moves = [];
    if (holly) moves.push(S.walk(holly, 28, 154, { speed: 90, face: 1 }));
    if (jo) moves.push(S.walk(jo, 150, 175, { speed: 90 }).then(() => S.walk(jo, 306, 174, { speed: 90, face: -1 })));
    if (av) moves.push(S.walk(av, AVDOL_AT[0], AVDOL_AT[1], { speed: 60, face: -1 }));
    await Promise.all(moves);
    S.face(p, 1);
    await S.zoom(1, null, null, 0.3);
    await S.say('avdol', '很好。那就让我看看，你身上的“恶灵”有几分本事！');
    // 场地换成走廊：牢里 y 122–138 → 走廊 y 150–176；左右交给战斗场地夹（牢房的左右墙不要了）
    const st = G.world.stage;
    st.yMin = CORRIDOR.y[0]; st.yMax = CORRIDOR.y[1]; st.obstacles = [];
  }

  // ================================================================ 序-5 「替身」（照分镜 s02 13.95–17.90）
  async function standName(S) {
    const p = S.player, av = S.actor('avdol'), jo = S.actor('joseph');
    S.hint(null);
    S.recall(p);
    if (av) { S.recall(av); S.face(av, -1); }
    S.face(p, 1);
    S.zoom(1.25, av ? (p.x + av.x) / 2 : p.x, 136, 0.3);
    await S.say('avdol', '……够了。拳头停在了我面前——它听你的。');
    S.title('stand', { sfx: 'freeze', y: 76 });      // 放在头顶上方：默认画面正中会盖住人
    S.sfx('freeze', 0.8);
    S.mark('pro_stand_title');
    await S.say('avdol', '乔斯达先生，接下来交给您。');
    await S.zoom(1, null, null, 0.3);
    if (jo) { S.face(jo, jo.x < p.x ? 1 : -1); S.face(p, jo.x < p.x ? -1 : 1); }
    await S.say('joseph', '那不是恶灵，是『替身』！');
    await S.say('joseph', '站在你身边、替你战斗的东西——你自己的精神，变成了看得见的样子。');
    await S.say('jotaro', '……替身。');
    // 15.90 〔特写·全身×3〕压帽 + 身后半透明的白金之星 + ゴゴゴ两组
    const fb = await T().fullbody3(S, {
      cid: 'jotaro', anim: 'pose', frame: 1, bg: 'menace', colours: ['#3a1a6a', '#14062a'], scale: 3, x: 150, y: 176,
      cap: true, capAt: 0.45, glint: [150, 64], glintAt: 0.5, behind: { cid: 'starplat', anim: 'pose', dx: 50, alpha: 0.62 }, hold: true,
    });
    const m1 = S.menacing({ x: 470, y: 120, n: 4, seed: 1 });
    const m2 = S.menacing({ x: 130, y: 210, n: 3, seed: 2 });
    S.sfx('menacing', 0.8);
    S.mark('pro_cap_shadow');
    await S.wait(0.6);
    S.sfxText('呀嘞呀嘞daze', { x: 470, y: 290 }, { dur: 1.6 });
    await S.say('jotaro', '呀嘞呀嘞daze。');
    m1.stop(); m2.stop();
    fb.close();
    F().jailOut = true;
  }

  // ================================================================ 序-6 空条家（白天，自由）
  async function talkHolly6(S) {
    const n = cnt('holly6');
    if (n % 3 === 1) {
      await S.say('holly', '爸爸难得来日本，晚饭我要做一大桌！阿布德尔先生，您吃不吃纳豆？');
      await S.say('avdol', '……我试试。');
    } else if (n % 3 === 2) {
      await S.say('holly', '承太郎小时候可乖了，每天都说“妈妈最好了”……');
      await S.say('jotaro', '……别说了。');
    } else {
      await S.say('holly', '大家怎么都这么严肃？是在聊什么好玩的事吗？');
    }
  }
  const memberTalk6 = {
    joseph: async (S) => {
      const n = cnt('jo6');
      if (n === 1) await S.say('joseph', '你外公我也有替身，叫『隐者之紫』。先别问，待会儿让你看样东西。');
      else F().p7 = true;
    },
    avdol: async (S) => {
      const n = cnt('av6');
      if (n % 3 === 1) await S.say('avdol', '我的力量是天生的。但你和乔斯达先生不一样——你们的替身，是最近才醒过来的。');
      else if (n % 3 === 2) { await S.say('avdol', '替身用塔罗牌起名字。你那一个，我想叫它『星星』。'); await S.say('jotaro', '……随你。'); }
      else await S.say('avdol', '乔斯达家的人这个时候一起醒过来……我有不好的预感。');
    },
    jotaro: async (S) => {
      const n = cnt('jt6');
      if (n % 2 === 1) await S.say('jotaro', '……那个藤蔓老头真是我外公？');
      else await S.say('jotaro', '……吵死了。');
    },
  };

  Object.assign(P, {
    jailVisitors, pipeBurst, fightAvdolTest, breakout, standName, talkHolly6, memberTalk6,
  });
})();
