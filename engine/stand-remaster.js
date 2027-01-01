// 第三部替身新画稿配置：通用注册、缩放与像素特效采样缓存由 engine/shared/stand-remaster-core.js 提供。
(() => {
  'use strict';
  const G = window.G;
  const spec = window.JOJO_STAND_REMASTER;
  if (!G?.D || !spec?.aliases || !G.installStandRemaster) return;
  // 第三部承太郎的 top 为35；1倍跟随本体身高，57只用于换算原图像素。
  const SIZE_SCALE = {
    starplat: 1.1, hiero: 1, chariot: 1, magred: 1.2, osiris: 1, atum: 1,
    cream: 1.5, hangedman: 1, darkbluemoon: 1, judgement: 2, lovers: 0.4,
    fool: 0.8, horus: 0.8, highpriestess: 0.8, empress: 0.6, death13: 1,
    justice: 1.5, ebonydevil: 0.6, towergray: 0.4, seth: 1,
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
    osiris: { walk: 'idle', talk: 'idle', fly: 'hurt', block: 'idle', pose: 'idle', cmd: 'attack',
      punch: 'box_jab', punch2: 'box_cross', punch_heavy: 'box_upper', rush: 'box_rush', special: 'u_intro', cast: 'attack' },
    atum: { talk: 'idle', shock: 'hurt' },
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
  G.installStandRemaster({
    bodyRef: 35,
    sizes: SIZE_SCALE,
    actionAliases: ACTION_ALIASES,
    flipBias: true,
    preload: async () => {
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
    },
  });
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
})();
