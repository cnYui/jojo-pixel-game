// 替身新图只接管形象；保留各自招式、特效、判定、时间和站位，显示倍率以本体身高为基准。
(() => {
  'use strict';
  const G = window.G;
  const spec = window.JOJO_STAND_REMASTER;
  if (!G?.D || !spec?.aliases) return;
  // 按原作体型分档缩放，仅影响脚底锚定的绘制与特效采样。
  // 第五部乔鲁诺 top 为30、米斯达 top 为33，主角尺度取31；1倍跟随本体身高，57只用于换算原图像素。
  const BODY_REF = 31;
  const SIZE_SCALE = {
    starplat: 1.1, // 白金之星略高于承太郎，精确显示高度由图集 fixedRatio 固定。
    goldexp: 1, stickyfingers: 1, moodyblues: 1, // 标准人形替身。
    purplehaze: 1.2, // 紫烟是大块头。
    spicegirl: 1, // 标准人形替身。
    kingcrimson: 1.2, // 绯红之王是高大人形。
    littlefeet: 0.4, // 小脚是小人。
    mirrorman: 1, // 标准人形替身。
    softmachine: 0.8, // 软机器比标准人形小一档。
    kraftwork: 1, greenday: 1, // 标准人形替身。
    whitealbum: 1, oasis: 1, // 穿着型替身按标准本体身高显示。
    echoes3: 0.6, // 回音 ACT3 沿用小型替身的显示档位。
    blacksabbath: 1.5, // 黑色安息日是巨大的影子。
    gratefuldead: 2, // 壮烈成仁是巨大的老化云团。
    babyface: 0.6, // 娃娃脸是小型替身。
    sexpistols: 0.4, // 性感手枪是手指大小的子弹小人。
    clash: 0.6, // 冲突是小型水生替身。
    talkinghead: 0.4, // 面部特写是口舌上的小型替身。
    notoriousbig: 1.5, // B.I.G是不断生长的巨型怪物。
    requiem: 1.2, // 黄金体验镇魂曲比标准人形高大。
    chariot_requiem: 1, // 银色战车镇魂曲保持标准人形。
  };
  // 只换形象不借用近战动作行；旧招式动作映射到含义最接近的现有原画行。
  const ACTION_ALIASES = {
    punch_heavy: ['punch', 'attack'], reach: ['punch', 'attack'],
    attack: ['punch'], shoot: ['attack', 'punch'], cast: ['pose', 'idle'],
    punch: ['attack'], rush: ['punch', 'attack'], block: ['pose'], hurt: ['idle'],
    intro: ['pose'], dash: ['rush', 'punch'],
  };
  // 飞机沿用原图集，普通召唤、剧情和投弹演出共用同一个显示倍率。
  const ratios = new Map([['aerosmith', 0.5]]);
  const legacy = new Map();
  const sceneProps = new Map();

  for (const [id, art] of Object.entries(spec.aliases)) {
    const sheet = spec.stands[art];
    if (!sheet) continue;
    const registration = sheet.registration;
    const sceneRegistration = sheet.sceneRegistration;
    const meta = G.D.chars[id] || (registration || sceneRegistration ? (G.D.chars[id] = { name: registration?.name || sceneRegistration.name, top: 57, kind: sceneRegistration ? 'stand-scene' : 'stand' }) : null);
    if (!meta) continue;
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
    if (sheet.preserveLegacyPrefixes?.length) {
      const originalId = id + '@legacy';
      G.D.chars[originalId] = { ...JSON.parse(JSON.stringify(meta)), kind: 'stand-legacy' };
      legacy.set(id, { id: originalId, prefixes: sheet.preserveLegacyPrefixes });
    }
    if (registration && id === art) {
      G.D.stands[id] = { cn: registration.name, owner: registration.owner, aura: registration.color,
        ghost: registration.color, kind: 'humanoid', idle: { dx: -6, z: 6 }, fist: true };
      if (G.KITS[registration.kit]) G.KITS[registration.kit].standId = id;
      for (const [moveId, move] of Object.entries(registration.movePrefix ? G.MOVES : {})) {
        if (moveId.startsWith(registration.movePrefix) && move.stand == null) move.stand = 'cast';
      }
    }
    const key = 'stand-remaster/' + art;
    G.D.img[key] = sheet.image;
    // 旧身高留作 top：特效、判定、站位都按它算；新图只负责显示。
    const top = meta.top ?? sheet.heightPx;
    const previousNames = { ...meta.amap, ...meta.aliases };
    const previousAnimations = meta.animations;
    ratios.set(id, sheet.fixedRatio ?? BODY_REF * (SIZE_SCALE[art] ?? 1) / 57);
    Object.assign(meta, { image: key, cell: sheet.cell.slice(), pivot: sheet.pivot.slice(), animations: JSON.parse(JSON.stringify(sheet.animations)), top });
    if (id === 'goldexp') {
      const { animations } = G.D.chars[id + '@ultimate'];
      for (const action of Object.keys(animations).filter(key => key.startsWith('u_punch_'))) {
        meta.animations[action] = { ...animations[action] };
      }
    }
    if (sceneRegistration && id === art) {
      sceneProps.set(sceneRegistration.prop, id);
      (G.D.props ||= {})[sceneRegistration.prop] = meta;
    }
    // 原 amap 可能遮住新原画的同名行；只安装明确的语义别名，不沿用旧行号。
    meta.aliases = {};
    meta.amap = {};
    for (const [name, candidates] of Object.entries(ACTION_ALIASES)) {
      if (meta.animations[name]) continue;
      // 条件动作沿用旧可用性，避免仅因换图就开启原本未播放的大招分支。
      if (['intro', 'dash'].includes(name) && !previousAnimations?.[name]) continue;
      const target = candidates.find(candidate => meta.animations[candidate]);
      if (target) meta.animations[name] = { ...meta.animations[target] };
    }
    // 冲突也作为 Boss 本体出场；保留有效的旧语义映射，避免移动和倒地误回退。
    meta.amap = Object.fromEntries(Object.entries(previousNames).filter(([name, target]) =>
      !meta.animations[name] && typeof target === 'string' && meta.animations[target]));
    if (id === 'starplat') {
      // 保留拳影、时停和剧情入口的旧逻辑名，且不让旧 punch2 映射覆盖换手直拳。
      meta.aliases = { punch_heavy: 'upper', special: 'rush', guard: 'block', cmd: 'pose',
        talk: 'idle', win: 'pose', shock: 'hurt', getup: 'hurt', fly: 'dash', attack: 'punch', cast: 'pose' };
      meta.amap = {};
    }
  }

  // 新图增加了解码任务；核心包、人物和章节包都分批，避免浏览器拒绝后续图片。
  const sourcePreloadKeys = G.res.preloadKeys;
  G.res.preloadKeys = async function (keys, progress) {
    const list = keys || [];
    if (!list.length) return sourcePreloadKeys.call(this, list, progress);
    for (let start = 0; start < list.length; start += 4) {
      await sourcePreloadKeys.call(this, list.slice(start, start + 4), done => progress?.(start + done, list.length));
    }
  };
  G.preloadStandRemaster = () => G.res.preloadKeys(
    window.JOJO_PART6?.active
      ? (G.D.img['stand-remaster/starplat'] ? ['stand-remaster/starplat'] : [])
      : Object.keys(G.D.img).filter(key => key.startsWith('stand-remaster/') || key === G.D.chars['goldexp@ultimate']?.image)
  );
  const sourcePropAtlas = G.propAtlas;
  G.propAtlas = (id) => {
    const key = typeof id === 'string' && id.startsWith('prop:') ? id.slice(5) : id;
    return sceneProps.has(key) ? G.atlas(sceneProps.get(key)) : sourcePropAtlas(id);
  };
  const sourceDraw = G.Atlas.prototype.draw;
  G.Atlas.prototype.draw = function (context, logical, frame, x, y, options = {}) {
    const old = legacy.get(this.id);
    if (old?.prefixes.some(prefix => logical.startsWith(prefix))) {
      return G.atlas(old.id).draw(context, logical, frame, x, y, options);
    }
    const ratio = ratios.get(this.id);
    if (ratio == null) return sourceDraw.call(this, context, logical, frame, x, y, options);
    return sourceDraw.call(this, context, logical, frame, x, y, { ...options, scale: (options.scale || 1) * ratio });
  };

  // 非整数倍率先按不透明范围做最近邻采样，再贴到整数脚点；避免浏览器取整和特效相差一像素。
  function scaledPixels(pixels, ratio) {
    const w = Math.max(1, Math.round(pixels.w * ratio)), h = Math.max(1, Math.round(pixels.h * ratio));
    const ox = Math.round(pixels.ox * ratio), oy = Math.round(pixels.oy * ratio);
    const u32 = new Uint32Array(w * h);
    let x0 = pixels.w, y0 = pixels.h, x1 = -1, y1 = -1;
    for (let y = 0; y < pixels.h; y++) for (let x = 0; x < pixels.w; x++) {
      if (!(pixels.u32[y * pixels.w + x] >>> 24)) continue;
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }
    if (x1 < x0) return { u32, w, h, ox, oy };
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    const dw = Math.max(1, Math.round(bw * ratio)), dh = Math.max(1, Math.round(bh * ratio));
    const left = ox + Math.round((x0 - pixels.ox) * ratio);
    const top = oy + Math.round((y1 + 1 - pixels.oy) * ratio) - dh;
    for (let y = 0; y < dh; y++) for (let x = 0; x < dw; x++) {
      const dx = left + x, dy = top + y;
      if (dx < 0 || dy < 0 || dx >= w || dy >= h) continue;
      const sx = x0 + Math.min(bw - 1, Math.floor((x + .5) * bw / dw));
      const sy = y0 + Math.min(bh - 1, Math.floor((y + .5) * bh / dh));
      u32[dy * w + dx] = pixels.u32[sy * pixels.w + sx];
    }
    return { u32, w, h, ox, oy };
  }
  const surfaceCache = new WeakMap();
  function surface(source, key, read, ratio) {
    let entries = surfaceCache.get(source);
    if (!entries) { entries = new Map(); surfaceCache.set(source, entries); }
    const name = key + '/' + ratio;
    if (entries.has(name)) return entries.get(name);
    const p = scaledPixels(read(), ratio), c = G.mkCanvas(p.w, p.h, true);
    const data = c.g.createImageData(p.w, p.h);
    new Uint32Array(data.data.buffer).set(p.u32); c.g.putImageData(data, 0, 0);
    const out = { c, ox: p.ox, oy: p.oy };
    if (entries.size >= 128) entries.delete(entries.keys().next().value);
    entries.set(name, out); return out;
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
      if (flip) for (let y = 0; y < this.ch; y++) for (let x = 0; x < this.cw; x++) u32[y * this.cw + x] = raw[y * this.cw + this.cw - 1 - x];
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

  // 特效采样与实际绘制用相同倍率和脚底锚点，避免大体型的像素特效错位。
  const sourcePix = G.Atlas.prototype.pix;
  const cache = new Map();
  G.Atlas.prototype.pix = function (logical, frame, flip) {
    const old = legacy.get(this.id);
    if (old?.prefixes.some(prefix => logical.startsWith(prefix))) return G.atlas(old.id).pix(logical, frame, flip);
    const ratio = ratios.get(this.id);
    const pixels = sourcePix.call(this, logical, frame, flip);
    if (ratio == null || !pixels) return pixels;
    const name = this._resolve(logical).name;
    const key = `${this.id}/${name}/${frame}/${!!flip}/${ratio}`;
    if (cache.has(key)) return cache.get(key);
    const out = scaledPixels(pixels, ratio);
    if (cache.size >= 128) cache.delete(cache.keys().next().value);
    cache.set(key, out);
    return out;
  };
  window.JOJO_STAND_PREVIEW = { ids: Object.keys(spec.aliases), ratios: () => Object.fromEntries(ratios),
    legacy: (id, action) => { const old = legacy.get(id); return old?.prefixes.some(prefix => action.startsWith(prefix)) ? old.id : null; } };
})();
