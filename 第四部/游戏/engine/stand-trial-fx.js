// 两只非人形替身仅在钻石试炼中变换原像素帧，危险区仍由原战斗管线结算。
(() => {
  'use strict';
  const G = window.G, states = new Set(), fights = new WeakSet(), images = new WeakMap();
  const EPS = 1e-8, DEG = Math.PI / 180, TAU = Math.PI * 2;
  const clamp = v => Math.max(0, Math.min(1, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const colour = q => G.D.stands[q.id].aura;
  const palettes = {
    harvest: ['#2a1c00', '#6a4a08', '#b0821c', '#e0b83c', '#f8e478', '#fffce0'],
    cheaptrick: ['#1a1024', '#3e2a5a', '#6a4a98', '#987abc', '#c8b0e0', '#f4e8ff'],
  };
  const names = { harvest: 'ハーヴェスト・総出', cheaptrick: 'チープ・トリック・背後の囁き' };
  const nameImages = new Map();
  // 可选适配器失败只关闭这次增强；原危险区和像素帧始终继续。
  function pixel(q, action, ...args) {
    const fx = q.pixel;
    if (!fx) return;
    try { return fx[action](...args); } catch (_) { try { fx.clear(q); } catch (_) {} q.pixel = null; }
  }
  function spawn(q, id, scale, dy = 0, ttl = .3, age = 0) {
    const h = q.hazards[0];
    if (!h || !pixel(q, 'has', id) || pixel(q, 'count', q) >= 3) return;
    const effect = pixel(q, 'spawn', id, { x: h.x, y: h.y + dy, flip: q.dir < 0,
      scale, palette: palettes[q.id], seed: 17 + q.events.size, ttl, layer: q,
      options: id === 'status/confused' ? { marks: palettes[q.id] } :
        id === 'nature/spore-burst' ? { cap: palettes[q.id], stem: palettes[q.id] } : {} });
    // spore-burst 略去蘑菇，只取沉没后的尘云；预热仍走库内固定步长模拟。
    if (effect && age) { try { effect.inst.update(age); } catch (_) { effect.dead = true; } }
  }
  function nameImage(name) {
    if (nameImages.has(name)) return nameImages.get(name);
    if (!G.f16) G.initFonts?.();
    if (!G.f16 || !G.jpFx?.font) return null;
    const font = G.jpFx.font(G.f16, name), canvas = G.mkCanvas(Math.ceil(font.width(name)) + 4, font.lh + 4);
    let x = 2;
    for (const ch of name) {
      if (font.has(ch)) font.draw(canvas.g, ch, x, 2, '#fff', { outline: '#17101e' });
      else {
        // 补充字库没有的日文汉字/浊音仍用独立黑体，保留原招式名。
        const g = canvas.g;
        g.font = 'bold 16px "Yu Gothic", "Meiryo", sans-serif'; g.textBaseline = 'top';
        g.lineWidth = 2; g.strokeStyle = '#17101e'; g.fillStyle = '#fff';
        g.strokeText(ch, x, 2); g.fillText(ch, x, 2);
      }
      x += font.adv(ch);
    }
    nameImages.set(name, canvas);
    return canvas;
  }
  function shout(q) {
    if (!G.uifx?.sfx) return;
    const name = G.jpFx?.skill?.({ skillText: names[q.id] }, q.e) || names[q.id];
    if (G.D.ui?.sfx) G.D.ui.sfx[name] ||= { text: name, size: 16 };
    const h = q.hazards[0];
    q.word = G.uifx.sfx(name, { wx: h.x, wy: h.y - 72 },
      { pop: 0, jitter: 0, drift: [0, 0], scale: 1, dur: .48 });
    if (!q.word) return;
    q.word.trialFx = q; q.word.trialImage = nameImage(name);
    const start = q.t;
    // 喊字队列原用 UI 时间；仅本招的字改读危险区时钟，暂停/时停不提前消失。
    Object.defineProperty(q.word, 't', { configurable: true, get: () => q.t - start, set() {} });
  }
  if (G.uifx?.drawWord) {
    const original = G.uifx.drawWord;
    G.uifx.drawWord = function (g, word) {
      const q = word.trialFx;
      if (!q) return original.call(this, g, word);
      if (!valid(q)) { stop(q); return; }
      const image = word.trialImage;
      if (!image) return original.call(this, g, word);
      const pos = G.cam.w2u(word.wx, word.wy, 0), x = pos.x ?? pos[0], y = pos.y ?? pos[1];
      const left = Math.max(8, Math.min(632 - image.width, x - image.width / 2));
      g.save(); g.imageSmoothingEnabled = false; g.globalAlpha *= clamp((word.dur - word.t) / .12);
      g.drawImage(image, Math.round(left), Math.round(y - image.height / 2)); g.restore();
    };
  }
  function enhance(q) {
    const f = q.t * 60, event = (key, at, fn) => {
      if (f + EPS < at || q.events.has(key)) return;
      q.events.add(key); fn();
    };
    if (q.id === 'harvest') {
      if (q.strong) event('dust', 39, () => spawn(q, 'nature/spore-burst', .22, 1, .35, 2.6));
      for (let i = 0; i < (q.strong ? 1 : 3); i++) event('land' + i, 51 + i * 22,
        () => spawn(q, 'impacts/hit-spark', .16, 0, .28));
    } else {
      // 只播聚拢碎光与竖线，避免库内示意人形的轮廓盖住廉价把戏。
      event('appear', 39, () => spawn(q, 'arcane/blink-in', .26, -10, .35));
      if (!q.strong) event('talk', 39, () => spawn(q, 'status/confused', .23, -27, .35));
      if (q.strong) event('hit', 51, () => spawn(q, 'impacts/hit-spark', .26, -6, .3));
    }
    if (q.strong) event('name', 51, () => shout(q));
  }
  const valid = q => !q.stopped && q.run === G.runId && G.world.fight === q.c && G.world.combat &&
    q.data === q.c.data && q.attempt === q.c.attempt && q.c.boss === q.e &&
    q.e.hp > 0 && !q.e.dead && !q.e.remove && G.world.stage.actors.includes(q.e);

  function stop(q) {
    if (q.stopped) return;
    q.stopped = true;
    pixel(q, 'clear', q);
    if (q.word && G.uifx?.words) G.uifx.words = G.uifx.words.filter(w => w !== q.word);
    for (const h of q.hazards) { h.dead = true; h.hidden = true; }
    if (q.e.draw === q.draw) {
      if (q.hadDraw) q.e.draw = q.originalDraw;
      else delete q.e.draw;
    }
    states.delete(q);
  }
  function bindFight(c) {
    if (fights.has(c)) return;
    fights.add(c);
    // end/fail 先改闭包中的结果，异步清理晚于本帧判定；此处立即关掉本战的旧危险区。
    for (const name of ['end', 'fail']) {
      const original = c[name];
      c[name] = function (...args) {
        for (const q of states) if (q.c === c) stop(q);
        return original.apply(this, args);
      };
    }
  }

  function frameImage(pixels, tint) {
    let cache = images.get(pixels);
    if (!cache) { cache = new Map(); images.set(pixels, cache); }
    if (cache.has(tint)) return cache.get(tint);
    const canvas = G.mkCanvas(pixels.w, pixels.h), g = canvas.g;
    const rgba = g.createImageData(pixels.w, pixels.h);
    new Uint32Array(rgba.data.buffer).set(pixels.u32);
    g.putImageData(rgba, 0, 0);
    if (tint) {
      g.globalCompositeOperation = 'source-in'; g.fillStyle = tint;
      g.fillRect(0, 0, pixels.w, pixels.h); g.globalCompositeOperation = 'source-over';
    }
    cache.set(tint, canvas);
    return canvas;
  }
  function stamp(g, pixels, x, y, dir, pose, alpha = 1, tint = null) {
    g.save();
    g.imageSmoothingEnabled = false;
    g.globalAlpha *= alpha;
    g.translate(Math.round(x), Math.round(y));
    g.rotate((pose.rot || 0) * dir * DEG);
    // Atlas.pix 已含丰收 0.4 / 廉价把戏 0.6 的显示倍率；这里仅施加动作的形变。
    g.scale(dir * (pose.sx || 1), pose.sy || 1);
    g.drawImage(frameImage(pixels, tint), -pixels.ox, -pixels.oy);
    g.restore();
  }
  function line(g, x0, y0, x1, y1, col, alpha = 1) {
    g.save(); g.globalAlpha *= alpha; g.strokeStyle = col; g.lineWidth = 1;
    g.beginPath(); g.moveTo(Math.round(x0) + .5, Math.round(y0) + .5);
    g.lineTo(Math.round(x1) + .5, Math.round(y1) + .5); g.stroke(); g.restore();
  }
  const pulse = local => local <= 12 ? clamp(local / 12) : clamp((21 - local) / 9);
  function phase(q) {
    const f = Math.round(q.t * 60 * 1e8) / 1e8;
    if (q.strong) return { f, index: f < 51 ? 0 : f < 62 ? 1 : 2,
      local: f < 51 ? f : f < 62 ? f - 51 : f - 62 };
    const index = Math.max(0, Math.min(2, Math.floor((f - 39 + EPS) / 22)));
    return { f, index, local: Math.max(0, f - 39 - index * 22) };
  }
  function sprite(q, row, local) {
    const at = G.atlas(q.id);
    return at.pix(row, at.frameAt(row, local / 60), false);
  }
  function harvest(q, g, x, y, ph) {
    const { f, index, local } = ph, dir = q.dir, col = colour(q);
    const gather = clamp(f / 39), k = f < 39 ? 0 : pulse(local);
    const n = q.strong ? 12 : [3, 6, 9][index];
    const row = !q.strong && index === 2 || q.strong && index === 1 ? 'carry' : 'walk';
    const pixels = sprite(q, row, local);
    if (!pixels) return;
    x += (q.origin.x - q.x) * (1 - gather); y += (q.origin.y - q.y) * (1 - gather);
    for (let i = 0; i < n; i++) {
      let dx, dy, rot, sy = 1, sting = 0;
      if (q.strong) {
        const ring = i < 6 ? 0 : 1, angle = i % 6 * TAU / 6 + ring * TAU / 12;
        const radius = index === 0 ? 16 + ring * 10 : index === 1 ? mix(6, 0, clamp(local / 10)) :
          (16 + ring * 10) * clamp(local / 19);
        dx = Math.cos(angle + (index === 0 ? f * .04 : 0)) * radius;
        dy = Math.sin(angle + (index === 0 ? f * .04 : 0)) * radius * .32;
        rot = index === 1 ? 24 : Math.cos(angle) * 12; sting = index === 1 ? 4 : 0;
        sy = index === 1 ? 1.12 : 1;
      } else if (index === 0) {
        dx = -12 + 12 * k + (i - 1) * 5; dy = (i - 1) * 4 * k; rot = 15 * k;
      } else if (index === 1) {
        const wing = i < 3 ? -1 : 1;
        dx = (i % 3 - 1) * 6 - 12 * (1 - k); dy = wing * 6 * k;
        rot = wing * 12 * k; sting = 4 * k;
      } else {
        const scatter = clamp((local - 12) / 9);
        dx = (i % 3 - 1) * (6 + 8 * scatter) - 8 + 8 * k;
        dy = (Math.floor(i / 3) - 1) * (4 + 6 * scatter); rot = 0; sy = 1 + .12 * k;
      }
      const sx = x + dir * dx, yy = y + dy, alpha = q.e.alpha ?? 1;
      if (sting) line(g, sx + dir * 3, yy - 5, sx + dir * (3 + sting), yy - 5, col, .9);
      if (k > .4 || q.strong && index === 1) {
        stamp(g, pixels, sx - dir * 3, yy, dir, { rot, sy }, alpha * .2, col);
      }
      stamp(g, pixels, sx, yy, dir, { rot, sy }, alpha * (q.strong && index === 2 ? 1 - .6 * clamp(local / 19) : 1));
      const land = q.strong ? 51 : 51 + index * 22, dustT = (f - land) / 14;
      if (dustT >= 0 && dustT < 1) {
        g.save(); g.globalAlpha *= .65 * (1 - dustT); g.fillStyle = palettes.harvest[2 + i % 3];
        for (let j = 0; j < 3; j++) g.fillRect(Math.round(sx + dir * (j - 1) * (2 + dustT * 6)),
          Math.round(yy + 1 - Math.sin(dustT * Math.PI) * (2 + j)), 1, 1);
        g.restore();
      }
      if (index === 2) {
        const dust = q.strong ? clamp(local / 19) : clamp((local - 12) / 9);
        line(g, sx, yy + 1, sx - dir * dust * 4, yy + 1, col, .6 * (1 - dust));
      }
    }
  }
  function cheaptrick(q, g, x, y, ph) {
    const { f, index, local } = ph, dir = q.dir, col = colour(q);
    const gather = clamp(f / 39), k = f < 39 ? 0 : pulse(local);
    let row = ['talk', 'idle', 'look'][index], dx = 0, rise = 0, rot = 0, sx = 1, sy = 1;
    if (q.strong) {
      row = index === 0 ? 'idle' : 'look';
      rise = index === 0 ? Math.min(12, Math.floor(f / 17) * 4) : index === 1 ? 12 : 12 * (1 - clamp(local / 19));
      dx = index === 1 ? 4 : 0; rot = index === 1 ? 25 : index === 2 ? 25 * (1 - clamp(local / 19)) : 8;
      sy = index === 1 ? 1.1 : 1;
    } else if (index === 0) {
      dx = 6 * k; rot = Math.sin(local * Math.PI / 6) * 8 * clamp(local / 3) * clamp((21 - local) / 3);
    }
    else if (index === 1) { rise = 8 * k; rot = 20 * k; sx = 1 - .15 * k; }
    else { dx = 4 * k; rot = 25 * k; sy = 1 + .1 * k; }
    const pixels = sprite(q, row, local);
    if (!pixels) return;
    x += (q.origin.x - q.x) * (1 - gather) + dir * dx;
    y += (q.origin.y - q.y + 10) * (1 - gather) - 10 - rise;
    const pose = { rot, sx, sy }, alpha = q.e.alpha ?? 1;
    // 一只实体加最多两层剪影，轮廓张开也占用这两层配额。
    const ghosts = q.strong && index === 1 ? 1 : k > .2 ? 2 : 0;
    for (let i = ghosts; i > 0; i--) stamp(g, pixels, x - dir * i * 2, y + i, dir, pose, alpha * .13, col);
    if (q.strong && index === 1) stamp(g, pixels, x, y, dir,
      { rot, sx: 1.18, sy: 1.15 }, alpha * .3, col);
    stamp(g, pixels, x, y, dir, pose, alpha);
    if (index === 0) {
      for (let i = 0; i < 3; i++) {
        const radius = (3 - i) * 3 * (1 - k * .65);
        line(g, x + dir * radius, y - 9 - i, x + dir * (radius + 2), y - 6 + i, col, .6);
      }
    }
  }
  function draw(q, g, cx, cy, options) {
    if (!valid(q)) { stop(q); return q.originalDraw.call(q.e, g, cx, cy, options); }
    if (!q.e.visible || q.e.alpha <= 0) return;
    pixel(q, 'draw', g, q, cx, cy);
    (q.id === 'harvest' ? harvest : cheaptrick)(q, g, q.x - cx, q.y - cy, phase(q));
  }

  function cast(c, e, id, target) {
    if (!['harvest', 'cheaptrick'].includes(id) || !c.spec.trial) return;
    for (const old of states) if (old.e === e) stop(old);
    const q = { c, e, id, run: G.runId, data: c.data, attempt: c.attempt, t: 0,
      x: target.x, y: target.y, dir: target.facing < 0 ? -1 : 1, strong: !!target.strong,
      origin: { x: e.x, y: e.y }, hazards: [], originalDraw: e.draw,
      hadDraw: Object.prototype.hasOwnProperty.call(e, 'draw'), stopped: false };
    q.pixel = window.JojoFx; q.events = new Set();
    if (!valid(q)) return;
    bindFight(c);
    q.draw = (g, cx, cy, options) => draw(q, g, cx, cy, options);
    e.draw = q.draw; states.add(q);
    const damage = q.strong ? [15] : id === 'harvest' ? [4, 4, 7] : [4, 5, 6];
    damage.forEach((dmg, index) => {
      const h = c.hazard({ owner: e, side: 'enemy', shape: 'ellipse', x: q.x, y: q.y, rx: 28, ry: 10,
        // 微小容差只抵消累计浮点误差，让51/73/95帧的两帧窗口不拖后一帧。
        warn: (51 + index * 22) / 60 - EPS, dur: q.strong ? .18 : 2 / 60,
        once: true, dmg, push: q.strong || index === 2 ? 14 : 0,
        guard: 'normal', parry: false, hidden: index > 0, colour: colour(q), accent: colour(q),
        sfx: 'whoosh', sfxHit: 'slash' });
      const has = h.hitSet.has.bind(h.hitSet);
      // 原管线在命中后才记去重；无敌/闪避继续等本窗。每次查目标也复核身份，防止回调中换战后继续结算。
      h.hitSet.has = uid => { if (!valid(q)) { stop(q); return true; } return has(uid); };
      q.hazards.push(h);
    });
    // 视觉落点取生成后的危险区，后续移动、换人、镜头均不重新瞄准。
    q.x = q.hazards[0].x; q.y = q.hazards[0].y;
    return q;
  }
  const updateHazards = G.combat.updateHazards;
  G.combat.updateHazards = function (dt) {
    for (const q of states) {
      if (!valid(q)) { stop(q); continue; }
      const w = G.world;
      // 与危险区共享慢放、演出暂停和时停规则，不借用本体动作时钟或另起计时器。
      const step = !w.cine && !(G.time && G.time.flowScale() === 0 && !G.time.immune.has(q.e)) ? dt * w.slow : 0;
      q.t += step;
      pixel(q, 'update', step, q);
      if (q.t >= (q.strong ? 82 : 105) / 60 - EPS) { stop(q); continue; }
      const next = q.hazards.find(h => !h.dead && h.t < h.warn + h.dur - EPS);
      for (const h of q.hazards) h.hidden = h !== next;
      enhance(q);
    }
    return updateHazards.call(this, dt);
  };
  G.standTrialFx = { cast };
})();
