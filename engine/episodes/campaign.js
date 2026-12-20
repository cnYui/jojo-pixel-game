// 第一、二、七部正篇模板：1:1 复用三至六部章卡、自由探索三线索调查、同伴对话、多角色切换、Boss 二阶段台词、训练场与成就记账。
'use strict';
(() => {
  const G = window.G, D = G.D, E = window.JOJO_EPISODE, m = window.Chapter, story = window.EPISODE_STORY;
  const part = m.part, road = part === 7, base = G.KITS[E.rival], gold = '#ffcf54', blue = '#73faff';
  const action = G.combat, actors = new Map(), art = window.EPISODE_ART;
  actors.set(E.hero, E.hero);
  actors.set(m.id, E.hero);
  actors.set(E.rival, E.rival);

  function image(key, name) {
    D.img[key] = art[name];
    D.packKeys.core.push(key);
    return key;
  }

  function register(id, name) {
    if (!id) return null;
    if (actors.has(id)) return actors.get(id);
    const cid = 'ep' + part + '_' + id, face = image('pixel-cutins/' + cid, 'face/' + id);
    image(face + '@vs128', 'face/' + id);
    D.pixelCutins[cid] = cid;
    D.hudFaces[cid] = { front: true, image: face };
    G.NAMES[cid] = name;
    D.chars[cid] = { ...D.chars[E.hero], name, image: image('episode/' + cid, id), heads: { normal: [face, face] } };
    actors.set(id, cid);
    return cid;
  }

  function resolveActor(id, fallbackName) {
    if (!id || id === 'narrator') return null;
    if (actors.has(id)) return actors.get(id);
    if (D.chars[id]) return id;
    if (art && art[id]) return register(id, fallbackName || id);
    return null;
  }

  function registerPlayableAlly(rawId, cn, standLabel, skillLabel, ultLabel, accent, word, ranged, techFn) {
    const cid = rawId === E.rival ? E.rival : register(rawId, cn);
    D.heroes[cid] = {
      ...D.heroes[E.hero],
      cid, short: cn, cn, name: cn, accent, nameColor: accent,
      burst: ['#150d2a', '#352055', accent],
    };
    G.buildEpisodeHeroKit(cid, {
      part, color: accent, superName: ultLabel, ranged, word,
      hp: 130, speed: ranged ? 81 : 74, cutinId: cid,
    });
    E.skills.roster[cid] = [cn, standLabel, skillLabel, ultLabel, accent, word + ' · ' + standLabel];
    E.skills.allyTechs.set(cid, techFn);
    return cid;
  }

  function shootBubble(a, c, ally, hue = blue, dmg = 20, speed = 128) {
    const target = ally ? c.boss : c.player;
    if (!target) return;
    c.shoot(a, {
      ang: Math.atan2(target.y - a.y, target.x - a.x),
      speed: ally ? speed : 66, dmg: ally ? dmg : 11, life: 3.2, energy: 12, hitR: [8, 6, 15], push: 11,
      word: ally ? 'HAMON!' : null,
      draw(P, x, y) {
        for (let k = 0; k < 24; k++) G.px.rect(P, x + Math.cos(k * .262) * 7, y + Math.sin(k * .262) * 7, 2, 1, k % 3 ? hue : '#ffc6ee');
        G.px.rect(P, x - 4, y - 5, 3, 2, '#fffef4');
      },
    }, { x: a.x + a.facing * 13, y: a.y, z: 14 });
  }

  // ---- 各部 3 名可操控主角与同伴（剧情多角色切换 + 训练场全员可用） ----
  if (part === 1) {
    registerPlayableAlly('will', '齐贝林', '仙道波纹', '波纹割刀', '仙道波纹龙卷', '#ffd875', 'ZOOM', false, (c, p, b, d) => {
      p.facing = Math.sign(b.x - p.x) || p.facing;
      d.cool = 1.45;
      action.startMove(p, {
        slot: 'technique', body: 'skill', dur: .42, active: [.1, .32], melee: false,
        fireAt: [.11, .22], shotFrom: E.skills.fromHand,
        shot: G.episodeProjectile('#ffd875', 11, 185, true, 'CUTTER!'),
        shotMod(a) { return { ang: Math.atan2(b.y - a.y, b.x - a.x) }; },
      });
      return true;
    });
    registerPlayableAlly('speed', '史比特瓦根', '食尸鬼铁锤', '旋转飞帽刃', '食尸鬼街重锤', '#d6b8ff', 'HAMMER', false, (c, p, b, d) => {
      p.facing = Math.sign(b.x - p.x) || p.facing;
      d.cool = 1.5;
      action.startMove(p, {
        slot: 'technique', body: 'skill', dur: .44, active: [.1, .34], melee: false,
        fireAt: [.13], shotFrom: E.skills.fromHand,
        shot: G.episodeProjectile('#d6b8ff', 17, 170, true, 'BLADE!'),
        shotMod(a) { return { ang: Math.atan2(b.y - a.y, b.x - a.x) }; },
      });
      return true;
    });
    register('dio', '迪奥');
    register('knight', '布拉福德');
    register('brute', '塔尔卡斯');
  } else if (part === 2) {
    registerPlayableAlly('caesar', '西撒', '波纹泡沫', '泡沫透镜', '猫足立·泡沫阵', blue, 'BUBBLE', false, (c, p, b, d) => {
      p.facing = Math.sign(b.x - p.x) || p.facing;
      d.cool = 1.45;
      action.startMove(p, { body: 'skill', slot: 'technique', melee: false, dur: .3, active: [0, .01] });
      shootBubble(p, c, true, blue, 20, 132);
      return true;
    });
    registerPlayableAlly('lisa', '莉莎莉莎', '蛇首围巾', '围巾波纹闪', '艾哲红石·辉光', '#ff8ec6', 'AJA', false, (c, p, b, d) => {
      p.facing = Math.sign(b.x - p.x) || p.facing;
      d.cool = 1.4;
      action.startMove(p, {
        slot: 'technique', body: 'skill', dur: .36, active: [.09, .24],
        reach: [0, 62], depth: 12, dmg: 19, push: 16, energy: 14,
        word: 'HAMON!', fxHit: 'heavy', sfx: 'whoosh', accent: '#ff8ec6',
      });
      return true;
    });
    register('scarf', '史特雷');
    register('stone', '桑塔纳');
    register('wind', '瓦姆乌');
    register('fire', '艾斯迪斯');
    register('emperor', '卡兹');
  } else if (part === 7) {
    registerPlayableAlly('gyro', '杰洛', '铁球回转', '双铁球投掷', '黄金长方形·铁球', '#b8ff7a', 'NYOHO', true, (c, p, b, d) => {
      p.facing = Math.sign(b.x - p.x) || p.facing;
      d.cool = 1.85;
      action.startMove(p, {
        slot: 'technique', body: 'skill', dur: .46, active: [.1, .36], melee: false,
        fireAt: [.12, .26], shotFrom: E.skills.fromHand,
        shot: G.episodeProjectile('#b8ff7a', 13, 198, true, 'BALL BREAKER!'),
        shotMod(a) { return { ang: Math.atan2(b.y - a.y, b.x - a.x) }; },
      });
      return true;
    });
    registerPlayableAlly('diego', '迪亚哥', '骇人恶兽', '恐龙裂爪突袭', '骇人恶兽·群龙袭', '#ffd15c', 'USHAAA', false, (c, p, b, d) => {
      p.facing = Math.sign(b.x - p.x) || p.facing;
      d.cool = 1.45;
      G.world.move(p, p.facing * 26, 0);
      action.startMove(p, {
        slot: 'technique', body: 'rise', dur: .36, active: [.08, .23],
        reach: [0, 46], depth: 11, dmg: 20, push: 15, energy: 14,
        word: 'USHAAA!', fxHit: 'heavy', sfx: 'whoosh', accent: '#ffd15c',
      });
      return true;
    });
    register('magnet', '彭布一家');
    register('ringo', '林果');
    register('sand', '砂男');
    register('eleven', '沉默十一人');
    register('hot', '赫特·潘兹');
    register('valentine', '瓦伦泰');
  }

  const caesar = actors.get('caesar') || null;

  // 横版地平线较低，把战斗提示放在血条下，避免挡住站姿和地面标记。
  const drawHint = G.ui.drawHint;
  G.ui.drawHint = function (g, h, pos) {
    return drawHint.call(this, g, h, !pos && G.world.combat ? { y: Math.max(66, G.hud.topBottom() + 6) } : pos);
  };

  // ---- 独立场景续玩存档（p1-checkpoint / p2-checkpoint / p7-checkpoint） ----
  const CP_KEY = 'p' + part + '-checkpoint';
  const chapterMap = new Map();
  G.P5.checkpoint = {
    read() {
      const s = G.store.get(CP_KEY, null);
      return s && s.v === 1 && chapterMap.has(s.chapter) && ['intro', 'explore', 'fight'].includes(s.scene) ? s : null;
    },
    save(chapter, scene) {
      G.store.set(CP_KEY, { v: 1, chapter, scene });
    },
    clear() {
      G.store.set(CP_KEY, null);
    },
  };

  const paths = {
    rescue: [285], escape: [173, 269, 393], prism: [177, 273, 371], train: [184, 350], light: [170, 255, 350],
  };
  const goals = { rescue: '救出伤员', escape: '舱闸', prism: '折射', train: '密信', light: '步点' };
  const obstacles = {
    flank: [3.6, 'flank'], rescue: [2.6, 'fire'], lake: [3, 'lake'], chain: [2.8, 'chain'], escape: [2.3, 'steam'],
    beam: [2.5, 'line'], relay: [3, 'wind'], burn: [3, 'fire'], prism: [2.6, 'wind'], chariot: [2.4, 'chariot'],
    volcano: [3.6, 'fire'], raptor: [2.4, 'raptor'], echo: [2.7, 'echo'], trade: [3, 'line'], train: [3, 'chain'],
    light: [3.4, 'wind'], stop: [5, 'stop'],
  };
  const fxs = ['#f58069', '#70ddfe', '#ffca36', '#bf95ef', '#94ef98'];

  function opponent(cid, idx, rule, hp, x, y, ult, name) {
    const color = fxs[idx % fxs.length], fast = ['raptor', 'read', 'chariot', 'box', 'flank', 'stop'].includes(rule);
    const moves = base.moves.map((key, n) => {
      const id = cid + '_' + rule + n, src = G.MOVES[key];
      const mv = G.MOVES[id] = {
        ...src, warn: { ...src.warn, dur: src.warn.dur + (fast ? -.06 : .04) },
        dmg: (n ? 14 : 9) + Math.floor(idx / 3), accent: color, reach: [0, (fast ? 33 : 37) + n * 7],
      };
      if (src.shot) mv.shot = { ...src.shot, hue: color, speed: src.shot.speed + (fast ? 32 : 0), dmg: mv.dmg };
      return id;
    });
    if (cid !== E.rival) {
      G.enemyUltimate.register(cid, ult, ['chase', 'cross', 'rings', 'walls', 'lanes', 'rain', 'pull'][idx % 7], color, 17 + idx);
    }
    const speed = (fast ? 55 : 42) + idx + (road ? 9 : 0);
    const kit = {
      moves, speed, hp,
      brain(a, dt, c) {
        if (!dt || a.rootT > 0 || c.data.stopped) return true;
        const p = c.player, dx = p.x - a.x, dy = p.y - a.y, d = Math.abs(dx);
        a.facing = Math.sign(dx) || a.facing;
        const close = fast || rule === 'magnet', gap = road ? (close ? 38 : 81) : 19;
        if (rule === 'pace' && a.cool > .55 && d < 109) {
          const tx = G.clamp(p.x - a.facing * 112, 30, 450);
          action.walkTo(a, tx, p.y, dt, a.speed); return true;
        }
        const intercept = rule === 'defend' && d > 56;
        if (intercept) action.walkTo(a, 65, y, dt, a.speed);
        else if (d > gap + 4 || Math.abs(dy) > 4 || (road && d < gap * .57)) action.walkTo(a, p.x - a.facing * gap, p.y, dt, a.speed);
        else a.play('idle');
        if (a.cool <= 0 && d <= (road ? 147 : fast ? 31 : 25) && Math.abs(dy) < 7) {
          const heavy = c.data.turn++ % 3 === 1;
          G.AI.tele(a, moves[+heavy]); a.cool = (heavy ? 1.68 : 1.34) - (fast ? .14 : 0);
        }
        return true;
      },
    };
    return {
      cid, name, kit, boss: true, speed, hp, x, y, facing: -1,
      minHp: paths[rule] || ['rise', 'chain', 'volcano', 'sun', 'breath', 'relay'].includes(rule) ? 1 : 0,
    };
  }

  function signal(c, kind) {
    const p = c.player, b = c.boss, x = p.x, y = p.y;
    const cast = { owner: b, dmg: 10, push: 6, guard: 'normal', sfx: 'whoosh', warn: .85, dur: .28, colour: '#f58663' };
    if (kind === 'flank') {
      const source = x - Math.sign(b.x - x || 1) * 80;
      c.hazard({ ...cast, x0: Math.min(source, x) - 13, x1: Math.max(source, x) + 13, y0: y - 5, y1: y + 5, guardSourceX: source });
    } else if (kind === 'chariot') {
      const dir = b.x >= x ? -1 : 1, from = x - 44 * dir;
      const zone = c.hazard({ ...cast, x0: from - 54, x1: from + 54, y0: y - 5, y1: y + 5, push: 30, dur: .52, colour: blue });
      c.data.cart = { zone, from, dir };
    } else if (kind === 'raptor') {
      const land = G.clamp(x + Math.sign(b.x - x || 1) * 19, 28, 452);
      c.hazard({
        ...cast, x0: Math.min(x, b.x) - 13, x1: Math.max(x, b.x) + 13, y0: y - 5, y1: y + 5,
        onActive(h) {
          if (b.dead || b.hp <= 0 || b.remove || b.rootT > 0 || b.stunT > 0) { h.dead = true; h.hitSet.add(c.player.uid); return; }
          G.world.move(b, land - b.x, y - b.y);
          b.cool = Math.max(.6, b.cool);
        },
      });
    } else if (kind === 'lake') {
      c.hazard({
        ...cast, x0: 12, x1: 468, y0: y - 5, y1: y + 5,
        onActive() {
          if (Math.abs(c.player.y - y) > 5) { c.data.openUntil = c.t + 2; G.ui.hint('黑发破绽暴露，趁现在反击！', 1.4); }
        },
      });
    } else if (kind === 'line' || kind === 'wind') {
      c.hazard({ ...cast, x0: 12, x1: 468, y0: y - 5, y1: y + 5, colour: kind === 'wind' ? blue : gold, push: kind === 'wind' ? 30 : 8 });
    } else {
      const ring = { ...cast, shape: 'ellipse', x, y, rx: 25, ry: 12 };
      if (kind === 'chain') Object.assign(ring, { rx: 33, ry: 18, onHit: () => { p.rootT = .55; } });
      if (kind === 'stop') { ring.warn = 1.35; ring.dmg = 16; c.data.freezeAt = c.t + 1.13; }
      if (kind === 'steam') Object.assign(ring, { x: x + 23, ry: 16, colour: blue });
      if (kind === 'echo') {
        const [tx, ty] = c.data.print || [x, y];
        c.hazard({ ...ring, x: tx, y: ty, warn: 1.2 });
        c.hazard({ ...ring, delay: 1.06, rx: 30, ry: 12, dmg: 8 });
        return;
      }
      c.hazard(ring);
      if (kind === 'fire') c.hazard({ ...ring, delay: 1.06, rx: 34, ry: 14, dmg: 8 });
    }
  }

  function mission(rule, ground, task, phaseSay) {
    const path = paths[rule], hazard = obstacles[rule], early = ['box', 'flank', 'rescue'].includes(rule);
    const hint = (s, t = 2) => G.ui.hint(s, t);
    function open(c, b) {
      if (!c.wave) {
        E.skills.open(c, b);
        c.failText = null;
        const d = c.data;
        Object.assign(d, {
          step: 0, charge: 0, trigger: 2.5, warm: 0, warning: 5, phaseSaid: false,
          snap: [c.player.x, c.player.y, b.x, b.y], v: 0,
          next: rule === 'bubble' ? 1 : rule === 'rewind' ? 6 : rule === 'train' ? 4 : Infinity,
        });
        c.on('special', () => {
          if ((rule === 'breath' && d.breathed) || rule === 'chain' || (rule === 'light' && d.step === path.length)) {
            d.broken = true; b.minHp = 0;
          }
        });
        c.on('dodge', () => { d.v = 0; });
        if (rule === 'defend') d.lamp = 100;
        if (rule === 'lake') {
          b.onHitBy = (self, att, mv) => {
            if (!att || att !== c.player || c.t < (d.openUntil || 0) || self.atk || self.tele || self.stunT > 0) return;
            if (['J3', 'fin', 'special'].includes(mv.slot) || (att.x - self.x) * self.facing < 0) {
              d.openUntil = c.t + 1.5; return;
            }
            if (!d.guardHint) { d.guardHint = true; hint('死发护住正面！三连重击或上下换道破防', 3); }
            return 'block';
          };
        }
        if (rule === 'trade') {
          c.on('hit', ({ t, dmg, guard }) => {
            if (t !== c.player || !dmg || guard || d.coin || !c.boss?.hp) return;
            d.coin = { x: t.x + (t.x < 240 ? 26 : -26), until: c.t + 8 };
            c.boss.minHp = 1;
            hint('最后一枚硬币掉了！八秒内踩回金标！', 3);
          });
        }
        if (rule === 'prism' || rule === 'escape') b.dmgOut = .7;
        hint(task, 4.2);
      } else {
        for (const prev of c.enemies()) if (prev !== b && prev.hp <= 0) prev.remove = true;
        if (rule === 'trade' && c.data.coin) b.minHp = 1;
        hint(c.data.coin ? '先拾回金标处的硬币！' : '小心！另一侧还有第二波敌影！', 2.2);
      }
      b.energy = 0;
    }
    function tick(c, dt) {
      const b = c.boss, p = c.player, d = c.data, t = c.t;
      if (!b || b.dead || b.hp <= 0) return;
      if (phaseSay && !d.phaseSaid && b.hp <= b.maxHp * .55 && b.maxHp < 900) {
        d.phaseSaid = true;
        hint(phaseSay, 3.4);
      }
      if (early) p.energy = 0;
      if ((rule === 'breath' || rule === 'rise') && !d.breathed) {
        const target = rule === 'breath' ? 100 : 60;
        if (!p.atk?.breath || p.atkT < .12) p.energy = Math.min(p.energy, target - 1);
        else if (p.energy >= target) d.breathed = true;
      }
      if (rule === 'echo' && t >= (d.printAt || 0)) {
        d.print = d.lastPrint; d.lastPrint = [p.x, p.y]; d.printAt = t + .45;
      }
      if (d.cart) {
        const { zone, from, dir } = d.cart;
        if (zone.dead) d.cart = null;
        else if (zone.phase === 'active') {
          const x = from + dir * 145 * G.clamp((zone.t - zone.warn) / zone.dur, 0, 1);
          zone.x0 = x - 54; zone.x1 = x + 54;
        }
      }
      if (hazard && t >= d.trigger) { signal(c, hazard[1]); d.trigger = t + hazard[0]; }
      if (t >= d.warning && b.minHp && b.hp < 10) { d.warning = t + 4; hint(task, 3); }
      if (path && d.step < path.length && Math.abs(p.x - path[d.step]) < 17) {
        c.step(++d.step); G.audio.sfx('meter_full', { vol: .4 });
        if (d.step === path.length) {
          if (rule === 'light') { c.fillEnergy(); hint('黄金回转完备！按 U 洞穿爱之列车光壁！', 3); }
          if (rule === 'train') { b.minHp = 0; hint('密信已夺回，正面击溃瓦伦泰！'); }
          if (rule === 'rescue') hint('伤员已脱险！坚持到烈火吞没大厅！');
        }
      }
      switch (rule) {
        case 'rescue':
          if (t >= 15) { if (d.step) c.end(); else c.fail('火场坍塌，未能救出伤员'); }
          break;
        case 'breath': if (d.broken) c.end(); break;
        case 'rise':
          if (!d.broken && d.breathed) { d.broken = true; b.minHp = 0; hint('太阳波纹灌注全身，彻底粉碎尸生人！'); }
          if (!d.broken && b.hp <= 1) { b.hp = 65; hint('尸生人靠黑暗再生了！长按 I 调息至六成以上！', 3); }
          break;
        case 'lake': G.world.move(p, -12 * dt, 0); break;
        case 'chain':
          if (!d.broken) { action.gainEnergy(p, 5 * dt, 'breath'); if (t >= 8 && p.x < 135) G.world.move(p, 21 * dt, 0); }
          break;
        case 'defend':
          if (b.x < 93) { d.lamp -= dt * 11; c.gauge.value = Math.max(0, d.lamp); if (d.lamp <= 0) c.fail('城门前的提灯熄灭了'); }
          break;
        case 'thaw':
          if (Math.abs(p.x - 195) < 27) d.warm = 6;
          d.warm = Math.max(0, d.warm - dt); b.dmgIn = d.warm ? 1.48 : .32; break;
        case 'escape': case 'prism': if (d.step === path.length) c.end(); break;
        case 'sun': case 'volcano': {
          const solar = rule === 'sun', target = solar ? 208 : 291;
          if (Math.abs(b.x - target) < 32 && (solar || b.hp <= b.maxHp * .5)) {
            d.charge += dt;
            c.gauge.value = Math.min(100, d.charge * (solar ? 100 / 3 : 60));
            if (c.gauge.value >= 100) c.end();
          }
          break;
        }
        case 'bubble': if (t > d.next) { shootBubble(b, c, false); d.next = t + 2.4; } break;
        case 'oil': {
          const speed = (G.input.isDown('right') ? 1 : 0) - (G.input.isDown('left') ? 1 : 0);
          d.v += (speed * 48 - d.v) * Math.min(1, dt * (speed ? 4 : 2)); G.world.move(p, d.v * dt, 0); break;
        }
        case 'magnet': {
          const pull = G.clamp((b.x - p.x) * .3, -18, 18) * dt;
          G.world.move(p, pull, 0); G.world.move(b, -pull, 0); break;
        }
        case 'trade':
          if (d.coin) {
            const left = d.coin.until - t;
            c.gauge.value = G.clamp(left * 12.5, 0, 100);
            if (left <= 0) c.fail('日落前未能守住最后一枚硬币');
            else if (Math.abs(p.x - d.coin.x) < 15) {
              d.coin = null; c.gauge.value = 100; b.minHp = 0; hint('夺回最后一枚硬币！', 1.2);
            }
          }
          break;
        case 'rewind':
          if (Math.abs(p.x - 207) < 17) d.anchor = true;
          if (t >= d.next) {
            if (!d.anchor) [p.x, p.y] = d.snap;
            [b.x, b.y] = d.snap.slice(2);
            hint(d.anchor ? '树皮刻痕锚定了你的坐标！' : '曼登·提姆拨回了六秒前！');
            d.anchor = false; d.snap = [p.x, p.y, b.x, b.y]; d.next += 6;
          }
          break;
        case 'train':
          if (t > d.next) { b.x = p.x > 240 ? p.x - 98 : p.x + 98; d.next = t + 4.3; hint('D4C 从次元夹缝另一侧现身！', 1.2); }
          break;
        case 'light': b.dmgIn = d.broken ? 1 : d.step === 3 ? .7 : .17; break;
        case 'stop':
          d.stopped = t >= d.freezeAt && t < d.freezeAt + .55;
          if (d.stopped && !d.timeLock) {
            d.timeLock = [p, p.hold]; p.hold = true;
          } else if (!d.stopped && d.timeLock) {
            d.timeLock[0].hold = d.timeLock[1]; d.timeLock = null;
          }
          break;
      }
    }
    const skills = {
      ...E.skills,
      roster: early ? {} : E.skills.roster,
      technique(c) {
        if (early) { hint('此时尚未习得波纹，用 J 连拳与 K 闪避迎战！', 1.3); return false; }
        const reads = c.data.reads, used = E.skills.technique(c);
        if (used && rule === 'read' && c.data.reads > reads) {
          const b = c.boss;
          b.tele = b._telePath = b.emote = null; b.state = 'idle'; b.stateT = 0; b.play('idle');
          b.cool = Math.max(b.cool, .65);
        }
        if (used && rule === 'magnet' && c.player.atk?.shot) {
          const mv = c.player.atk;
          mv.shot = { ...mv.shot, homing: 2.4, homingTarget: c.boss };
        }
        return used;
      },
      drawPixel(P, cx, cy, c) {
        E.skills.drawPixel(P, cx, cy, c);
        const d = c.data, p = c.player, t = c.t, px = G.px;
        function mark(x, r, color) {
          const left = x - cx, baseLine = ground - cy;
          px.rect(P, left - r, baseLine + 5, 2 * r, 2, color, .85);
          for (let i = 0; i < 10; i++) px.rect(P, left - r + (i * 17 % (2 * r)), baseLine + 6 - (t * 29 + i * 7) % 41, 2, 3, color, .75);
          for (let i = 0; i < 5; i++) px.rect(P, left - i, baseLine - 37 - i + Math.sin(t * 6) * 2, 2 * i + 1, 1, color);
        }
        if (path && d.step < path.length) mark(path[d.step], 16, gold);
        if (rule === 'volcano' || rule === 'sun') mark(rule === 'sun' ? 208 : 291, 32, gold);
        if (rule === 'thaw') { mark(195, 27, gold); px.rect(P, p.x - cx - 8, p.y - cy - 35, d.warm ? d.warm * 3 : 16, 2, d.warm ? gold : blue); }
        if (rule === 'defend') mark(65, 15, gold);
        if (d.coin) mark(d.coin.x, 15, gold);
        if (rule === 'rewind') mark(207, 17, d.anchor ? blue : gold);
        if (d.stopped) px.rect(P, 0, 0, 320, 180, '#252352', .42);
        const snow = rule === 'prism' || rule === 'trade' || rule === 'rewind', ember = ['rescue', 'burn', 'volcano', 'escape'].includes(rule);
        for (let i = 0; i < 27; i++) {
          const x = ((i * 89 + 610 - Math.floor(cx * .48 + t * (snow ? 10 : 21))) % 340 + 340) % 340;
          const y = (i * 37 + Math.floor(t * (snow ? 22 : ember ? 33 : 5))) % 174;
          px.rect(P, x, ember ? 174 - y : y, snow || ember ? 2 : 1, 1, ember ? '#ff9b31' : snow ? '#ffffff' : '#ffe398', .7);
        }
      },
    };
    return {
      skills, tick,
      onWave: (_, _i, [bossActor], _n, c) => open(c, bossActor),
      steps: path ? { n: path.length, label: goals[rule] } : undefined,
      gauge: rule === 'trade' ? { label: '硬币', value: 100 }
        : rule === 'defend' ? { label: '提灯', value: 100 }
        : ['sun', 'volcano'].includes(rule) ? { label: rule === 'sun' ? '日照' : '喷发', value: 0 }
        : undefined,
      survive: rule === 'relay' ? 18 : undefined,
      timer: rule === 'rescue' ? { until: 15, label: '坍塌' } : undefined,
    };
  }

  // ---- 第六部同款双框斜纹章节标题卡 ----
  const cards = D.ui.chapters || (D.ui.chapters = {});
  const drawCard = G.uifx.drawCard;
  G.uifx.drawCard = function (g) {
    const c = this.chapter, card = c?.m;
    if (!card?.episode) return drawCard.call(this, g);
    const { image: bgImg, title, sub, mechanic, num } = card, im = G.image(bgImg);
    g.save();
    g.globalAlpha = Math.min(1, c.t / .28, (c.dur - c.t) / .32);
    const grad = g.createLinearGradient(0, 0, 640, 360);
    grad.addColorStop(0, '#100c22');
    grad.addColorStop(0.55, '#1d1134');
    grad.addColorStop(1, '#0d1928');
    g.fillStyle = grad;
    g.fillRect(0, 0, 640, 360);
    if (G.ready(im)) {
      g.save();
      g.globalAlpha *= 0.28;
      g.imageSmoothingEnabled = false;
      const pan = Math.max(0, Math.floor((im.width - 320) * (.3 + .28 * c.t / c.dur)));
      g.drawImage(im, pan, 0, Math.min(320, im.width), Math.min(180, im.height), 0, 0, 640, 360);
      g.restore();
    }
    g.strokeStyle = 'rgba(255, 224, 150, 0.08)';
    g.lineWidth = 1;
    for (let x = -360; x < 640; x += 28) {
      g.beginPath(); g.moveTo(x, 360); g.lineTo(x + 360, 0); g.stroke();
    }
    g.strokeStyle = m.color;
    g.lineWidth = 2;
    g.strokeRect(24, 24, 592, 312);
    g.strokeStyle = 'rgba(255, 224, 120, 0.45)';
    g.lineWidth = 1;
    g.strokeRect(32, 32, 576, 296);

    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'bold 13px Consolas, monospace';
    g.fillStyle = m.color;
    g.fillText("JOJO'S BIZARRE ADVENTURE · PART " + part + ' ' + m.sub, 320, 72);
    g.font = 'bold 18px "Microsoft YaHei", sans-serif';
    g.fillStyle = '#ffd84d';
    g.fillText('第 ' + num + ' 章', 320, 118);
    g.font = 'bold 38px "Microsoft YaHei", sans-serif';
    g.lineWidth = 6;
    g.strokeStyle = '#090612';
    g.strokeText(title, 320, 174);
    g.fillStyle = '#fff7dc';
    g.fillText(title, 320, 174);
    if (sub) {
      g.font = 'bold 16px "Microsoft YaHei", sans-serif';
      g.fillStyle = m.color;
      g.fillText(sub, 320, 224);
    }
    g.fillStyle = 'rgba(255, 224, 150, 0.35)';
    g.fillRect(170, 254, 300, 2);
    if (mechanic) {
      g.font = '13px "Microsoft YaHei", sans-serif';
      g.fillStyle = '#e2e8f0';
      g.fillText(mechanic, 320, 286);
    }
    g.restore();
  };

  cards['p' + part + '_ch01'] = {
    episode: true, image: 'trial/scene', title: m.level, num: 1,
    sub: m.name + '  ·  ' + m.foe, mechanic: m.hint,
  };

  // ---- 对话与自由调查（1:1 对齐第五部 p5_campaign.js & 第六部 sayScene） ----
  async function playLines(S, lines, castList, ground) {
    const spawned = [];
    const st = G.world?.stage;
    for (const [rawId, x, facing, customName] of castList || []) {
      const cid = resolveActor(rawId, customName);
      if (!cid) continue;
      const ex = st?.find?.(cid);
      if (ex) {
        ex.x = x; ex.y = ground;
        if (facing != null) ex.facing = facing;
      } else {
        const a = S.spawn(cid, x, ground, { facing: facing != null ? facing : -1, name: customName });
        if (a) spawned.push(a);
      }
    }
    try {
      for (const item of lines || []) {
        if (!item) continue;
        const [rawWho, text, customName] = item;
        const cid = resolveActor(rawWho, customName);
        if (cid) await S.say(cid, text, customName ? { pos: 'top', name: customName } : { pos: 'top' });
        else await S.narrate(text, { pos: 'top' });
      }
    } finally {
      for (const a of spawned) S.remove(a);
    }
  }

  async function runExplore(S, key, clues, teamTalk, allyCid, ground) {
    if (!clues || !clues.length) return;
    const width = 480;
    const inspected = new Set();
    const companion = allyCid && allyCid !== S.player?.cid ? S.spawn(allyCid, 112, ground - 6, { facing: 1 }) : null;
    G.P5.exploreHint = { scene: key, spots: [] };
    const xs = clues.length === 3 ? [152, 266, 376] : clues.map((_, i) => 140 + i * 110);
    for (let i = 0; i < clues.length; i++) {
      const [label, lines] = clues[i];
      const x = xs[i], id = key + '_clue' + i;
      G.P5.exploreHint.spots.push({ x, id });
      G.world.stage.hotspots.push({
        id, label, x, y: ground, r: 26,
        use: async S2 => {
          for (const entry of lines) {
            if (Array.isArray(entry)) {
              const [who, txt, cname] = entry;
              const cid = resolveActor(who, cname);
              if (cid) await S2.say(cid, txt, cname ? { pos: 'top', name: cname } : { pos: 'top' });
              else await S2.narrate(txt, { pos: 'top' });
            } else {
              await S2.narrate(String(entry), { pos: 'top' });
            }
          }
          inspected.add(id);
          G.ach?.investigate?.(id);
          S2.mark(id + '_inspect');
        },
      });
    }
    const goal = G.TPL.goal(S, {
      x: width - 30, y: ground, delay: 3.5, label: '继续', text: '向右推进剧情',
      done: () => S.player.x >= width - 34,
    });
    S.mark(key + '_explore');
    S.hint('按 E 调查沿途线索，向右走到出口推进剧情。', 7);
    S.free(true);
    try {
      await S.until(() => !S.busy && (S.player.x >= width - 34 || inspected.size === clues.length));
    } finally {
      S.free(false);
      goal.stop();
      S.hint(null);
      G.P5.exploreHint = null;
      G.world.stage.hotspots.length = 0;
      if (companion) S.remove(companion);
    }
    if (teamTalk?.length) await playLines(S, teamTalk, null, ground);
  }

  // ---- 第六部同款角色选择训练场（installEpisodeTraining） ----
  function installEpisodeTraining() {
    const P = G.P5;
    const dark = part === 1 ? '#170d24' : part === 7 ? '#091726' : '#1a1119';
    const muted = part === 1 ? '#c8b2d8' : part === 7 ? '#9bc5db' : '#d2b8a8';
    const paper = '#fff6e5';
    const bannerEn = part === 1 ? 'JOESTAR MANOR  ·  HAMON DOJO'
      : part === 7 ? 'STEEL BALL RUN  ·  SPIN ARENA'
      : 'AIR SUPPLENA  ·  HAMON TRAINING';
    const bannerCn = part === 1 ? '乔斯达庄园 · 波纹训练场'
      : part === 7 ? '圣迭戈海岸 · 回转训练场'
      : '威尼斯孤岛 · 波纹训练场';
    const txt = (g, s, x, y, color = paper, big = false) => (big ? G.f16 : G.f12).draw(g, String(s), x, y, color);
    const rect = (g, x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
    const print = (g, s, x, y, color, size = 10) => {
      g.fillStyle = color; g.font = 'bold ' + size + 'px Consolas, monospace'; g.textBaseline = 'top'; g.fillText(s, x, y);
    };
    const ids = Object.keys(E.skills.roster);
    const tile = i => ({ x: 24 + i * 202, y: 66, w: 188, h: 196 });

    P.selectPractice = initial => {
      let cursor = G.clamp(initial ?? 0, 0, ids.length - 1);
      G.audio.music('title', { fade: .35 });
      G.setScene({
        name: 'practice-select',
        enter() { document.body.classList.add('p5-selection'); },
        leave() { document.body.classList.remove('p5-selection'); },
        update() {
          const I = G.input;
          if (I.hit('pause')) { G.goTitle(); return; }
          const d = I.hit('right') || I.hit('down') ? 1 : I.hit('left') || I.hit('up') ? -1 : 0;
          if (d) { cursor = (cursor + d + ids.length) % ids.length; G.audio.sfx('blip', { vol: .3 }); }
          if (I.tap) {
            const { x, y } = I.tap;
            if (x > 545 && y < 44) { G.goTitle(); return; }
            for (let i = 0; i < ids.length; i++) {
              const b = tile(i);
              if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) {
                cursor = i; G.startPractice(ids[i]); return;
              }
            }
          } else if (I.okHit()) {
            G.startPractice(ids[cursor]);
          }
        },
        drawUI(g) {
          rect(g, 0, 0, 640, 360, dark);
          print(g, bannerEn, 24, 12, m.color, 10);
          txt(g, bannerCn, 24, 26, paper, true);
          txt(g, '返回标题', 558, 20, muted);
          ids.forEach((id, i) => {
            const [heroName, styleName, skillName, ultName, accent, enTag] = E.skills.roster[id];
            const b = tile(i), on = cursor === i;
            rect(g, b.x, b.y, b.w, b.h, on ? accent : '#3e3550');
            rect(g, b.x + 1, b.y + 1, b.w - 2, b.h - 2, on ? '#281e38' : '#181326');
            if (on) rect(g, b.x + 1, b.y + 1, 4, b.h - 2, accent);
            print(g, enTag || styleName, b.x + 12, b.y + 10, accent, 10);
            const at = G.atlas(id);
            if (at?.ready()) {
              at.draw(g, 'idle', at.frameAt('idle', G.clk.ui), b.x + 94, b.y + 126, {
                scale: 2.15, aura: on ? { color: accent, t: G.clk.ui, alpha: .4 } : null,
              });
            }
            rect(g, b.x + 10, b.y + 136, b.w - 20, 1, '#3e3550');
            txt(g, heroName, b.x + 12, b.y + 142, paper, true);
            txt(g, styleName, b.x + 12, b.y + 162, accent);
            txt(g, 'I ' + skillName, b.x + 12, b.y + 178, muted);
          });
          const cur = E.skills.roster[ids[cursor]];
          rect(g, 24, 296, 592, 1, '#4a3d5c');
          txt(g, 'I  ' + cur[2] + '     U  ' + cur[3], 24, 310, cur[4], true);
          txt(g, '左右键选人   Enter 确认出战   Esc 返回标题', 24, 336, muted);
        },
      });
    };

    P.playPractice = async id => {
      if (!E.skills.roster[id]) return;
      const run = G.runId, S = G.S;
      const dummyId = id === E.rival ? (resolveActor('ringo') || resolveActor('diego') || E.hero) : E.rival;
      const dummyName = G.NAMES[dummyId] || m.foe;
      S.party([id], { leader: id });
      const stage = G.p5Stage.base('ep_practice_' + part, E.bgSceneKey, 320, {
        x0: 0, x1: 320, yMin: 125, yMax: 149, ground: 137, music: 'battle',
      });
      await S.setStage(stage, { x: 112, y: 137, fade: false, music: 'battle' });
      if (run !== G.runId) return;
      S.player.visible = true; G.fadeA = 0;
      const foeMoves = base.moves;
      await S.fight({
        id: 'ep' + part + '_training_' + id, practice: id, skills: E.skills, p5Boss: true, arena: [14, 306],
        lead: id, playerMinHp: 1, energy: { start: 100 }, losable: false,
        waves: [[{
          id: 'practice_dummy', cid: dummyId, name: dummyName, boss: true, hp: 450, minHp: 1, armor: true, x: 196, y: 137,
          kit: {
            hp: 450, speed: 34, moves: foeMoves,
            brain(e, dt, c) {
              if (e.rootT || e.stunT) return true;
              const p = c.player;
              if (!p) return true;
              e.facing = p.x < e.x ? -1 : 1;
              if (c.data.moving) {
                const keep = road ? 74 : 22;
                action.walkTo(e, p.x - e.facing * keep, p.y, dt, e.speed || 32);
                if (e.cool <= 0 && Math.abs(p.x - e.x) <= (road ? 128 : 28) && Math.abs(p.y - e.y) < 8) {
                  G.AI.tele(e, foeMoves[c.data.turn++ % 2]);
                  e.cool = 1.65;
                }
              } else e.play('idle');
              return true;
            },
          },
        }]],
        onWave(_s, _w, _actors, _attempt, c) {
          Object.assign(c.data, { hits: 0, damage: 0, moving: false, turn: 0, cool: 0, reads: 0 });
          c.boss.hp = c.boss.maxHp; c.player.hp = c.player.maxHp;
          c.player.x = 112; c.player.y = 137; c.player.facing = 1;
          c.boss.x = 196; c.boss.y = 137; c.boss.facing = -1;
          c.on('hit', ({ att, t, dmg }) => {
            if (att === c.player && t === c.boss) { c.data.hits++; c.data.damage += dmg || 0; }
          });
        },
        tick(c, dt) {
          E.skills.skillTick(c, dt);
          const I = G.input, tap = I.tap;
          if (I.hit('practiceReset') || (tap && tap.y < 36 && tap.x > 535)) { Promise.resolve().then(() => G.startPractice(id)); return; }
          if (I.hit('practiceTarget') || (tap && tap.y < 36 && tap.x > 424 && tap.x <= 535)) {
            c.data.moving = !c.data.moving;
            if (!c.data.moving) c.boss.energy = 0;
          }
          if (I.hit('swap') || (tap && tap.y < 36 && tap.x >= 365 && tap.x <= 424)) {
            Promise.resolve().then(() => G.openPractice(ids.indexOf(id))); return;
          }
          c.player.energy = 100; c.player.hp = Math.max(1, c.player.hp);
          if (c.boss.hp <= 1 && !c.data.refill) c.data.refill = c.t + 1;
          if (c.data.refill && c.t >= c.data.refill) { c.boss.hp = c.boss.maxHp; c.data.refill = 0; }
        },
      });
    };

    P.practiceHUD = (g, c) => {
      const id = c.spec.practice;
      const [name, styleName, skillName, ultName, color, enTag] = E.skills.roster[id], e = c.boss;
      rect(g, 0, 0, 640, 38, dark); rect(g, 0, 37, 640, 1, color); rect(g, 14, 8, 3, 22, color);
      txt(g, name, 22, 5, paper, true); txt(g, styleName, 22, 23, color);
      print(g, enTag || styleName, 152, 8, color, 10); txt(g, bannerCn, 152, 23, muted);
      txt(g, 'Q 换人', 372, 13, muted);
      txt(g, c.data.moving ? 'T 对练中' : 'T 固定靶', 439, 13, muted);
      txt(g, 'R 复位', 559, 13, muted);
      rect(g, 0, 321, 640, 39, dark); rect(g, 0, 321, 640, 1, color);
      txt(g, 'J 三连/连打   I ' + skillName + '   U ' + ultName, 15, 328, paper);
      txt(g, '方向键移动   K 闪避   L 格挡/弹反', 15, 345, color);
      G.hud.drawLeader(g, c.player, 34);
      if (e) {
        G.hud.drawBoss(g, e, 34);
        txt(g, '命中 ' + c.data.hits + '   伤害 ' + Math.round(c.data.damage), 443, 345, color);
      }
    };
  }

  installEpisodeTraining();

  // ---- 注册全章节剧情、线索与战斗 ----
  E.battles = [];
  E.clues = [];
  E.names = story.map((entry, idx) => {
    const ch = Array.isArray(entry) ? {
      title: entry[0],
      boss: { id: entry[1], name: entry[2], ult: entry[3], rule: entry[4], hp: entry[5] },
      task: entry[6],
      intro: { narration: entry[7], lines: [] },
      confront: [[entry[1], entry[8], entry[2]], [E.hero, entry[9]]],
      outro: { narration: entry[10], lines: [] },
    } : entry;

    const num = idx + 1, key = 'ep' + part + '_story' + num;
    const { id: foeRaw, name: foeName, ult, rule, hp } = ch.boss;
    const cid = resolveActor(foeRaw, foeName);
    const loc = road ? window.SBRRoad.locations[idx] : null;
    const ground = loc ? Math.min(156, loc.floor) : 137, low = ground - 12, high = Math.min(175, ground + 12);
    const bg = road ? 'road/' + loc.bg : idx ? image(key + '/bg', 'bg' + num) : 'trial/scene';

    const subtitle = ch.subtitle || (foeName + '  ·  ' + ult);
    cards[key] = { episode: true, image: bg, title: ch.title, num, sub: subtitle, mechanic: ch.task };
    D.packsLoaded['bg_' + key] = true;
    D.bg[key] = { w: 480, h: 180, ground, walk: [low, high], layers: [{ type: 'pano', image: bg, k: 1, x: road ? -120 : 0 }], placeholder: false };
    G.STAGES[key] = G.p5Stage.base(key, key, 480, { x0: 0, x1: 480, yMin: low, yMax: high, ground, music: 'tension' });

    const fightId = key + '_' + rule;
    E.battles.push({ id: fightId, key, num, name: foeName, title: ch.title, ult });
    if (ch.clues?.length) {
      for (let ci = 0; ci < ch.clues.length; ci++) E.clues.push(key + '_clue' + ci);
    }
    chapterMap.set(key, ch);

    G.STORY[key] = async (S, season = false) => {
      const resume = !season && G.P5.resume?.chapter === key ? G.P5.resume : null;
      if (!season) G.P5.resume = null;
      const startAt = resume?.scene || 'intro';

      const lead = ch.lead ? resolveActor(ch.lead) : (rule === 'prism' && caesar ? caesar : E.hero);
      const allyCids = (ch.allies || []).map(a => resolveActor(a)).filter(a => a && a !== lead && E.skills.roster[a]);
      const roster = [lead, ...allyCids];
      const canSwap = roster.length > 1;

      await S.chapterCard(key);
      S.party(roster, { leader: lead });
      await S.setStage(key, {
        x: startAt === 'fight' ? 112 : 84, y: ground, facing: 1,
        music: ch.intro?.music || 'daily',
      });
      S.player.visible = true;

      // 1. 开场剧情对话（Intro）
      if (startAt === 'intro') {
        if (!season) G.P5.checkpoint.save(key, 'intro');
        if (ch.intro?.narration) await S.narrate(ch.intro.narration, { pos: 'top' });
        if (ch.intro?.lines?.length) await playLines(S, ch.intro.lines, ch.intro.cast, ground);
      }

      // 2. 自由漫步 + 三处场景线索调查 + 同伴对话（Explore & TeamTalk）
      if ((startAt === 'intro' || startAt === 'explore') && !season && ch.clues?.length) {
        G.P5.checkpoint.save(key, 'explore');
        await runExplore(S, key, ch.clues, ch.teamTalk, allyCids[0] || resolveActor(ch.companion), ground);
      }

      // 3. Boss 登场对峙与经典台词交锋（Confrontation）
      if (!season) G.P5.checkpoint.save(key, 'fight');
      G.audio.music('tension', { fade: .4 });
      if (S.player.x > 165) { S.player.x = 122; S.player.y = ground; S.player.facing = 1; }
      S.camera(null);
      const bossActor = S.spawn(cid, 286, ground, { facing: -1, name: foeName });
      if (rule === 'defend') {
        const sp = resolveActor('speed');
        if (sp && sp !== lead) S.spawn(sp, 65, ground - 7, { facing: 1 });
      }
      if (bossActor) await S.walk(bossActor, 232, ground, { speed: 72 });
      if (ch.confront?.length) await playLines(S, ch.confront, null, ground);
      if (ch.task) await S.narrate(ch.task, { pos: 'top' });
      if (bossActor) S.remove(bossActor);

      // 4. 多机制 Boss 战（VS 卡 + 角色切换 + 二阶段怒吼 + 必杀特写）
      G.audio.music('battle', { fade: .35 });
      const foe = x => opponent(cid, idx, rule, hp, x, ground, ult, foeName);
      const waves = [[foe(295)]];
      if (rule === 'trade' || rule === 'defend') {
        waves[0][0].koStyle = 'normal';
        waves.push([{ ...foe(rule === 'trade' ? 53 : 317), koStyle: 'ko' }]);
      }
      const result = await S.fight({
        id: fightId, arena: [18, 462], lead,
        allies: [], swap: canSwap, singleActive: canSwap, bench: 'hide',
        finish: waves.length > 1 ? undefined : 'ko',
        losable: true,
        energy: { start: part === 1 && idx < 3 ? 0 : 36 },
        vsPortrait: cid, waves,
        ...mission(rule, ground, ch.task, ch.phaseSay),
      });
      const p = G.world.player, stats = { hp: p.hp, maxHp: p.maxHp, retries: result.attempts - 1 };

      // 5. 战后余韵经典台词 + To Be Continued 定格
      G.audio?.prefetch?.('theme_continued');
      if (road && season && window.SBRRoad?.legs?.[idx]?.afterBattle) {
        await S.narrate(window.SBRRoad.legs[idx].afterBattle, { pos: 'top' });
      } else {
        if (ch.outro?.music) G.audio.music(ch.outro.music, { fade: .45 });
        if (ch.outro?.lines?.length) await playLines(S, ch.outro.lines, ch.outro.cast, ground);
        if (ch.outro?.narration) await S.narrate(ch.outro.narration, { pos: 'top' });
      }
      if (!season) {
        G.P5.checkpoint.clear();
        if (num === story.length) {
          const partCn = part === 1 ? '一' : part === 2 ? '二' : '七';
          await S.narrate('第' + partCn + '部　' + m.title + '　完', { onBlack: true });
        }
        await S.tbc();
      }
      return stats;
    };
    return [key, '第' + num + '章　' + ch.title, foeName + ' · ' + ult];
  });
})();
