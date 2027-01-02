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
      if (o.speed) hero.speed = o.speed;
      hero.animT = 0;
      const def = Object.assign({}, G.STAGES[o.stage || 'p6_ch05'], { triggers: [], hotspots: [], actors: [] });
      W.setStage(def, { player: hero, x, y });
      W.free = true; W.combat = false; W.fight = null;
      W.snapCamera();
      for (let i = 0; i < 100 && !hero.atlas.ready(); i++) await new Promise((r) => setTimeout(r, 50));
      G.render();
      solo = document.createElement('canvas'); solo.width = 64; solo.height = 64;
      return { cid, ready: hero.atlas.ready(), speed: hero.speed, scale: G.actorScale(hero), top: hero.topPx(), missing: [...G.dbg.missingImg] };
    },
    press(k) { G.input.press(k); }, release(k) { G.input.release(k); },
    tick(n = 1) {
      G.dbg.tick(n); G.render();
      return { x: hero.x, cam: W.stage.camX, camR: G.cam.x, sx: Math.round(hero.x - G.cam.x), anim: hero.anim, state: hero.state,
        f: hero.frameIndex(), t: hero.animT, gait: hero.gaitD ?? null, gear: hero._gear || null,
        travel: G.gait?.sheet(hero.cid)?.spec.clips[hero._gear]?.frames || null };
    },
    // 一口气走 n 步，返回每步记录和主角单独的图（世界坐标，左边界 = round(x) − 32，不含影子和背景）
    run(n) {
      const log = [], cels = [], g = solo.getContext('2d');
      g.imageSmoothingEnabled = false;
      for (let i = 0; i < n; i++) {
        const s = this.tick(1), shadow = hero.shadow;
        g.clearRect(0, 0, 64, 64); hero.shadow = false;
        hero.draw(g, Math.round(hero.x) - 32, Math.round(hero.y) - 50, { ghosts: false });
        hero.shadow = shadow;
        log.push(s); cels.push(solo.toDataURL('image/png'));
      }
      return { log, cels };
    },
    // 先站 idle 帧再往右走 walk 帧，每帧 2 个逻辑步
    film(idle, walk) {
      const out = [];
      for (let i = 0; i < idle + walk; i++) {
        if (i === idle) G.input.press('right');
        out.push({ sx: this.tick(2).sx, png: this.png() });
      }
      G.input.release('right');
      return out;
    },
    png() { return G.wv.toDataURL('image/png'); },
    get hero() { return hero; },
  };
})();
