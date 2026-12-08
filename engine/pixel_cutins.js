// 合成立绘沿用图片数据包；只在当前演出取回图片，缓存解码不保存战斗或章节状态。
'use strict';
(function () {
  const G = window.G, pending = new Map();
  function resolve(cid, stand) {
    const data = G.D?.pixelCutins;
    if (!data) return null;
    const candidates = [cid, stand, G.D?.stands?.[cid]?.owner, G.D?.stands?.[stand]?.owner];
    for (const id of candidates) {
      const base = data.characters[id];
      if (base && data.images[base]) return data.images[base];
    }
    return null;
  }
  G.pixelCutins = {
    resolve,
    load(cid, pose = 'cutin', stand) {
      const key = resolve(cid, stand)?.[pose];
      if (!key) return Promise.resolve(null);
      if (!pending.has(key)) pending.set(key, (async () => {
        try {
          await G.res.loadPack('pixel_cutins');
          const image = G.image(key);
          if (!G.ready(image) && image && typeof image.decode === 'function') await image.decode();
          return G.ready(image) ? image : null;
        } catch (_) { return null; }
      })());
      return pending.get(key);
    },
    draw(g, image, cx, top, flip = false, scale = 1) {
      if (!G.ready(image)) return false;
      // 世界像素只作整数倍缩放，镜像与位移也落在整数像素边界。
      const k = Math.max(1, Math.floor(scale)), w = image.naturalWidth * k, h = image.naturalHeight * k;
      const x = Math.round(cx - w / 2), y = Math.round(top);
      g.save(); g.imageSmoothingEnabled = false;
      g.translate(flip ? x + w : x, y);
      if (flip) g.scale(-1, 1);
      g.drawImage(image, 0, 0, w, h); g.restore();
      return true;
    },
  };
})();
