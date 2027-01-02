// 第六部走路夹具：只布置场地、给输入和推进时钟，走路、镜头、渲染都走生产实现。
'use strict';
window.P6Walk = (() => {
  const G = window.G, W = G.world;
  let hero, solo;
  return {
    async init(o = {}) {
      window.JOJO_PART6.activate();
      await G.res.preloadPack('core');
      G.initFonts();
      document.querySelectorAll('body > :not(canvas):not(script):not(#rot)').forEach((el) => el.remove());
      G.dbg.hold = true;
      G.ui.reset(); G.fadeA = 0;
      G.setScene({
        update(dt, advancing, wdt) { if (advancing) W.update(wdt); },
        drawWorld: (g) => W.draw(g), drawUI() {},
        hasPixel: () => W.hasPixel(), drawPixel: (p, l) => W.drawPixel(p, l),
        hasOver: () => W.hasOver(), drawOver: (g) => W.drawOver(g),
      });
      G.party.reset();
      const cid = o.cid || 'jolyne', x = o.x || 40, y = o.y || 134;
      hero = new G.Actor(cid, x, y, { team: 'player', kit: G.KITS[cid] });
      hero.animT = 0;
      const def = Object.assign({}, G.STAGES[o.stage || 'p6_ch05'], { triggers: [], hotspots: [], actors: [] });
      W.setStage(def, { player: hero, x, y });
      W.free = true; W.combat = false; W.fight = null;
      W.snapCamera();
      for (let i = 0; i < 100 && !hero.atlas.ready(); i++) await new Promise((r) => setTimeout(r, 50));
      G.render();
      solo = document.createElement('canvas'); solo.width = 480; solo.height = 180;
      return { cid, ready: hero.atlas.ready(), speed: hero.speed, scale: G.actorScale(hero), top: hero.topPx(), missing: [...G.dbg.missingImg] };
    },
    press(k) { G.input.press(k); }, release(k) { G.input.release(k); },
    tick(n = 1) {
      G.dbg.tick(n); G.render();
      const call = window.JOJO_BODY_PREVIEW?.calls?.()[hero.cid + ':walk'];
      return { x: hero.x, cam: W.stage.camX, camR: G.cam.x, sx: Math.round(hero.x - G.cam.x), anim: hero.anim, state: hero.state,
        f: hero.frameIndex(), t: hero.animT, gait: hero.gaitD ?? null, call: call ? call.index : null };
    },
    // 单独画主角（世界坐标，镜头固定在 0），量脚和头用，不含影子和背景
    solo() {
      const g = solo.getContext('2d'); g.clearRect(0, 0, 480, 180); g.imageSmoothingEnabled = false;
      const shadow = hero.shadow; hero.shadow = false;
      hero.draw(g, 0, 0, { ghosts: false });
      hero.shadow = shadow;
      return solo.toDataURL('image/png');
    },
    png() { return G.wv.toDataURL('image/png'); },
    get hero() { return hero; },
  };
})();
