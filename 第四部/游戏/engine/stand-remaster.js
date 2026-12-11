// 替身新画稿：二维骨骼烘出的逐帧图集（自然站立、三段普攻、连打、大招四段）接管旧替身图集的绘制。
// 以57px为显示基准分档缩放；判定、招式时间和站位继续使用各自原逻辑尺寸。
(() => {
  'use strict';
  const G = window.G;
  const spec = window.JOJO_STAND_REMASTER;
  if (!G?.D || !spec?.aliases) return;
  // 按原作体型区分显示大小，只缩放脚底锚点周围的图像，不改变战斗逻辑。
  // 第四部仗助的 top 为32；1倍跟随本体身高，57只用于换算原图像素。
  const BODY_REF = 32;
  const SIZE_SCALE = {
    starplat: 1.1, // 白金之星略高于承太郎，精确显示高度由图集 fixedRatio 固定。
    crazyd: 1, cinderella: 1, thehand: 1, killerqueen: 1, highway: 1, // 人形替身，采用标准身高。
    aqua: .8, // 水状无定形，比人小一圈。
    enigma: .8, // 原作中体型较小。
    rhcp: 1.5, // 巨大的电线怪物。
    surface: .8, // 与人偶相近的体型。
    boy2man: .8, // 小孩体型。
    harvest: .4, // 几百只拇指大的小人。
    cheaptrick: .6, // 贴在背后的小型替身。
    pearljam: .6, // 附在料理上的小型群体。
    straycat: .6, // 猫与盆栽大小。
    badcompany: .4, // 玩具兵大小。
    echoes1: .6, // 小蝌蚪形态。
    echoes2: .8, // 较小的第二形态。
  };
  // 非人形只换形象；这些逻辑动作沿用旧动作映射的含义，不借用拳击或大招模组。
  const ACTION_ALIASES = {
    starplat: { punch_heavy: 'upper', special: 'rush', guard: 'block', cmd: 'pose',
      talk: 'idle', win: 'pose', shock: 'hurt', getup: 'hurt', fly: 'dash', attack: 'punch', cast: 'pose' },
    harvest: { talk: 'idle', run: 'walk', down: 'hurt', shock: 'hurt', cmd: 'carry',
      punch: 'walk', special: 'walk', guard: 'idle', dodge: 'walk' },
    cheaptrick: { walk: 'idle', run: 'idle', hurt: 'look', down: 'look', shock: 'look',
      cmd: 'talk', punch: 'talk', special: 'talk', guard: 'idle', dodge: 'idle' },
    pearljam: { talk: 'idle', walk: 'idle', punch: 'idle', cast: 'idle', hurt: 'idle',
      block: 'idle', reach: 'idle', pose: 'idle', cmd: 'idle' },
    straycat: { talk: 'idle', walk: 'idle', run: 'idle', hurt: 'sleep', down: 'sleep',
      shock: 'puff', cmd: 'shoot', special: 'shoot', guard: 'idle', dodge: 'idle' },
    badcompany: { cmd: 'aim', attack: 'fire', run: 'walk', talk: 'idle', guard: 'idle',
      dodge: 'walk', shock: 'hurt', pose: 'idle' },
    echoes1: { talk: 'idle', walk: 'idle', run: 'idle', cmd: 'shoot', punch: 'shoot',
      punch2: 'shoot', punch_heavy: 'shoot', cast: 'shoot', rush: 'shoot', special: 'shoot',
      guard: 'block', down: 'hurt', shock: 'hurt', reach: 'shoot' },
    echoes2: { talk: 'idle', walk: 'idle', rush: 'punch', punch2: 'punch', punch_heavy: 'punch',
      special: 'cast', reach: 'cast', pose: 'cast', down: 'hurt', shock: 'hurt',
      guard: 'block', dodge: 'idle', cmd: 'cast' },
  };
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
    ratios.set(id, sheet.fixedRatio ?? BODY_REF * (SIZE_SCALE[art] ?? 1) / 57);
    Object.assign(meta, { image: key, cell: sheet.cell.slice(), pivot: sheet.pivot.slice(), animations: JSON.parse(JSON.stringify(sheet.animations)), top });
    // 按动作名称映射仍然有效；只丢弃依赖旧图集才存在的动作，避免清空后误走全局回退。
    meta.aliases = { ...ACTION_ALIASES[art] };
    meta.amap = Object.fromEntries(Object.entries(id === 'starplat' ? {} : meta.amap || {}).filter(([name, target]) =>
      sheet.animations[typeof target === 'string' ? target : target.a] ||
      sheet.preserveLegacyPrefixes?.some(prefix => name.startsWith(prefix))));
  }

  G.preloadStandRemaster = () => G.res.preloadKeys(Object.keys(G.D.img).filter(key => key.startsWith('stand-remaster/')));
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

  // 像素特效与绘制使用同一倍率和脚底锚点，避免光环、碎片与显示体型脱离。
  const sourcePix = G.Atlas.prototype.pix;
  const cache = new Map();
  G.Atlas.prototype.pix = function (logical, frame, flip) {
    const old = legacy.get(this.id);
    if (old?.prefixes.some(prefix => logical.startsWith(prefix))) return G.atlas(old.id).pix(logical, frame, flip);
    const ratio = ratios.get(this.id);
    const pixels = sourcePix.call(this, logical, frame, flip);
    if (ratio == null || !pixels) return pixels;
    const name = this._resolve(logical).name;
    const key = `${this.id}/${name}/${frame}/${!!flip}/${ratio}`;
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
    // 大招按Skill动作顺序播放；复用第三部大招时序与抖动连打特效。
    G.KITS.josuke.special.run = async (p, C) => {
      const t=C.target(180); C.aim(t);
      C.stand('u_intro',{dx:8,hold:true,dur:.5,seq:[[0,1/6],[1,1/3],[2,99]]});
      await C.wait(.5);
      C.stand('u_dash',{dx:14,hold:true,dur:8/60});
      if(t) await C.dash(t.x-p.facing*30,t.y,8/60); else await C.wait(8/60);
      C.stand('u_rush',{dx:16,jitter:1});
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
    sizes: SIZE_SCALE, actionAliases: ACTION_ALIASES,
    legacy: (id, action) => { const old = legacy.get(id); return old?.prefixes.some(prefix => action.startsWith(prefix)) ? old.id : null; } };
})();
