// 统一像素切入与对阵立绘加载器（自动适配 P3 characters / P4 actors / P5+ 扁平清单）
'use strict';
(function () {
  const G = window.G, pending = new Map(), loads = new Map();

  function candidates(id, o = {}) {
    const D = G.D || {}, stands = D.stands || {}, heroes = D.heroes || {};
    const owner = stands[id] && (Object.keys(heroes).find(cid => heroes[cid].stand === id) || stands[id].owner);
    const cid = owner || id, actor = G.world?.player;
    const stand = o.stand || (owner ? id : actor && actor.cid === cid ? actor.standId : heroes[cid]?.stand);
    return [...new Set([o.formId, stand && cid + '-' + stand, id, cid, stand].filter(Boolean))];
  }

  function resolve(cid, arg2) {
    const data = G.D?.pixelCutins;
    if (!data || !cid) return null;
    if (data.characters) {
      const stand = arg2;
      for (const id of [cid, stand, G.D?.stands?.[cid]?.owner, G.D?.stands?.[stand]?.owner]) {
        const base = data.characters[id];
        if (base && data.images[base]) return data.images[base];
      }
      return null;
    }
    if (data.actors) {
      const usage = arg2 || 'cutin', ids = [cid, G.D.stands?.[cid]?.owner];
      for (const [id, hero] of Object.entries(G.D.heroes || {})) if (hero.stand === cid || hero.standId === cid) ids.push(id);
      for (const [id, kit] of Object.entries(G.KITS || {})) if (kit.standId === cid) ids.push(id);
      const aliases = G.D.portraitRemaster?.aliases || {};
      for (const id of ids.flatMap(x => [x, aliases[x]])) {
        const base = data.actors[id], spec = data.files?.[base]?.[usage];
        if (spec) return { base, spec };
      }
    }
    return null;
  }

  function entry(id, role, o) {
    const manifest = G.D?.pixelCutins || {};
    if (manifest.characters || manifest.actors) return null;
    for (const cid of candidates(id, o)) {
      const base = manifest[cid], key = base && 'pixel-cutins/' + base + (role === 'vs' ? '@vs128' : '');
      if (key && G.D.img?.[key]) return { cid, key };
    }
    return null;
  }

  async function load(id, role = 'cutin', o) {
    const data = G.D?.pixelCutins;
    if (!data || !id) return null;
    if (data.characters) {
      const stand = typeof o === 'string' ? o : o?.stand;
      const key = resolve(id, stand)?.[role];
      if (!key) return null;
      if (!pending.has(key)) pending.set(key, (async () => {
        try {
          await G.res.loadPack('pixel_cutins');
          const im = G.image(key);
          if (!G.ready(im) && im && typeof im.decode === 'function') await im.decode();
          return G.ready(im) ? im : null;
        } catch (_) { return null; }
      })());
      return pending.get(key);
    }
    if (data.actors) {
      const match = resolve(id, role);
      if (!match) return null;
      const { base, spec } = match, pack = 'pixel_cutin_' + base;
      if (!loads.has(pack)) loads.set(pack, G.res.loadPack(pack).catch(() => { loads.delete(pack); return false; }));
      if (await loads.get(pack) === false || !G.D.img?.[spec.image]) return null;
      const image = G.image(spec.image);
      return G.ready(image) ? { ...spec, image } : null;
    }
    const found = entry(id, role, typeof o === 'object' && o ? o : {});
    if (!found) return null;
    if (!pending.has(found.key)) {
      pending.set(found.key, G.res.preloadKeys([found.key]).then(() => {
        const im = G.image(found.key);
        return G.ready(im) ? { imgs: [im], w: im.naturalWidth, h: im.naturalHeight, key: found.key } : null;
      }).catch(() => null));
    }
    const image = await pending.get(found.key);
    return image && { ...image, cid: found.cid };
  }

  function draw(g, fig, x, y, flip = false, scale = 1) {
    if (!fig) return false;
    const k = Math.max(1, Math.floor(scale));
    if (fig.imgs) {
      if (!G.ready(fig.imgs[0])) return false;
      g.save(); g.imageSmoothingEnabled = false;
      g.translate(Math.round(x) + (flip ? fig.w * k : 0), Math.round(y));
      if (flip) g.scale(-1, 1);
      g.drawImage(fig.imgs[0], 0, 0, fig.w * k, fig.h * k);
      g.restore(); return true;
    }
    if (fig.image) {
      if (!G.ready(fig.image)) return false;
      g.save(); g.imageSmoothingEnabled = false;
      g.translate(Math.round(x) + (flip ? fig.w * k : 0), Math.round(y));
      if (flip) g.scale(-1, 1);
      g.drawImage(fig.image, fig.x, fig.y, fig.w, fig.h, 0, 0, fig.w * k, fig.h * k);
      g.restore(); return true;
    }
    if (!G.ready(fig)) return false;
    const w = fig.naturalWidth * k, h = fig.naturalHeight * k, dx = Math.round(x - w / 2), dy = Math.round(y);
    g.save(); g.imageSmoothingEnabled = false;
    g.translate(flip ? dx + w : dx, dy);
    if (flip) g.scale(-1, 1);
    g.drawImage(fig, 0, 0, w, h);
    g.restore(); return true;
  }

  G.pixelCutins = { resolve, candidates, entry, load, draw };
})();
