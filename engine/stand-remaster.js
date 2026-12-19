// 替身新画稿：二维骨骼烘出的逐帧图集（自然站立、三段普攻、连打、大招四段）接管旧替身图集的绘制。
// 以本体身高为倍率基准，只缩放显示；判定、招式时间和站位继续使用各自原逻辑尺寸。
(() => {
  'use strict';
  const G = window.G;
  const spec = window.JOJO_STAND_REMASTER;
  if (!G?.D || !spec?.aliases) return;
  const ratios = new Map();
  const legacy = new Map();
  // 第三部承太郎的 top 为35；1倍跟随本体身高，57只用于换算原图像素。
  const BODY_REF = 35;
  const SIZE_SCALE = {
    starplat: 1.1, // 白金之星略高于承太郎，精确显示高度由图集 fixedRatio 固定。
    hiero: 1, // 法皇是人形替身。
    chariot: 1, // 银色战车是人形替身。
    magred: 1.2, // 红色魔术师比人高一头。
    osiris: 1, // 奥西里斯神是人形替身。
    atum: 1, // 阿图姆神是人形替身。
    cream: 1.5, // 亚空瘴气是巨大的半球状怪物。
    hangedman: 1, // 倒吊人是人形替身。
    darkbluemoon: 1, // 暗蓝之月是人形替身。
    judgement: 2, // 审判是巨大的灯神。
    lovers: 0.4, // 恋人是寄生在人脑后的小东西。
    fool: 0.8, // 愚者是沙塑犬兽，常态低于人形本体。
    horus: 0.8, // 荷鲁斯神体型小于人形替身。
    highpriestess: 0.8, // 女教皇常态体型小于人形替身。
    empress: 0.6, // 女帝只有小孩子大小。
    death13: 1, // 死神13以人形尺度显现。
    justice: 1.5, // 正义是飘浮的巨大幽灵。
    ebonydevil: 0.6, // 恶魔附身于小型人偶。
    towergray: 0.4, // 灰塔是苍蝇大小的虫形替身。
    seth: 1, // 塞特神按人形影子的尺度显现。
  };
  // 只换形象的替身沿用原动作语义；缺失的逻辑名明确指向原有行，避免静默落到 idle。
  const ACTION_ALIASES = {
    starplat: { punch_heavy: 'upper', special: 'rush', guard: 'block', cmd: 'pose',
      talk: 'idle', win: 'pose', shock: 'hurt', getup: 'hurt', fly: 'dash', attack: 'punch', cast: 'pose' },
    hiero: { punch: 'cast', punch2: 'cast', punch_heavy: 'whip', rush: 'cast', special: 'cast', pose: 'idle' },
    chariot: { punch: 'thrust', punch2: 'thrust', punch_heavy: 'thrust', rush: 'thrust', attack: 'thrust', special: 'thrust', block: 'parry', pose: 'idle',
      bare_punch: 'bare_thrust', bare_punch2: 'bare_thrust', bare_punch_heavy: 'bare_thrust', bare_rush: 'bare_thrust',
      bare_attack: 'bare_thrust', bare_special: 'bare_thrust', bare_block: 'parry', bare_slash: 'slash', bare_hurt: 'hurt', bare_pose: 'bare_idle' },
    magred: { punch2: 'punch', punch_heavy: 'heavy', rush: 'cast', special: 'cast', pose: 'idle' },
    // 保留旧调用合同：直拳对应前伸，终结对应重击；不改招式时钟和判定。
    osiris: { walk: 'idle', talk: 'idle', fly: 'hurt', block: 'idle', pose: 'idle', cmd: 'attack',
      punch: 'box_jab', punch2: 'box_cross', punch_heavy: 'box_upper', rush: 'box_rush', special: 'u_intro', cast: 'attack' },
    atum: { talk: 'idle', shock: 'hurt' },
    // 奶油腿部姿势由生图模型补画，踢踩有独立行。
    cream: { punch: 'box_jab', punch_heavy: 'box_upper', kick: 'kick', stomp: 'stomp', attack: 'box_jab', fly: 'void', pose: 'idle' },
    hangedman: { talk: 'idle' },
    darkbluemoon: { fly: 'swim', cmd: 'attack' },
    judgement: { talk: 'idle' },
    fool: { fly: 'glide', block: 'idle', pose: 'idle' },
    lovers: { talk: 'idle', cmd: 'split' },
    horus: { walk: 'idle', talk: 'idle', fly: 'idle', block: 'idle', pose: 'idle', cmd: 'idle',
      punch: 'attack', punch2: 'attack', punch_heavy: 'attack', rush: 'attack', special: 'attack', cast: 'attack' },
    highpriestess: { talk: 'idle', walk: 'idle', hurt: 'idle' },
    empress: { walk: 'idle', talk: 'idle', attack: 'bite', cmd: 'bite' },
    death13: { attack: 'float', fly: 'float' },
    justice: { attack: 'skull' },
    ebonydevil: { attack: 'slash', cmd: 'slash', shock: 'hurt', getup: 'hurt' },
    towergray: { attack: 'needle', cmd: 'needle', windup: 'fly', hurt: 'fly', shoot: 'needle' },
  };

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
    // 旧图集的别名、动作映射只对旧行号有意义。
    meta.aliases = { ...ACTION_ALIASES[art] };
    meta.amap = Object.fromEntries(Object.entries(meta.amap || {}).filter(([name]) =>
      sheet.preserveLegacyPrefixes?.some(prefix => name.startsWith(prefix))));
  }

  G.preloadStandRemaster = async () => {
    const keys = Object.keys(G.D.img).filter(key => key.startsWith('stand-remaster/'));
    await G.res.preloadKeys(keys);
    for (const key of keys) {
      const image = G.image(key);
      // 并发 decode 偶尔会拒绝仍在加载的有效图片；等到 load/error 后按真实可绘制状态复核。
      if (image && !image.complete) await new Promise(resolve => {
        image.addEventListener('load', resolve, { once: true });
        image.addEventListener('error', resolve, { once: true });
      });
      if (G.ready(image)) G.dbg.missingImg.delete(key);
    }
  };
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

  // 像素特效与绘制使用同一脚底锚点和显示倍率，不能把缩放后的像素再按旧尺度读取。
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
      // 边界采样优先取前一格以贴近 Canvas 最近邻；镜像后水平方向相反。
      const sx = Math.floor((col - ox + .5) / ratio + pixels.ox - (flip ? 0 : 1e-7));
      const sy = Math.floor((row - oy + .5) / ratio + pixels.oy - 1e-7);
      if (sx >= 0 && sx < pixels.w && sy >= 0 && sy < pixels.h) u32[row * w + col] = pixels.u32[sy * pixels.w + sx];
    }
    const out = { u32, w, h, ox, oy };
    if (cache.size >= 128) cache.delete(cache.keys().next().value);
    cache.set(key, out);
    return out;
  };
  window.JOJO_STAND_PREVIEW = { ids: Object.keys(spec.aliases), ratios: () => Object.fromEntries(ratios),
    legacy: (id, action) => { const old = legacy.get(id); return old?.prefixes.some(prefix => action.startsWith(prefix)) ? old.id : null; } };
})();
