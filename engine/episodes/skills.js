// 第一、二、七部共用与三至六部一致的 J 三连/连打、K 闪避、L 格挡/弹反、I 角色技、U 必杀特写与多角色训练编队。
'use strict';
(() => {
  const G = window.G, fight = G.combat;
  const f = n => n / 60;
  const aim = (p, b) => { if (b) p.facing = Math.sign(b.x - p.x) || p.facing; };

  function spin(P, x, y, r, t, color) {
    const px = G.px;
    for (let i = 0; i < 23; i++) {
      const a = t + i * .27, rr = r * (.52 + i * .021);
      px.rect(P, x + Math.cos(a) * rr, y + Math.sin(a) * rr, 2, 1, i % 5 === 0 ? '#ffffdf' : color);
    }
  }

  function trail(P, x, y, s) {
    const px = G.px, dx = Math.cos(s.ang), dy = Math.sin(s.ang), r = s.big ? 4 : 2;
    px.line(P, x - dx * 19, y - dy * 19, x, y, s.hue, .7, 2);
    px.line(P, x - dx * 8, y - dy * 8, x, y, '#fffce4', 1, 1);
    if (s.big) spin(P, x, y, 8, s.t * 25, s.hue);
    px.disc(P, x, y, r + 1, '#2b173e');
    px.disc(P, x, y, r, s.hue);
    px.rect(P, x - 1, y - 2, 2, 2, '#fffde0');
  }

  function projectile(hue, dmg, speed, big = false, word = null) {
    return {
      draw: trail, hue, speed, dmg, big, word, life: 1.5, push: big ? 10 : 4, energy: big ? 10 : 8,
      hitR: [big ? 8 : 5, 6, 17], accent: hue, fxHit: big ? 'heavy' : 'light', sfxHit: 'punch',
    };
  }

  const fromHand = a => {
    const sc = G.actorScale ? G.actorScale(a) : 1;
    return { x: a.x + a.facing * Math.round(15 * sc), y: a.y, z: 16 };
  };

  function ultimate(m) {
    const word = m.word || (m.part === 1 ? 'OVERDRIVE' : m.part === 7 ? 'CHUMIMIN' : 'HAMON');
    return {
      name: m.superName, title: m.cutinId || ('trial_' + m.id), skillText: m.superName, need: 100, pose: 'special',
      colours: m.colours || ['#100925', '#251440', m.color], bg: 'radial',
      async run(p, C) {
        const target = C.target();
        if (!target) return;
        C.aim(target);
        const ranged = !!m.ranged || (m.ranged == null && m.part === 7), gap = ranged ? 36 : 17;
        C.fx('shockwave', { x: p.x, y: p.y - 19, r_max: 33, dur: .24, colour: m.color });
        await C.wait(.21);
        if (!C.valid()) return;
        p.ghostOn = true; p.play('walk');
        await C.dash(target.x - p.facing * gap, target.y, .2);
        if (!C.valid()) return;
        p.ghostOn = false; C.aim(target); p.play('rush');
        for (let j = 0; j < 6 && target.hp > 0; j++) {
          if (!C.valid()) return;
          const last = j === 5;
          const radius = ranged ? 52 : 34;
          C.fx('shockwave', {
            x: target.x, y: target.y - 18,
            r_max: ranged ? 32 - j * 3 : 13 + j * 3, dur: .23,
            colour: j % 2 ? m.color : '#ffe673',
          });
          if (last) p.play('rise');
          const hits = C.hitArea(C.front(-5, radius, 12), {
            slot: 'special', dmg: last ? 30 : 8, energy: 0,
            word: last ? word + '!!!' : word + '!',
            push: last ? 26 : 0, sfxHit: 'punch', fxHit: last ? 'heavy' : 'light', accent: m.color,
            launch: last ? { z: 11, t: .34 } : null,
          });
          if (hits.length) {
            C.shake(last ? 5 : 1, last ? .26 : .055);
            if (last) { C.impact(['invert', 'blue'], f(2), f(8)); C.stopAll(f(6)); }
          }
          await C.wait(.105);
        }
        if (C.valid()) await C.wait(.26);
      },
    };
  }

  G.episodeUltimate = ultimate;
  G.episodeProjectile = projectile;

  function buildHeroKit(id, cfg) {
    const { part, color, superName, ranged = false, word = 'ORA', hp = 132, speed = 70, cutinId } = cfg;
    const reach = ranged ? 57 : 33;
    const combo = ['jab', 'cross', 'rise'].map((body, i) => {
      const moveId = id + '_' + body, pre = [.10, .13, .17][i];
      const move = G.MOVES[moveId] = {
        body, slot: 'J' + (i + 1), dur: [.31, .36, .43][i], link: [.185, .23, .34][i],
        active: [pre, pre + .085], reach: [0, reach + i * 2], depth: 8, dmg: [10, 12, 18][i],
        word: i === 2 ? word + '!' : null,
        energy: 9, push: i === 2 ? 12 : 3, sfx: 'whoosh', accent: color, fxHit: i === 2 ? 'heavy' : 'light',
        onStart(a, c) {
          const b = c.boss;
          if (!b || ranged) return;
          const dx = (b.x - a.x) * a.facing;
          if (dx > 18 && dx < 39) G.world.move(a, Math.min(dx - 17, 6) * a.facing, 0);
        },
      };
      if (ranged) Object.assign(move, {
        melee: false, fireAt: [pre], shotFrom: fromHand,
        shot: projectile(color, [8, 10, 16][i], 212, i === 2, i === 2 ? word + '!' : null),
      });
      return moveId;
    });
    const finisher = id + '_fin';
    G.MOVES[finisher] = {
      slot: 'fin', body: 'rise', reach: [0, reach + 8], depth: 10,
      active: [.105, .21], dur: .38, dmg: 21, energy: 5, push: 19,
      word: word + '!!', fxHit: 'heavy', accent: color,
    };
    return G.KITS[id] = {
      hp, speed, standId: null, guard: {}, dodge: {}, parry: { effect: 'reflect' },
      combo,
      special: ultimate({ id, part, color, superName, ranged, word, cutinId: cutinId || id }),
      rush: {
        body: 'rush', tick: f(5), dmg: 3, push: 1, reach: [0, reach + 5], depth: 10,
        word, loop: 'ora_loop', hitSfx: 'punch', finisher, accent: color,
        ...(ranged ? { shot: projectile(color, 3, 248) } : {}),
      },
    };
  }

  G.buildEpisodeHeroKit = buildHeroKit;

  G.trialSkills = (m, hero, foe) => {
    const first = m.part === 1, ranged = m.part === 7, color = m.color;
    const word = first ? 'OVERDRIVE' : ranged ? 'TUSK' : 'HAMON';
    buildHeroKit(hero, {
      part: m.part, color, superName: m.superName, ranged, word,
      hp: 132, speed: ranged ? 83 : 70, cutinId: hero,
    });
    const rivalColor = ranged ? '#c6fc66' : first ? '#e574ca' : '#ff7542';
    const moves = ['light', 'heavy'].map((suffix, i) => {
      const id = foe + '_' + suffix, delay = i ? .54 : .36;
      const move = G.MOVES[id] = {
        slot: 'enemy', body: i ? 'rise' : 'cross', active: [.12, .24],
        warn: { tier: i ? 'W2' : 'W1', dur: delay }, dur: i ? .65 : .45, depth: 8,
        reach: [0, i ? 42 : 36], dmg: i ? 17 : 11, push: i ? 12 : 7, energy: 10, sfx: 'whoosh',
        fxHit: i ? 'heavy' : 'light', accent: rivalColor,
      };
      if (ranged) Object.assign(move, {
        melee: false, fireAt: [.17], shotFrom: fromHand,
        shot: projectile(rivalColor, i ? 16 : 11, i ? 130 : 156, true),
      });
      return id;
    });
    G.KITS[foe] = {
      moves, hp: ranged ? 206 : first ? 177 : 192, speed: ranged ? 61 : 48,
      brain(a, dt, c) {
        if (!dt || a.rootT > 0) return true;
        const p = c.player, dx = p.x - a.x, gap = Math.abs(dx), dy = p.y - a.y;
        aim(a, p);
        const keep = ranged ? 85 : 19;
        if (gap > keep + 3 || Math.abs(dy) > 5 || (ranged && gap < 45)) {
          fight.walkTo(a, p.x - a.facing * keep, p.y, dt, a.speed);
          aim(a, p);
        } else a.play('idle');
        if (a.cool <= 0 && Math.abs(dy) < 7 && gap <= (ranged ? 138 : 23)) {
          const i = c.data.turn++ % 3 === 1 ? 1 : 0;
          G.AI.tele(a, moves[i]); a.cool = i ? 1.62 : 1.26;
        }
        return true;
      },
    };
    G.enemyUltimate.register(
      foe,
      ranged ? '铁球 · 双重回转' : first ? '尸生人 · 暗夜扑袭' : '街头重拳 · 交叉突袭',
      ranged ? 'rings' : first ? 'chase' : 'cross',
      rivalColor,
      21
    );

    const allyTechs = new Map();

    function technique(c) {
      const p = c.player, b = c.boss, d = c.data;
      if (!b || d.cool > 0) return false;
      const custom = allyTechs.get(p.cid);
      if (custom) return custom(c, p, b, d);
      if (first) {
        fight.startMove(p, {
          slot: 'technique', body: 'skill', breath: true, dur: 2.2,
          cancel: .12, active: [0, .01], melee: false,
        });
        return true;
      }
      aim(p, b);
      d.cool = ranged ? 2.15 : 1.55;
      if (ranged) {
        fight.startMove(p, {
          slot: 'technique', body: 'skill', dur: .49, active: [.1, .39], melee: false,
          fireAt: [.115, .213, .32], shotFrom: fromHand, shot: projectile('#ffdb4a', 9, 190, true, 'SPIN!'),
          shotMod(a) { return { ang: Math.atan2(b.y - a.y, b.x - a.x) }; },
        });
      } else {
        const read = b.tele && Math.abs(p.x - b.x) <= 48 && Math.abs(p.y - b.y) < 11;
        p.iframe = .36; fight.ghostBurst(p, 3);
        if (read) {
          const [lo, hi] = c.spec.arena, behind = b.x + p.facing * 18;
          p.x = behind > hi || behind < lo ? b.x - p.facing * 18 : behind; p.y = b.y; aim(p, b);
          p.nextMul = 2; p.nextMulT = .9; d.reads++;
          fight.gainEnergy(p, 26, 'feint');
          G.ui.hint('你的下一句话已被我看穿！按 J 重击！', 1.1);
        } else {
          G.world.move(p, -p.facing * 23, 0);
          G.ui.hint('抓对手蓄力瞬间按 I 预判绕背', .85);
        }
        fight.startMove(p, { body: 'dodge', slot: 'technique', melee: false, dur: .13, active: [0, .01] });
      }
      return true;
    }

    return {
      allyTechs,
      fromHand,
      spin,
      roster: {
        [hero]: [
          m.name,
          first ? '太阳波纹' : ranged ? '牙 ACT1-4' : '波纹诡计',
          first ? '仙道调息' : ranged ? '黄金回转爪弹' : '预判佯攻',
          m.superName,
          color,
          first ? 'SUNLIGHT HAMON' : ranged ? 'TUSK · GOLDEN SPIN' : 'HAMON TRICKSTER',
        ],
      },
      technique,
      open(c, enemy) {
        Object.assign(c.data, { turn: 0, reads: 0, cool: 0 });
        enemy.energy = 0;
        G.ui.hint(m.hint, 3.5);
        c.on('special', () => G.ui.hint(null));
        c.on('enemyUltimate', () => G.ui.hint(null));
        c.on('hurt', () => { if (first && c.player.cid === hero) c.player.energy = Math.max(0, c.player.energy - 10); });
      },
      skillTick(c, dt) {
        const p = c.player, d = c.data;
        d.cool = Math.max(0, d.cool - dt);
        if (p.atk?.breath) {
          if ((p.atkT > .16 && !G.input.isDown('technique')) || p.energy >= 100) p.atk.dur = p.atkT;
          else fight.gainEnergy(p, dt * 54, 'breath');
        }
      },
      drawPixel(P, cx, cy, c) {
        const a = c.player, t = c.t, x = a.x - cx, y = a.y - cy, sc = G.actorScale ? G.actorScale(a) : 1;
        const pColor = this.roster[a.cid]?.[4] || color;
        if (a.atk?.breath || a.nextMul > 1 || a.state === 'special' || (ranged && a.atk?.slot === 'technique')) {
          spin(P, x, y - Math.round(16 * sc), (17 + Math.sin(t * 9) * 3) * sc, t * 6, pColor);
        }
        if (c.boss?.tele && ranged) {
          const bsc = G.actorScale ? G.actorScale(c.boss) : 1;
          spin(P, c.boss.x - cx, c.boss.y - cy - Math.round(17 * bsc), 10 * bsc, t * 13, rivalColor);
        }
        if (c.data.cool > 0) {
          const bw = Math.max(12, Math.round(18 * sc)), half = bw >> 1;
          G.px.rect(P, x - half, y + 2, bw, 2, '#20132f');
          G.px.rect(P, x - half, y + 2, Math.round(bw * (1 - Math.min(1, c.data.cool / (ranged ? 2.15 : 1.55)))), 1, pColor);
        }
      },
    };
  };
})();
