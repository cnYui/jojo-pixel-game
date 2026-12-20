// 三部引擎副本共用的敌方必杀规则；第四、第五部的离线发布各带一份，第六部直接加载第五部副本。
'use strict';
(function () {
  const G = window.G;
  const profiles = new Map();

  function add(id, name, form, color, damage = 20) {
    profiles.set(id, { name, form, color, damage });
  }

  add('towergray', '灰塔·触须穿行', 'cross', '#94a9e0', 14);
  add('darkbluemoon', '暗蓝之月·深水漩涡', 'pull', '#649dde', 18);
  add('strength', '力量·船舱合拢', 'walls', '#b7b4a8', 18);
  add('devo_doll', '黑檀恶魔·怨恨突袭', 'cross', '#cb7f98', 18);
  add('rubbersoul', '黄色节制·黏液吞没', 'pool', '#c6b650', 18);
  add('jgeil', '倒吊人·镜面连闪', 'cross', '#cbd8ee', 14);
  add('wheel', '命运之轮·烈焰车道', 'lanes', '#ed924d', 18);
  add('death13', '死神十三·梦境圆斩', 'rings', '#9b78e4', 18);
  add('highpriestess', '女教皇·矿牙合拢', 'walls', '#cfb790', 20);
  add('petshop', '荷鲁斯神·冰锥暴雨', 'rain', '#82dafa', 16);
  add('holhorse', '皇帝·弧线齐射', 'cross', '#fdd57e', 15);
  add('polnareff', '银色战车·脱甲连刺', 'cross', '#d8ecff', 20);
  add('empress', '女帝·血肉侵蚀', 'chase', '#d87088', 18);
  add('lovers', '恋人·脑神经折磨', 'rings', '#e6a8d0', 18);
  add('judgement', '审判·泥偶围杀', 'walls', '#e0c078', 20);
  add('chaka', '阿努比斯·居合斩', 'cross', '#b8d4ff', 20);
  add('khan', '阿努比斯·学习斩线', 'lanes', '#d4b8ff', 20);
  add('mariah', '巴斯提女神·磁力碾压', 'pull', '#f0a878', 18);
  add('alessi', '赛特神·影子退龄', 'pool', '#9080b8', 18);
  add('vanilla', '亚空瘴气·暗黑空间吞噬', 'rings', '#9a78d8', 22);
  add('enya', '正义·雾之傀儡', 'script', '#b5d5e1', 22);
  add('dio', '世界·时间停止', 'time', '#ffce68', 24);
  add('jotaro4', '白金之星·世界', 'time', '#8dacf9', 24);

  add('aqua', '水项链·伏流突刺', 'cross', '#69d8e8', 18);
  add('okuyasu', '轰炸空间·削空猛拉', 'pull', '#a8aceb', 20);
  add('keicho', '极恶中队·火力封锁', 'lanes', '#a9c47c', 16);
  add('e_keicho', '极恶中队·火力封锁', 'lanes', '#a9c47c', 16);
  add('surface', '表面·同步反制', 'counter', '#b097ce', 16);
  add('yukako', '紫色恋人·发网合围', 'walls', '#c88dc6', 18);
  add('rhcp', '辣妹·电网过载', 'cross', '#ffe166', 18);
  add('otoishi', '辛红辣椒·超高压放电', 'cross', '#ffe166', 20);
  add('e_otoishi', '辛红辣椒·超高压放电', 'cross', '#ffe166', 20);
  add('rat_a', '鼠·毒针封锁', 'rain', '#a7cc6b', 14);
  add('rohan', '天堂之门·禁锢书写', 'counter', '#a8e6cf', 18);
  add('harvest', '钱宝宝·群体突袭', 'bubbles', '#f4d35e', 18);
  add('highway', '公路之星·追踪吸取', 'drain', '#bc8cde', 20);
  add('terunosuke', '谜·折纸牢笼', 'walls', '#f3d4b2', 18);
  add('yoshihiro', '原子心之父·写真囚笼', 'walls', '#e6b89c', 18);
  add('toyohiro', '超级飞人·铁塔反射弹', 'lanes', '#b0c4de', 18);
  add('cheaptrick', '廉价把戏·背附索命', 'drain', '#98d8a8', 18);
  add('kira', '杀手皇后·空气弹三连', 'bubbles', '#f6a1c4', 25);
  add('sha', '枯萎穿心攻击·热源引爆', 'chase', '#dda358', 25);

  add('blacksabbath', '黑色安息日·暗影穿刺', 'cross', '#806ca4', 20);
  add('zucchero', '柔软机器·甲板瘪陷', 'pool', '#a79ab7', 20);
  add('sale', '工艺品·动能齐射', 'lanes', '#ffc87a', 18);
  add('formaggio', '小脚·剃刀缩身', 'counter', '#c5cb88', 18);
  add('illuso', '镜中人·双面夹击', 'walls', '#a2dce0', 21);
  add('prosciutto', '壮烈成仁·加速衰老', 'age', '#c6a6db', 18);
  add('pesci', '海滩男孩·钓线收网', 'pull', '#e6d98f', 20);
  add('babyface', '娃娃脸·立方重组', 'rain', '#c389e7', 20);
  add('ghiaccio', '白色相簿·凝结冰域', 'pool', '#82dafa', 22);
  add('clash', '冲突·水洼群袭', 'bubbles', '#70c7e6', 19);
  add('tiziano', '面部特写·反话指令', 'counter', '#db9bc2', 18);
  add('e_bucciarati', '钢链手指·拉链分身袭', 'cross', '#78c8f8', 20);
  add('diavolo', '绯红之王·删时反击', 'erase', '#f26b7d', 24);
  add('risotto', '金属制品·铁刃齐鸣', 'rain', '#b9ccd5', 21);
  add('cioccolata', '青春岁月·霉菌扩散', 'mold', '#a7dc79', 19);
  add('secco', '绿洲·软地潜袭', 'chase', '#cf9c6b', 21);

  add('p6_gwess', '咕咕玩偶·合笼', 'walls', '#bf9edf', 20);
  add('p6_johngalli', '曼哈顿转运站·折射狙击', 'cross', '#dfb582', 22);
  add('p6_mcqueen', '通往地狱的公路·牵连', 'counter', '#b0a3db', 18);
  add('p6_ff', '浮游生物·湿地围击', 'bubbles', '#9dcf78', 18);
  add('p6_miraschon', '讨债人·清算线', 'walls', '#d2b583', 22);
  add('p6_lang', '跳跃杰克闪电·真空乱流', 'lift', '#acd5f4', 19);
  add('p6_sports-maxx', 'Limp Bizkit·隐尸围猎', 'chase', '#b7c5da', 21);
  add('p6_westwood', '行星波动·连坠陨石', 'rain', '#f3a66e', 21);
  add('p6_kenzo', '龙之梦·凶位标定', 'rings', '#edd084', 20);
  add('p6_dg-yo-yo-ma', '溜溜马·酸液洼地', 'pool', '#b3d264', 19);
  add('p6_miu-miu', '监狱摇滚·第四条记忆', 'counter', '#c198d7', 19);
  add('p6_bohemian-shadow', '自由人狂想曲·书页追猎', 'walls', '#e1ccc0', 21);
  add('p6_rikiel', '骇游天外·体温追踪', 'drain', '#d2c892', 20);
  add('p6_versus', '地底世界·坠机重演', 'rain', '#d9ab87', 22);
  add('p6_whitesnake', '白蛇·记忆抽离', 'disc', '#d4d5f1', 24);
  add('p6_pucci-whitesnake', '白蛇·替身 DISC', 'disc', '#d4d5f1', 24);
  add('p6_pucci-cmoon', 'C-MOON·重力反转', 'lift', '#a7e3a6', 24);
  add('p6_pucci-heaven-sea', '天堂制造·潮面超速', 'accelerate', '#f5deb0', 24);
  add('p6_pucci-heaven', '天堂制造·一巡加速', 'accelerate', '#f5deb0', 24);

  const fight = () => G.world.fight;
  const clamp = (v, low, high) => Math.min(high, Math.max(low, v));
  const hittable = a => a && !a.remove && !a.dead && a.hp > 0 && !a.untargetable && a.visible !== false;
  function target(a) {
    const w = G.world;
    const choices = (w.stage?.actors || []).filter(b => b !== a && hittable(b) &&
      (a.team === 'enemy' ? b === w.player || b.team === 'ally' || b.vip : b.team === 'enemy'));
    if (a.team === 'enemy' && choices.includes(w.player)) return w.player;
    return choices.reduce((best, b) => !best || Math.hypot(b.x - a.x, b.y - a.y) <
      Math.hypot(best.x - a.x, best.y - a.y) ? b : best, null);
  }
  function profile(a, c = fight()) {
    const override = a?.enemyUltimate || a?.kit?.enemyUltimate;
    if (!override && !a?.boss && !a?.brawlUltimate) return null;
    if (override) return profiles.get(override);
    const key = /^b19_kq_|^b11c_kira$/.test(c?.id || '') ? 'kira' : a.cid;
    return profiles.get(key);
  }
  function isScripted(row, c) {
    return row.form === 'script' || /^b28d\d_dio$/.test(c.id) || row.form === 'time' && !!c.spec.steps;
  }
  function charge(a, n) {
    a.energy = clamp((a.energy || 0) + n, 0, 100);
    return a.energy >= 100 - 1e-7;
  }
  function announce(a, row, c) {
    a.energy = 0;
    c.data.enemyUltimateNotice = { who: a, phase: a.phaseI, name: row.name, color: row.color, time: c.t };
    c.emit('enemyUltimate', { who: a, name: row.name });
  }
  function fixedTarget(c) {
    return c?.spec.practice && !c.data.moving;
  }
  function onEnergy(a, n) {
    if (!fixedTarget(fight()) && profile(a)) charge(a, n);
  }
  function spend(a, c = fight()) {
    const row = profile(a, c);
    if (!row || !c || !charge(a, 0)) return false;
    announce(a, row, c);
    return true;
  }

  function timeStrike(a, b, dmg) {
    if (!hittable(b)) return false;
    a.facing = Math.sign(b.x - a.x) || a.facing || 1;
    a.stand?.act('punch', { dur: .36 });
    a.play('cmd');
    G.combat.hit(a, b, { dmg, energy: 0, push: 24, slot: 'enemy', guard: 'normal',
      fxHit: 'heavy', sfxHit: 'punch_heavy' });
    return true;
  }
  function runTime(a, row, c) {
    const b = target(a);
    if (!b) return;
    const time = G.time;
    const blue = a.cid !== 'dio';
    time.stop(a, { tint: blue ? 'blue' : 'yellow', dur: 1.6, burst: .36,
      sfx: blue ? 'timestop_sp' : 'timestop', words: false,
      onStop() {
        const victim = target(a);
        if (!victim || G.world.fight !== c || !hittable(a)) return;
        const [lo, hi] = G.world.stage.bounds();
        const side = victim.x > (lo + hi) / 2 ? -1 : 1;
        G.AI.blink(a, clamp(victim.x + side * 21, lo, hi), victim.y);
        timeStrike(a, victim, row.damage);
      } });
  }

  function buildZones(a, c, row, b) {
    const [lo, hi] = c.spec.arena;
    const stage = G.world.stage;
    const zones = [];
    const x = b.x, y = b.y;
    function zone(xx, yy, rx, ry, delay = 0, shape = 'ellipse') {
      xx = clamp(xx, lo + 4, hi - 4);
      yy = clamp(yy, stage.yMin, stage.yMax);
      zones.push({ x: xx, y: yy, rx, ry, x0: xx - rx, x1: xx + rx, y0: yy - ry,
        y1: yy + ry, shape, delay });
    }
    switch (row.form) {
      case 'cross':
        zone(x, y, 61, 5, 0, 'rect');
        zone(x, y, 10, 23, .28, 'rect');
        break;
      case 'rain':
        [-44, 0, 44].forEach((dx, i) => zone(x + dx, y, 15, 13, i * .13));
        break;
      case 'walls':
        [-42, 0, 42].forEach((dx, i) => zone(x + dx, y, 17, 27, i === 1 ? .32 : 0, 'rect'));
        break;
      case 'lanes':
        [-12, 0, 12].forEach((dy, i) => zone(x, y + dy, 79, 4, i * .16, 'rect'));
        break;
      case 'accelerate':
        [-12, 12, 0].forEach((dy, i) => {
          zone(x, y + dy, 93, 4, [0, .26, .42][i], 'rect');
          zones[zones.length - 1].warning = [.77, .67, .59][i];
        });
        break;
      case 'rings':
      case 'lift':
        zone(x, y, 19, 12);
        zone(x, y, 45, 18, .31);
        break;
      case 'bubbles':
        [-30, 0, 30].forEach((dx, i) => zone(x + dx, y + ((i % 2) ? 6 : -3), 15, 11, i * .14));
        break;
      case 'chase':
        zone(x, y, 24, 12, .15);
        break;
      case 'erase':
        zone(x, y, 25, 11, .20);
        break;
      case 'pull':
        zone(x, y, 52, 16);
        break;
      default:
        zone(x, y, 33, 12);
    }
    return zones;
  }
  function castZones(a, row, c) {
    const b = target(a);
    if (!b) return;
    let hitOnce = false;
    const hitActors = new Set();
    const zones = buildZones(a, c, row, b);
    const signal = { who: a, row, zones, phase: a.phaseI };
    c.data.enemyUltimateFx = signal;
    if (row.form === 'erase') G.combat.ghostBurst(a, 4);
    for (const zone of zones) {
      zone.hazard = c.hazard({
        ...zone, owner: a, ownerPhase: a.phaseI, tag: 'enemy_ultimate', customWarn: true,
        warn: zone.warning ?? .76, dur: row.form === 'pool' || row.form === 'mold' ? .92 : .15,
        dmg: row.damage, energy: 0, guard: 'normal', push: row.form === 'pull' ? -18 : 24,
        sfx: row.form === 'disc' ? 'glint' : 'whoosh', sfxHit: 'punch_heavy',
        launch: row.form === 'lift' ? { z: 22, t: .39 } : null,
        fxHit: 'heavy', accent: row.color, standFx: row.form,
        onActive(h) {
          if (signal.moved || row.form !== 'erase') return;
          signal.moved = true;
          const angle = Math.sign(a.x - h.x) || 1;
          const [lo, hi] = G.world.stage.bounds();
          G.AI.blink(a, clamp(h.x + angle * 20, lo, hi), h.y);
          a.facing = -angle;
        },
        onHit(h, victim, hit) {
          G.sideFx?.contact(h, victim, hit);
          if (!hit.dmg || hit.guard || !hittable(victim)) return;
          if (row.form === 'pool' || row.form === 'mold') {
            victim.rootT = Math.max(victim.rootT || 0, .46);
          }
          if (row.form === 'disc' || row.form === 'drain') {
            const loss = row.form === 'disc' ? 18 : 9;
            victim.energy = Math.max(0, (victim.energy || 0) - loss);
            if (row.form === 'disc') {
              victim.mem.discSealUntil = c.t + 1.8;
              victim.stand?.recall();
            }
          }
          if (row.form === 'age' && 'age' in c.data) c.data.age = Math.min(100, c.data.age + 20);
          if (row.form === 'mold' && 'mold' in c.data) c.data.mold = Math.min(100, c.data.mold + 18);
          if (row.form === 'counter' && (a.cid === 'tiziano' || a.cid === 'p6_miu-miu')) {
            victim.controlReverseUntil = G.clk.world + 1.1;
          }
          if (!hitOnce) {
            hitOnce = true;
            G.combat.fxAt('burst', { x: victim.x, y: G.combat.midY(victim), n: 15,
              speed: 50, gravity: 25, colours: [row.color, '#f7f3de'], size: 2 }, a, .35);
          }
        },
      });
      // Share one hitSet per cast so delayed wave-2 zones cannot strike the same actor twice.
      if (zone.hazard) {
        zone.hazard.hitSet = hitActors;
        G.sideFx?.release(zone.hazard);
      }
    }
  }

  function tick(a, dt, c) {
    const row = profile(a, c);
    if (!c || !row || fixedTarget(c) || isScripted(row, c) || a.untargetable || a.hold || a.mem?.locked ||
      a.mem?.snailUntil > c.t || a.stunT > 0 || G.time.active || c.data.busy) return;
    charge(a, dt * 6.5);
  }
  function tryCast(a, c) {
    const row = profile(a, c);
    const w = G.world;
    if (!c || !row || fixedTarget(c) || isScripted(row, c) || !charge(a, 0) || a.rootT > 0 ||
      a.untargetable || a.hold || a.mem?.locked || a.mem?.dash || a.mem?.snailUntil > c.t || a.stunT > 0 ||
      G.time.active || G.time.settling || c.data.busy || c.data.grab ||
      w.hazards.some(h => !h.dead && h.tag === 'enemy_ultimate')) return false;
    const b = target(a);
    if (!b) return false;
    const p5 = c.spec.p5Boss;
    if (p5 && (['queue', 'blink', 'shot', 'dash'].some(k => Array.isArray(c.data[k]) ?
      c.data[k].length : c.data[k]) || w.hazards.some(h => !h.dead && h.owner === a))) return false;
    announce(a, row, c);
    a.facing = Math.sign(b.x - a.x) || 1;
    G.combat.startMove(a, { body: 'cmd', stand: 'punch_heavy', dur: .90,
      active: [.55, .56], melee: false, dmg: 0, energy: 0 });
    if (p5) c.data.next = Math.max(c.data.next || 0, c.t + 1.7);
    if (row.form === 'time') runTime(a, row, c);
    else castZones(a, row, c);
    return true;
  }

  // 预警、攻击和退场都读判定体的时钟。时停、慢速、分段延迟不会让图形提前引爆。
  const TAU = Math.PI * 2, paper = '#fff8d8', ink = '#21182f';
  const BLOOD_PAL = ['#350711', '#5e0c1b', '#931327', '#c71e33', '#f2384a', '#ff8a7a'];
  const CMOON_PAL = ['#0a2014', '#1c5230', '#389854', '#70d884', '#a7e3a6', '#f0fff2'];
  const HEAVEN_PAL = ['#221608', '#5a3812', '#a66d24', '#ddad57', '#f5deb0', '#ffffff'];
  const GALE_PAL = ['#163648', '#2c6684', '#58a8cc', '#9be4ff', '#dcf8ff', '#ffffff'];
  let euUidSeq = 0;
  const euId = h => h._euUid || (h._euUid = ++euUidSeq);
  const jfx = (P, key, fxId, tVal, wx, wy, o, cx, cy) =>
    !!(window.JojoFx?.syncAndBlit?.(P, key, fxId, tVal, Object.assign({ x: wx, y: wy }, o), cx, cy));
  const live = h => !h.dead && !h.owner?.dead && !h.owner?.remove &&
    (h.ownerPhase == null || h.ownerPhase === h.owner?.phaseI);

  function footprint(P, x, y, w, d, rect, color, hot, progress) {
    const px = G.px, edge = hot ? paper : color;
    const alpha = hot ? .42 - progress * .25 : .10 + progress * .13;
    // 外轮廓始终落在真实作用范围上，亮边向中心收拢表示还能躲多久。
    if (rect) {
      px.rect(P, x - w, y - d, w * 2, d * 2, color, alpha);
      for (const s of [-1, 1]) {
        const yy = y + s*d;
        px.line(P,x-w,yy,x+w,yy,ink,.65,3);
        px.line(P,x-w,yy,x+w,yy,edge,.96);
        px.line(P,x+w*s,y-d,x+w*s,y+d,edge,.9);
        if (!hot) px.line(P,x-w*progress,yy,x+w*progress,yy,paper,.92);
      }
    } else {
      px.ellipse(P,x-w,y-d,x+w,y+d,color,null,1,alpha);
      px.ellipse(P,x-w,y-d,x+w,y+d,null,ink,3,.64);
      px.ellipse(P,x-w,y-d,x+w,y+d,null,edge,1,1);
      for (let i=0; i<4; i++) {
        const a = TAU * (i + progress) / 4;
        const r = hot ? 1 : 1.02 + (1-progress)*.25;
        px.rect(P,x+Math.cos(a)*w*r-1,y+Math.sin(a)*d*r-1,3,2,paper,.95);
      }
    }
  }

  function drawZone(P, h, cx, cy) {
    if (!live(h) || h.hidden || h.t < h.delay) return;
    const px=G.px, form=h.standFx, color=h.accent, id=h.owner?.cid;
    const wx = h.x ?? (h.x0 + h.x1) / 2, wy = h.y ?? (h.y0 + h.y1) / 2;
    const x = wx - cx, y = wy - cy, keyBase = 'eu:' + euId(h);
    const w=h.rx ?? (h.x1-h.x0)/2, d=h.ry ?? (h.y1-h.y0)/2;
    const hot=h.phase==='active', elapsed=h.t-h.delay;
    const p=clamp(hot ? (elapsed-h.warn)/h.dur : elapsed/Math.max(.001,h.warn),0,1);
    const power=hot ? 1 : p, a=hot ? 1-.7*p : .58+.37*p;
    const angle=elapsed*6, dir=h.owner?.facing || 1;
    const line=(u,v,r,s,c=color,k=1,b=1)=>px.line(P,x+u,y+v,x+r,y+s,c,k*a,b);
    const dot=(u,v,b=2,c=paper,k=1)=>px.rect(P,x+u,y+v,b,b,c,k*a);
    const ring=(u,v,r,s,c=color,k=1,b=1)=>px.ellipse(P,x+u-r,y+v-s,x+u+r,y+v+s,null,c,b,k*a);
    const spark=(u,v,r)=>{line(u-r,v,u+r,v,paper);line(u,v-r,u,v+r,paper);dot(u-1,v-1,3);};
    if (!window.JojoFx?.syncAndBlit) footprint(P,x,y,w,d,h.shape==='rect',color,hot,p);
    if (G.sideFx?.draw(P, h, cx, cy)) return;
    switch (form) {
      case 'cross':
      case 'lanes':
      case 'accelerate': {
        const speed=form==='accelerate', across=w>=d, len=Math.max(w,d);
        const stroke=(u,v,r,s,c,k,b)=>across ? line(u,v,r,s,c,k,b) : line(v,u,s,r,c,k,b);
        if (id==='rhcp' || id==='otoishi' || id==='e_otoishi') {
          const lTime = hot ? 0.74 + p * 0.9 : (elapsed / Math.max(0.01, h.warn)) * 0.72;
          const ok = jfx(P, keyBase + ':bolt', 'lightning/lightning-strike', lTime, wx, wy + 2, { scale: 0.56, flip: dir < 0, alpha: a, seed: euId(h) }, cx, cy);
          if (hot) {
            jfx(P, keyBase + ':ch', 'lightning/chain-lightning', p * 1.2, wx, wy - 12, { scale: 0.48, flip: dir < 0, alpha: a, seed: euId(h) + 4 }, cx, cy);
            jfx(P, keyBase + ':zap', 'lightning/thunderclap', p * 0.9, wx, wy, { scale: 0.38, alpha: a, seed: euId(h) + 1 }, cx, cy);
          }
          if (ok) break;
        } else if (speed) {
          const ok = jfx(P, keyBase + ':ts', 'arcane/time-stop', hot ? 0.6 + p : elapsed * 0.8, wx, wy - 16, { scale: 0.42, alpha: 0.88 * a, palette: HEAVEN_PAL, seed: euId(h) }, cx, cy);
          if (hot) jfx(P, keyBase + ':sl', 'melee/double-slash', p * 0.7, wx, wy - 10, { scale: 0.46, flip: dir < 0, alpha: a, palette: HEAVEN_PAL, seed: euId(h) + 3 }, cx, cy);
          if (ok) break;
        } else if (id==='chaka' || id==='khan' || id==='polnareff') {
          const ok = jfx(P, keyBase + ':sw', hot ? 'melee/double-slash' : 'melee/claw-swipe', hot ? p * 0.75 : elapsed * 0.9, wx, wy - 10, { scale: 0.48, flip: dir < 0, alpha: a, seed: euId(h) }, cx, cy);
          if (hot) jfx(P, keyBase + ':bl', 'status/bleeding', p * 1.1, wx, wy, { scale: 0.78, flip: dir < 0, alpha: 0.88 * a, palette: BLOOD_PAL, seed: euId(h) + 2 }, cx, cy);
          if (ok) break;
        } else if (id==='wheel') {
          if (jfx(P, keyBase + ':fl', 'fire/flame-pillar', elapsed * 1.3, wx, wy + 2, { scale: 0.45, alpha: a, seed: euId(h) }, cx, cy)) break;
        } else if (id==='p6_johngalli' || id==='holhorse') {
          const ok = jfx(P, keyBase + ':ht', hot ? 'impacts/crit-hit' : 'projectiles/bullet-tracer', elapsed * 1.2, wx, wy - 10, { scale: 0.44, flip: dir < 0, alpha: a, seed: euId(h) }, cx, cy);
          if (ok) break;
        } else {
          if (jfx(P, keyBase + ':cl', hot ? 'melee/heavy-cleave' : 'impacts/hit-spark', hot ? p * 0.85 : elapsed * 1.1, wx, wy - 10, { scale: 0.45, flip: dir < 0, alpha: a, seed: euId(h) }, cx, cy)) break;
        }
        if (id==='rhcp') {
          let last=0;
          for (let i=1;i<=16;i++) {
            const z=Math.sin(i*31+Math.floor(elapsed*20))*6;
            stroke((i-9)*len/8,last,(i-8)*len/8,z,color,.95,hot?4:2);
            stroke((i-9)*len/8,last,(i-8)*len/8,z,paper,1,1);
            last=z;
          }
        } else {
          for (let i=0;i<(speed?9:5);i++) {
            const u=dir*len*(((i*.381+elapsed*(speed?1.6:.9))%1)*2-1);
            const v=-2-(i*7%17)*(speed?1:.48);
            stroke(u,v,u-dir*(speed?22:10),v+2,i%3?color:paper,.88,hot?2:1);
          }
          for (const s of [-1,1]) {
            const u=s*len*(1-power);
            stroke(u+5*s,-4,u,0,paper,1,2);
            stroke(u+5*s,4,u,0,paper,1,2);
          }
          if (hot) {
            stroke(-len,2,len,-2,color,1,6);
            stroke(-len,2,len,-2,paper,1,2);
            spark((across?dir*(2*p-1)*len:0),across?-3:(2*p-1)*len,7);
          }
        }
        if (speed && !h.delay) {
          ring(0,-25,10,10,color,1,2);
          for(let i=0;i<12;i++)dot(9*Math.cos(i*TAU/12),-25+9*Math.sin(i*TAU/12),1);
          line(0,-25,7*Math.cos(angle*4),-25+7*Math.sin(angle*4),paper,1,2);
          line(0,-25,5*Math.cos(angle),-25+5*Math.sin(angle));
        }
        break;
      }
      case 'walls': {
        if (jfx(P, keyBase + ':wl', (id === 'p6_bohemian-shadow' || id === 'terunosuke') ? 'shadow/grasping-hands' : 'nature/thorns', elapsed * 1.1, wx, wy + 2, { scale: 0.5, alpha: a, seed: euId(h) }, cx, cy)) break;
        const height=hot ? 35*(1-p*.5) : 7+21*p*p;
        for(let i=-2;i<=2;i++) {
          const u=i*(w-1)/2;
          line(u,d,u,-height,ink,.72,3);
          line(u,d,u,-height,color,1,hot?2:1);
          line(u,-height,u,-height+4,paper);
          if (id==='p6_bohemian-shadow'||id==='terunosuke') {
            px.tri(P,x+u,y-height,x+u+6,y-height-3,x+u+5,y-height+6,paper,.85*a);
          }
        }
        for(const v of [-height+3,d-4])line(-w,v,w,v,hot?paper:color,.98,2);
        if (hot) spark(0,-height+3,6);
        break;
      }
      case 'rain': {
        const meteor=id==='p6_westwood'||id==='p6_versus';
        if (meteor) {
          const mTime = hot ? 0.62 + p * 1.45 : (elapsed / Math.max(0.01, h.warn)) * 0.60;
          const ok = jfx(P, keyBase + ':met', 'fire/meteor', mTime, wx, wy + 2, { scale: 0.48, flip: dir < 0, alpha: a, seed: euId(h) }, cx, cy);
          if (hot) jfx(P, keyBase + ':exp', 'explosions/big-explosion', p * 1.1, wx, wy + 4, { scale: 0.32, alpha: 0.85 * a, seed: euId(h) + 2 }, cx, cy);
          if (ok) break;
        } else if (id==='petshop') {
          const ok = jfx(P, keyBase + ':ice', 'ice/icicle-fall', hot ? 0.55 + p * 1.2 : elapsed * 0.7, wx, wy + 2, { scale: 0.48, alpha: a, seed: euId(h) }, cx, cy);
          if (hot) jfx(P, keyBase + ':fn', 'ice/frost-nova', p * 1.1, wx, wy, { scale: 0.34, alpha: 0.88 * a, seed: euId(h) + 1 }, cx, cy);
          if (ok) break;
        } else if (id==='risotto') {
          const ok = jfx(P, keyBase + ':dag', 'melee/dagger-flurry', hot ? 0.25 + p * 0.6 : elapsed * 0.4, wx, wy - 8, { scale: 0.46, flip: dir < 0, alpha: a, seed: euId(h) }, cx, cy);
          if (hot) jfx(P, keyBase + ':bld', 'status/bleeding', p * 1.1, wx, wy, { scale: 0.9, flip: dir < 0, alpha: 0.92 * a, palette: BLOOD_PAL, seed: euId(h) + 4 }, cx, cy);
          if (ok) break;
        } else if (id==='rat_a') {
          if (jfx(P, keyBase + ':ac', 'nature/acid-splash', elapsed * 1.1, wx, wy, { scale: 0.46, alpha: a, seed: euId(h) }, cx, cy)) break;
        } else if (id==='babyface') {
          const ok = jfx(P, keyBase + ':bl', 'arcane/blink-in', elapsed * 1.2, wx, wy - 10, { scale: 0.42, alpha: a, seed: euId(h) }, cx, cy);
          if (hot) jfx(P, keyBase + ':de', 'explosions/dirt-explosion', p * 0.9, wx, wy + 2, { scale: 0.38, alpha: a, seed: euId(h) + 2 }, cx, cy);
          if (ok) break;
        } else {
          if (jfx(P, keyBase + ':sf', 'arcane/star-fall', elapsed * 1.1, wx, wy + 2, { scale: 0.48, alpha: a, seed: euId(h) }, cx, cy)) break;
        }
        if (!hot) {
          const v=-8-65*(1-p*p), u=dir*v*.32;
          for(let j=-2;j<=2;j++)line(u+j*2,v,u+j*3-dir*6,v-17+Math.abs(j)*5,color,.85,2);
          if(meteor) {
            px.disc(P,x+u,y+v,7,color,a);
            px.disc(P,x+u+1,y+v,5,ink,a);
            line(u-4,v+2,u+2,v+4,paper,1,2);
          } else if(id==='babyface') {
            px.rect(P,x+u-5,y+v-5,10,10,color,a);
            line(u-4,v-4,u+3,v-4,paper);
          } else {
            px.tri(P,x+u-5,y+v-6,x+u+3,y+v-7,x+u+dir*3,y+v+7,color,a);
            line(u+2,v-6,u+dir*3,v+6,paper);
          }
        } else {
          for(let i=-3;i<=3;i++)line(i*3,0,i*7*p,-(24-Math.abs(i)*4)*p,i%2?color:paper,1,2);
          spark(0,-3,9);
        }
        break;
      }
      case 'lift': {
        const isCmoon = id === 'p6_pucci-cmoon';
        const ok = jfx(P, keyBase + ':lft', isCmoon ? 'shadow/black-hole' : 'nature/tornado', elapsed * 1.15, wx, wy + (isCmoon ? -16 : 2), {
          scale: isCmoon ? 0.44 : 0.48, flip: dir < 0, alpha: 0.92 * a, palette: isCmoon ? CMOON_PAL : GALE_PAL, seed: euId(h),
        }, cx, cy);
        if (hot) jfx(P, keyBase + ':slam', 'impacts/ground-slam', p * 1.1, wx, wy + 2, { scale: 0.36, alpha: 0.85 * a, seed: euId(h) + 3 }, cx, cy);
        if (ok) break;
        for (let i=-2;i<=2;i++) {
          const u=i*w*.37, v=-((i*7+elapsed*25+16)%15)-power*7-(hot?p*23:0);
          const b=3+(i&1);
          dot(u,v,b+1,ink);dot(u,v,b,color);dot(u,v,1);
          line(u+1,v+b,u+1,v+b+9,color,.5);
        }
        for(const s of [-1,1]){
          const u=s*w*.7,v=-11-power*16-(hot?p*12:0);
          line(u,v+12,u,v,color,1,3);
          line(u-4,v+5,u,v,paper,1,2);line(u+4,v+5,u,v,paper,1,2);
        }
        ring(0,hot?-26*p:-power*10,w*.86,d*.8,hot?paper:color,.82,hot?2:1);
        break;
      }
      case 'disc': {
        const ok = jfx(P, keyBase + ':rune', hot ? 'arcane/magic-circle-cast' : 'arcane/rune-circle', elapsed * 1.25, wx, wy - 6, { scale: 0.48, alpha: 0.9 * a, seed: euId(h) }, cx, cy);
        if (hot) jfx(P, keyBase + ':dh', 'arcane/blink-out', p * 0.9, wx, wy - 12, { scale: 0.42, alpha: a, seed: euId(h) + 2 }, cx, cy);
        if (ok) break;
        for(const s of [-1,1]){
          const u=s*(hot?11+p*15:9+(1-p)*20),v=hot?-22-p*15:-14+s*5*Math.sin(angle);
          const r=3+3*Math.abs(Math.sin(angle));
          px.ellipse(P,x+u-10,y+v-r,x+u+10,y+v+r,color,ink,1,a);
          ring(u,v,8,r-1,paper);ring(u,v,3,2,ink);
          line(u+3*s,v,u+8*s,v-r*.62,s===1?'#89f8eb':'#f79ed1',1,2);
          spark(u+7*s,v-2,2);
        }
        break;
      }
      case 'pull':
      case 'drain':
      case 'rings': {
        const isVoid = id==='mariah'||id==='vanilla'||id==='okuyasu';
        const isWater = id==='darkbluemoon'||id==='aqua';
        const isDrain = form==='drain'||id==='pesci';
        let ok = false;
        if (isVoid) ok = jfx(P, keyBase + ':bh', 'shadow/black-hole', elapsed * 1.2, wx, wy - 12, { scale: 0.44, alpha: a, seed: euId(h) }, cx, cy);
        else if (isWater) ok = jfx(P, keyBase + ':wp', 'water/whirlpool', elapsed * 1.25, wx, wy, { scale: 0.46, alpha: a, seed: euId(h) }, cx, cy);
        else if (isDrain) {
          ok = jfx(P, keyBase + ':ls', 'shadow/life-steal', elapsed * 1.2, wx, wy - 10, { scale: 0.45, alpha: a, seed: euId(h) }, cx, cy);
          if (hot) jfx(P, keyBase + ':bl', 'status/bleeding', p * 1.1, wx, wy, { scale: 0.8, alpha: 0.85 * a, palette: BLOOD_PAL, seed: euId(h) + 2 }, cx, cy);
        } else {
          ok = jfx(P, keyBase + ':rg', form === 'rings' ? 'shadow/hex-sigil' : 'shadow/black-hole', elapsed * 1.2, wx, wy - 8, { scale: 0.46, alpha: a, seed: euId(h) }, cx, cy);
        }
        if (ok) break;
        for(let i=0;i<8;i++){
          const theta=i*TAU/8+(form==='rings'?angle*.5:angle);
          const r=hot ? 1-p : 1-power*.55;
          const u=w*Math.cos(theta),v=d*Math.sin(theta);
          line(u,v,u*r,v*r,i%2?paper:color,.86,2);
          dot(u*r-1,v*r-1,2);
        }
        if (isDrain) {
          const dx=h.owner.x-cx-x, dy=h.owner.y-cy-y-17;
          line(0,-9,dx,dy,color,.8,2);
          for(let i=0;i<4;i++){const q=(elapsed*2+i/4)%1;dot(dx*q,dy*q-9*(1-q),3);}
        } else ring(0,0,w*(1-power*.64),d*(1-power*.64),paper,.84,hot?2:1);
        break;
      }
      case 'pool':
      case 'mold':
      case 'oxygen':
      case 'squall':
      case 'bubbles': {
        if (id==='ghiaccio') {
          const ok = jfx(P, keyBase + ':bv', 'ice/blizzard-vortex', elapsed * 1.2, wx, wy, { scale: 0.48, alpha: a, seed: euId(h) }, cx, cy);
          if (hot) jfx(P, keyBase + ':fn', 'ice/frost-nova', p * 1.0, wx, wy, { scale: 0.36, alpha: a, seed: euId(h) + 2 }, cx, cy);
          if (ok) break;
        } else if (form==='bubbles'||id==='clash'||id==='p6_ff'||id==='aqua') {
          const ok = jfx(P, keyBase + ':wp', 'water/whirlpool', elapsed * 1.2, wx, wy, { scale: 0.46, alpha: a, seed: euId(h) }, cx, cy);
          if (hot) jfx(P, keyBase + ':sp', 'water/splash', p * 1.1, wx, wy + 2, { scale: 0.4, alpha: a, seed: euId(h) + 3 }, cx, cy);
          if (ok) break;
        } else if (form==='mold'||id==='rubbersoul'||id==='p6_dg-yo-yo-ma') {
          if (jfx(P, keyBase + ':tp', 'nature/toxic-puddle', elapsed * 1.1, wx, wy, { scale: 0.5, alpha: a, seed: euId(h) }, cx, cy)) break;
        } else if (form==='squall') {
          if (jfx(P, keyBase + ':rn', 'weather/rain', elapsed * 1.3, cx + 160, cy + 170, { scale: 1.0, alpha: 0.75 * a, seed: euId(h) }, cx, cy)) break;
        } else {
          if (jfx(P, keyBase + ':pl', form === 'oxygen' ? 'water/bubbles' : 'nature/acid-splash', elapsed * 1.15, wx, wy, { scale: 0.48, alpha: 0.88 * a, seed: euId(h) }, cx, cy)) break;
        }
        for (let i=0;i<9;i++) {
          const q=(i*.37+elapsed*(hot?1.7:1))%1, u=w*(i-4)*.21;
          const v=-q*(hot?29:14)+Math.sin(i*4)*4;
          const r=1+(i%3);
          if(form==='squall')line(u+4,-34-v,u,-21-v,paper,.83);
          else if(id==='ghiaccio'){
            px.tri(P,x+u-3,y,x+u,y-8-power*(12+i%4*3),x+u+3,y,color,a);
            line(u,0,u,-6-power*11,paper);
          } else if(form==='mold') {
            dot(u,v,r+1,color);dot(u+2,v,r,'#e1ff96');
          } else ring(u,v,r,r,i%2?color:paper,.89);
        }
        if (form==='bubbles') {
          const r=hot ? 10+p*11 : 4+p*7;
          ring(0,-13,r,r,color,1,2);ring(0,-13,r-2,r-2,paper,.65);
          spark(-r*.55,-13-r*.58,3);
          if (hot) {line(-w,-13,w,-13,paper,1,2);line(0,-29,0,-2,paper,1,2);}
        } else ring(0,-3,w*.82,d*.65,color,.9,2);
        break;
      }
      case 'age':
        if (jfx(P, keyBase + ':ag', 'shadow/curse', elapsed * 1.1, wx, wy - 8, { scale: 0.46, alpha: a, seed: euId(h) }, cx, cy)) break;
        for (const s of [-1,1]) {
          const u=s*19;
          for(const m of [-1,1]) {
            const v=-20+10*m;
            line(u-7,v,u+7,v,paper,1,2);
            line(u-6,v,u,-20,color,1,2);line(u+6,v,u,-20,color,1,2);
            const sand=6*(m===1?power:1-power);
            px.tri(P,x+u-sand,y+v-m*2,x+u+sand,y+v-m*2,x+u,y+v-m*(2+sand),paper,a);
          }
          dot(u,-20+(elapsed*24)%7,1);
        }
        break;
      case 'chase': {
        const ok = jfx(P, keyBase + ':chs', 'shadow/shadow-tendrils', elapsed * 1.2, wx, wy, { scale: 0.46, flip: dir < 0, alpha: a, seed: euId(h) }, cx, cy);
        if (hot) jfx(P, keyBase + ':cbl', 'status/bleeding', p * 1.0, wx, wy, { scale: 0.78, alpha: 0.85 * a, palette: BLOOD_PAL, seed: euId(h) + 2 }, cx, cy);
        if (ok) break;
        for(let i=0;i<5;i++) {
          const u=dir*(i-4)*7,v=(i%2?3:-4);
          if (power*6<i) continue;
          px.disc(P,x+u,y+v,3,color,a,.6);
          dot(u+dir*4,v-2,2);
        }
        ring(0,-14,10,10,color,.94,2);spark(0,-14,hot?14:4);
        break;
      }
      case 'counter':
        if (jfx(P, keyBase + ':cnt', hot ? 'impacts/crit-hit' : 'impacts/ricochet', elapsed * 1.2, wx, wy - 10, { scale: 0.44, alpha: a, seed: euId(h) }, cx, cy)) break;
        for(const s of [-1,1]) {
          const u=s*(10+(1-power)*16);
          for(let j=-1;j<=1;j++) {
            const v=-17+11*j;
            px.poly(P,[[x+u-5,y+v],[x+u,y+v-8],[x+u+5,y+v],[x+u,y+v+7]],color,.8*a);
            line(u-4,v,u,v-7,paper);
            line(u-2,v+3,u+3,v-2,paper);
          }
          line(u,-14,-u,-14,color,.9);
        }
        if(hot)spark(0,-14,10);
        break;
      case 'erase': {
        const ok = jfx(P, keyBase + ':er', hot ? 'melee/heavy-cleave' : 'melee/claw-swipe', hot ? p * 0.85 : elapsed * 0.9, wx, wy - 12, { scale: 0.48, flip: dir < 0, alpha: a, seed: euId(h) }, cx, cy);
        if (hot) jfx(P, keyBase + ':ebl', 'status/bleeding', p * 1.1, wx, wy, { scale: 0.88, flip: dir < 0, alpha: 0.9 * a, palette: BLOOD_PAL, seed: euId(h) + 3 }, cx, cy);
        if (ok) break;
        for(let i=0;i<7;i++) {
          const dx=(i%2?1:-1)*(hot?p*20:(1-power)*9),v=-4-i*5;
          line(-w+dx,v,w+dx,v-5,ink,.85,4);
          line(-w+dx,v,w+dx,v-5,i%3?color:paper,.97,2);
        }
        line(-w*power,0,w*power,-39,paper,1,2);
        break;
      }
      case 'charge':
        if (jfx(P, keyBase + ':chg', 'lightning/spark-arc', elapsed * 1.4, wx, wy - 6, { scale: 0.46, alpha: a, seed: euId(h) }, cx, cy)) break;
        for (const s of [-1,1]) {
          line(s*w,0,s*(1-power)*w,-6,color,1,3);
          line(s*w,-5,s*(1-power)*w,-10,paper);
          if (hot) line(s*7,2,s*3,-30*p,color,1,5);
        }
        spark(0,-3,hot?7:3);
        break;
    }
  }

  function draw(P, cx, cy) {
    if (!fight()) return;
    for (const h of G.world.hazards) if (h.standFx) drawZone(P,h,cx,cy);
  }

  function gauge(g, a, x, y, width, height = 3) {
    const row = profile(a);
    if (!row) return;
    g.fillStyle = '#161020';
    g.fillRect(x, y, width, height);
    const full = (a.energy || 0) >= 100 - 1e-7;
    g.fillStyle = full && Math.floor(G.clk.ui * 8) % 2 ? '#fff5db' : row.color;
    g.fillRect(x, y, Math.round(width * clamp((a.energy || 0) / 100, 0, 1)), height);
  }

  function banner(g) {
    const c = fight(), cue = c?.data.enemyUltimateNotice;
    if (!cue || !hittable(cue.who) || cue.phase !== cue.who.phaseI || c.t - cue.time >= .92 || !G.f12) return;
    const stamp = G.f12.bake(cue.name, '#fff4da', { outline: '#1d1329' });
    const x = Math.round((G.UW - stamp.width) / 2), y = G.hud?.steps ? 92 : c.spec.p5Boss && !c.spec.skills ? 54 : 67;
    g.fillStyle = '#231c32';
    g.fillRect(x - 8, y - 3, stamp.width + 16, stamp.height + 6);
    g.fillStyle = cue.color;
    g.fillRect(x - 8, y - 3, 2, stamp.height + 6);
    g.drawImage(stamp, x, y);
  }

  function sealed(actor) {
    const c = fight();
    return !!c && (actor.mem?.discSealUntil || 0) > c.t;
  }

  G.enemyUltimate = {
    register: add, profiles, allProfiles: () => Object.fromEntries(profiles), target, profile,
    charge, onEnergy, spend, tick, tryCast, timeStrike, draw, gauge, banner, sealed,
  };
})();
