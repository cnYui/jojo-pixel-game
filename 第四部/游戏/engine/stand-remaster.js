// 第四部替身新画稿配置：通用注册、缩放与像素特效采样缓存由 engine/shared/stand-remaster-core.js 提供。
(() => {
  'use strict';
  const G = window.G;
  const spec = window.JOJO_STAND_REMASTER;
  if (!G?.D || !spec?.aliases || !G.installStandRemaster) return;
  // 第四部仗助的 top 为32；1倍跟随本体身高，57只用于换算原图像素。
  const SIZE_SCALE = {
    starplat: 1.1, crazyd: 1, cinderella: 1, thehand: 1, killerqueen: 1, highway: 1,
    aqua: .8, enigma: .8, rhcp: 1.5, surface: .8, boy2man: .8,
    harvest: .4, cheaptrick: .6, pearljam: .6, straycat: .6, badcompany: .4,
    echoes1: .6, echoes2: .8,
  };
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
  G.installStandRemaster({
    bodyRef: 32,
    sizes: SIZE_SCALE,
    actionAliases: ACTION_ALIASES,
    applyMeta({ id, art, sheet, meta }) {
      // 按动作名称映射仍然有效；只丢弃依赖旧图集才存在的动作，避免清空后误走全局回退。
      meta.aliases = { ...ACTION_ALIASES[art] };
      meta.amap = Object.fromEntries(Object.entries(id === 'starplat' ? {} : meta.amap || {}).filter(([name, target]) =>
        sheet.animations[typeof target === 'string' ? target : target.a] ||
        sheet.preserveLegacyPrefixes?.some(prefix => name.startsWith(prefix))));
    },
    extraPreview: { sizes: SIZE_SCALE, actionAliases: ACTION_ALIASES },
  });
  // 普攻只换动作帧，命中有效期仍由原招式表给出。
  if (spec.aliases.crazyd && G.boxing) {
    ['CD_J1', 'CD_J2', 'CD_J3', 'CD_FIN'].forEach((id, i) => {
      G.MOVES[id] = G.boxing.move(G.MOVES[id], ['box_jab', 'box_cross', 'box_upper', 'box_finish'][i]);
    });
    const animations = G.D.chars.crazyd.animations;
    // 与白金之星同样的四帧换手连拳：左右交替，每拳都保留伸拳和收拳帧。
    animations.u_punch_rush = { ...animations.box_rush, frames: 4, frameColumns: [1, 2, 4, 5] };
    animations.u_punch_fin = { ...animations.box_finish, frames: 3 };
  }
})();
