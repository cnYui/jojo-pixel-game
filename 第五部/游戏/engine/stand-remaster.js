// 第五部替身新画稿配置：通用注册、缩放与像素特效采样缓存由 engine/shared/stand-remaster-core.js 提供。
// 第五部额外保留 goldexp@ultimate 四段大招、场景道具替身注册，以及非整数倍最近邻离屏表面缓存。
(() => {
  'use strict';
  const G = window.G;
  const spec = window.JOJO_STAND_REMASTER;
  if (!G?.D || !spec?.aliases || !G.installStandRemaster) return;
  const SIZE_SCALE = {
    starplat: 1.1, goldexp: 1, stickyfingers: 1, moodyblues: 1, purplehaze: 1.2,
    spicegirl: 1, kingcrimson: 1.2, littlefeet: 0.4, mirrorman: 1, softmachine: 0.8,
    kraftwork: 1, greenday: 1, whitealbum: 1, oasis: 1, echoes3: 0.6,
    blacksabbath: 1.5, gratefuldead: 2, babyface: 0.6, sexpistols: 0.4,
    clash: 0.6, talkinghead: 0.4, notoriousbig: 1.5, requiem: 1.2, chariot_requiem: 1,
  };
  const ACTION_ALIASES = {
    punch_heavy: ['punch', 'attack'], reach: ['punch', 'attack'],
    attack: ['punch'], shoot: ['attack', 'punch'], cast: ['pose', 'idle'],
    punch: ['attack'], rush: ['punch', 'attack'], block: ['pose'], hurt: ['idle'],
    intro: ['pose'], dash: ['rush', 'punch'],
  };
  const sceneProps = new Map();
  const core = G.installStandRemaster({
    bodyRef: 31,
    sizes: SIZE_SCALE,
    initialRatios: [['aerosmith', 0.5]],
    tightBounds: true,
    beforeApply({ id, meta, legacy }) {
      if (id === 'goldexp') {
        // 重制图只有普通连拳。四段大招用该替身现有拳击图集里的专用起势、前冲和左右拳。
        const originalId = id + '@ultimate';
        const original = G.D.chars[originalId] = { ...JSON.parse(JSON.stringify(meta)), kind: 'stand-legacy' };
        const a = original.animations;
        a.u_punch_intro = { ...a.intro, fps: 6 };
        a.u_punch_dash = { ...a.dash };
        a.u_punch_rush = { ...a.box_rush, frames: 4, frameColumns: [1, 2, 4, 5] };
        a.u_punch_fin = { ...a.box_finish, frames: 3 };
        legacy.set(id, { id: originalId, prefixes: ['u_punch_'] });
      }
    },
    applyMeta({ id, meta, prevInfo }) {
      if (id === 'goldexp') {
        const { animations } = G.D.chars[id + '@ultimate'];
        for (const action of Object.keys(animations).filter(key => key.startsWith('u_punch_'))) {
          meta.animations[action] = { ...animations[action] };
        }
      }
      meta.aliases = {};
      meta.amap = {};
      for (const [name, candidates] of Object.entries(ACTION_ALIASES)) {
        if (meta.animations[name]) continue;
        if (['intro', 'dash'].includes(name) && !prevInfo.animations?.[name]) continue;
        const target = candidates.find(candidate => meta.animations[candidate]);
        if (target) meta.animations[name] = { ...meta.animations[target] };
      }
      meta.amap = Object.fromEntries(Object.entries(prevInfo.aliases).filter(([name, target]) =>
        !meta.animations[name] && typeof target === 'string' && meta.animations[target]));
      if (id === 'starplat') {
        meta.aliases = { punch_heavy: 'upper', special: 'rush', guard: 'block', cmd: 'pose',
          talk: 'idle', win: 'pose', shock: 'hurt', getup: 'hurt', fly: 'dash', attack: 'punch', cast: 'pose' };
        meta.amap = {};
      }
    },
    onSceneProp(id, meta, sceneRegistration) {
      sceneProps.set(sceneRegistration.prop, id);
      (G.D.props ||= {})[sceneRegistration.prop] = meta;
    },
    preload: () => G.res.preloadKeys(
      window.JOJO_PART6?.active
        ? (G.D.img['stand-remaster/starplat'] ? ['stand-remaster/starplat'] : [])
        : Object.keys(G.D.img).filter(key => key.startsWith('stand-remaster/') || key === G.D.chars['goldexp@ultimate']?.image)
    ),
  });
  const ratios = core.ratios;
  const sourcePropAtlas = G.propAtlas;
  G.propAtlas = (id) => {
    const key = typeof id === 'string' && id.startsWith('prop:') ? id.slice(5) : id;
    return sceneProps.has(key) ? G.atlas(sceneProps.get(key)) : sourcePropAtlas(id);
  };
  // 非整数倍率先按不透明范围做最近邻采样，再贴到整数脚点；避免浏览器取整和特效相差一像素。
  const surfaceCache = new WeakMap();
  function surface(source, key, read, ratio) {
    let entries = surfaceCache.get(source);
    if (!entries) { entries = G.px.lru(128); surfaceCache.set(source, entries); }
    const name = key + '/' + ratio;
    const hit = entries.get(name);
    if (hit) return hit;
    const p = G.px.scaleCell(read(), ratio, { tightBounds: true }), c = G.mkCanvas(p.w, p.h, true);
    const data = c.g.createImageData(p.w, p.h);
    new Uint32Array(data.data.buffer).set(p.u32); c.g.putImageData(data, 0, 0);
    return entries.set(name, { c, ox: p.ox, oy: p.oy });
  }
  const sourceBlitSheet = G.Atlas.prototype._blitSheet;
  const sourceBlitCanvas = G.Atlas.prototype._blitCanvas;
  G.Atlas.prototype._blitSheet = function (g, src, row, frame, flip, x, y, rot, scale, alpha) {
    const ratio = ratios.get(this.id);
    if (ratio == null || ratio === 1 || !src) return sourceBlitSheet.call(this, g, src, row, frame, flip, x, y, rot, scale, alpha);
    const pixels = () => {
      if (src === this.img()) return this._cellPix(row, frame, flip);
      const c = G.mkCanvas(this.cw, this.ch, true);
      c.g.drawImage(src, frame * this.cw, row * this.ch, this.cw, this.ch, 0, 0, this.cw, this.ch);
      const raw = new Uint32Array(c.g.getImageData(0, 0, this.cw, this.ch).data.buffer);
      const u32 = flip ? new Uint32Array(raw.length) : raw;
      if (flip) for (let yy = 0; yy < this.ch; yy++) for (let xx = 0; xx < this.cw; xx++) u32[yy * this.cw + xx] = raw[yy * this.cw + this.cw - 1 - xx];
      return { u32, w: this.cw, h: this.ch, ox: flip ? this.cw - this.px : this.px, oy: this.py };
    };
    const d = surface(src, this.id + '/' + row + '/' + frame + '/' + flip, pixels, ratio);
    return sourceBlitCanvas.call(this, g, d, x, y, rot, scale / ratio, alpha);
  };
  G.Atlas.prototype._blitCanvas = function (g, d, x, y, rot, scale, alpha) {
    const ratio = ratios.get(this.id);
    if (ratio == null || ratio === 1 || !d) return sourceBlitCanvas.call(this, g, d, x, y, rot, scale, alpha);
    const read = () => ({ u32: new Uint32Array(d.c.g.getImageData(0, 0, d.c.width, d.c.height).data.buffer), w: d.c.width, h: d.c.height, ox: d.ox, oy: d.oy });
    return sourceBlitCanvas.call(this, g, surface(d.c, this.id + '/' + d.ox + '/' + d.oy, read, ratio), x, y, rot, scale / ratio, alpha);
  };
})();
