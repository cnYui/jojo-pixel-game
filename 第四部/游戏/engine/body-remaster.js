// 在隔离版的绘制入口替换本体动作。战斗继续读取原 Actor 的时间、尺寸和碰撞数据。
(() => {
  'use strict';
  const G = window.G;
  if (!G.D) return;
  // 替身即使被旧缓存重新登记，也不能覆盖旧图集、拳影或头像。
  const isStand = id => G.D.chars[id]?.kind === 'stand' || !!G.D.stands[id];
  const art = Object.fromEntries(Object.entries(window.JOJO_P4_ACTION_ART || {}).filter(([id]) => !isStand(id)));
  // 没有整套动作的 NPC 整人沿用旧图，防止行走时突然换成另一套形象。
  const completeArt = id => {
    const spec = art[id]?.source ? art[art[id].source] : art[id];
    return !!spec && Object.keys(G.D.chars[id]?.animations || {}).every(name => spec.poses[name]);
  };
  const actors = Object.fromEntries(Object.entries(window.JOJO_BODY_REMASTER?.actors || {}).filter(([id]) => !isStand(id) && completeArt(id)));
  const previews = new Map();
  const actionAtlases = new Map();
  const observed = new Map();
  const sourceDraw = G.Atlas.prototype.draw;
  const aliases = { idle: 'idle', talk: 'idle', wait: 'idle', walk: 'walk', run: 'walk', dodge: 'dodge' };
  let active = null;

  const artSpec = id => {
    const spec = art[id];
    return spec?.source ? art[spec.source] : spec;
  };

  for (const [id, spec] of Object.entries(art)) {
    if (spec.source) {
      // 同一角色的剧情图集复用画稿及头像，但不共享原动画元数据。
      const base = G.D.chars[spec.source];
      if (!G.D.portraitRemaster?.actors[id]?.inline) {
        G.D.chars[id].heads = { ...base.heads };
        G.D.chars[id].headSize = { ...base.headSize };
      }
      continue;
    }
    G.D.img['body-action/' + id] = spec.image;
    for (const [emotion, frames] of Object.entries(spec.heads || {})) {
      G.D.chars[id].heads[emotion] = frames.map((image, i) => {
        const key = `body-action/${id}/head/${emotion}/${i}`;
        G.D.img[key] = image;
        return key;
      });
      (G.D.chars[id].headSize ||= {})[emotion] = [32, 32];
    }
    for (const [name, image] of Object.entries(spec.portraits || {})) G.D.img[`body-action/${id}/portrait/${name}`] = image;
  }

  G.preloadBodyActionArt = () => G.res.preloadKeys(Object.keys(G.D.img).filter(key => key.startsWith('body-action/')));

  function actionAtlas(source, pose) {
    const spec = artSpec(source.id);
    if (!spec?.poses[pose.name]) return null;
    const image = 'body-action/' + (art[source.id].source || source.id);
    let replacement = actionAtlases.get(source.id);
    if (!replacement) {
      replacement = new G.Atlas('body-action/' + source.id, { image, cell: spec.cell, pivot: spec.pivot,
        animations: source.anims, aliases: source.aliases, amap: source.amap, top: spec.heightPx }, 'char');
      actionAtlases.set(source.id, replacement);
    }
    return replacement.ready() ? replacement : null;
  }

  function drawAction(source, context, logical, frame, x, y, options) {
    const spec = artSpec(source.id);
    if (!spec) return false;
    const pose = source.resolve(logical, options.skin);
    const replacement = actionAtlas(source, pose);
    if (!replacement) return false;
    // 不改 resolve、帧号、翻转或旋转。补偿 dy，避免把原逻辑像素的位移也一起缩小。
    const originalScale = options.scale || 1;
    const top = active?.person.atlas === source ? active.person.topPx() : source.topPx();
    const scale = originalScale * top / spec.heightPx;
    sourceDraw.call(replacement, context, logical, frame, x, y + pose.dy * (originalScale - scale), { ...options, scale });
    observed.set(source.id + ':art:' + pose.name, { frame, flip: !!options.flip, scale });
    return true;
  }

  function rangeAt(clip, age, loop) {
    const length = clip.at(-1).until;
    const time = loop ? ((age % length) + length) % length : Math.min(age, length);
    return clip.find(frame => time < frame.until) || clip.at(-1);
  }

  function prepare(id) {
    if (previews.has(id)) return previews.get(id);
    const spec = actors[id];
    if (!spec) return null;
    const image = 'body-remaster/' + id;
    G.D.img[image] = spec.image;
    const animations = Object.create(null);
    const clips = Object.fromEntries(Object.entries(spec.actions).map(([name, actions]) => {
      let until = 0;
      return [name, actions.map(({ index, durationMs }) => {
        const row = 'r' + Math.floor(index / spec.columns);
        animations[row] ??= { row: Math.floor(index / spec.columns), frames: spec.columns, fps: 0, kind: 'static' };
        until += durationMs;
        return { row, column: index % spec.columns, until };
      })];
    }));
    const atlas = new G.Atlas(image, {
      image, cell: [spec.cell.width, spec.cell.height], pivot: [spec.pivot.x, spec.pivot.y],
      animations, top: spec.heightPx,
    }, 'char');
    const data = { atlas, clips, heightPx: spec.heightPx };
    previews.set(id, data);
    return data;
  }

  const sourceActorDraw = G.Actor.prototype.draw;
  const sourceDrawGhosts = G.Actor.prototype.drawGhosts;
  G.Actor.prototype.draw = function (...args) {
    const outer = active;
    active = { person: this, ghost: false };
    try { return sourceActorDraw.apply(this, args); } finally { active = outer; }
  };
  G.Actor.prototype.drawGhosts = function (...args) {
    const outer = active;
    active = { person: this, ghost: true };
    try { return sourceDrawGhosts.apply(this, args); } finally { active = outer; }
  };

  G.Atlas.prototype.draw = function (context, logical, frame, x, y, options = {}) {
    // 变装先查同源状态动作；未覆盖状态仍保留原图，避免误用默认造型的移动包。
    if (options.skin) {
      if (drawAction(this, context, logical, frame, x, y, options)) return;
      return sourceDraw.call(this, context, logical, frame, x, y, options);
    }
    const person = active?.person;
    const name = aliases[logical];
    const data = name && person?.atlas === this && prepare(person.cid);
    if (!data || !data.atlas.ready()) {
      if (drawAction(this, context, logical, frame, x, y, options)) return;
      return sourceDraw.call(this, context, logical, frame, x, y, options);
    }
    const clip = data.clips[name];
    if (!clip?.length) return sourceDraw.call(this, context, logical, frame, x, y, options);
    const length = clip.at(-1).until;
    const originalFrames = this.frames(logical, options.skin);
    let elapsed = context.captureHitSource ? 0 : person.animT * person.animSpeed * 1000;
    if (active.ghost || person.frozen != null) elapsed = frame * length / Math.max(1, originalFrames);
    else if (name === 'dodge' && person.state === 'dodge' && person._dodge?.dur > 0) {
      elapsed = person._dodge.t / person._dodge.dur * length;
    }
    const current = rangeAt(clip, elapsed, name !== 'dodge');
    // 新画布的 52px 只代表原画规格。每部实机继续使用原先的逻辑身高与缩放。
    const ratio = person.topPx() / data.heightPx;
    const scale = (options.scale || 1) * ratio;
    observed.set(person.cid + ':' + name, { frame: current.column, row: current.row,
      flip: !!options.flip, scale, ghost: active.ghost });
    return sourceDraw.call(data.atlas, context, current.row, current.column, x, y, { ...options, scale });
  };

  const sourcePix = G.Atlas.prototype.pix;
  const smallPixels = new Map();
  G.Atlas.prototype.pix = function (logical, frame, flip) {
    if (!art[this.id]) return sourcePix.call(this, logical, frame, flip);
    const pose = this.resolve(logical);
    const replacement = actionAtlas(this, pose);
    if (!replacement) return sourcePix.call(this, logical, frame, flip);
    // 像素特效调用约定是旧实机像素；把新图等比投回该尺度，避免地图小人和火焰突然变大。
    const ratio = (this.m.top ?? this.py - 4) / artSpec(this.id).heightPx;
    const key = `${this.id}/${pose.name}/${frame ?? pose.f ?? 0}/${!!flip}/${pose.flip}`;
    if (smallPixels.has(key)) return smallPixels.get(key);
    const pixels = sourcePix.call(replacement, logical, frame, flip);
    if (!pixels) return sourcePix.call(this, logical, frame, flip);
    const w = Math.max(1, Math.round(pixels.w * ratio));
    const h = Math.max(1, Math.round(pixels.h * ratio));
    const ox = Math.round(pixels.ox * ratio), oy = Math.round(pixels.oy * ratio);
    const u32 = new Uint32Array(w * h);
    for (let row = 0; row < h; row++) for (let col = 0; col < w; col++) {
      const x = Math.floor((col - ox + .5) / ratio + pixels.ox);
      const y = Math.floor((row - oy + .5) / ratio + pixels.oy);
      if (x >= 0 && x < pixels.w && y >= 0 && y < pixels.h) u32[row * w + col] = pixels.u32[y * pixels.w + x];
    }
    const output = { u32, w, h, ox, oy };
    if (smallPixels.size >= 128) smallPixels.delete(smallPixels.keys().next().value);
    smallPixels.set(key, output);
    return output;
  };

  const loadPortrait = G.loadRemasteredPortrait;
  const remasterPortrait = G.remasteredPortrait;
  G.loadRemasteredPortrait = (id, usage, expr) => !G.D.portraitRemaster?.actors[id]?.inline && !isStand(id) && artSpec(id)?.portraits ? null : loadPortrait(id, usage, expr);
  G.remasteredPortrait = (id, usage, expr) => {
    if (isStand(id) || G.D.portraitRemaster?.actors[id]?.inline) return remasterPortrait(id, usage, expr);
    const spec = artSpec(id);
    if (!spec?.portraits) return remasterPortrait(id, usage, expr);
    const meta = G.D.chars[id];
    const requested = meta.headAlias?.[expr] || expr;
    const emotion = spec.heads[requested] ? requested : usage === 'cutin' || usage === 'vs' ? 'rage' : 'normal';
    if (usage === 'dialogue') return { imgs: G.head(id, emotion), w: 32, h: 32, remastered: true };
    const size = usage === 'vs' ? 128 : 120;
    const image = G.image(`body-action/${art[id].source || id}/portrait/${emotion}/${size}`);
    return G.ready(image) ? { imgs: [image], w: size, h: size, remastered: true } : null;
  };
  window.JOJO_BODY_PREVIEW = {
    ready(id) { return !!prepare(id)?.atlas.ready(); },
    calls() { return Object.fromEntries(observed); },
    ids: Object.keys(actors),
  };
})();
