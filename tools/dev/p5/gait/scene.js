// 第五部走路量测夹具：只布置场地、给输入和推进时钟；走路、镜头、人物绘制全部走生产实现。
'use strict';
window.P5Gait = (() => {
  const G = window.G, W = G.world, CW = 96, CH = 72, CX = 48, CY = 62;
  let hero, buf;
  const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); return btoa(s); };
  // 人物单独画进透明小画布，位置的小数部分和实机一致，所以取整抖动也会留下来
  function stamp(a) {
    if (!buf) buf = G.mkCanvas(CW, CH);
    const g = buf.g || buf.getContext('2d'), camX = G.cam.x | 0, camY = G.cam.y | 0;
    const sx = Math.round(a.x - camX), sy = Math.round(a.y - (a.z || 0) - camY);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, CW, CH);
    a.draw(g, camX + sx - CX, camY + sy - CY, { ghosts: false });
    return { u8: new Uint8Array(g.getImageData(0, 0, CW, CH).data.buffer), ox: camX + sx - CX, sx };
  }
  return {
    size: [CW, CH, CX, CY],
    async boot() {
      await G.res.preloadPack('core');
      G.initFonts();
      document.querySelectorAll('body > :not(canvas):not(script)').forEach((el) => el.remove());
      G.dbg.hold = true; G.ui.reset(); G.fadeA = 0;
      G.setScene({ update(dt, adv, wdt) { if (adv) W.update(wdt); }, drawWorld: (g) => W.draw(g), drawUI() {},
        hasPixel: () => W.hasPixel(), drawPixel: (p, l) => W.drawPixel(p, l), hasOver: () => W.hasOver(), drawOver: (g) => W.drawOver(g) });
    },
    scenes() {
      return Object.entries(G.P5_EPISODES).flatMap(([c, e]) => e.scenes.map((s) => ({ c, id: s.id, bg: s.bg || e.bg,
        lead: s.fight?.lead || s.lead || 'giorno', explore: !!s.explore, game: s.game || null, enemy: s.fight?.enemy || null })));
    },
    async start(cid, bg, x = 72, y = 160) {
      const pack = Object.entries(G.D.packs || {}).find(([, v]) => v.bg?.includes(bg));
      if (pack) await G.res.preloadPack(pack[0]);
      if (G.res.loadBg) await G.res.loadBg(bg);
      G.input.release('right'); G.input.release('left');
      G.party.reset();
      hero = new G.Actor(cid, x, y, { team: 'player', kit: G.KITS[cid] || { hp: 100, speed: 48 } });      // 敌人按 Boss 的走速量
      W.setStage(G.p5Stage.base('gait_' + cid, bg, G.D.bg[bg].w, { music: null }), { player: hero, x, y });
      W.free = true; W.combat = false; W.fight = null;
      W.snapCamera();
      await window.JOJO_BODY_PREVIEW.preload([cid]);
      G.render();
      return { ready: window.JOJO_BODY_PREVIEW.ready(cid), speed: hero.speed, scale: G.actorScale(hero), top: hero.topPx(), missing: [...G.dbg.missingImg] };
    },
    // 推进 n 个逻辑步（每步 1/60 秒），返回每步的人物像素和位置
    run(n, hold) {
      if (hold) G.input.press(hold);
      const px = new Uint8Array(n * CW * CH * 4), log = [];
      for (let i = 0; i < n; i++) {
        G.dbg.tick(1); G.render();
        const s = stamp(hero), c = window.JOJO_BODY_PREVIEW.calls()[hero.cid + ':walk'];
        px.set(s.u8, i * CW * CH * 4);
        log.push({ x: hero.x, ox: s.ox, sx: s.sx, cam: G.cam.x, anim: hero.anim, cel: c ? c.row * 100 + c.frame : null, gait: hero.gaitD ?? null });
      }
      if (hold) G.input.release(hold);
      return { px: b64(px), log };
    },
    pose(anim) { hero.play(anim); G.dbg.tick(1); G.render(); return b64(stamp(hero).u8); },
    async heads(cid) {
      const out = [];
      for (const e of ['normal', 'smile', 'rage', 'shock']) for (const im of G.head(cid, e) || []) {
        for (let i = 0; i < 40 && !G.ready(im); i++) await new Promise((r) => setTimeout(r, 25));
        const c = G.mkCanvas(im.width, im.height); (c.g || c.getContext('2d')).drawImage(im, 0, 0); out.push([e, c.toDataURL('image/png')]);
      }
      return out;
    },
    screen() { return G.wv.toDataURL('image/png'); },
  };
})();
