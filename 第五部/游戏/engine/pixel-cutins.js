// 清单决定角色与形态的可用图；解码失败时交回旧绘制，避免美术分批到位阻断战斗。
'use strict';
(function () {
  const G = window.G, pending = new Map();
  function candidates(id, o = {}) {
    const D = G.D, stands = D.stands || {}, heroes = D.heroes || {};
    const owner = stands[id] && (Object.keys(heroes).find(cid => heroes[cid].stand === id) || stands[id].owner);
    const cid = owner || id;
    const actor = G.world?.player;
    const stand = o.stand || (owner ? id : actor && actor.cid === cid ? actor.standId : heroes[cid]?.stand);
    // 形态名由本体和替身 ID 组合，镇魂曲自然命中 giorno-requiem，无须另写角色白名单。
    return [...new Set([o.formId, stand && cid + '-' + stand, id, cid, stand].filter(Boolean))];
  }
  function entry(id, role, o) {
    const manifest = G.D.pixelCutins || {};
    for (const cid of candidates(id, o)) {
      const base = manifest[cid], key = base && 'pixel-cutins/' + base + (role === 'vs' ? '@vs128' : '');
      if (key && G.D.img[key]) return { cid, key };
    }
    return null;
  }
  async function load(id, role = 'cutin', o = {}) {
    const found = entry(id, role, o);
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
  function draw(g, image, x, y, flip = false, scale = 1) {
    if (!image) return;
    // 只允许整数倍；镜像在 Canvas 上进行，原始 PNG 始终保留朝右版本。
    scale = Math.max(1, Math.floor(scale));
    g.save(); g.imageSmoothingEnabled = false;
    g.translate(Math.round(x) + (flip ? image.w * scale : 0), Math.round(y));
    if (flip) g.scale(-1, 1);
    g.drawImage(image.imgs[0], 0, 0, image.w * scale, image.h * scale);
    g.restore();
  }
  G.pixelCutins = { candidates, entry, load, draw };
})();
