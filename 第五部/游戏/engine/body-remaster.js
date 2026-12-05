// 只在绘制阶段替换角色图像，原动作表仍控制时间、姿势别名、尺寸和碰撞数据。
(() => {
  'use strict';
  const G = window.G;
  const actors = window.JOJO_BODY_REMASTER?.actors || {};
  const actions = window.P5_BODY_ACTIONS || {};
  const previews = new Map();
  const observed = new Map();
  const sourceDraw = G.Atlas.prototype.draw;
  const aliases = { idle: 'idle', talk: 'idle', wait: 'idle', walk: 'walk', run: 'walk', dodge: 'dodge' };
  const extras = { sit_back: 'sit', sit_chair: 'sit', seated: 'sit', beg: 'kneel', getup: 'getup', down: 'down' };
  let active = null;

  function rangeAt(clip, age, loop) {
    const last = clip[clip.length - 1];
    const length = last.until;
    const time = loop ? ((age % length) + length) % length : Math.min(age, length);
    return clip.find(frame => time < frame.until) || last;
  }

  function prepare(id) {
    if (previews.has(id)) return previews.get(id);
    const spec = actions[id]?.motion || actors[id];
    if (!spec) return null;
    const atlas = makeAtlas('body-remaster/' + id, spec, spec.image);
    const clips = Object.fromEntries(Object.entries(spec.actions).map(([name, actions]) => {
      let until = 0;
      return [name, actions.map(({ index, durationMs }) => {
        until += durationMs;
        return { index, until };
      })];
    }));
    const combat = actions[id] && makeAtlas('body-actions/' + id, spec, actions[id].image);
    const data = { atlas, clips, combat, heightPx: spec.heightPx, columns: spec.columns };
    previews.set(id, data);
    return data;
  }

  function makeAtlas(image, spec, src) {
    G.D.img[image] = src;
    return new G.Atlas(image, {
      image, cell: [spec.cell.width, spec.cell.height], pivot: [spec.pivot.x, spec.pivot.y],
      animations: Object.create(null), top: spec.heightPx,
    }, 'char');
  }

  function select(atlas, logical, frame, skin, person, ghost) {
    const data = prepare(atlas.id);
    if (!data) return null;
    const original = atlas.resolve(logical, skin);
    const oldIndex = Math.max(0, Math.min(original.a.frames - 1, frame == null ? (original.f || 0) : frame | 0));
    const name = extras[logical] || logical;
    const actorActions = actions[atlas.id]?.actions;
    const key = name === 'down' && original.rot ? 'down' : actorActions?.[name] ? name : original.name;
    const clip = actorActions?.[key];
    const motion = (actorActions?.[name] ? null : aliases[logical] || aliases[original.name]);
    if (motion && !((logical === 'walk' || logical === 'run') && original.name === 'idle')) {
      const frames = data.clips[motion];
      const length = frames[frames.length - 1].until;
      let elapsed = oldIndex * length / Math.max(1, original.a.frames);
      if (person && !ghost && person.frozen == null) {
        if (motion === 'dodge' && person.state === 'dodge' && person._dodge?.dur > 0) {
          elapsed = person._dodge.t / person._dodge.dur * length;
        } else if (original.f == null) elapsed = person.animT * person.animSpeed * 1000;
      }
      return { data, original, sheet: data.atlas, name: motion, index: rangeAt(frames, elapsed, motion !== 'dodge').index };
    }
    if (clip) return { data, original, sheet: data.combat, name: key, index: clip[Math.min(oldIndex, clip.length - 1)], down: key === 'down' };
    if (actorActions) return { data, original, sheet: data.atlas, name: 'idle', index: 0 };
    return null;
  }

  function cell(chosen) {
    const row = Math.floor(chosen.index / chosen.data.columns), col = chosen.index % chosen.data.columns;
    const name = 'r' + row;
    chosen.sheet.anims[name] ||= { row, frames: chosen.data.columns, fps: 0, kind: 'static' };
    return { row: name, col };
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
    const person = active?.person.atlas === this ? active.person : null;
    const next = select(this, logical, frame, options.skin, person, active?.ghost);
    if (!next?.sheet?.ready()) return sourceDraw.call(this, context, logical, frame, x, y, options);
    const { row, col } = cell(next);
    const { original, data, name } = next;
    const scale = (options.scale || 1) * (person ? person.topPx() : this.topPx()) / data.heightPx;
    const rot = next.down ? 0 : (options.flip ? -1 : 1) * original.rot * Math.PI / 180;
    observed.set(this.id + ':' + name, { frame: col, row, flip: !!options.flip, scale, ghost: !!active?.ghost });
    return sourceDraw.call(next.sheet, context, row, col, x, y + (next.down ? 0 : original.dy * (options.scale || 1)), {
      ...options, scale, skin: null, rot: (options.rot || 0) + rot,
      flip: next.down ? !!options.flip : !!options.flip !== original.flip,
    });
  };
  window.JOJO_BODY_PREVIEW = {
    preload(batch = Object.keys(actions)) {
      const keys = batch.flatMap(id => {
        const data = prepare(id);
        return [data?.atlas.key, data?.combat?.key].filter(Boolean);
      });
      return G.res.preloadKeys(keys);
    },
    ready(id) { const data = prepare(id); return !!data?.atlas.ready() && (!data.combat || data.combat.ready()); },
    calls() { return Object.fromEntries(observed); },
    ids: [...new Set([...Object.keys(actors), ...Object.keys(actions)])],
  };
})();
