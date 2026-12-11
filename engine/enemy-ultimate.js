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
  add('enya', '正义·雾之傀儡', 'script', '#b5d5e1', 26);
  add('dio', '世界·时间停止', 'time', '#ffce68', 30);
  add('jotaro4', '白金之星·世界', 'time', '#8dacf9', 24);

  add('aqua', '水项链·伏流突刺', 'cross', '#69d8e8', 18);
  add('okuyasu', '轰炸空间·削空猛拉', 'pull', '#a8aceb', 20);
  add('keicho', '极恶中队·火力封锁', 'lanes', '#a9c47c', 16);
  add('surface', '表面·同步反制', 'counter', '#b097ce', 16);
  add('yukako', '紫色恋人·发网合围', 'walls', '#c88dc6', 18);
  add('rhcp', '辣妹·电网过载', 'cross', '#ffe166', 18);
  add('rat_a', '鼠·毒针封锁', 'rain', '#a7cc6b', 14);
  add('highway', '公路之星·追踪吸取', 'drain', '#bc8cde', 20);
  add('terunosuke', '谜·折纸牢笼', 'walls', '#f3d4b2', 18);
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
  add('diavolo', '绯红之王·删时反击', 'erase', '#f26b7d', 27);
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
  add('p6_pucci-heaven', '天堂制造·一巡加速', 'accelerate', '#f5deb0', 26);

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
    if (override) return profiles.get(override);
    if (!a?.boss) return null;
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
    c.data.enemyUltimateNotice = { name: row.name, color: row.color, time: c.t };
    c.emit('enemyUltimate', { who: a, name: row.name });
  }
  function onEnergy(a, n) {
    if (profile(a)) charge(a, n);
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
        [-44, 0, 44].forEach((dx, i) => zone(x + dx, y, 15, 13, (i + (i === 0 ? 1 : 0)) * .13));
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
    const zones = buildZones(a, c, row, b);
    const signal = { who: a, row, zones, phase: a.phaseI };
    c.data.enemyUltimateFx = signal;
    if (row.form === 'erase') G.combat.ghostBurst(a, 4);
    for (const zone of zones) {
      zone.hazard = c.hazard({
        ...zone, owner: a, ownerPhase: a.phaseI, tag: 'enemy_ultimate', customWarn: true,
        warn: zone.warning ?? .76, dur: row.form === 'pool' || row.form === 'mold' ? .92 : .15,
        dmg: row.damage, energy: 0, guard: 'normal', push: row.form === 'pull' ? -18 : 12,
        sfx: row.form === 'disc' ? 'glint' : 'whoosh', sfxHit: 'punch_heavy',
        launch: row.form === 'lift' ? { z: 22, t: .39 } : null,
        fxHit: 'heavy', accent: row.color,
        onActive(h) {
          if (signal.moved || row.form !== 'erase') return;
          signal.moved = true;
          const angle = Math.sign(a.x - h.x) || 1;
          const [lo, hi] = G.world.stage.bounds();
          G.AI.blink(a, clamp(h.x + angle * 20, lo, hi), h.y);
          a.facing = -angle;
        },
        onHit(h, victim, hit) {
          if (!hit.dmg || !hittable(victim)) return;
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
    }
  }

  function tick(a, dt, c) {
    const row = profile(a, c);
    if (!c || !row || isScripted(row, c) || a.untargetable || a.hold || a.mem?.locked ||
      G.time.active || c.data.busy) return;
    charge(a, dt * 8);
  }
  function tryCast(a, c) {
    const row = profile(a, c);
    const w = G.world;
    if (!c || !row || isScripted(row, c) || !charge(a, 0) || a.rootT > 0 ||
      a.untargetable || a.hold || a.mem?.locked || a.mem?.dash || G.time.active || G.time.settling ||
      c.data.busy || c.data.grab || w.hazards.some(h => !h.dead && h.tag === 'enemy_ultimate')) return false;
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

  function draw(P, cx, cy) {
    const c = fight();
    const fx = c?.data.enemyUltimateFx;
    if (!fx || fx.who.dead || fx.who.remove || fx.phase !== fx.who.phaseI) return;
    const px = G.px;
    for (const z of fx.zones) {
      const t = c.t - fx.start - z.delay;
      const persistent = fx.row.form === 'pool' || fx.row.form === 'mold';
      if (t < 0 || t > (persistent ? 1.68 : 1.11)) continue;
      const x = z.x - cx, y = z.y - cy;
      const warn = z.warning ?? .76;
      const hot = t >= warn;
      const color = fx.row.color;
      const age = hot ? t - warn : t / warn;
      const fade = hot ? Math.max(.1, .9 - age * 2.7) : .32 + .24 * (Math.floor(t * 13) % 2);
      if (z.shape === 'rect') {
        px.rect(P, x - z.rx, y - z.ry, z.rx * 2, z.ry * 2, color, hot ? fade * .42 : .13);
        px.line(P, x - z.rx, y, x + z.rx, y, color, fade, hot ? 3 : 1);
      } else {
        px.ellipse(P, x - z.rx, y - z.ry, x + z.rx, y + z.ry, hot ? color : null, color, hot ? 2 : 1, fade);
      }
      for (let i = 0; i < 6; i++) {
        const phase = (age * .82 + i / 6) % 1;
        const dx = (i - 2.5) * z.rx / 3;
        const py = fx.row.form === 'rain' ? y - 58 * (1 - phase) : y - phase * 25;
        const d = hot ? 3 : 1 + i % 2;
        px.rect(P, x + dx, py, d, d + (fx.row.form === 'rain' ? 4 : 0), i % 3 ? color : '#fff4da', fade);
      }
      const spread = Math.round(age * 22);
      switch (fx.row.form) {
        case 'bubbles':
          px.ellipse(P, x - 9 - spread, y - 22 - spread, x + 9 + spread, y - 5,
            null, color, 2, fade);
          px.rect(P, x - 6 - spread, y - 18 - spread, 3, 2, '#fff7f0', fade);
          if (hot) px.line(P, x - 15 - spread, y - 10, x + 15 + spread, y - 10, '#ffe6d0', fade, 2);
          break;
        case 'disc': {
          const cy = y - 13 - Math.round(age * 18);
          for (const dx of [-12, 13]) {
            px.ellipse(P, x + dx - 9, cy - 5, x + dx + 9, cy + 5, color, '#e9e8fa', 1, fade);
            px.rect(P, x + dx - 2, cy - 1, 4, 2, '#322d47', fade);
            px.line(P, x + dx + 3, cy, x + dx + 7, cy - 2, '#ffffff', fade);
          }
          break;
        }
        case 'lift':
          for (let i = -2; i <= 2; i++) {
            const dx = i * 8;
            const height = Math.round(age * (24 + Math.abs(dx)));
            px.rect(P, x + dx, y - height, 3 + Math.abs(i), 3, color, fade);
            if (hot) px.line(P, x + dx * 2, y + 1, x + dx, y - 29, '#d9f4cb', fade, 1);
          }
          break;
        case 'accelerate':
          for (let i = 0; i < 4; i++) {
            const offset = ((i * 43 + Math.round(t * 240)) % (z.rx * 2)) - z.rx;
            px.line(P, x + offset - 17, y - 11 + 3 * i, x + offset, y - 12 + 3 * i,
              i % 2 ? color : '#fff7de', fade, hot ? 2 : 1);
          }
          break;
        case 'erase':
          for (let i = 0; i < 5; i++) {
            const dx = Math.round((i - 2) * (9 + 4 * age)), yy = y - 8 - i * 6;
            px.line(P, x - 23 + dx, yy, x + 23 - dx, yy - 7, i % 2 ? '#fff0e9' : color, fade, 2);
          }
          break;
        default:
          break;
      }
    }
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
    if (!cue || c.t - cue.time >= .92 || !G.f12) return;
    const stamp = G.f12.bake(cue.name, '#fff4da', { outline: '#1d1329' });
    const x = Math.round((G.UW - stamp.width) / 2), y = G.hud?.steps ? 92 : 67;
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

  G.enemyUltimate = { register: add, target, profile, charge, onEnergy, spend, tick, tryCast, timeStrike, draw, gauge, banner, sealed };
})();
