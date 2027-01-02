// Wet Pixels 试用夹具：只布置场地、给输入和推进时钟，走路、镜头、渲染都走生产实现。
'use strict';
window.WetTrial = (() => {
  const G = window.G, W = G.world;
  let hero;
  return {
    async init(o = {}) {
      const bg = o.bg || 'cairo_street_night', stage = o.stage || 'street_fin';
      await G.res.preloadPack('core');
      const pack = Object.entries(G.D.packs || {}).find(([, v]) => v.bg?.includes(bg));
      if (pack) await G.res.preloadPack(pack[0]);
      if (G.res.loadBg) await G.res.loadBg(bg);
      G.initFonts();
      document.querySelectorAll('body > :not(canvas):not(script)').forEach((el) => el.remove());
      G.dbg.hold = true;
      G.ui.reset(); G.fadeA = 0;
      G.setScene({
        update(dt, advancing, wdt) { if (advancing) W.update(wdt); },
        drawWorld: (g) => W.draw(g), drawUI() {},
        hasPixel: () => W.hasPixel(), drawPixel: (p, l) => W.drawPixel(p, l),
        hasOver: () => W.hasOver(), drawOver: (g) => W.drawOver(g),
      });
      G.party.reset();
      hero = new G.Actor(o.cid || 'jotaro', o.x || 90, o.y || 165, { team: 'player', kit: G.KITS[o.cid || 'jotaro'] });
      hero.animT = 0;
      if (o.speed) hero.speed = o.speed;
      const def = Object.assign({}, G.STAGES[stage], { triggers: [], hotspots: [], actors: [] });
      if (o.def) Object.assign(def, o.def);
      W.setStage(def, { player: hero, x: o.x || 90, y: o.y || 165 });
      W.free = true; W.combat = false; W.fight = null;
      if (o.foe) {                                               // 站桩对手，只看出招时的光照和特效
        await G.audio?.init?.();
        const e = new G.Actor(o.foe, hero.x + 24, hero.y, { team: 'enemy', kit: { hp: 9999, speed: 0, brain: () => true }, hp: 9999, boss: true, stand: o.foeStand || null });
        e.facing = -1; W.stage.actors.push(e);
        G.combat.resetActor(hero); hero.stand?.summon({ instant: true });
        W.fight = { player: hero, boss: e, data: {}, t: 0, spec: { arena: [hero.x - 160, hero.x + 200], kitOverride: {}, dmgScale: 1, playerMinHp: 1 },
          emit() {}, on() { return () => {}; }, enemies: () => [e], allies: () => [], flags: {} };
        W.combat = true; W.free = false;
      }
      W.snapCamera();
      for (let i = 0; i < 40 && !window.JOJO_BODY_PREVIEW.ready(hero.cid); i++) await new Promise((r) => setTimeout(r, 50));
      G.render();
      return { ready: window.JOJO_BODY_PREVIEW.ready(hero.cid), speed: hero.speed, scale: G.actorScale(hero), top: hero.topPx(),
        actors: W.stage.actors.map((a) => a.cid), missing: [...G.dbg.missingImg] };
    },
    press(k) { G.input.press(k); }, release(k) { G.input.release(k); },
    tick(n = 1) { G.dbg.tick(n); G.render(); return this.state(); },
    state() {
      const call = window.JOJO_BODY_PREVIEW.calls()[hero.cid + ':walk'];
      return { x: hero.x, y: hero.y, cam: W.stage.camX, camR: G.cam.x, sx: Math.round(hero.x - G.cam.x), anim: hero.anim, state: hero.state,
        index: call ? call.index : null, gear: hero._gear || null, cel: hero.gaitD ?? null, t: hero.animT };
    },
    // 同一画面反复渲染，取每帧耗时（含一次读回，逼浏览器真的画完）
    bench(n = 120) {
      const times = [];
      for (let i = 0; i < n; i++) { G.dbg.tick(1, 1 / 60, false); const t = performance.now(); G.render(); G.sctx.getImageData(0, 0, 1, 1); times.push(performance.now() - t); }
      times.sort((a, b) => a - b);
      return { median: +times[n >> 1].toFixed(2), p95: +times[Math.floor(n * 0.95)].toFixed(2) };
    },
    png() { return G.wv.toDataURL('image/png'); },
    get hero() { return hero; },
  };
})();
