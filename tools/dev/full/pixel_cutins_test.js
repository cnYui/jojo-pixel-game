// 故意延迟资源解码并切换战斗，验证生产入口不会把过期演出重新插入世界。
'use strict';
window.PixelCutinTests = (() => {
  const G = window.G, U = G.uifx, W = G.world;
  const checks = [];
  function check(ok, name) { checks.push({ ok: !!ok, name }); if (!ok) throw new Error(name); }
  const pause = () => new Promise(r => setTimeout(r, 0));
  function reset() {
    U.clear(); W.insert = null; W.cine = null; W.free = true;
    W.fight = { attempt: 0, data: {}, spec: { arena: [0, 640], kitOverride: {} }, emit() {}, on() { return () => {}; } };
  }
  function start(kind, cid, enemy = cid) {
    const o = { cid, portrait: cid, hero: cid, skillText: 'オラオラ', dur: .92 };
    if (kind === 'vs') { o.enemy = enemy; o.key = Object.keys(G.D.ui.vs).find(k => G.D.ui.vs[k]?.name); }
    const p = kind === 'vs' ? U.vs(o) : kind === 'enemy' ? U.enemyCutin(o) : U.cutin(o);
    p.catch(G.cancelIgnore);
    return p;
  }
  function current(kind) { return kind === 'vs' ? U.vsCur : kind === 'enemy' ? U.ecut : U.cut; }
  async function settle(kind) {
    for (let i = 0; i < 100 && !current(kind); i++) await pause();
    check(current(kind), kind + '演出已建立');
    return current(kind);
  }
  function paint(kind, item) {
    const canvas = G.mkCanvas(kind === 'cutin' ? 320 : 640, kind === 'cutin' ? 180 : 360, true);
    item.t = .4;
    if (kind === 'cutin') U.renderCutin(item, item.t);
    else if (kind === 'enemy') U.drawEnemyCut(canvas.g, item);
    else { item.phase = 'slam'; U.drawVsWorld(canvas.g, item); U.drawVsUI(canvas.g, item); }
  }
  async function run() {
    const originalMeta = G.D.pixelCutins;
    // 尚未导入美术时仍覆盖新画法；合成色块只存在测试内存，不冒充美术验收。
    if (!Object.keys(originalMeta.characters).length) {
      const cid = Object.keys(G.D.heroes)[0], images = {};
      for (const [pose, height] of [['cutin', 152], ['vs', 128]]) {
        const cv = G.mkCanvas(129, height, true), key = 'pixel-cutins-test-' + pose;
        cv.g.fillStyle = '#523f94'; cv.g.fillRect(70, 0, 50, height - 2);
        cv.g.fillStyle = '#dfb25c'; cv.g.fillRect(5, 20, 80, height - 20);
        G.D.img[key] = cv.toDataURL('image/png'); images[pose] = key;
      }
      G.D.pixelCutins = { characters: { [cid]: 'fixture' }, images: { fixture: images } };
    }
    const mapping = G.D.pixelCutins.characters, ids = Object.keys(mapping);
    for (const id of ids) for (const pose of ['cutin', 'vs'])
      check(await G.pixelCutins.load(id, pose), id + ' ' + pose + '可解码');
    const id = ids[0];
    if (id) {
      for (const [sid, meta] of Object.entries(G.D.stands)) if (mapping[meta.owner])
        check(G.pixelCutins.resolve(sid) === G.pixelCutins.resolve(mapping[sid] ? sid : meta.owner), sid + '替身回退到本体');
      const canvas = G.mkCanvas(400, 180, true), image = await G.pixelCutins.load(id);
      const calls = [], drawImage = canvas.g.drawImage.bind(canvas.g);
      canvas.g.drawImage = function (im, ...args) {
        calls.push({ args, smooth: this.imageSmoothingEnabled, transform: Array.from([this.getTransform().a, this.getTransform().d, this.getTransform().e, this.getTransform().f]) });
        return drawImage(im, ...args);
      };
      G.pixelCutins.draw(canvas.g, image, 199.4, 4.2, true, 1.8);
      check(calls.length === 1 && !calls[0].smooth && calls[0].transform[0] === -1
        && calls[0].transform.every(Number.isInteger) && calls[0].args[2] === image.naturalWidth,
      '镜像使用整数 canvas 翻转，禁止平滑及非整数缩放');
      const liveDraw = G.pixelCutins.draw, seen = [];
      G.pixelCutins.draw = (...args) => { seen.push(args[4] || false); return liveDraw(...args); };
      try {
        for (const testId of ids) for (const kind of ['cutin', 'enemy', 'vs']) {
          reset(); start(kind, testId); const item = await settle(kind); seen.length = 0;
          if (kind === 'vs') U.update(.4);
          const oldImages = [item.hd, item.enemyHd, item.standHd].flatMap(h => h?.imgs || []), drawn = [];
          const originalDraw = CanvasRenderingContext2D.prototype.drawImage;
          CanvasRenderingContext2D.prototype.drawImage = function (im, ...args) {
            drawn.push(im); return originalDraw.call(this, im, ...args);
          };
          try { paint(kind, item); } finally { CanvasRenderingContext2D.prototype.drawImage = originalDraw; }
          check(seen.length === (kind === 'vs' ? 2 : 1) && seen.includes(kind === 'enemy'), kind + '使用合成立绘');
          check(!drawn.some(im => oldImages.includes(im)), kind + '不会重复绘制旧头像');
          if (kind === 'vs') check(seen[0] === true && seen[1] === false, 'VS敌方朝左、我方朝右');
          if (kind !== 'enemy') {
            U.update(.4); G.shake(4, .3); G.cam.bump(.08, .12);
            const box = G.cam.box();
            check(W.insert?.pixelExact && box.w === 320 && box.h === 180
              && Number.isInteger(box.x) && Number.isInteger(box.y), kind + '震屏仍保持1×整数像素');
          }
        }
      } finally { G.pixelCutins.draw = liveDraw; }
    }
    // 临时移除映射使已知有旧头像的角色走完整回退，避免用不存在的角色掩盖回退失败。
    const saved = G.D.pixelCutins, fallback = Object.keys(G.D.heroes)[0];
    G.D.pixelCutins = { characters: {}, images: {} };
    try {
      for (const kind of ['cutin', 'enemy', 'vs']) {
        reset(); start(kind, fallback); const item = await settle(kind); paint(kind, item);
        check(!item.pixel && !item.heroPixel && !item.enemyPixel && item.hd, kind + '无映射使用旧头像');
      }
    } finally { G.D.pixelCutins = saved; }
    const load = G.pixelCutins.load;
    try {
      for (const kind of ['cutin', 'enemy', 'vs']) for (const change of ['end', 'chapter', 'retry', 'clear']) {
        reset(); let release;
        G.pixelCutins.load = () => new Promise(r => { const prior = release; release = () => { prior?.(); r(null); }; });
        let done = false;
        start(kind, id || fallback).then(() => { done = true; });
        check(!!release, kind + '已进入异步等待');
        if (change === 'end') W.fight = null;
        else if (change === 'chapter') G.cancelRun();
        else if (change === 'retry') W.fight.attempt++;
        else U.clear();
        W.free = true; W.cine = null;
        release(); for (let i = 0; i < 8; i++) await pause(); U.update(1 / 60);
        check(done && !current(kind) && !W.insert && !W.cine && W.free, kind + '迟到图片在' + change + '后作废');
      }
    } finally { G.pixelCutins.load = load; }
    // 解码失败与没有美术条目使用相同回退，不让一张损坏的可选图片破坏开战。
    G.pixelCutins.load = () => Promise.resolve(null);
    try {
      for (const kind of ['cutin', 'enemy', 'vs']) {
        reset(); start(kind, fallback); const item = await settle(kind);
        check(item.hd && !item.pixel && !item.heroPixel && !item.enemyPixel, kind + '解码失败平滑回退');
      }
    } finally { G.pixelCutins.load = load; }
    // 已经入镜的图也应在同章结束后撤销，不能等到时长耗尽才放开世界插入层。
    for (const kind of ['cutin', 'enemy', 'vs']) {
      reset(); start(kind, id || fallback); const item = await settle(kind);
      U.update(.4); W.fight = null; U.update(1 / 60);
      check(!current(kind) && !W.insert, kind + '已显示演出在战斗结束后清理');
      void item;
    }
    // 走实际大招调用链，确认图片返回后 combat.special 的 finally 不会重新写入电影锁。
    U.clear(); Specials.reset('jotaro'); W.player.energy = 100;
    let release, ended = false, result;
    G.pixelCutins.load = () => new Promise(r => { release = r; });
    try {
      G.combat.special(W.player).then(r => { ended = true; result = r; });
      check(!!release, '实际大招已等待立绘');
      W.fight = null; W.combat = false; W.free = true; W.cine = null;
      release(null); for (let i = 0; i < 8; i++) await pause();
      check(ended && result === false && W.free && !W.cine && !W.insert && !U.cut,
        '实际大招同章结束后迟到解码不能重新锁住自由移动');
    } finally { G.pixelCutins.load = load; }
    reset(); W.fight = null;
    G.D.pixelCutins = originalMeta;
    return checks;
  }
  return { run };
})();
