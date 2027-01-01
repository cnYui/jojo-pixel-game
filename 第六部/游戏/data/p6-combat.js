// 第六部战斗规则：主角差异技能（安娜苏潜地、天气预报蓄力随机天气、狂风暴雨全屏蜗牛）、敌方招式与状态驱动。
'use strict';
(() => {
  const G = window.G, tune = window.P6_MOVES;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const valid = a => a && !a.dead && !a.remove && a.hp > 0;
  const playerVisible = p => valid(p) && !p.untargetable;
  const reach = tune.reach.skill / 2, depth = tune.lane.skill / 2;
  const profile = a => G.enemyUltimate.profile(a);
  const tint = a => profile(a)?.color || '#87cdea';

  let zoneUid = 0;
  const BLOOD_PAL = ['#350711', '#5e0c1b', '#931327', '#c71e33', '#f2384a', '#ff8a7a'];
  const OXYGEN_PAL = ['#0d3848', '#146078', '#2298b8', '#52d6ec', '#a8f6ff', '#ffffff'];
  const DIVER_PAL = ['#2a0c32', '#541a5e', '#8e329c', '#d882d6', '#f6ccf8', '#ffffff'];
  const GALE_PAL = ['#163648', '#2c6684', '#58a8cc', '#9be4ff', '#dcf8ff', '#ffffff'];
  const STRING_PAL = ['#163848', '#2a7290', '#55bbdf', '#8ae8ff', '#d6faff', '#ffffff'];
  const hwBlit = (P, key, id, t, o, cx, cy) => !!(window.JojoFx?.syncAndBlit?.(P, key, id, t, o, cx, cy));

  const WEATHER_KINDS = ['gale', 'rain', 'fog', 'lightning', 'oxygen', 'hail'];
  const WEATHER_NAMES = {
    gale: '狂风!',
    rain: '暴雨积水!',
    fog: '浓雾伪装!',
    lightning: '落雷!',
    oxygen: '高压纯氧!',
    hail: '冰雹暴雪!',
  };

  function drop(P, x, y, s) {
    const px = G.px, c = s.colour, dx = Math.cos(s.ang), dy = Math.sin(s.ang);
    px.line(P, x - dx * 12, y - dy * 12, x, y, c, .55, 2);
    px.disc(P, x, y, 3, '#1c253c');
    px.disc(P, x, y, 2, c);
    px.rect(P, x - 1, y - 1, 2, 1, '#f0ffff');
  }

  // 选招时锁定落点。攻击跟随预警的世界坐标，玩家离开标记就能躲开。
  function danger(a, c, m) {
    const b = c.player, kind = m.kind, r = m.radius, form = profile(a)?.form;
    const h = {
      shape: 'ellipse', x: b.x, y: b.y, rx: Math.max(12, r * .58), ry: 10,
      ownerPhase: a.phaseI, warn: a.tele.dur, dur: .19, dmg: m.dmg, push: 9,
      customWarn: true, standFx: form, accent: tint(a), tag: 'p6_' + kind, sfx: 'whoosh',
    };
    if (kind === 'line' || kind === 'wave') {
      const [lo, hi] = c.spec.arena, end = clamp(a.x + a.facing * r, lo, hi);
      const x0 = kind === 'line' ? Math.min(a.x, end) : Math.max(lo, b.x - r);
      const x1 = kind === 'line' ? Math.max(a.x, end) : Math.min(hi, b.x + r);
      const y = kind === 'line' ? a.y : b.y;
      Object.assign(h, {
        shape: 'rect', x: (x0 + x1) / 2, y, rx: (x1 - x0) / 2, ry: 6, x0, x1, y0: y - 6, y1: y + 6,
        standFx: form === 'accelerate' ? 'accelerate' : 'lanes',
      });
    } else if (kind === 'pull' || kind === 'ring') {
      const gravity = form === 'lift';
      Object.assign(h, {
        x: a.x, y: a.y, rx: r, ry: kind === 'pull' ? 22 : 16,
        push: kind === 'pull' ? -26 : 15, standFx: kind === 'pull' ? 'pull' : gravity ? 'lift' : 'rings',
      });
      if (gravity && kind === 'ring') h.launch = { z: 17, t: .34 };
    } else if (kind === 'mine') {
      Object.assign(h, { standFx: 'pool', dur: 1.15, root: .32 });
    } else if (kind === 'trap') {
      if (form === 'walls') h.root = .46;
      if (form === 'accelerate') h.standFx = 'rain';
    } else if (kind === 'aim') {
      h.standFx = ({ accelerate: 'rain', walls: 'rings', cross: 'rings', lift: 'rain' })[form] || form;
      if (a.cid === 'p6_johngalli') h.standFx = 'cross';
    }
    return h;
  }

  const BOSS_STANDS = {
    'pucci-whitesnake': 'whitesnake',
    'whitesnake': 'whitesnake',
    'pucci-cmoon': 'cmoon',
    'pucci-heaven': 'made_in_heaven',
    'pucci-heaven-sea': 'made_in_heaven',
  };

  function enemyMove(boss, move, index) {
    const id = 'P6_' + boss.id.replace(/-/g, '_').toUpperCase() + '_' + index;
    const wind = Math.max(.18, move.windup || .65), r = (move.range || 72) / 2;
    const m = {
      slot: 'enemy', body: 'attack', kind: move.kind, radius: r, melee: false,
      stand: move.kind === 'rush' ? 'box_rush' : 'box_jab', standDx: 16,
      warn: { tier: wind > .55 ? 'W2' : 'W1', dur: wind }, active: [wind, wind + .1], dur: wind + .45,
      dmg: move.damage || 8, cd: move.cooldown || 1.4, push: move.push ?? 8, sfx: 'whoosh', sfxHit: 'punch',
    };
    if (move.kind === 'rush') {
      m.range = [0, r + 7];
      m.warn.tier = 'W4';
      m.warn.path = (a, c) => {
        const [lo, hi] = c.spec.arena;
        return [[a.x, a.y], [clamp(a.x + a.facing * r, lo, hi), c.player.y]];
      };
      m.dash = { dist: r, time: .39, w: 8, line: true };
      m.guard = 'pierce';
    } else if (move.kind === 'swarm' || move.kind === 'shot' || move.kind === 'ranged') {
      const count = move.n || 3;
      const spd = move.speed || 138;
      m.range = move.rangeArr || [0, Math.max(150, 2.2 * r)];
      m.fireAt = move.fireAt || [wind];
      m.shot = {
        n: count, spread: move.spread ?? 9, speed: spd, range: Math.max(150, 2 * r), hitR: [5, 6, 15],
        dmg: m.dmg, colour: move.color || boss.color || '#aeeeff', reflect: true, draw: drop,
        push: move.push ?? 6,
      };
      m.warn.tier = 'W4';
      m.warn.path = (a, c) => [[a.x, a.y], [c.player.x, c.player.y]];
      m.shotFrom = a => ({ x: a.x + (a.facing || 1) * 10, y: a.y, z: 14 });
      m.shotMod = a => {
        const path = a._telePath;
        if (!path) return { ang: a.facing < 0 ? Math.PI : 0, colour: tint(a) };
        const [[x, y], [u, v]] = path;
        return { ang: Math.atan2(v - y, u - x), colour: tint(a) };
      };
    } else {
      if (['line', 'pull', 'ring'].includes(move.kind)) m.range = [0, r];
      if (move.kind === 'line') m.cond = (a, b, c) => Math.abs(a.y - c.player.y) <= 6;
      m.hazardAt = 0;
      m.hazard = danger;
    }
    if (move.isSkill) m.isSkill = true;
    G.MOVES[id] = m;
    return id;
  }

  function bossKit(boss) {
    let next = 0;
    const register = move => enemyMove(boss, move, next++);
    const moves = boss.moves.map(register);
    if (boss.iSkill) moves.push(register(Object.assign({ isSkill: true }, boss.iSkill)));
    // 阶段由 fight.js 顺序触发。按血量再找第一个阈值会永远停在第二阶段。
    const phases = (boss.phases || []).map(p => ({
      at: p.below, name: p.name, set: { moves: [...p.moves, ...(p.iSkill ? [Object.assign({ isSkill: true }, p.iSkill)] : [])].map(register) },
    }));
    const kit = {
      hp: boss.hp, speed: boss.speed || 48, standId: BOSS_STANDS[boss.id] || null, moves, phases,
      brawl: boss.brawl || null,
      brain(a, dt, c) {
        if (!dt || a.rootT > 0 || a.mem?.snailUntil > c.t || a.stunT > 0) return true;
        if (!playerVisible(c?.player)) {
          if (a.tele) a.tele = null;
          a.mem.confusedUntil = Math.max(a.mem.confusedUntil || 0, c.t + .3);
          const dir = (Math.floor(c.t * 1.4) % 2 ? 1 : -1);
          a.facing = dir;
          G.combat.walkTo(a, a.x + dir * 8, a.y, dt * .35, Math.min(22, a.speed || 32));
          return true;
        }
        const b = c.player;
        a.facing = b.x >= a.x ? 1 : -1;
        if (a.cool <= 0 && G.combat.tokens() < 2) {
          const id = G.AI.pickMove(a, c);
          if (id) { G.AI.tele(a, id, { target: b }); a.cool = boss.aiCool || .7; return true; }
        }
        if (Math.abs(a.x - b.x) > 24 || Math.abs(a.y - b.y) > 4) {
          G.combat.walkTo(a, b.x - a.facing * 24, b.y, dt, a.speed);
        }
        return true;
      },
    };
    (G.P6_ENEMY_KITS ||= {})[boss.id] = kit;
    return kit;
  }

  function field(a, c, form, rx, ry, warn, dur, dmg, extra = {}) {
    const b = c.boss, aimed = valid(b) && Math.abs(b.x - a.x) <= reach && Math.abs(b.y - a.y) <= depth;
    const x = aimed ? b.x : clamp(a.x + a.facing * 35, ...c.spec.arena);
    return {
      x, y: aimed ? b.y : a.y, shape: 'ellipse', rx, ry, warn, dur, dmg, push: 3, slot: 'technique',
      standFx: form, customWarn: true, accent: G.P6_ROSTER[a.cid]?.[4] || '#9be4ff', energy: 4, tag: 'p6_hero', ...extra,
    };
  }
  const charge = (a, c) => field(a, c, 'charge', 24, 13, .47, .2, tune.damage.anasuiCharge,
    { launch: { z: 15, t: .34 }, sfx: 'punch_heavy', fxHit: 'heavy' });

  function techniqueMove(id, accent) {
    const m = {
      body: 'skill', slot: 'technique', stand: 'pose', standDx: 16, accent, energy: 5,
      _ck: true, reach: [0, reach], depth, dmg: tune.damage.skill, push: 5, active: [.14, .26], dur: .45,
      sfx: 'whoosh', sfxHit: 'punch_heavy', fxHit: 'heavy',
    };
    switch (id) {
      case 'jolyne':
        Object.assign(m, {
          stand: 'thread', root: .75, rootBoss: .56, rootImmune: .8,
          onStart(a, c) { if (c.boss?.cid === 'p6_pucci-cmoon') a.mem.mobius = c.t + .85; },
        });
        break;
      case 'ermes':
        m.reach = [0, 42];
        m.dmg = 12;
        m.onHit = (a, b, c, r) => { if (!r.guard && valid(b)) c.data.sticker = { owner: a, target: b, until: c.t + 4 }; };
        break;
      case 'ff':
        Object.assign(m, {
          melee: false, stand: 'punch', fireAt: [.12], shotFrom: a => ({ x: a.x + a.facing * 9, y: a.y, z: 15 }),
          shot: { colour: accent, n: 3, spread: 7, draw: drop, range: 148, speed: 192, dmg: 8, push: 3, energy: 2, hitR: [5, 7, 15] },
        });
        break;
      case 'weather':
      case 'heavy_weather':
        Object.assign(m, { melee: false, dur: .28, active: [.1, .2] });
        break;
      case 'anasui':
        Object.assign(m, { melee: false, dmg: 30, launch: { z: 16, t: .34 }, dur: .36, active: [.06, .18] });
        break;
      case 'jotaro':
        Object.assign(m, { stand: 'finger', reach: [0, 90], depth: 10, active: [.09, .22], push: 21, dmg: 21 });
        break;
      case 'emporio':
        Object.assign(m, {
          melee: false,
          hazard: (a, c) => field(a, c, 'oxygen', tune.reach.airSkill / 4, 19, .14, 1.32,
            tune.damage.airSkill / 4, { once: false, tick: .35, push: 0, energy: 1 }),
        });
        break;
    }
    return m;
  }

  // ---------- 安娜苏：潜入地面潜行 + 破土突袭 ----------
  function enterAnasuiDive(c, a) {
    a.mem.baseSpeed ||= a.speed || 66;
    a.atk = null;
    a.state = 'idle';
    a.alpha = 0;
    a.untargetable = true;
    a.iframe = Math.max(a.iframe || 0, .2);
    a.speed = a.mem.baseSpeed * 1.32;
    a.stand?.hide?.();
    c.data.diver = {
      active: true, owner: a, startT: c.t, until: c.t + 2.6, nextRipple: c.t,
    };
    G.audio?.sfx?.('dodge');
    if (window.JojoFx?.has?.('water/ripples')) {
      (c.data.bloodFx ||= []).push({
        uid: ++zoneUid, fxId: 'water/ripples', x: a.x, y: a.y,
        scale: 0.42, startT: c.t, until: c.t + 0.7, palette: DIVER_PAL,
      });
    } else {
      G.combat.fxAt('shockwave', { x: a.x, y: a.y - 2, r_max: 24, colour: '#e492e2' }, a, .26);
    }
    G.uifx?.sfx?.('潜地!', a, { size: 32 });
  }

  function surfaceAnasui(c) {
    const dv = c.data.diver;
    if (!dv?.active) return;
    const a = dv.owner;
    delete c.data.diver;
    if (!a || a.dead || a.remove) return;
    a.alpha = 1;
    a.untargetable = false;
    a.speed = a.mem.baseSpeed || 66;
    a.iframe = Math.max(a.iframe || 0, .35);
    a.mem.skillUntil = c.t + 1.5;
    a.stand?.summon?.({ instant: true, sfx: false });
    a.stand?.act?.('box_upper', { dx: 18 });
    if (window.JojoFx?.has?.('impacts/ground-slam')) {
      (c.data.bloodFx ||= []).push({
        uid: ++zoneUid, fxId: 'impacts/ground-slam', x: a.x, y: a.y + 2,
        scale: 0.46, startT: c.t, until: c.t + 0.75, palette: DIVER_PAL,
      });
    } else {
      G.combat.fxAt('shockwave', { x: a.x, y: a.y - 8, r_max: 44, colour: '#f6ccf8' }, a, .32);
    }
    G.combat.fxAt('burst', {
      x: a.x, y: a.y - 12, n: 12, speed: 58, gravity: 45, colours: ['#e492e2', '#f6ccf8', '#ffffff'], size: 2,
    }, a, .34);
    G.audio?.sfx?.('punch_heavy');
    const move = {
      dmg: 30, push: 16, launch: { z: 16, t: .34 }, slot: 'technique', energy: 8,
      sfxHit: 'punch_heavy', fxHit: 'heavy', accent: '#e492e2', word: 'DIVE!',
    };
    let hitAny = false;
    for (const e of c.enemies()) {
      if (!valid(e) || e.untargetable) continue;
      if (Math.abs(e.x - a.x) <= 46 && Math.abs(e.y - a.y) <= 20) {
        a.facing = e.x >= a.x ? 1 : -1;
        G.combat.hit(a, e, move);
        hitAny = true;
      }
    }
    if (hitAny) G.shake(3, .16);
    G.combat.startMove(a, { body: 'attack', stand: 'box_upper', dur: .34, active: [.04, .18], melee: false, dmg: 0, energy: 0 });
  }

  // ---------- 天气预报：蓄力扩大范围 + 6 种真实随机天气 ----------
  function startWeatherCharge(c, a) {
    a.atk = null;
    a.state = 'skill';
    a.play?.('skill');
    a.stand?.act?.('pose', { hold: true, dx: 14 });
    const [lo, hi] = c.spec.arena;
    const b = valid(c.boss) && Math.abs(c.boss.x - a.x) <= 135 ? c.boss : null;
    const x = b ? b.x : clamp(a.x + (a.facing || 1) * 44, lo + 12, hi - 12);
    const y = b ? b.y : a.y;
    c.data.weatherCharge = {
      active: true, owner: a, t: 0, maxT: 1.5, x, y,
    };
  }

  function releaseWeatherSkill(c) {
    const ch = c.data.weatherCharge;
    if (!ch?.active) return;
    const a = ch.owner;
    delete c.data.weatherCharge;
    if (!valid(a)) return;
    const ratio = clamp(ch.t / ch.maxT, 0, 1);
    const scale = 1 + ratio * 1.45;
    const rx = Math.round(42 * scale), ry = Math.round(14 + ratio * 10);
    const x = ch.x, y = ch.y;

    const pool = WEATHER_KINDS.filter(k => k !== c.data.lastWeatherKind);
    const kind = pool[Math.floor(Math.random() * pool.length)];
    c.data.lastWeatherKind = kind;
    c.data.lastWeatherRadius = rx;
    a.mem.skillUntil = c.t + 1.85;
    G.uifx?.sfx?.(WEATHER_NAMES[kind], a, { size: 34 });

    const zones = (c.data.weatherZones ||= []);
    const uid = ++zoneUid;
    const activeEnemies = c.enemies().filter(e => valid(e) && !e.untargetable);
    const inside = e => Math.hypot((e.x - x) / Math.max(rx, 1), (e.y - y) / Math.max(ry + 8, 1)) <= 1.05;

    if (kind === 'gale') {
      // 狂风：横向风压 + 敌人移速大幅变慢
      zones.push({ uid, kind: 'gale', owner: a, x, y, rx, ry, dir: a.facing || 1, startT: c.t, until: c.t + 4.5 });
      G.audio?.sfx?.('whoosh');
      for (const e of activeEnemies) {
        if (inside(e)) {
          e.mem.baseSpeed ||= e.speed || 38;
          e.mem.windSlowUntil = c.t + 4.5;
          G.combat.hit(a, e, { dmg: 14, push: 24, slot: 'technique', energy: 5, accent: '#9be4ff', sfxHit: 'whoosh' });
        }
      }
    } else if (kind === 'rain') {
      // 暴雨：降雨 + 生成真实持久积水洼，令敌人移动产生惯性打滑
      zones.push({ uid, kind: 'rain', puddle: true, owner: a, x, y, rx, ry: ry + 4, startT: c.t, until: c.t + 5.8 });
      G.audio?.sfx?.('splash');
      for (const e of activeEnemies) {
        if (inside(e)) {
          e.mem.wetUntil = c.t + 5.8;
          G.combat.hit(a, e, { dmg: 10, push: 6, slot: 'technique', energy: 4, accent: '#7ec8ff' });
        }
      }
    } else if (kind === 'fog') {
      // 浓雾伪装：覆盖主角附近，主角隐入雾中导致敌人丧失攻击目标，同时施放轻度雾压冲击
      const fxX = a.x, fxY = a.y;
      const fogRx = Math.round(Math.max(rx, 52));
      const isPucci = c.enemies().some(e => valid(e) && e.cid?.startsWith('p6_pucci-'));
      const fogDur = isPucci ? 2.2 : 4.2;
      zones.push({ uid, kind: 'fog', owner: a, x: fxX, y: fxY, rx: fogRx, ry: ry + 8, startT: c.t, until: c.t + fogDur });
      G.audio?.sfx?.('whoosh');
      for (const e of activeEnemies) {
        if (e.tele) e.tele = null;
        e.mem.confusedUntil = Math.max(e.mem.confusedUntil || 0, c.t + (isPucci ? 1.0 : 1.6));
        if (Math.abs(e.x - fxX) <= fogRx + 14 && Math.abs(e.y - fxY) <= ry + 14) {
          G.combat.hit(a, e, { dmg: 12, push: 4, slot: 'technique', energy: 4, accent: '#e4f8ff' });
        }
      }
    } else if (kind === 'lightning') {
      // 雷电：落雷劈中范围内（或就近扩充）敌人，造成高伤 + 短暂麻痹
      const targets = activeEnemies.filter(e => inside(e));
      if (!targets.length && activeEnemies.length) {
        const nearest = activeEnemies.slice().sort((u, v) => Math.abs(u.x - x) - Math.abs(v.x - x))[0];
        if (Math.abs(nearest.x - x) <= rx + 36) targets.push(nearest);
      }
      const strikeX = targets[0] ? targets[0].x : x;
      zones.push({ uid, kind: 'lightning', owner: a, x: strikeX, y, rx, ry, targets: targets.map(t => ({ x: t.x, y: t.y })), startT: c.t, until: c.t + .7 });
      G.audio?.sfx?.('thunder');
      G.flash?.(.14, .45);
      G.shake?.(4, .22);
      for (const e of targets) {
        e.stunT = Math.max(e.stunT || 0, .75);
        G.combat.hit(a, e, { dmg: 24, push: 8, slot: 'technique', energy: 8, fxHit: 'heavy', sfxHit: 'thunder', accent: '#fff478' });
        G.combat.fxAt('burst', { x: e.x, y: e.y - 14, n: 12, speed: 60, gravity: 35, colours: ['#fff478', '#ffffff', '#88d8ff'], size: 2 }, a, .32);
      }
    } else if (kind === 'oxygen') {
      // 高压氧气：生成持续扣血的纯氧高压气泡区（封顶 3.2s × 0.4s = 8 跳 × 4 = 32 总伤）
      zones.push({ uid, kind: 'oxygen', owner: a, x, y, rx, ry, nextTick: c.t + .12, startT: c.t, until: c.t + 3.2 });
      G.audio?.sfx?.('glint');
    } else if (kind === 'hail') {
      // 冰雹暴雪：连砸冰雹伤害 + 生成真实积雪地面区，令敌人滑倒难停
      zones.push({ uid, kind: 'hail', snow: true, owner: a, x, y, rx, ry: ry + 4, nextTick: c.t + .05, hailHits: 4, startT: c.t, until: c.t + 5.8 });
      G.audio?.sfx?.('whoosh');
    }
    G.combat.startMove(a, { body: 'skill', stand: 'pose', dur: .28, active: [.04, .18], melee: false, dmg: 0, energy: 0 });
  }

  // ---------- 天气预报 · 狂风暴雨（Heavy Weather）U 必杀：全场景 3 秒蜗牛异化 ----------
  async function runHeavyWeatherUltimate(p, C, opts = {}) {
    const fight = G.world?.fight;
    if (!fight) return;
    C.stand('intro', { dx: 10, hold: true, dur: .42 });
    G.flash?.(.22, .65);
    G.shake?.(4, .28);
    G.audio?.sfx?.('thunder');
    await C.wait(.36);
    if (!C.valid() || G.world?.fight !== fight) return;

    const c = fight;
    const until = c.t + 3.0;
    const [lo, hi] = c.spec.arena;
    const rainSnails = [];
    for (let i = 0; i < 18; i++) {
      rainSnails.push({
        x: lo + ((hi - lo) * (i + .5)) / 18,
        y: 120 + (i % 5) * 6,
        dir: i % 2 ? 1 : -1,
        speed: 4 + (i % 3) * 2,
        phase: i * .6,
      });
    }
    c.data.heavyWeatherFx = { until, startT: c.t, critters: rainSnails, color: opts.shockColor || '#ffe478' };
    G.uifx?.sfx?.('HEAVY WEATHER!', p, { size: 36 });

    for (const e of c.enemies()) {
      if (!valid(e)) continue;
      e.tele = null;
      e.atk = null;
      e._counter = false;
      if (e.mem?.dash) e.mem.dash = null;
      e.cool = 1.2;
      const snailDur = e.cid?.startsWith('p6_pucci-') ? 1.7 : 3.0;
      const eUntil = c.t + snailDur;
      e.mem.snailSavedAlpha = e.alpha == null ? 1 : e.alpha;
      e.mem.snailUntil = eUntil;
      e.alpha = 0;
      e.stand?.hide?.();
      e.stunT = Math.max(e.stunT || 0, snailDur);
      G.combat.hit(p, e, { dmg: 18, push: 0, slot: 'special', energy: 0, stop: 0, fxHit: 'heavy', accent: '#ffe478' });
      e.alpha = 0;
      e.state = 'idle';
      e.stunT = Math.max(e.stunT || 0, snailDur);
      if (!window.JojoFx?.has?.('impacts/crit-hit')) {
        G.combat.fxAt('shockwave', { x: e.x, y: e.y - 10, r_max: 26, colour: '#ff90d8' }, p, .35);
      }
    }
    // 立刻将操作权交还给玩家，让玩家在蜗牛状态期间自由行动/连击
    if (C && C.releaseCine) C.releaseCine();
    else {
      const w = G.world;
      if (w?.cine?.by === 'special-run') w.cine = null;
    }
    if (p.state === 'special') { p.state = 'idle'; p.hold = false; p.play?.('idle'); }
  }

  function technique(c) {
    const a = c.player, id = G.KITS[a.cid]?.technique;
    if (a.cid === 'anasui' && c.data.diver?.active) {
      surfaceAnasui(c);
      return true;
    }
    if ((a.cid === 'weather' || a.cid === 'heavy_weather') && c.data.weatherCharge?.active) {
      return true;
    }
    if (!id || a.mem.skillUntil > c.t) return true;
    if (a.cid === 'anasui') {
      enterAnasuiDive(c, a);
      return true;
    }
    if (a.cid === 'weather' || a.cid === 'heavy_weather') {
      startWeatherCharge(c, a);
      return true;
    }
    const mark = c.data.sticker, m = G.MOVES[id];
    let move = id;
    if (a.cid === 'ermes' && mark?.owner === a && mark.until > c.t && valid(mark.target)) {
      // 第二次按键只结算被标记的对象，离场、换波或倒地后不能打到别的敌人。
      move = {
        ...m, melee: false, hazard() {
          if (c.data.sticker !== mark || !valid(mark.target)) return;
          delete c.data.sticker;
          G.combat.hit(a, mark.target, { ...m, dmg: tune.damage.ermesSnap, push: 20 });
          if (window.JojoFx?.has?.('impacts/crit-hit')) {
            (c.data.bloodFx ||= []).push({
              uid: ++zoneUid, fxId: 'impacts/crit-hit', x: mark.target.x, y: mark.target.y - 12,
              scale: 0.36, startT: c.t, until: c.t + 0.55, palette: null,
            });
          } else {
            G.combat.fxAt('shockwave', { x: mark.target.x, y: mark.target.y - 16, r_max: 28, colour: m.accent }, a, .28);
          }
        },
      };
    } else if (a.cid === 'ff' && c.boss?.cid === 'p6_kenzo') {
      move = { ...m, hazard: charge };
    }
    a.mem.skillUntil = c.t + (a.cid === 'jotaro' ? 1.8 : a.cid === 'emporio' ? 1.65 : tune.cooldown.skill);
    if (c.boss?.cid === 'p6_rikiel') c.data.cold = 0;
    G.combat.startMove(a, move);
    return true;
  }

  function primary(a, c) {
    if (a?.cid === 'anasui' && c?.data?.diver?.active) {
      surfaceAnasui(c);
      return true;
    }
    if ((a?.cid === 'weather' || a?.cid === 'heavy_weather') && c?.data?.weatherCharge?.active) {
      releaseWeatherSkill(c);
      return true;
    }
    return false;
  }

  function restoreSnail(e, c) {
    if (!e?.mem?.snailUntil) return;
    e.alpha = e.mem.snailSavedAlpha == null ? 1 : e.mem.snailSavedAlpha;
    delete e.mem.snailUntil;
    delete e.mem.snailSavedAlpha;
    if (!e.dead && !e.remove && e.hp > 0) {
      e.stunT = 0;
      e.state = 'idle';
      e.stand?.summon?.({ instant: true, sfx: false });
      if (window.JojoFx?.has?.('arcane/blink-out')) {
        (c.data.bloodFx ||= []).push({
          uid: ++zoneUid, fxId: 'arcane/blink-out', x: e.x, y: e.y - 8,
          scale: 0.35, startT: c.t, until: c.t + 0.55, palette: null,
        });
      } else {
        G.combat.fxAt('shockwave', { x: e.x, y: e.y - 10, r_max: 20, colour: '#aeeeff' }, e, .24);
      }
    }
  }

  function skillTick(c, dt) {
    const data = c.data, a = c.player, w = G.world;
    if (data.sticker && (data.sticker.until <= c.t || !valid(data.sticker.target))) delete data.sticker;
    for (const actor of G.party.members) {
      if (actor.mem.discSealUntil && !G.enemyUltimate.sealed(actor)) {
        delete actor.mem.discSealUntil;
        if (actor.visible && valid(actor)) actor.stand?.summon({ instant: true, sfx: false });
      }
    }

    // 1. 安娜苏潜地逻辑与敌人丢目标
    if (data.diver?.active) {
      const dv = data.diver;
      if (dv.owner !== a || !valid(a) || !w.combat) {
        if (dv.owner) {
          dv.owner.alpha = 1;
          dv.owner.untargetable = false;
          if (dv.owner.mem.baseSpeed) dv.owner.speed = dv.owner.mem.baseSpeed;
        }
        delete data.diver;
      } else {
        a.alpha = 0;
        a.untargetable = true;
        a.iframe = Math.max(a.iframe || 0, .15);
        a.stand?.hide?.();
        if (c.t >= dv.nextRipple) {
          dv.nextRipple = c.t + .22;
          G.combat.fxAt('glint', { x: a.x, y: a.y, size: 5, colour: '#e492e2' }, a, .18);
        }
        if (G.input.hit('ok') || c.t >= dv.until) {
          surfaceAnasui(c);
        }
      }
    }

    // 2. 天气预报长按蓄力扩大范围
    if (data.weatherCharge?.active) {
      const ch = data.weatherCharge;
      if (ch.owner !== a || !valid(a) || !w.combat) {
        delete data.weatherCharge;
      } else {
        const [lo, hi] = c.spec.arena;
        const b = valid(c.boss) && Math.abs(c.boss.x - a.x) <= 135 ? c.boss : null;
        ch.x = b ? b.x : clamp(a.x + (a.facing || 1) * 44, lo + 12, hi - 12);
        ch.y = b ? b.y : a.y;
        if (G.input.isDown('technique')) {
          ch.t = Math.min(ch.maxT, ch.t + dt);
          a.state = 'skill';
        } else {
          releaseWeatherSkill(c);
        }
      }
    }

    // 3. 场上持续天气区域与效果结算（暴雨积水打滑、冰雹降雪打滑、浓雾隐身、狂风减速、纯氧毒伤）
    const zones = data.weatherZones || [];
    let playerInFog = false;
    for (let i = zones.length - 1; i >= 0; i--) {
      const z = zones[i];
      if (c.t >= z.until) { zones.splice(i, 1); continue; }
      const enemies = c.enemies().filter(e => valid(e));
      const inZone = e => Math.hypot((e.x - z.x) / Math.max(z.rx, 1), (e.y - z.y) / Math.max(z.ry + 6, 1)) <= 1.05;

      if (z.kind === 'fog' && valid(a) && Math.hypot((a.x - z.x) / Math.max(z.rx + 18, 1), (a.y - z.y) / Math.max(z.ry + 10, 1)) <= 1) {
        playerInFog = true;
      }
      if (z.kind === 'gale') {
        for (const e of enemies) if (inZone(e)) {
          e.mem.baseSpeed ||= e.speed || 38;
          e.mem.windSlowUntil = Math.max(e.mem.windSlowUntil || 0, c.t + .4);
        }
      }
      if (z.kind === 'oxygen' && c.t >= z.nextTick) {
        z.nextTick = c.t + .4;
        for (const e of enemies) if (inZone(e)) {
          G.combat.hit(z.owner, e, { dmg: 4, push: 0, slot: 'technique', energy: 1, accent: '#9be4ff', stop: 0 });
        }
      }
      if (z.kind === 'hail' && z.hailHits > 0 && c.t >= z.nextTick) {
        z.hailHits--;
        z.nextTick = c.t + .35;
        G.combat.fxAt('burst', { x: z.x, y: z.y - 28, n: 10, speed: 68, gravity: 110, colours: ['#eefcff', '#9be4ff'], size: 2 }, z.owner, .3);
        for (const e of enemies) if (inZone(e)) {
          G.combat.hit(z.owner, e, { dmg: 6, push: 2, slot: 'technique', energy: 2, accent: '#dff8ff', sfxHit: 'punch' });
        }
      }
      if (z.puddle || z.snow) {
        for (const e of enemies) if (inZone(e)) {
          e.mem[z.snow ? 'snowUntil' : 'wetUntil'] = Math.max(e.mem[z.snow ? 'snowUntil' : 'wetUntil'] || 0, c.t + .45);
        }
      }
    }

    // 浓雾遮蔽与散雾恢复（不干扰安娜苏潜地）
    if (!data.diver?.active && valid(a)) {
      if (playerInFog) {
        data._fogHidden = true;
        a.untargetable = true;
      } else if (data._fogHidden) {
        delete data._fogHidden;
        a.untargetable = false;
      }
    }

    // 4. 狂风暴雨全屏演出计时
    if (data.heavyWeatherFx) {
      if (c.t >= data.heavyWeatherFx.until) {
        delete data.heavyWeatherFx;
      } else {
        for (const cr of data.heavyWeatherFx.critters) {
          cr.x += cr.dir * cr.speed * dt;
          if (cr.x < c.spec.arena[0]) cr.dir = 1;
          if (cr.x > c.spec.arena[1]) cr.dir = -1;
        }
      }
    }

    // 5. 每帧结算敌人身上的天气状态：狂风减速 / 积水积雪物理打滑 / 3秒蜗牛异化禁锢
    for (const e of c.enemies()) {
      if (!e || e.remove || e.dead) continue;
      e.mem ||= {};
      if (e.mem.baseSpeed == null) e.mem.baseSpeed = e.speed || 38;
      if (e.mem.snailUntil) {
        if (c.t >= e.mem.snailUntil || e.hp <= 0) {
          restoreSnail(e, c);
        } else {
          e.alpha = 0;
          e.tele = null;
          e.atk = null;
          e._counter = false;
          if (e.mem.dash) e.mem.dash = null;
          e.cool = Math.max(e.cool || 0, .6);
          e.stunT = Math.max(e.stunT || 0, e.mem.snailUntil - c.t);
          e.stand?.hide?.();
          e.mem.lastX = e.x;
          e.mem.lastY = e.y;
          continue;
        }
      }

      // 狂风减速
      if ((e.mem.windSlowUntil || 0) > c.t) e.speed = e.mem.baseSpeed * .36;
      else e.speed = e.mem.baseSpeed;

      // 暴雨积水 / 冰雹积雪物理惯性打滑
      const onSnow = (e.mem.snowUntil || 0) > c.t;
      const onWet = (e.mem.wetUntil || 0) > c.t;
      if (e.mem.lastX != null && dt > 1e-4) {
        const vx = (e.x - e.mem.lastX) / dt, vy = (e.y - e.mem.lastY) / dt;
        if ((onSnow || onWet) && Math.hypot(vx, vy) > 4) {
          const factor = onSnow ? .82 : .64;
          e.mem.slipVx = (e.mem.slipVx || 0) * .55 + vx * factor * .45;
          e.mem.slipVy = (e.mem.slipVy || 0) * .55 + vy * factor * .45;
          e.mem.slippingUntil = c.t + .35;
        }
        if (Math.hypot(e.mem.slipVx || 0, e.mem.slipVy || 0) > 1.5) {
          w.move(e, e.mem.slipVx * dt, (e.mem.slipVy || 0) * dt);
          const decay = Math.exp(-dt * (onSnow ? 1.55 : 2.35));
          e.mem.slipVx *= decay;
          e.mem.slipVy *= decay;
        } else {
          e.mem.slipVx = 0;
          e.mem.slipVy = 0;
        }
      }
      e.mem.lastX = e.x;
      e.mem.lastY = e.y;
    }

    if (data.catch && !G.time.active) {
      const ball = data.catch;
      ball.time += dt;
      if (ball.time >= .85 && Math.abs(a.x - ball.x) <= 17 && G.input.hit('ok')) {
        ball.count++;
        G.combat.fxAt('glint', { x: a.x, y: a.y - 17, size: 8 }, a, .25);
        if (ball.count >= ball.goal) { c.end(); return; }
        ball.x = clamp(a.x + (ball.count % 2 ? -55 : 55), 42, 438); ball.time = 0;
      } else if (ball.time > 2.6) {
        ball.time = 0;
        if (valid(c.boss)) G.combat.hit(c.boss, a, { dmg: tune.damage.ballMiss, push: 5, slot: 'enemy' });
      }
    }
  }

  function drawSnailSprite(P, px, x, y, facing, t, large) {
    const dir = facing >= 0 ? 1 : -1;
    if (large) {
      const bob = Math.sin(t * 9) * .6;
      // 蜗牛腹足与粘液
      px.ellipse(P, x - 9, y - 3, x + 9, y + 2, '#d8f6dc', '#508866', 1, .95);
      // 彩虹渐变螺旋壳
      px.disc(P, x - dir * 2, y - 8 + bob, 6, '#e87cb8', 1);
      px.disc(P, x - dir * 2, y - 8 + bob, 4, '#ffd868', 1);
      px.disc(P, x - dir * 2, y - 8 + bob, 2, '#78e0ff', 1);
      // 头部与双触角
      px.disc(P, x + dir * 6, y - 4 + bob, 3, '#b8e8a8', 1);
      px.line(P, x + dir * 6, y - 6 + bob, x + dir * 9, y - 11 + bob, '#d8f8b8', 1, 1);
      px.line(P, x + dir * 5, y - 6 + bob, x + dir * 6, y - 11 + bob, '#d8f8b8', 1, 1);
      px.rect(P, x + dir * 8, y - 12 + bob, 2, 2, '#fff5a0');
      px.rect(P, x + dir * 5, y - 12 + bob, 2, 2, '#fff5a0');
    } else {
      // 全景漫天爬行的小蜗牛幻象
      px.ellipse(P, x - 4, y - 1, x + 4, y + 1, '#c8f0d8', null, 1, .9);
      px.disc(P, x - dir, y - 3, 2, '#ffa8dc', 1);
      px.rect(P, x + dir * 2, y - 4, 1, 2, '#fff4a0');
    }
  }

  function drawPixel(P, cx, cy, c) {
    const px = G.px, a = c.player, data = c.data, t = c.t;
    const x = a.x - cx, y = a.y - cy - (a.z || 0), color = G.P6_ROSTER[a.cid]?.[4] || '#ffffff';

    // 天气区域（优先使用 Patch pixelfx 精细像素气象与水面特效；无库时保留几何回退）
    for (const z of data.weatherZones || []) {
      const zx = z.x - cx, zy = z.y - cy, zt = Math.max(0, t - (z.startT || 0));
      const fade = clamp((z.until - t) / 0.45, 0, 1), idBase = 'p6w:' + (z.uid || z.kind);
      const areaScale = clamp(z.rx / 64, .46, 1.05);
      if (z.kind === 'rain') {
        const ok1 = hwBlit(P, idBase + ':p', 'water/rain-splash', zt, { x: z.x, y: z.y + 1, scale: areaScale * 0.72, alpha: 0.92 * fade, seed: z.uid || 3 }, cx, cy);
        const ok2 = hwBlit(P, idBase + ':r', 'weather/rain', zt, { x: cx + 160, y: cy + 170, scale: 1.0, alpha: 0.78 * fade, seed: (z.uid || 3) + 1 }, cx, cy);
        if (!ok1 && !ok2 && !window.JojoFx?.syncAndBlit) {
          for (let i = 0; i < 14; i++) {
            const rx0 = zx - z.rx + ((i * 37 + Math.floor(t * 70)) % Math.max(8, z.rx * 2));
            const ry0 = zy - 44 + ((i * 19 + t * 95) % 48);
            px.line(P, rx0, ry0, rx0 - 3, ry0 + 7, '#a8e4ff', .8, 1);
          }
        }
      } else if (z.kind === 'hail') {
        const ok1 = hwBlit(P, idBase + ':v', 'ice/blizzard-vortex', zt, { x: z.x, y: z.y, scale: areaScale * 0.72, alpha: 0.92 * fade, seed: z.uid || 5 }, cx, cy);
        const ok2 = hwBlit(P, idBase + ':s', 'weather/snow', zt, { x: z.x, y: z.y - 20, scale: areaScale * 0.58, alpha: 0.85 * fade, seed: (z.uid || 5) + 2 }, cx, cy);
        hwBlit(P, idBase + ':i', 'ice/icicle-fall', zt % 2.4, { x: z.x, y: z.y + 2, scale: areaScale * 0.54, alpha: 0.88 * fade, seed: (z.uid || 5) + 4 }, cx, cy);
        if (!ok1 && !ok2 && !window.JojoFx?.syncAndBlit) {
          px.ellipse(P, zx - z.rx, zy - z.ry * .48, zx + z.rx, zy + z.ry * .48, '#e8f8ff', '#ffffff', 1, .76);
          for (let i = 0; i < 12; i++) {
            const sx0 = zx - z.rx + ((i * 41 + Math.floor(t * 45)) % Math.max(8, z.rx * 2));
            const sy0 = zy - 46 + ((i * 23 + t * 82) % 48);
            px.disc(P, sx0, sy0, 2, '#ffffff');
          }
        }
      } else if (z.kind === 'gale') {
        const ok1 = hwBlit(P, idBase + ':t', 'nature/tornado', zt, { x: z.x + z.dir * Math.min(28, zt * 16), y: z.y + 2, scale: areaScale * 0.68, flip: z.dir < 0, alpha: 0.96 * fade, palette: GALE_PAL, seed: z.uid || 7 }, cx, cy);
        const ok2 = hwBlit(P, idBase + ':t2', 'nature/tornado', zt + 0.6, { x: z.x - z.dir * 22 + z.dir * Math.min(20, zt * 12), y: z.y, scale: areaScale * 0.44, flip: z.dir < 0, alpha: 0.76 * fade, palette: GALE_PAL, seed: (z.uid || 7) + 3 }, cx, cy);
        if (!ok1 && !ok2 && !window.JojoFx?.syncAndBlit) {
          for (let i = -2; i <= 2; i++) {
            const wy = zy - 18 + i * 8;
            const phase = ((t * 140 * z.dir + i * 25) % Math.max(24, z.rx * 2) + z.rx * 2) % Math.max(24, z.rx * 2) - z.rx;
            px.line(P, zx + phase - 16, wy, zx + phase + 16, wy, i % 2 ? '#e6fcff' : '#7ad6f8', .85, 2);
          }
        }
      } else if (z.kind === 'fog') {
        const ok = hwBlit(P, idBase + ':f', 'weather/fog', zt, { x: cx + 160, y: z.y + 24, scale: 1.0, alpha: 0.84 * fade, seed: z.uid || 11 }, cx, cy);
        if (!ok && !window.JojoFx?.syncAndBlit) {
          for (let i = -3; i <= 3; i++) {
            const ox = i * z.rx * .28 + Math.sin(t * 1.8 + i) * 6;
            const oy = (i % 2 ? -6 : 2) + Math.cos(t * 1.5 + i) * 3;
            px.ellipse(P, zx + ox - 20, zy - 14 + oy, zx + ox + 20, zy + 4 + oy, '#e4f8ff', '#ffffff', 1, .42);
          }
        }
      } else if (z.kind === 'lightning') {
        const targets = z.targets?.length ? z.targets : [{ x: z.x, y: z.y }];
        let anyOk = false;
        targets.forEach((tg, idx) => {
          const okA = hwBlit(P, idBase + ':s' + idx, 'lightning/lightning-strike', 0.74 + (zt % 1.6) * 1.15, { x: tg.x, y: tg.y + 2, scale: 0.64, alpha: fade, seed: (z.uid || 13) + idx }, cx, cy);
          const okB = hwBlit(P, idBase + ':c' + idx, 'lightning/thunderclap', (zt % 1.2) * 1.5, { x: tg.x, y: tg.y, scale: 0.44, alpha: 0.88 * fade, seed: (z.uid || 13) + idx + 5 }, cx, cy);
          hwBlit(P, idBase + ':k' + idx, 'lightning/storm-cloud', zt * 1.5, { x: tg.x, y: tg.y - 68, scale: 0.48, alpha: 0.82 * fade, seed: (z.uid || 13) + idx }, cx, cy);
          anyOk = anyOk || okA || okB;
        });
        if (!anyOk && !window.JojoFx?.syncAndBlit) {
          for (const tg of targets) {
            const bx = tg.x - cx, by = tg.y - cy;
            px.line(P, bx + 4, by - 140, bx - 5, by - 78, '#fff79a', .98, 3);
            px.line(P, bx - 5, by - 78, bx + 4, by - 36, '#ffffff', 1, 2);
            px.line(P, bx + 4, by - 36, bx, by, '#fff478', 1, 3);
          }
        }
      } else if (z.kind === 'oxygen') {
        const ok1 = hwBlit(P, idBase + ':b', 'water/bubbles', zt, { x: z.x, y: z.y + 2, scale: areaScale * 0.68, alpha: 0.85 * fade, palette: OXYGEN_PAL, seed: z.uid || 17 }, cx, cy);
        const ok2 = hwBlit(P, idBase + ':a', 'nature/acid-splash', zt % 1.2, { x: z.x, y: z.y, scale: areaScale * 0.56, alpha: 0.72 * fade, palette: OXYGEN_PAL, seed: (z.uid || 17) + 2 }, cx, cy);
        if (!ok1 && !ok2 && !window.JojoFx?.syncAndBlit) {
          px.ellipse(P, zx - z.rx, zy - z.ry * .48, zx + z.rx, zy + z.ry * .48, '#2898b8', '#b8faff', 1, .42);
          for (let i = 0; i < 8; i++) {
            const bx = zx + Math.cos(t * 2 + i) * z.rx * .65;
            const by = zy - 8 - ((t * 22 + i * 7) % 24);
            px.disc(P, bx, by, 2, '#d8ffff');
          }
        }
      }
    }

    // 重击与必杀溅血 / 斩击 / 替身爆发特效
    if (data.bloodFx) {
      data.bloodFx = data.bloodFx.filter(bf => t < bf.until);
      for (const bf of data.bloodFx) {
        const bt = Math.max(0, t - bf.startT), bFade = clamp((bf.until - t) / 0.28, 0, 1);
        const pal = bf.palette === undefined ? BLOOD_PAL : bf.palette;
        hwBlit(P, 'p6b:' + bf.uid, bf.fxId || 'status/bleeding', bt, {
          x: bf.x, y: bf.y, scale: bf.scale || 0.88, flip: !!bf.flip,
          alpha: (bf.alpha ?? 0.94) * bFade, palette: pal, seed: bf.uid,
        }, cx, cy);
      }
    }

    // 天气预报 I 长按蓄力：使用 Patch 云雾/电弧汇聚替代地面预警环
    if (data.weatherCharge?.active) {
      const ch = data.weatherCharge;
      const ratio = clamp(ch.t / ch.maxT, 0, 1);
      hwBlit(P, 'p6wc:cloud', 'weather/clouds', ch.t * 1.4, {
        x: ch.x, y: ch.y - 38, scale: clamp(0.28 + ratio * 0.22, 0.28, 0.5), alpha: 0.78, seed: 8,
      }, cx, cy);
      hwBlit(P, 'p6wc:arc', 'lightning/spark-arc', ch.t * 2.2, {
        x: ch.x, y: ch.y - 14, scale: clamp(0.26 + ratio * 0.24, 0.26, 0.5), alpha: 0.9, seed: 9,
      }, cx, cy);
    }

    // 安娜苏潜地波纹
    if (data.diver?.active) {
      const ok = hwBlit(P, 'p6d:' + Math.floor(data.diver.startT * 10), 'water/ripples', Math.max(0, t - data.diver.startT), {
        x: a.x, y: a.y, scale: 0.42, alpha: 0.9, palette: DIVER_PAL, seed: 3,
      }, cx, cy);
      if (!ok && !window.JojoFx?.syncAndBlit) {
        const rad = 11 + Math.sin(t * 14) * 3;
        px.ellipse(P, x - rad, y - 5, x + rad, y + 3, '#72268c', '#f6ccf8', 1, .78);
        px.ellipse(P, x - rad * .55, y - 3, x + rad * .55, y + 1, null, '#ffffff', 1, .9);
      }
    }

    // 狂风暴雨 U：风暴乌云暴雨天幕 + 全场景彩虹光线折射 + 飘落蜗牛群 + 变成蜗牛的敌人
    if (data.heavyWeatherFx) {
      const hw = data.heavyWeatherFx, ht = Math.max(0, t - (hw.startT || 0)), hFade = clamp((hw.until - t) / 0.4, 0, 1);
      hwBlit(P, 'p6hw:storm', 'weather/storm', ht, { x: cx + 160, y: cy + 170, scale: 1.0, alpha: 0.52 * hFade, seed: 21 }, cx, cy);
      hwBlit(P, 'p6hw:ring', 'arcane/time-stop', Math.min(1.6, ht), { x: a.x, y: a.y - 16, scale: 0.45, alpha: 0.72 * hFade, palette: ['#441868', '#7440b8', '#78dcff', '#fff478', '#ffffff', '#ffffff'], seed: 22 }, cx, cy);
      const cols = ['#ff7898', '#ffb868', '#fff478', '#80f4a8', '#78dcff', '#b498ff'];
      for (let i = 0; i < cols.length; i++) {
        const yOff = 18 + i * 5 + Math.sin(t * 3 + i) * 3;
        px.line(P, 8, yOff, 312, yOff + 24, cols[i], .48, 2);
      }
      for (const cr of hw.critters) {
        drawSnailSprite(P, px, cr.x - cx, cr.y - cy, cr.dir, t + cr.phase, false);
      }
    }
    for (const e of c.enemies()) {
      if (e.mem?.snailUntil > t && valid(e)) {
        drawSnailSprite(P, px, e.x - cx, e.y - cy, e.facing || 1, t, true);
      }
      if ((e.mem?.confusedUntil || 0) > t && valid(e) && !(e.mem?.snailUntil > t)) {
        const qx = e.x - cx, qy = e.y - cy - 34;
        px.rect(P, qx - 3, qy - 7, 7, 9, '#1a1026', .85);
        px.rect(P, qx - 1, qy - 5, 3, 2, '#ffe878');
        px.rect(P, qx + 1, qy - 3, 1, 2, '#ffe878');
        px.rect(P, qx, qy - 1, 2, 2, '#ffe878');
      }
      if ((e.mem?.slippingUntil || 0) > t && valid(e)) {
        hwBlit(P, 'p6slip:' + (e.uid || e.cid), 'water/ripples', (t * 1.6) % 2, {
          x: e.x, y: e.y + 1, scale: 0.24, alpha: 0.78, seed: e.uid || 4,
        }, cx, cy);
      }
    }

    if (a.atk?.slot === 'technique' && a.cid === 'jolyne') {
      const f = clamp(Math.min(a.atkT / a.atk.active[0], (a.atk.dur - a.atkT) / .18), 0, 1);
      const end = (a.facing || 1) * a.atk.reach[1] * f * (a.scale || 1);
      for (let j = -1; j <= 1; j++) {
        const row = y - 15 + j * 4;
        for (let i = 0; i < 12; i++) {
          const v = k => row + 3 * Math.sin(k * .84 + j + t * 19) * (1 - k / 12);
          px.line(P, x + end * i / 12, v(i), x + end * (i + 1) / 12, v(i + 1), j ? color : '#f7ffff', .9, 1);
        }
      }
      px.rect(P, x + end - 1, y - 17, 3, 4, '#ffffff');
    }
    if (a.atk?.stand === 'finger' && (a.cid === 'jotaro' || a.cid === 'jotaro4')) {
      const dir = a.facing || 1, sc = a.scale || 1, st = a.stand;
      const t0 = a.atk.active?.[0] || .08, t1 = a.atk.active?.[1] || .22, dur = a.atk.dur || .45;
      const f = a.atkT < t0 ? clamp(a.atkT / t0, 0, 1) : a.atkT <= t1 ? 1 : clamp((dur - a.atkT) / Math.max(.04, dur - t1), 0, 1);
      if (f > .02) {
        const sx = (st && st.visible !== false ? st.x : a.x + dir * 16 * sc) + dir * 23 * sc - cx;
        const sy = (st && st.visible !== false ? st.y - (st.z || 0) : a.y - 2 * sc) - 25 * sc - cy;
        const reachLen = (a.atk.reach ? a.atk.reach[1] : 90) * sc;
        const span = (a.x - cx + dir * reachLen - sx) * f;
        if (Math.abs(span) >= 2) {
          const ex = sx + span, tipTail = ex - dir * Math.min(Math.abs(span), 8);
          px.line(P, sx, sy, ex, sy, '#d8c8ff', .95, 1);
          px.line(P, sx, sy + 1, sx + span * .92, sy + 1, '#8a66e8', .78, 1);
          px.line(P, tipTail, sy, ex, sy, '#ffffff', 1, 1);
          px.line(P, ex - 3, sy, ex + 3, sy, '#ffffff', .85, 1);
          px.line(P, ex, sy - 3, ex, sy + 3, '#ffffff', .85, 1);
        }
      }
    }
    for (const b of c.enemies()) {
      if (b.rootBy?.cid !== 'jolyne' || !(b.rootT > 0) || !valid(b)) continue;
      if (!hwBlit(P, 'p6root:' + (b.uid || b.cid), 'nature/thorns', (t * 1.2) % 2, {
        x: b.x, y: b.y - (b.z || 0) + 2, scale: 0.36, alpha: 0.92, palette: STRING_PAL, seed: b.uid || 7,
      }, cx, cy)) {
        for (let i = 0; i < 4; i++) {
          const xx = b.x - cx, yy = b.y - cy - b.z - i * 5 - 4;
          px.ellipse(P, xx - 10, yy - 3, xx + 10, yy + 3, null, i % 2 ? '#a5faff' : '#55bbdf', 1, .95);
        }
      }
    }
    if (a.mem.mobius > t) {
      for (let i = 0; i < 28; i++) {
        const u = i * Math.PI / 14 + t * 5;
        px.rect(P, x + Math.cos(u) * 17, y - 15 + Math.sin(2 * u) * 8, 2, 2, i % 4 ? color : '#fffde3');
      }
    }
    if (data.sticker) {
      const b = data.sticker.target, u = b.x - cx, v = b.y - cy - b.z - 34;
      px.poly(P, [[u - 6, v - 3], [u + 3, v - 5], [u + 6, v + 3], [u - 3, v + 5]], '#fff7dd');
      px.line(P, u - 3, v - 1, u + 2, v + 2, '#dc2769', 1, 2);
      px.line(P, u - 1, v + 2, u + 2, v - 2, '#dc2769', 1, 2);
    }
    if (data.catch) {
      const ball = data.catch, u = ball.x - cx, v = 134 - cy;
      const high = Math.max(0, 1 - ball.time / .85);
      if (!hwBlit(P, 'p6catch', 'arcane/rune-circle', t * 1.1, {
        x: ball.x, y: 134, scale: 0.24, alpha: 0.65, seed: 5,
      }, cx, cy)) {
        G.FX?.shadow?.(P, u, v, { size: 12 });
      }
      px.disc(P, u, v - 13 - high * 56, 4, '#252129');
      px.disc(P, u, v - 13 - high * 56, 3, '#fff4dd');
      px.line(P, u - 1, v - 15 - high * 56, u + 1, v - 11 - high * 56, '#d55057');
    }
  }

  function drawHud(g, c) {
    const a = c.player, data = c.data, b = c.boss;
    if (!valid(a) || !G.P6_ROSTER[a.cid]) return;
    const [, , name, , color] = G.P6_ROSTER[a.cid];
    const seal = G.enemyUltimate.sealed(a), cooldown = seal ? a.mem.discSealUntil : a.mem.skillUntil;
    let skillText = name;
    if (a.cid === 'anasui' && data.diver?.active) skillText = '破土突袭 ' + Math.max(0, data.diver.until - c.t).toFixed(1);
    else if ((a.cid === 'weather' || a.cid === 'heavy_weather') && data.weatherCharge?.active) {
      skillText = '蓄力 ' + Math.round(clamp(data.weatherCharge.t / data.weatherCharge.maxT, 0, 1) * 100) + '%';
    } else if (data.sticker?.owner === a) skillText = '合拢';
    const label = seal ? 'DISC ' + (cooldown - c.t).toFixed(1) : 'I ' + skillText +
      (cooldown > c.t && !data.diver?.active ? ' ' + (cooldown - c.t).toFixed(1) : '');
    const text = data.catch ? 'E 接球 ' + data.catch.count + ' / ' + data.catch.goal : label;
    // 直接按字库图集绘制技能倒计时，避免每 0.1 秒调用 bake 分配离屏画布造成中低端安卓释放技能掉帧。
    const tw = Math.max(1, Math.ceil(G.f12.width(text)) + 2), th = G.f12.lh + 2;
    // 触屏右上角预留暂停和全屏按钮，窄屏把技能倒计时放在血条下方。
    const right = G.touch?.on ? Math.floor(G.touch.safe.sys) - 9 : 629;
    const fits = right - tw >= 434;
    const x = (fits ? right : 629) - tw, y = (c.spec.practice ? 46 : 12) + (fits ? 0 : 31);
    g.fillStyle = 'rgba(12,16,34,.83)'; g.fillRect(x - 5, y - 3, tw + 10, th + 6);
    G.f12.draw(g, text, x + 1, y + 1, seal ? '#f4b9cc' : color, { outline: '#161425' });
    if (b?.cid === 'p6_rikiel' && data.cold > 0) {
      const glass = g.createRadialGradient(320, 214, 80, 320, 214, 334);
      glass.addColorStop(0, 'rgba(80,146,195,0)');
      glass.addColorStop(1, 'rgba(55,113,174,' + data.cold * .18 + ')');
      g.fillStyle = glass; g.fillRect(0, 43, 640, 317);
    }
  }

  function wave(c, chapter, b, wi) {
    const w = G.world;
    // 换波和重试要恢复首战的队形、场景和独立的技能计时。
    w.hazards.length = 0; w.shots.length = 0;
    delete c.data.sticker; delete c.data.enemyUltimateNotice; delete c.data.enemyUltimateFx;
    delete c.data.diver; delete c.data.weatherCharge; delete c.data.weatherZones;
    delete c.data.heavyWeatherFx; delete c.data._fogHidden; delete c.data.bloodFx;
    window.JojoFx?.clearPool?.('p6');
    c.swap = c.spec.swap;
    const last = chapter.id === 15 && wi > 0;
    if (chapter.id === 15) {
      const stage = w.stage, spec = G.D.bg[last ? 'p6_bg_15b' : 'p6_bg_15'];
      stage.bgSpec = spec; stage.bg = new G.Background(spec);
      if (!last && G.party.members.some(m => m.cid === 'emporio') && !(chapter.party || []).includes('emporio')) {
        G.party.remove('emporio', { drop: true });
      }
    }
    const lead = b.lead || chapter.lead;
    if (lead && !G.party.members.some(m => m.cid === lead) && G.KITS[lead]) {
      // 第 15 章首波不带安波里欧参战，到第 2 波幽灵房间再临时入队切为主控。
      G.party.add(lead);
    }
    if (lead && lead !== c.player.cid && G.party.members.some(m => m.cid === lead)) {
      const prev = c.player;
      c.setLead(lead);
      prev.team = 'ally';
    }
    for (const a of G.party.members) {
      delete a.mem.skillUntil; delete a.mem.discSealUntil; delete a.mem.mobius;
      a.alpha = 1; a.untargetable = false;
      if (a.mem.baseSpeed) a.speed = a.mem.baseSpeed;
      if (last && a !== c.player) {
        a.team = 'npc'; a.visible = false; a.follow = null; a.stand?.hide();
      }
    }
    for (const e of c.enemies()) {
      if (e.mem) {
        delete e.mem.snailUntil; delete e.mem.windSlowUntil; delete e.mem.wetUntil; delete e.mem.snowUntil;
        e.mem.slipVx = 0; e.mem.slipVy = 0;
      }
      e.alpha = 1;
    }
    if (wi) {
      const a = c.player;
      if (last) {
        c.swap = false;
        G.combat.resetActor(a);
        a.energy = c.spec.energy.start;
        a.team = 'player';
        a.visible = true;
        a.follow = null;
      }
      a.x = 140; a.y = 134; a.facing = 1; a.stand?.summon({ instant: true, sfx: false });
      if (last) G.battleScore?.update(c);
    }
    if (chapter.objective?.kind === 'catch') {
      c.data.catch = { goal: chapter.objective.goal, count: 0, time: 0, x: 185 };
    }
    c.on('hit', ({ att, t, dmg, guard, push, slot }) => {
      if (chapter.id === 11 && t === c.player && att?.cid === 'p6_rikiel' && !guard) c.data.cold = Math.min(4, (c.data.cold || 0) + 1);
      if (!guard && dmg >= 12 && valid(t) && window.JojoFx?.has?.('status/bleeding')) {
        const list = (c.data.bloodFx ||= []);
        if (list.length < 6) {
          const heavy = dmg >= 18 || push >= 18 || slot === 'special';
          list.push({
            uid: ++zoneUid, fxId: heavy ? 'status/bleeding' : 'melee/double-slash',
            x: t.x, y: t.y - (heavy ? 2 : 14), flip: (att?.facing || 1) < 0,
            scale: heavy ? 0.92 : 0.36, startT: c.t, until: c.t + (heavy ? 1.15 : 0.45),
          });
        }
      }
    });
  }

  G.P6Combat = {
    get roster() { return G.P6_ROSTER; },
    techniqueMove, technique, primary, skillTick, drawPixel, drawHud, bossKit, wave,
    runHeavyWeatherUltimate,
    heavyWeatherUnlocked: () => !!(G.store?.get?.('p6-heavy-weather', false) || G.progress?.clear || (G.progress?.max >= 13)),
  };
})();
