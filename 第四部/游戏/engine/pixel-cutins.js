// 合成立绘只认清单与已有替身归属，避免缺图角色产生资源错误。
'use strict';
(function () {
  const G = window.G, loads = new Map();
  function resolve(cid, usage = 'cutin') {
    const data = G.D.pixelCutins;
    if (!data || !cid) return null;
    const ids = [cid, G.D.stands?.[cid]?.owner];
    for (const [id, hero] of Object.entries(G.D.heroes || {})) {
      if (hero.stand === cid || hero.standId === cid) ids.push(id);
    }
    for (const [id, kit] of Object.entries(G.KITS || {})) if (kit.standId === cid) ids.push(id);
    const aliases = G.D.portraitRemaster?.aliases || {};
    for (const id of ids.flatMap(id => [id, aliases[id]])) {
      const base = data.actors[id], spec = data.files[base]?.[usage];
      if (spec) return { base, spec };
    }
    return null;
  }
  G.pixelCutins = {
    resolve,
    async load(cid, usage) {
      const match = resolve(cid, usage);
      if (!match) return null;
      const { base, spec } = match, pack = 'pixel_cutin_' + base;
      if (!loads.has(pack)) {
        loads.set(pack, G.res.loadPack(pack).catch(() => {
          loads.delete(pack);
          return false;
        }));
      }
      if (await loads.get(pack) === false) return null;
      if (!G.D.img?.[spec.image]) return null;
      const image = G.image(spec.image);
      return G.ready(image) ? { ...spec, image } : null;
    },
    draw(g, figure, x, y, flip = false, scale = 1) {
      if (!figure || !G.ready(figure.image)) return false;
      // 动画只移动整像素，镜像不重采样原图，保持每个像素的硬边。
      scale = Math.max(1, Math.floor(scale));
      g.save();
      g.imageSmoothingEnabled = false;
      g.translate(Math.round(x), Math.round(y));
      if (flip) { g.translate(figure.w * scale, 0); g.scale(-1, 1); }
      g.drawImage(figure.image, figure.x, figure.y, figure.w, figure.h, 0, 0, figure.w * scale, figure.h * scale);
      g.restore();
      return true;
    }
  };
})();
