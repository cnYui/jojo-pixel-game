// 第五部水生、附着型替身的演出读取原危险区和剧情时钟，命中仍由章节战结算。
(() => {
  'use strict';
  const G = window.G, P = G.P5;
  const clamp = t => Math.max(0, Math.min(1, t));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = t => t * t * (3 - 2 * t);
  const tau = Math.PI * 2;
  const water = ['#204250', '#387a87', '#69b3bb', '#c3ebe4'];
  const sprayColors = water.slice(1);
  const tongue = ['#521d34', '#aa3b60', '#fa8f9c', '#ffe1bd'];

  function dot(g, color, x, y, w = 1, h = 1) {
    g.fillStyle = color;
    g.fillRect(Math.round(x), Math.round(y), w, h);
  }

  function ripple(g, x, y, radius, alpha) {
    g.save();
    g.globalAlpha *= clamp(alpha);
    const width = Math.round(radius);
    const height = Math.round(radius * .21);
    for (let i = 0; i < 20; i++) {
      const angle = i / 20 * tau;
      dot(g, water[i % 4], x + width * Math.cos(angle), y + height * Math.sin(angle), i % 3 ? 1 : 2);
    }
    g.restore();
  }

  function spray(g, x, y, phase, direction, count = 12) {
    g.save();
    g.globalAlpha *= 1 - phase;
    window.JojoStandAttackFx.waterSpray((...args) => dot(g, ...args), {
      x, y, progress: phase, direction, colors: sprayColors, count,
    });
    g.restore();
  }

  function styleClash(hazard, origin, progress, striking) {
    const targetX = origin.move === 'dash' ? origin.tx : (hazard.x0 + hazard.x1) / 2;
    const targetY = (hazard.y0 + hazard.y1) / 2;
    const direction = Math.sign(targetX - origin.x) || origin.facing;
    if (origin.move === 'blink') {
      return { direction, targetX, targetY,
        x: striking ? targetX : origin.x,
        y: striking ? targetY - Math.sin(progress * Math.PI) * 13 : origin.y + progress * 11,
        wake: striking ? 2 : 0, alpha: striking ? 1 - progress * .24 : 1 - progress * .77,
        angle: direction * (striking ? -.46 + .58 * progress : .18 * progress) };
    }
    if (origin.move === 'dash') {
      return { direction, targetX, targetY,
        x: striking ? mix(origin.x, targetX, ease(progress)) : origin.x - direction * progress * 6,
        y: striking ? mix(origin.y, targetY, progress) - Math.sin(progress * Math.PI) * 7 : origin.y + progress * 4,
        wake: striking ? 5 : 0, alpha: 1, angle: direction * (striking ? .04 : -.10 * progress) };
    }
    // 水洼内短咬，身体斜冲、收回。攻击行与出水残影使用同一方向。
    const bite = striking ? Math.sin(progress * Math.PI) : 0;
    return { direction, targetX, targetY, x: origin.x + direction * (bite * 19 - (striking ? 0 : progress * 5)),
      y: origin.y - bite * 8, wake: striking ? 1 : 0, alpha: 1,
      angle: direction * (striking ? (progress - .43) * .59 : -.27 * progress) };
  }

  function clashPose(c) {
    // 同时两个预警时，当前正在释放的危险区先驱动身体。
    const attacks = G.world.hazards.filter(h => h.owner === c.boss && h.p5Clash && !h.dead && h.t >= h.delay);
    const hazard = attacks.find(h => h.phase === 'active') || attacks.at(-1);
    if (!hazard) return null;
    const now = hazard.t - hazard.delay, striking = hazard.phase === 'active';
    const anticipation = Math.min(.27, hazard.warn);
    const progress = striking ? clamp((now - hazard.warn) / hazard.dur)
      : anticipation ? clamp(1 + (now - hazard.warn) / anticipation) : 0;
    return { hazard, striking, progress, ...styleClash(hazard, hazard.p5Clash, progress, striking) };
  }

  function drawClash(g, c, actor, cx, cy, options, drawBody) {
    const pose = clashPose(c);
    const atlas = actor.atlas;
    if (!pose || !atlas.ready()) return drawBody.call(actor, g, cx, cy, options);
    const { x, y, targetX, targetY, direction, angle, striking, progress, wake, alpha, hazard } = pose;
    const action = striking ? 'attack' : 'pose';
    const frame = Math.min(atlas.frames(action) - 1, Math.floor(progress * atlas.frames(action)));
    const visualY = y - actor.z + actor._pivotDy();
    const asc = G.actorScale ? G.actorScale(actor) : actor.scale;
    if (options.ghosts !== false) actor.drawGhosts(g, cx, cy);
    if (striking) {
      for (let i = wake; i > 0; i--) {
        const trailX = x - direction * i * 5, trailY = targetY + Math.sin(progress * 8 + i) * 2;
        ripple(g, trailX - cx, trailY - cy, 4 + i + progress * 5, (.32 + i * .03) * actor.alpha);
        if (i <= 2 && hazard.p5Clash.move === 'dash' && progress > .28) {
          atlas.draw(g, action, frame, trailX - cx, visualY - cy + i * 2, {
            flip: direction < 0, scale: asc * (1 - i * .1), alpha: actor.alpha * (.34 - i * .085),
            tint: { color: water[2], k: .32 },
          });
        }
      }
      spray(g, x - cx, targetY - cy, progress, direction, actor.phaseI ? 16 : 12);
    } else if (progress > 0) {
      const from = hazard.p5Clash.move === 'blink' ? targetX : x;
      ripple(g, from - cx, targetY - cy, 5 + progress * 15, .25 + progress * .55);
      if (hazard.p5Clash.move === 'blink') ripple(g, x - cx, actor.y - cy, 12 - progress * 6, alpha);
    }
    if (striking && Math.abs(x - actor.x) > 22) {
      // 跳到别处的攻击画面跟随危险区，原水洼的可击中位置仍有实体和水圈。
      ripple(g, actor.x - cx, actor.y - cy, 9 + 5 * progress, actor.alpha * .6);
      atlas.draw(g, 'idle', 0, actor.x - cx, actor.y - cy - actor.z + actor._pivotDy(), {
        flip: actor.facing < 0, scale: asc, alpha: actor.alpha * .8,
      });
    }
    atlas.draw(g, action, frame, x - cx, visualY - cy, {
      flip: direction < 0, scale: asc, rot: angle, alpha: actor.alpha * alpha,
      flash: actor.flashNow(), tint: actor.tint, outline: options.outline || actor.outline,
      sil: options.sil, backlit: options.backlit, rim: options.rim, dither: options.dither,
    });
  }

  function tongueCord(g, dx, dy, time, alpha) {
    const n = Math.max(1, Math.min(36, Math.ceil(Math.hypot(dx, dy))));
    g.save();
    g.globalAlpha *= alpha;
    for (let i = 0; i <= n; i++) {
      const u = i / n, x = dx * u;
      const y = dy * u - Math.sin(u * Math.PI) * (3 + Math.sin(time * 24) * 2);
      dot(g, tongue[0], x, y, 2, 2);
      if (i % 2 === 0) dot(g, tongue[1], x, y);
    }
    g.restore();
  }

  function drawTalkingHead(at, c) {
    const { reverseAt, reverseEnd, reverseAnimation } = c.data;
    if (!reverseAnimation) return;
    const remaining = reverseAt == null ? 0 : reverseAt - c.t;
    if (remaining > .65) return;
    const attached = reverseAt == null;
    if (attached && reverseAnimation.target !== c.player.uid) return;
    const ended = attached && c.player.controlReverseUntil <= G.clk.world;
    if (ended && c.t >= reverseEnd + .22) return;
    const target = c.player, tsc = G.actorScale ? G.actorScale(target) : target.scale, psc = G.partCharScale ? G.partCharScale() : 1;
    const mX = target.x + target.facing * 4 * tsc;
    const mY = target.headY() + target.topPx() * tsc * .25;
    const progress = attached ? 1 : ease(clamp(1 - remaining / .65));
    const fromX = reverseAnimation.x, fromY = reverseAnimation.y;
    const x = mix(fromX, mX, progress);
    const y = mix(fromY, mY, progress) - Math.sin(progress * Math.PI) * 8;
    const age = Math.max(0, c.t - reverseAnimation.start);
    const alpha = ended ? clamp((reverseEnd + .22 - c.t) / .22) : 1;
    const atlas = G.atlas('talkinghead'), name = attached ? 'pose' : 'attack';
    at(x, y, g => {
      if (!attached) tongueCord(g, fromX - x, fromY - y, age, .8);
      else for (let i = 0; i < 5; i++) {
        const t = (age * 2.9 + i / 5) % 1, dir = i % 2 ? -1 : 1;
        const dx = dir * (3 + t * 11), dy = -1 - t * 12 - i % 2 * 3;
        dot(g, tongue[1], dx, dy, 2, 1);
        if (t < .8) dot(g, tongue[2 + i % 2], dx + dir, dy - 1);
      }
      atlas.draw(g, name, atlas.frameAt(name, age), 0, attached ? 7 : 5, {
        flip: attached ? target.facing < 0 : fromX > mX, alpha, scale: (attached ? .7 : 1) * psc,
        rot: attached ? .5 * target.facing : Math.atan2(mY - fromY, Math.abs(mX - fromX)) * .35,
      });
    });
  }

  function drawFishingLine(g, c, hook) {
    const { boss } = c;
    if (!boss) return;
    const age = c.t - hook.at;
    const hazard = hook.hazard;
    const warn = hazard?.warn ?? .95, dur = hazard?.dur ?? .18;
    const startX = boss.x + boss.facing * 5, startY = boss.y - 23;
    const cast = ease(clamp(age / Math.min(.32, warn)));
    const reel = ease(clamp((age - warn - dur) / .20));
    const tx = mix(startX, hook.x, cast * (1 - reel));
    const ty = mix(startY, 179, cast * (1 - reel));
    const swing = Math.sin(cast * Math.PI) * (c.boss.phaseI ? 19 : 10);
    const steps = Math.max(1, Math.ceil(Math.hypot(tx - startX, ty - startY)));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, bend = Math.sin(t * Math.PI);
      const x = mix(startX, tx, t) + boss.facing * bend * swing;
      const y = mix(startY, ty, t) - bend * swing;
      dot(g, '#352937', x, y + 1);
      dot(g, (i + Math.floor(age * 70)) % 13 < 3 ? '#fff6c1' : '#957c63', x, y);
    }
    const color = '#e9dfb3';
    dot(g, color, tx, ty - 4, 1, 5);
    dot(g, color, tx + 1, ty, 3, 1);
    dot(g, color, tx + 3, ty - 2, 1, 2);
  }

  function drawAging(g, c) {
    const { boss, player } = c, age = c.data.age || 0;
    if (!boss || age < 1) return;
    const t = c.t, range = 11 + age * .28, strength = .2 + age * .006;
    const x = boss.stand?.x ?? boss.x, y = boss.y - 5;
    g.save();
    for (let i = 0; i < 24; i++) {
      const phase = (t * (.6 + boss.phaseI * .12) + i * .153) % 1;
      const flow = mix(x, player.x, phase * .87), side = i % 2 ? -1 : 1;
      const drift = side * (4 + range * phase) * (i % 5 + 2) / 6;
      g.globalAlpha = Math.sin(phase * Math.PI) * strength * (.56 + i % 3 * .15);
      const color = ['#63516c', '#a88eb0', '#d5bbc8'][i % 3];
      dot(g, color, flow + drift, y - 3 - phase * 29 - (i % 4) * 4, 3 + i % 4, 1 + i % 3);
    }
    if (age >= 100) {
      const pulse = Math.min(1, Math.max(0, (c.data.ageHit || 0) - t - .70) / .30);
      g.globalAlpha = pulse * .8;
      for (let i = 0; i < 7; i++) {
        const a = i / 7 * tau + t * 2;
        dot(g, '#e8c9d2', player.x + Math.cos(a) * (10 + 8 * (1 - pulse)),
          player.y - 13 + Math.sin(a) * 9, 2, 2);
      }
    }
    g.restore();
  }

  function drawMetallica(at, c) {
    const { grab, bladeVisual } = c.data;
    if (!bladeVisual) return;
    const player = c.player, psc = G.actorScale ? G.actorScale(player) : player.scale;
    const x = player.x + player.facing * 4 * psc;
    const y = player.headY() + player.topPx() * psc * .31;
    const age = grab ? Math.max(0, G.ui.qte?.t ?? c.t - bladeVisual.at) : c.t - bladeVisual.at;
    if (!grab && age >= .26) return;
    const build = ease(clamp(age / .25));
    at(x, y, g => {
      const scatter = grab ? 1 - build : clamp(age / .26);
      const drift = grab ? 0 : scatter * 10 * player.facing;
      for (let i = 0; i < 9; i++) {
        const angle = (i / 9) * tau + age * 3.4;
        const dx = Math.cos(angle) * (2 + scatter * 9) + drift;
        const dy = Math.sin(angle) * (1 + scatter * 6);
        dot(g, '#502e4d', dx, dy, 3, 2);
        dot(g, i % 3 ? '#bca9bd' : '#f6e8d7', dx, dy);
      }
      g.save();
      g.globalAlpha *= grab ? build : 1 - scatter;
      g.translate(drift, grab ? 0 : -2 * Math.sin(scatter * Math.PI));
      g.rotate(player.facing * (grab ? .30 - .22 * build : age * 6));
      G.ui.sheet(g, 'razors', 0, 0, 0, .55 + build * .45);
      g.restore();
    });
  }

  function drawSabbath(at, c) {
    const { x, y, hazard } = c.data.shadow;
    if (!hazard || hazard.dead) return;
    const striking = hazard.phase === 'active';
    const phase = striking ? clamp((hazard.t - hazard.warn) / hazard.dur)
      : clamp(hazard.t / hazard.warn);
    const direction = Math.sign(c.player.x - x) || c.player.facing;
    const height = striking ? 0 : -25 * (1 - ease(phase));
    const atlas = G.atlas('blacksabbath');
    at(x, y, g => {
      for (let i = 0; i < 14; i++) {
        const a = i / 14 * tau, r = (10 + (i % 3) * 3) * (striking ? 1 + phase * .8 : .45 + .55 * phase);
        dot(g, i % 2 ? '#281a37' : '#5c4367', Math.cos(a) * r, Math.sin(a) * r * .30, 3, 1);
      }
      g.scale(1 + (1 - phase) * .25, striking ? 1 : .4 + .6 * ease(phase));
      atlas.draw(g, striking ? 'punch' : 'pose', striking ? Math.floor(phase * 3) : 0,
        direction * (striking ? 5 * Math.sin(phase * Math.PI) : 0), -height, {
          flip: direction < 0, scale: G.partCharScale ? G.partCharScale() : 1, alpha: striking ? .9 - phase * .5 : .4 + phase * .36,
          tint: { color: '#523568', k: .28 },
        });
    });
  }

  function drawBabyCube(g, c, cube) {
    const life = clamp((cube.until - c.t) / 5.8);
    const u = ease(clamp((1 - life) * 5.8 / .8));
    const x = cube.x, y = cube.y;
    g.save();
    g.translate(Math.round(x), Math.round(y - 4 * (1 - u)));
    g.scale(.42 + .58 * u, .48 + .52 * u);
    P.drawCube(g, 0, 0, life > .75);
    g.restore();
    if (life < .87 && life > .04) return;
    const spread = life >= .87 ? 1 - u : 1 - life / .04;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * tau;
      const dx = Math.cos(a) * (8 + 12 * spread);
      const dy = Math.sin(a) * (6 + 4 * spread) - 3;
      dot(g, '#4e6655', x + dx, y + dy, 3, 2);
      dot(g, '#d2dfaa', x + dx, y + dy - 1, 2, 1);
    }
  }

  function drawBabyAttack(g, c, hazard) {
    const x = (hazard.x0 + hazard.x1) / 2, y = (hazard.y0 + hazard.y1) / 2;
    const active = hazard.phase === 'active', time = hazard.t - hazard.delay;
    const phase = active ? clamp((time - hazard.warn) / hazard.dur) : clamp(time / hazard.warn);
    const { boss } = c, move = hazard.p5BabyFace, direction = Math.sign(x - boss.x) || boss.facing;
    g.save();
    g.globalAlpha *= active ? 1 - phase * .65 : .38 + phase * .43;
    for (let i = 0; i < 5; i++) {
      const t = i / 4, pulse = Math.sin(phase * Math.PI);
      let px = x, py = y - 3, scale = .42;
      if (move === 'zones') {
        px += (i - 2) * (active ? 4 + 5 * phase : 6 - phase * 2);
        py -= active ? pulse * (6 + (i % 3) * 5) : (2 + i % 3) * phase;
        scale += active ? .35 * (1 - phase) : .15 * phase;
      } else if (move === 'blink') {
        const spread = (active ? phase : 1 - phase) * 15;
        px += (i - 2) * (2 + spread * .4);
        py -= 5 + (1 - t) * spread + i % 2 * 6;
      } else {
        const reach = active ? 1 - phase * .42 : ease(phase) * .83;
        px -= direction * (1 - reach + t * .65) * 20;
        py -= 10 + t * 7 + pulse * 3;
        scale += (1 - t) * .20;
      }
      g.save();
      g.translate(Math.round(px), Math.round(py));
      g.scale(scale, scale);
      P.drawCube(g, 0, 0, active || i % 2 === 0);
      g.restore();
    }
    g.restore();
  }

  function bigApparition(actor, initialPlayer) {
    const original = actor.draw;
    const start = actor.ownT, direction = Math.sign(initialPlayer.x - actor.x) || -1;
    const distance = Math.min(44, Math.max(21, Math.abs(initialPlayer.x - actor.x) * .45));
    actor.draw = function (g, cx, cy, options = {}) {
      const age = Math.max(0, this.ownT - start);
      if (age > .92 || !this.visible || !this.atlas.ready()) return original.call(this, g, cx, cy, options);
      const leap = ease(clamp((age - .14) / .31));
      const fall = ease(clamp((age - .45) / .28));
      const jump = Math.sin(leap * Math.PI);
      const x = this.x - cx + direction * distance * (leap - fall);
      const y = this.y - cy - 17 * jump - 4 * (1 - fall) * leap;
      const name = age < .14 ? 'idle' : 'cast', asc = G.actorScale ? G.actorScale(this) : this.scale;
      for (let i = 2; i >= 1; i--) {
        if (age < .20 || age >= .54) continue;
        const t = i * 6;
        this.atlas.draw(g, name, this.atlas.frameAt(name, age), x - direction * t, y + i * 2, {
          alpha: this.alpha * (.26 / i), scale: asc * (1 - i * .11), flip: direction < 0,
          tint: { color: '#ce81b8', k: .35 },
        });
      }
      this.atlas.draw(g, name, this.atlas.frameAt(name, age), x, y, {
        flip: direction < 0, scale: asc * (1 + leap * .17 - fall * .08),
        alpha: this.alpha, rot: -direction * jump * .2,
      });
    };
  }

  P.nonhumanAttacks = {
    bind(c) {
      const actor = c.boss;
      if (c.data.mechanism === 'squalo' && !actor.p5ClashDraw) {
        const original = actor.draw;
        actor.p5ClashDraw = true;
        actor.draw = function (g, cx, cy, options = {}) {
          const fight = G.world.fight;
          if (!fight || fight.boss !== this || !G.world.combat || !this.visible || this.alpha <= 0 || this.dead) {
            return original.call(this, g, cx, cy, options);
          }
          return drawClash(g, fight, this, cx, cy, options, original);
        };
      }
      // 传话头的贴图从使用者移到受害者嘴边，整个过程只绘制一只。
      if (c.data.mechanism === 'tiziano' && actor.stand) actor.stand.renderHidden = true;
    },
    drawTalkingHead,
    drawFishingLine,
    drawAging,
    drawMetallica,
    drawSabbath,
    drawBabyCube,
    drawBabyAttack,
    bigApparition,
  };
})();
