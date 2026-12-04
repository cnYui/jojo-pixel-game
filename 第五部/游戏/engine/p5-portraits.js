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

  function useDialogue(cid, expr) {
    const c = G.D.chars[cid];
    const mood = c?.headAlias?.[expr] || expr;
    // 已登记的笑、怒、惊使用现有表情。
    return !mood || mood === 'normal' || !c?.heads?.[mood];
  }

  G.p5Portraits = {
    has, load: loadForRun,
    loadDialogue: (cid, expr) => useDialogue(cid, expr) ? loadForRun(cid, 'dialogue') : null,
    dialogue: (cid, expr) => useDialogue(cid, expr) ? get(cid, 'dialogue') : null,
  };
})();
