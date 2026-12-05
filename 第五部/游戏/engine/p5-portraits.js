// 第五部原创 Q 版肖像。对话、必杀和 VS 各自有一张图。
'use strict';
(function () {
  const G = window.G;
  const rolesByActor = window.P5_PORTRAIT_ROLES || {};
  const pending = new Map();
  const keyOf = (cid, role) => `p5-portraits/${cid}/${role}`;

  function has(cid, role) {
    const roles = rolesByActor[cid];
    return Array.isArray(roles) && roles.includes(role);
  }

  function get(cid, role) {
    const key = keyOf(cid, role);
    if (!G.D.img[key]) return null;
    const im = G.image(key);
    return G.ready(im) ? { imgs: [im], w: im.naturalWidth, h: im.naturalHeight } : null;
  }

  async function load(cid, role) {
    const ready = get(cid, role);
    if (ready) return ready;
    const key = keyOf(cid, role);
    if (!pending.has(key)) {
      const pack = 'portrait_' + cid;
      G.D.packs[pack] ??= { file: `data/img_${pack}.js` };
      const request = G.res.loadPack(pack, [key]).then(() => get(cid, role)).catch(() => {
        G.dbg.missingImg.add(key);
        return null;
      }).finally(() => pending.delete(key));
      pending.set(key, request);
    }
    return pending.get(key);
  }

  function loadForRun(cid, role) {
    if (!has(cid, role)) return null;
    return G.runPromise((res, rej) => { load(cid, role).then(res, rej); });
  }

  function compact(cid) {
    if (!has(cid, 'dialogue')) return null;
    const portrait = get(cid, 'dialogue');
    // 让 HUD 和换人卡与对白用同一造型；请求按人物合并，不预载全队大图。
    if (!portrait) void load(cid, 'dialogue');
    return portrait;
  }

  G.p5Portraits = {
    has, load: loadForRun,
    loadDialogue: cid => loadForRun(cid, 'dialogue'),
    dialogue: cid => get(cid, 'dialogue'),
    compact,
  };
})();
