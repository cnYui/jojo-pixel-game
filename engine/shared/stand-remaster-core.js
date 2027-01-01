// P3–P6 共用的替身重制图集注册底座：统一处理旧帧保留、自动登记、倍率缩放与像素特效采样缓存。
(() => {
  'use strict';
  const G = window.G;
  G.installStandRemaster = function installStandRemaster(cfg) {
    const spec = window.JOJO_STAND_REMASTER;
    if (!G?.D || !spec?.aliases) return null;
    const ratios = new Map(cfg.initialRatios || []);
    const legacy = new Map();
    const pixCache = G.px.lru(cfg.cacheSize || 128);
    const bodyRef = cfg.bodyRef;
    const sizes = cfg.sizes || {};

    for (const [id, art] of Object.entries(spec.aliases)) {
      const sheet = spec.stands[art];
      if (!sheet) continue;
      const registration = sheet.registration;
      const sceneRegistration = cfg.onSceneProp ? sheet.sceneRegistration : null;
      const meta = G.D.chars[id] || (registration || sceneRegistration
        ? (G.D.chars[id] = { name: registration?.name || sceneRegistration.name, top: 57, kind: sceneRegistration ? 'stand-scene' : 'stand' })
        : null);
      if (!meta) continue;
      if (sheet.preserveLegacyPrefixes?.length) {
        const originalId = id + '@legacy';
        G.D.chars[originalId] = { ...JSON.parse(JSON.stringify(meta)), kind: 'stand-legacy' };
        legacy.set(id, { id: originalId, prefixes: sheet.preserveLegacyPrefixes });
      }
      const prevInfo = { aliases: { ...meta.amap, ...meta.aliases }, animations: meta.animations };
      if (registration && id === art) {
        G.D.stands[id] = {
          cn: registration.name, owner: registration.owner, aura: registration.color,
          ghost: registration.color, kind: 'humanoid', idle: { dx: -6, z: 6 }, fist: true,
        };
        if (G.KITS[registration.kit]) G.KITS[registration.kit].standId = id;
        for (const [moveId, move] of Object.entries(registration.movePrefix ? G.MOVES : {})) {
          if (moveId.startsWith(registration.movePrefix) && move.stand == null) move.stand = 'cast';
        }
      }
      const key = 'stand-remaster/' + art;
      G.D.img[key] = sheet.image;
      const top = meta.top ?? sheet.heightPx;
      ratios.set(id, sheet.fixedRatio ?? bodyRef * (sizes[art] ?? 1) / 57);
      cfg.beforeApply?.({ id, art, sheet, meta, legacy, prevInfo });
      Object.assign(meta, {
        image: key, cell: sheet.cell.slice(), pivot: sheet.pivot.slice(),
        animations: JSON.parse(JSON.stringify(sheet.animations)), top,
      });
      if (cfg.applyMeta) cfg.applyMeta({ id, art, sheet, meta, prevInfo });
      else {
        meta.aliases = { ...(cfg.actionAliases?.[art] || {}) };
        meta.amap = Object.fromEntries(Object.entries(meta.amap || {}).filter(([name]) =>
          sheet.preserveLegacyPrefixes?.some(prefix => name.startsWith(prefix))));
      }
      if (sceneRegistration && id === art) cfg.onSceneProp(id, meta, sceneRegistration);
    }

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

    const sourcePix = G.Atlas.prototype.pix;
    G.Atlas.prototype.pix = function (logical, frame, flip) {
      const old = legacy.get(this.id);
      if (old?.prefixes.some(prefix => logical.startsWith(prefix))) return G.atlas(old.id).pix(logical, frame, flip);
      const ratio = ratios.get(this.id);
      const pixels = sourcePix.call(this, logical, frame, flip);
      if (ratio == null || !pixels) return pixels;
      const name = this._resolve(logical).name;
      const key = `${this.id}/${name}/${frame}/${!!flip}/${ratio}`;
      const hit = pixCache.get(key);
      if (hit) return hit;
      const opts = cfg.tightBounds
        ? { tightBounds: true }
        : (cfg.flipBias ? { bias: flip ? 0 : 1e-7 } : null);
      return pixCache.set(key, G.px.scaleCell(pixels, ratio, opts));
    };

    G.preloadStandRemaster = cfg.preload || (() => G.res.preloadKeys(Object.keys(G.D.img).filter(key => key.startsWith('stand-remaster/'))));
    const preview = {
      ids: Object.keys(spec.aliases),
      ratios: () => Object.fromEntries(ratios),
      legacy: (id, action) => {
        const old = legacy.get(id);
        return old?.prefixes.some(prefix => action.startsWith(prefix)) ? old.id : null;
      },
    };
    if (cfg.extraPreview) Object.assign(preview, cfg.extraPreview);
    window.JOJO_STAND_PREVIEW = preview;
    return { ratios, legacy, spec };
  };
})();
