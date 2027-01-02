// 本体共用 Q 版图集；替身保留旧图，动作时钟与判定继续由原逻辑驱动。
(() => {
  'use strict';
  const G = window.G;
  const actors = window.JOJO_BODY_REMASTER.actors;
  const { poses, images } = window.JOJO_BODY_COMBAT;
  const sheets = new Map();
  const observed = new Map();
  const sourceDraw = G.Atlas.prototype.draw;
  const moveNames = {
    idle: 'idle', talk: 'idle', wait: 'idle', run: 'walk', walk: 'walk', dodge: 'dodge',
    limp_walk: 'walk', fake_walk: 'walk', fake_run: 'walk', fake_idle: 'idle', fake_talk: 'idle',
    flee: 'walk', float: 'idle', jump: 'idle', fly: 'idle',
  };
  const actionNames = {
    pose: 'pose', win: 'pose', point: 'point', cmd: 'command', cmd2: 'command', cmd_hold: 'rush',
    fight: 'lunge', command: 'command', special: 'cast', cast: 'cast', attack: 'punch',
    punch: 'punch', bite: 'punch', push: 'grab', grab: 'grab', reach: 'grab',
    vine_atk: 'vine', vine_heavy: 'vine', vine_hold: 'vine_hold', whip: 'vine',
    throw: 'throw', windup: 'throw', shoot: 'shoot', kick: 'kick', stomp: 'kick',
    axe: 'axe', slash: 'slash', possessed: 'guard', guard: 'guard', block: 'guard',
    hurt: 'hurt', shock: 'hurt', faint: 'down', bed: 'down', lie: 'down', down: 'down',
    crumble: 'down', boom: 'hurt', getup: 'rise_ground', coffin_rise: 'rise_ground',
    sit: 'seated', sit_back: 'seated', seated: 'seated', kneel: 'kneel', beg: 'kneel',
    crawl: 'kneel', hide: 'kneel', cover_eyes: 'cover', scared: 'cover',
    wave: 'wave', yes: 'wave', laugh: 'wave', cry: 'cover', angry: 'command',
    cherry: 'cherry', fake_cherry: 'cherry', camera: 'camera', book: 'book', sax: 'book',
    reverse: 'hurt', reveal: 'pose', true_form: 'pose', armor_attack: 'punch',
    armor_engulf: 'grab', armor_hurt: 'hurt', slime_attack: 'grab',
  };
  const bodyCommands = {
    jotaro: 'command', joseph: 'vine', avdol: 'cast', kakyoin: 'cast', polnareff: 'lunge',
    dio: 'command', iggy: 'punch', enya: 'cast', holhorse: 'shoot', jgeil: 'kick',
    kennyg: 'cast',
  };
  // 黄色节制的铠甲登记在拉巴索人物图集内，必须与裸本体的新图分开处理。
  const legacyStandForm = (id, atlas, logical, options) => id === 'rubbersoul' &&
    (options.skin === 'armor' || /^(armor|slime)_/.test(atlas.resolve(logical, options.skin).name));

  function makeSheet(id, spec, image) {
    G.D.img[id] = image;
    const atlas = new G.Atlas(id, {
      image: id, cell: [spec.cell.width, spec.cell.height], pivot: [spec.pivot.x, spec.pivot.y],
      animations: {}, top: spec.heightPx,
    }, 'char');
    atlas.img();
    return { atlas, columns: spec.columns, height: spec.heightPx };
  }

  function sheetsFor(id) {
    if (G.D.chars[id]?.kind === 'stand' || G.D.stands[id]) return;
    if (sheets.has(id)) return sheets.get(id);
    let result;
    if (actors[id]) {
      const spec = actors[id];
      result = { move: makeSheet('body-remaster/' + id, spec, spec.image) };
      if (images[id]) result.combat = makeSheet('body-combat/' + id, spec, images[id]);
    }
    if (result) sheets.set(id, result);
    return result;
  }

  function drawFrame(sheet, index, g, x, y, options) {
    const row = Math.floor(index / sheet.columns);
    const name = 'r' + row;
    sheet.atlas.anims[name] ||= { row, frames: sheet.columns, fps: 0, kind: 'static' };
    sourceDraw.call(sheet.atlas, g, name, index % sheet.columns, x, y, options);
  }

  function timedFrame(frames, age, loop) {
    const length = frames.reduce((sum, frame) => sum + frame.durationMs, 0);
    let time = loop ? ((age % length) + length) % length : Math.min(age, length);
    for (const frame of frames) {
      time -= frame.durationMs;
      if (time < 0) return frame.index;
    }
    return frames[frames.length - 1].index;
  }

  function observe(id, name, index, options, ratio) {
    observed.set(id + ':' + name, { frame: index % 8, row: 'r' + Math.floor(index / 8), index, flip: !!options.flip, scale: (options.scale || 1) * ratio, ghost: false });
    return true;
  }

  function drawCel(sheet, index, g, x, y, options, top, id, name, ghost) {
    const scale = (options.scale || 1) * top / sheet.height;
    observed.set(id + ':' + name, {
      frame: index % sheet.columns, row: 'r' + Math.floor(index / sheet.columns),
      index, flip: !!options.flip, scale, ghost,
    });
    drawFrame(sheet, index, g, x, y, { ...options, scale });
    return true;
  }

  // 出招、闪避换上手绘脸的图（data/gait-combat.js），已经是屏幕上的实际大小；放大展示和残影仍用 80x64 原图
  const faces = window.JOJO_GAIT_COMBAT;
  const faceSheets = new Map();
  function drawFace(id, index, g, x, y, options, person, ghost) {
    const spec = person && !ghost && faces?.images[id] && G.gait?.sheet(id)?.spec;
    const scale = spec && (options.scale || 1) / spec.scale;
    if (!spec || scale > 1.05) return false;
    if (!faceSheets.has(id)) {
      faceSheets.set(id, makeSheet('gait-combat/' + id, { cell: { width: faces.cell[0], height: faces.cell[1] },
        pivot: { x: faces.pivot[0], y: faces.pivot[1] }, heightPx: spec.top, columns: faces.columns }, faces.images[id]));
    }
    const sheet = faceSheets.get(id);
    if (!sheet.atlas.ready()) return false;
    drawFrame(sheet, index, g, x, y, { ...options, scale });
    return true;
  }

  function combatPose(id, logical, original, person, ghost) {
    const commands = ['cmd', 'cmd2', 'cmd_hold', 'special'];
    const command = commands.includes(logical);
    let name = actionNames[logical] || actionNames[original];
    if (command) {
      name = bodyCommands[id] || actionNames[original] || name;
      if (id === 'joseph' && logical === 'cmd_hold') name = 'vine_hold';
      if (id === 'dio' && logical === 'special') name = 'pose';
      // 踢沙沿用剧情招式的 cmd，绘制时按招式识别，避免误套成银色战车的前冲指令。
      if (id === 'polnareff' && person?.atkId === 'PO_SAND_KICK') return 'kick';
    }
    if (logical === 'attack' && original !== 'idle') name = actionNames[original] || name;
    if (!person || ghost) return name;
    if (person.state === 'rush' && (command || logical === 'rush')) {
      return name === 'vine' || name === 'vine_hold' ? 'vine_hold' : 'rush';
    }
    if (person.state === 'special' && id === 'jotaro' && command && person.stand?.mode === 'act') {
      if (person.stand.pose === 'rush') return 'rush';
      if (person.stand.pose === 'punch' && person.stand.seq?.[0]?.[0] === 2) return 'finish';
    }
    const move = person.atk;
    if (!move || !command) return name;
    if (id === 'jotaro') return ({ J2: 'cross', J3: 'rise', fin: 'finish' })[move.slot] || name;
    if (id === 'polnareff' && move.slot === 'J3') return 'lunge';
    return name;
  }

  function poseIndex(clip, pose, person, frame, source, seconds, ghost) {
    if (person && !ghost && person.frozen == null) {
      const attack = person.atk;
      if (attack && attack.active && clip.length === 4) {
        const [hit, end] = attack.active;
        const windup = Math.min(hit, attack.dur);
        const time = person.atkT;
        if (time < windup) return clip[time < windup * .5 ? 0 : 1];
        return clip[time < end || hit >= attack.dur ? 2 : 3];
      }
      if ((pose === 'rush' || pose === 'vine_hold') && person.stand?.visible) {
        if (person.stand.id === 'starplat' && person.stand.pose === 'rush') {
          const pair = Math.floor(person.stand.poseT * 8) % 2;
          return clip[pair * 2 + person.stand.frame() % 2];
        }
        const alternating = Math.floor((person.rush?.t ?? person.stand.poseT) * 16);
        return clip[alternating % clip.length];
      }
      if (pose === 'finish' && person.state === 'special') return clip[person.stand.poseT < .15 ? 2 : 3];
    }
    if (seconds != null) {
      const loop = ['pose', 'rush', 'vine_hold', 'wave'].includes(pose) || source.a.kind === 'loop';
      const n = Math.max(0, Math.floor(seconds * (pose === 'pose' ? 3 : 9)));
      return clip[loop ? n % clip.length : Math.min(n, clip.length - 1)];
    }
    const order = frame ?? source.f ?? 0;
    return clip[Math.min(clip.length - 1, Math.max(0, order))];
  }

  function drawRemaster(g, id, atlas, logical, frame, x, y, options, person, ghost, seconds) {
    if (legacyStandForm(id, atlas, logical, options)) return false;
    const remaster = sheetsFor(id);
    if (!remaster) return false;
    const top = person ? person.topPx() : atlas.topPx();
    const source = atlas.resolve(logical, options.skin);
    if (!remaster.move.atlas.ready()) return false;
    const spec = actors[id];
    const motion = moveNames[logical] || (!actionNames[logical] && moveNames[source.name]);
    if (motion) {
      const clip = spec.actions[motion];
      let age = seconds == null ? (frame || 0) * 100 : seconds * 1000;
      if (person && (ghost || person.frozen != null)) {
        const length = clip.reduce((sum, part) => sum + part.durationMs, 0);
        age = (frame || 0) * length / Math.max(1, source.a.frames);
      } else if (motion === 'dodge' && person?.state === 'dodge' && person._dodge?.dur > 0) {
        const length = clip.reduce((sum, part) => sum + part.durationMs, 0);
        age = person._dodge.t / person._dodge.dur * length;
      }
      const index = timedFrame(clip, age, motion !== 'dodge');
      if (motion === 'dodge' && drawFace(id, faces?.dodge + index - clip[0].index, g, x, y, options, person, ghost)) return observe(id, motion, index, options, top / remaster.move.height);
      return drawCel(remaster.move, index, g, x, y, options, top, id, motion, ghost);
    }
    const pose = combatPose(id, logical, source.name, person, ghost);
    const clip = poses[pose];
    if (clip && remaster.combat?.atlas.ready()) {
      const index = poseIndex(clip, pose, person, frame, source, seconds, ghost);
      if (drawFace(id, index, g, x, y, options, person, ghost)) return observe(id, pose, index, options, top / remaster.combat.height);
      return drawCel(remaster.combat, index, g, x, y, options, top, id, pose, ghost);
    }
    // 各章节带来的额外动作或首帧解码期间仍显示新本体，避免切回旧服装。
    if (person && !ghost && G.gait?.draw(g, person, x, y, options, 'stand')) return observe(id, 'idle', 0, options, top / remaster.move.height);
    return drawCel(remaster.move, 0, g, x, y, options, top, id, 'idle', ghost);
  }

  // 绘制上下文由 engine/shared/world.js 的 Actor.draw / drawGhosts 原生维护在 G.Atlas.drawingActor，不再覆写 Actor 原型。
  G.Atlas.prototype.draw = function (g, logical, frame, x, y, options = {}) {
    const active = G.Atlas.drawingActor;
    const matching = active && (active.person.atlas === this || active.person.alt.includes(this));
    const person = matching ? active.person : null;
    const ghost = !!(person && active.ghost);
    const id = person?.cid || this.id;
    const seconds = person && !ghost && person.frozen == null && !g.captureHitSource ? person.animT * person.animSpeed : null;
    // 肖像资源在对话、大招和对阵页有独立入口。
    if (!String(logical).startsWith('portrait') && actors[id] &&
        G.D.chars[id]?.kind !== 'stand' && !G.D.stands[id] && !legacyStandForm(id, this, logical, options)) {
      if (drawRemaster(g, id, this, logical, frame, x, y, options, person, ghost, seconds)) return;
      return;
    }
    return sourceDraw.call(this, g, logical, frame, x, y, options);
  };

  G.drawRemasteredBody = (g, id, atlas, logical, x, y, options) =>
    drawRemaster(g, id, atlas, logical, null, x, y, options, null, false, options.bodyTime);

  if (G.gait) {
    G.gait.hitArt = true;
    G.gait.alias = (a) => (actors[a.cid] && a.anim !== 'dodge' && moveNames[a.anim]) || a.anim;
  }

  window.JOJO_BODY_PREVIEW = {
    ready(id) {
      const data = sheetsFor(id);
      return !!(data?.move?.atlas.ready() && data?.combat?.atlas.ready());
    },
    calls() { return Object.fromEntries(observed); },
    ids: Object.keys(actors),
  };
})();
