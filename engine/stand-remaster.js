// 替身新画稿：二维骨骼烘出的逐帧图集（自然站立、三段普攻、连打、大招四段）接管旧替身图集的绘制。
// 新画稿以57px原生像素显示；判定、招式时间和站位继续使用各自原逻辑尺寸。
(() => {
  'use strict';
  const G = window.G;
  const spec = window.JOJO_STAND_REMASTER;
  if (!G?.D || !spec?.aliases) return;
  const ratios = new Map();
  const legacy = new Map();

  for (const [id, art] of Object.entries(spec.aliases)) {
    const sheet = spec.stands[art];
    if (!sheet) continue;
    const registration = sheet.registration;
    const meta = G.D.chars[id] || (registration ? (G.D.chars[id] = { name: registration.name, top: 57, kind: 'stand' }) : null);
    if (!meta) continue;
    if (sheet.preserveLegacyPrefixes?.length) {
      const originalId = id + '@legacy';
      G.D.chars[originalId] = { ...JSON.parse(JSON.stringify(meta)), kind: 'stand-legacy' };
      legacy.set(id, { id: originalId, prefixes: sheet.preserveLegacyPrefixes });
    }
    if (registration && id === art) {
      G.D.stands[id] = { cn: registration.name, owner: registration.owner, aura: registration.color,
        ghost: registration.color, kind: 'humanoid', idle: { dx: -6, z: 6 }, fist: true };
      if (G.KITS[registration.kit]) G.KITS[registration.kit].standId = id;
      for (const [moveId, move] of Object.entries(registration.movePrefix ? G.MOVES : {})) {
        if (moveId.startsWith(registration.movePrefix) && move.stand == null) move.stand = 'cast';
      }
    }
    const key = 'stand-remaster/' + art;
    G.D.img[key] = sheet.image;
    // 旧身高留作 top：特效、判定、站位都按它算；新画稿只负责显示。
    const top = meta.top ?? sheet.heightPx;
    ratios.set(id, 1);
    Object.assign(meta, { image: key, cell: sheet.cell.slice(), pivot: sheet.pivot.slice(), animations: JSON.parse(JSON.stringify(sheet.animations)), top });
    // 旧图集的别名、动作映射只对旧行号有意义。
    meta.aliases = {};
    meta.amap = Object.fromEntries(Object.entries(meta.amap || {}).filter(([name]) =>
      sheet.preserveLegacyPrefixes?.some(prefix => name.startsWith(prefix))));
  }

  G.preloadStandRemaster = () => G.res.preloadKeys(Object.keys(G.D.img).filter(key => key.startsWith('stand-remaster/')));
  // 塞特神沿用原影子年龄判定，仅以自身无腿原画在地面旋转显形，不拉伸57px图。
  G.drawSethShadow = (P, x, y, dir, time, action = 'idle') => {
    if (!spec.aliases.seth) return false;
    const atlas = G.atlas('seth');
    const pixels = atlas.pix(action, atlas.frameAt(action, time), false);
    if (!pixels) return false;
    const shadow = G.px.variant(pixels, 0, 0, pixels.w, pixels.h,
      { rotDeg: dir > 0 ? 90 : -90, ax: pixels.ox, ay: pixels.oy });
    G.px.stamp(P, shadow, x, y, 1, .88);
    return true;
  };
  const sourceDraw = G.Atlas.prototype.draw;
  G.Atlas.prototype.draw = function (context, logical, frame, x, y, options = {}) {
    const old = legacy.get(this.id);
    if (old?.prefixes.some(prefix => logical.startsWith(prefix))) {
      return G.atlas(old.id).draw(context, logical, frame, x, y, options);
    }
    const ratio = ratios.get(this.id);
    if (ratio == null) return sourceDraw.call(this, context, logical, frame, x, y, options);
    return sourceDraw.call(this, context, logical, frame, x, y, { ...options, scale: (options.scale || 1) * ratio });
  };

  // 像素特效按旧尺度读替身像素：把原生分辨率投回旧尺度，避免特效突然变大。
  const sourcePix = G.Atlas.prototype.pix;
  const cache = new Map();
  G.Atlas.prototype.pix = function (logical, frame, flip) {
    const old = legacy.get(this.id);
    if (old?.prefixes.some(prefix => logical.startsWith(prefix))) return G.atlas(old.id).pix(logical, frame, flip);
    const ratio = ratios.get(this.id);
    const pixels = sourcePix.call(this, logical, frame, flip);
    if (ratio == null || !pixels) return pixels;
    const name = this._resolve(logical).name;
    const key = `${this.id}/${name}/${frame}/${!!flip}`;
    if (cache.has(key)) return cache.get(key);
    const w = Math.max(1, Math.round(pixels.w * ratio)), h = Math.max(1, Math.round(pixels.h * ratio));
    const ox = Math.round(pixels.ox * ratio), oy = Math.round(pixels.oy * ratio);
    const u32 = new Uint32Array(w * h);
    for (let row = 0; row < h; row++) for (let col = 0; col < w; col++) {
      const sx = Math.floor((col - ox + .5) / ratio + pixels.ox), sy = Math.floor((row - oy + .5) / ratio + pixels.oy);
      if (sx >= 0 && sx < pixels.w && sy >= 0 && sy < pixels.h) u32[row * w + col] = pixels.u32[sy * pixels.w + sx];
    }
    const out = { u32, w, h, ox, oy };
    if (cache.size >= 128) cache.delete(cache.keys().next().value);
    cache.set(key, out);
    return out;
  };
  // 普攻只换动作帧，命中有效期仍由原招式表给出。
  if (spec.aliases.crazyd && G.boxing) {
    ['CD_J1','CD_J2','CD_J3','CD_FIN'].forEach((id, i) => {
      G.MOVES[id] = G.boxing.move(G.MOVES[id], ['box_jab','box_cross','box_upper','box_finish'][i]);
    });
    // 大招按Skill动作顺序播放；伤害、范围和原有中断守卫沿用战斗上下文。
    G.KITS.josuke.special.run = async (p, C) => {
      const t=C.target(180); C.aim(t);
      C.stand('u_intro',{dx:10,dur:.5,seq:[[0,1/6],[1,1/3],[2,99]]});
      await C.wait(.5);
      C.stand('u_dash',{dx:16,dur:8/60});
      if(t) await C.dash(t.x-p.facing*30,t.y,8/60); else await C.wait(8/60);
      await C.rush(1,{pose:'u_rush',dmg:15,tick:12/60,reach:[6,56],depth:12,word:'DORA',wordEvery:14/60,
        visual:{reach:42,spread:34,rate:45,scale:1.35,big:.3}});
      C.stand('u_fin',{dx:20,dur:.45,seq:[[0,26/60],[1,99]]});
      const hit=C.hitArea(C.front(0,64,14),'CD_U_FIN');
      if(hit.length){
        C.fx('shockwave',{x:hit[0].x,y:hit[0].y-24,r_max:64,dur:.4,colour:'#ffd0e8'});
        C.impact(['invert','red'],2/60,12/60); C.stopAll(12/60+.2); C.shake(6,30/60);
      }
      await C.wait(.45);
    };
  }
  window.JOJO_STAND_PREVIEW = { ids: Object.keys(spec.aliases), ratios: () => Object.fromEntries(ratios),
    legacy: (id, action) => { const old = legacy.get(id); return old?.prefixes.some(prefix => action.startsWith(prefix)) ? old.id : null; } };
})();
