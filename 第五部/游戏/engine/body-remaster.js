// 在隔离版的绘制入口替换本体动作。战斗继续读取原 Actor 的时间、尺寸和碰撞数据。
(() => {
  'use strict';
  const G = window.G;
  const actors = window.JOJO_BODY_REMASTER?.actors || {};
  const previews = new Map();
  const observed = new Map();
  const sourceDraw = G.Atlas.prototype.draw;
  const aliases = { idle: 'idle', talk: 'idle', wait: 'idle', walk: 'walk', run: 'walk', dodge: 'dodge' };
  let active = null;

  function rangeAt(clip, age, loop) {
    const last = clip[clip.length - 1];
    const length = last.until;
    const time = loop ? ((age % length) + length) % length : Math.min(age, length);
    return clip.find(frame => time < frame.until) || last;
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
    const person = active?.person;
    const name = aliases[logical];
    const data = name && person?.atlas === this && prepare(person.cid);
    if (!data || !data.atlas.ready()) return sourceDraw.call(this, context, logical, frame, x, y, options);
    const clip = data.clips[name];
    if (!clip?.length) return sourceDraw.call(this, context, logical, frame, x, y, options);
    const length = clip[clip.length - 1].until;
    const originalFrames = this.frames(logical, options.skin);
    let elapsed = person.animT * person.animSpeed * 1000;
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
  window.JOJO_BODY_PREVIEW = {
    ready(id) { return !!prepare(id)?.atlas.ready(); },
    calls() { return Object.fromEntries(observed); },
    ids: Object.keys(actors),
  };
})();
