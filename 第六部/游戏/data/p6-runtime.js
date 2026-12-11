// 第六部的剧情与 Boss 数据在 p6-data 中；这里仅把旧数据模型接到共用战斗 API。
'use strict';
(() => {
  const G = window.G;
  G.NAMES ||= {};
  const ROOT = 'assets/p6/generated/';
  const SOURCE_ROOT = 'assets/runtime-p6/';
  const SHARED_ROOT = '../../第五部/游戏/';
  for (const pack of Object.values(G.D.packs || {})) {
    if (pack.file && !/^(?:[a-z]+:|\/)/i.test(pack.file)) pack.file = SHARED_ROOT + pack.file;
  }
  for (const music of Object.values(G.D.audio?.music || {})) {
    if (music.file && !/^(?:[a-z]+:|\/)/i.test(music.file)) music.file = SHARED_ROOT + music.file;
  }
  const source = window.P6_CHAPTERS.slice().sort((a, b) => a.id - b.id);
  const fighters = window.P6_FIGHTERS;
  const enemyMotion = window.P6_ENEMY_MOTION;
  const atlasAliases = Object.assign({
    gwess: 'gwess', johngalli: 'johngalli', mcqueen: 'mcqueen',
    ff: 'ff-wetland', 'pucci-heaven-sea': 'pucci-heaven-sea',
  }, Object.fromEntries(Object.keys(enemyMotion.atlases).map(id => [id, id])));
  const enemyNames = {
    gwess: '奎丝', johngalli: '约翰格里·A', mcqueen: '桑德·麦昆', ff: 'F·F',
    miraschon: '米拉休', lang: '拉格·朗格勒', whitesnake: '白蛇',
    westwood: '肯尼·G', kenzo: '健藏', 'dg-yo-yo-ma': 'Yo-Yo Ma',
    'sports-maxx': 'Sports Maxx', 'ff-wetland': 'F·F', rikiel: '利奇艾尔',
    versus: '维斯', 'bohemian-shadow': '波西米亚狂想曲',
    'pucci-whitesnake': '普奇·白蛇', 'pucci-cmoon': '普奇·C-MOON',
    'pucci-heaven': '普奇·天堂制造', 'pucci-heaven-sea': '天堂制造',
    'green-baby': '绿色婴儿', 'miu-miu': '缪缪',
  };
  const moveIds = new Map();
  const scaled = value => Math.max(1, Math.round(value / 2));
  const bodyRows = {
    idle: { row: 0, frames: 4, fps: 5, kind: 'loop' },
    walk: { row: 1, frames: 8, fps: 14, kind: 'loop' },
    dodge: { row: 2, frames: 6, fps: 15, kind: 'oneshot' },
    attack: { row: 3, frames: 8, fps: 16, kind: 'oneshot' },
    skill: { row: 4, frames: 8, fps: 16, kind: 'oneshot' },
    hurt: { row: 5, frames: 1, fps: 1, kind: 'static' },
    down: { row: 6, frames: 1, fps: 1, kind: 'static' },
  };

  function registerBody(id, name) {
    const image = ROOT + 'characters/party-motion/' + id + '.png';
    G.D.img['p6/body/' + id] = image;
    G.D.chars[id] = {
      name, image: 'p6/body/' + id, cell: [40, 32], pivot: [19, 29], top: 29, bodyW: 6,
      animations: bodyRows, aliases: { run: 'walk', cmd: 'attack', cmd2: 'attack', cmd_hold: 'attack',
        guard: 'idle', block: 'idle', special: 'skill', punch: 'attack', punch2: 'attack',
        punch_heavy: 'attack', upper: 'attack', rush: 'attack', shock: 'hurt', getup: 'hurt' },
      kind: 'char',
    };
    G.D.heroes[id] = Object.assign({}, G.D.heroes[id], { cn: name, stand: null });
    registerPortrait(id, id);
    G.NAMES[id] = name;
  }

  function enemyAtlas(id) {
    const requested = atlasAliases[id] || id;
    const entry = enemyMotion.atlases[requested];
    return ROOT + 'characters/enemy-motion/' + requested + '.png';
  }

  function registerEnemy(id, name) {
    const image = enemyAtlas(id);
    const key = 'p6/enemy/' + id;
    G.D.img[key] = image;
    G.D.chars['p6_' + id] = {
      name, image: key, cell: [40, 32], pivot: [19, 29], top: 28, bodyW: 7,
      animations: {
        idle: { row: 0, frames: 3, fps: 4, kind: 'loop' },
        walk: { row: 1, frames: 4, fps: 10, kind: 'loop' },
        windup: { row: 2, frames: 3, fps: 8, kind: 'loop' },
        attack: { row: 3, frames: 3, fps: 12, kind: 'oneshot' },
        hurt: { row: 4, frames: 3, fps: 12, kind: 'oneshot' },
        down: { row: 4, frames: 3, fps: 8, kind: 'oneshot' },
      },
      aliases: { cmd: 'attack', cmd2: 'attack', cmd_hold: 'attack', guard: 'idle', dodge: 'walk',
        run: 'walk', punch: 'attack', punch_heavy: 'attack', rush: 'attack', special: 'attack' },
      kind: 'char',
    };
    registerPortrait('p6_' + id, id);
    G.NAMES['p6_' + id] = name;
  }

  function registerPortrait(actorId, assetId) {
    const dialogue = 'p6/portrait/dialogue/' + actorId;
    const hud = 'p6/portrait/hud/' + actorId;
    const available = new Set([...Object.keys(fighters), ...(enemyMotion.actors || []), ...Object.keys(enemyMotion.atlases || {}), ...Object.keys(enemyMotion.portraits || {}), 'pucci', 'bohemian-shadow', 'green-baby']);
    const portraitId = ['pucci-whitesnake', 'pucci-cmoon', 'pucci-heaven', 'pucci-heaven-sea'].includes(assetId) ? 'pucci' : assetId;
    if (!available.has(portraitId)) return;
    const metadata = enemyMotion.portraits?.[portraitId];
    const portraitKey = portraitId;
    const portraitMetadata = enemyMotion.portraits?.[portraitKey];
    const hasDialogue = !!fighters[portraitId] || !!metadata?.dialogue || !['bohemian-shadow', 'green-baby'].includes(portraitId);
    const hasHud = !!fighters[portraitKey] || !!portraitMetadata?.hud || enemyMotion.actors.includes(portraitKey) || portraitKey === 'pucci';
    if (hasDialogue) G.D.img[dialogue] = SOURCE_ROOT + 'portraits/dialogue/' + portraitId + '.png';
    if (hasHud) G.D.img[hud] = SOURCE_ROOT + 'portraits/hud/' + portraitKey + '.png';
    const meta = G.D.chars[actorId];
    if (meta && G.D.img[dialogue]) meta.heads = { normal: [dialogue, dialogue] };
    if (hasHud) (G.D.hudFaces ||= {})[actorId] = { front: true, image: hud };
  }

  function registerBackgrounds() {
    for (const chapter of source) {
      const suffix = String(chapter.id).padStart(2, '0');
      const layers = ['sky', 'far', 'mid', 'ground', 'foreground'].map((layer, index) => {
        const key = 'p6/background/' + suffix + '/' + layer;
        G.D.img[key] = ROOT + 'backgrounds/ch' + suffix + '/' + layer + '.png';
        return { type: 'pano', image: key, k: [0, .2, .55, 1, 1.15][index] };
      });
      const id = 'p6_bg_' + suffix;
      G.D.bg[id] = { w: 480, h: 180, ground: 134, walk: [122, 146], layers, placeholder: false };
    }
  }

  function registerStoneFree() {
    const key = 'p6/stand/stone-free';
    G.D.img[key] = ROOT + 'characters/stands/stone-free.png';
    G.D.stands.stone_free = { cn: '石之自由', owner: 'jolyne', aura: '#6dbde0', ghost: '#a7e5f1',
      kind: 'humanoid', idle: { dx: -13, z: 5 }, summonSfx: 'stand_summon_star', fist: true };
    G.D.chars.stone_free = {
      name: '石之自由', image: key, cell: [48, 40], pivot: [19, 35], top: 34, bodyW: 7, kind: 'stand',
      animations: {
        idle: { row: 0, frames: 4, fps: 6, kind: 'loop' },
        punch: { row: 1, frames: 3, fps: 12, kind: 'oneshot' },
        punch2: { row: 2, frames: 3, fps: 12, kind: 'oneshot' },
        upper: { row: 3, frames: 3, fps: 12, kind: 'oneshot' },
        rush: { row: 4, frames: 2, fps: 16, kind: 'loop' },
        fin: { row: 3, frames: 3, fps: 12, kind: 'oneshot' },
        pose: { row: 0, frames: 4, fps: 3, kind: 'loop' },
      },
      aliases: { block: 'pose', special: 'upper', attack: 'punch', hurt: 'pose' },
    };
  }

  function bossMoveId(boss, index, move) {
    const id = 'P6_' + boss.id.replace(/[^a-z0-9]+/gi, '_').toUpperCase() + '_' + index + '_' + move.name.replace(/[^a-z0-9]+/gi, '_').toUpperCase();
    if (moveIds.has(move)) return moveIds.get(move);
    const warn = Math.max(.18, move.windup || .65);
    const range = scaled(move.range || 72);
    const base = {
      slot: 'enemy', body: 'attack', warn: { tier: warn > .8 ? 'W4' : warn > .55 ? 'W2' : 'W1', dur: warn },
      dur: warn + .42, active: [warn, warn + .08], depth: 12, dmg: move.damage || 8,
      push: 8, sfx: 'whoosh', sfxHit: 'punch', cd: move.cooldown || 1.4,
    };
    if (move.kind === 'rush') Object.assign(base, { melee: false, dash: { dist: range, time: .42, w: 8, line: true }, guard: 'pierce' });
    else if (['trap', 'ring', 'mine'].includes(move.kind)) {
      Object.assign(base, { melee: false, hazardAt: 0, hazard: (enemy, c) => ({ shape: 'ellipse', x: c.player.x,
        y: c.player.y, rx: Math.max(13, range * .55), ry: move.kind === 'ring' ? 18 : 10,
        warn: G.combat.warnDur(base, c), dur: .22, dmg: base.dmg, push: 8, tag: id }) });
    } else if (['aim', 'swarm'].includes(move.kind)) {
      Object.assign(base, { melee: false, fireAt: [warn], shot: { kind: 'bullet', n: move.kind === 'swarm' ? 3 : 1,
        spread: move.kind === 'swarm' ? 26 : 0, speed: move.kind === 'swarm' ? 120 : 170,
        dmg: base.dmg, range: Math.max(100, range * 3), colour: '#72bde0', hitR: [5, 6, 18], reflect: true } });
    } else if (move.kind === 'wave') {
      Object.assign(base, { melee: false, hazardAt: 0, hazard: (enemy, c) => ({ shape: 'rect',
        x0: c.player.x - range, x1: c.player.x + range, y0: c.player.y - 5, y1: c.player.y + 5,
        warn: G.combat.warnDur(base, c), dur: .18, dmg: base.dmg, push: 10, tag: id }) });
    } else if (move.kind === 'pull') Object.assign(base, { reach: [0, range], guard: 'none' });
    else Object.assign(base, { reach: [0, range], depth: 12 });
    G.MOVES[id] = base;
    moveIds.set(move, id);
    return id;
  }

  function listMoves(boss) {
    return [...(boss.moves || []), ...(boss.phases || []).flatMap(phase => phase.moves || [])];
  }

  function registerBoss(boss) {
    const actorId = 'p6_' + boss.id;
    const moves = listMoves(boss).map((move, index) => bossMoveId(boss, index, move));
    const phaseRows = (boss.phases || []).map(phase => ({
      at: phase.below, moves: phase.moves.map(move => bossMoveId(boss, boss.moves.length + phase.moves.indexOf(move), move)),
      name: phase.name,
    }));
    const kit = {
      hp: boss.hp, speed: 48, moves, phases: phaseRows,
      brain(enemy, dt, context) {
        if (!dt || !context?.player) return true;
        const player = context.player;
        enemy.facing = player.x >= enemy.x ? 1 : -1;
        const currentPhase = phaseRows.findIndex(phase => enemy.hp / enemy.maxHp <= phase.at);
        const phaseMoves = currentPhase < 0 ? moves.slice(0, boss.moves.length) : phaseRows[currentPhase].moves;
        enemy.moves = phaseMoves;
        G.AI.approach(enemy, player, 30, dt);
        enemy.cool = Math.max(0, (enemy.cool || 0) - dt);
        if (enemy.cool <= 0 && G.combat.tokens() < 2) {
          const id = G.AI.pickMove(enemy, context) || phaseMoves[enemy.patternI++ % phaseMoves.length];
          if (id) { G.AI.tele(enemy, id); enemy.cool = .7; }
        }
        return true;
      },
    };
    G.KITS[actorId] = kit;
    const name = enemyNames[boss.id] || boss.name;
    registerEnemy(boss.id, name);
    return { ...boss, actorId, name, kit, moves, phases: phaseRows };
  }

  function registerHeroes() {
    for (const [id, [name]] of Object.entries(fighters)) if (id !== 'narrator') registerBody(id, name);
    const rows = {
      jolyne: ['stone_free', '#68bba4'], ermes: ['kiss', '#91a560'], ff: ['ff-wetland', '#84ad75'],
      weather: ['weather-report', '#8aafca'], anasui: ['diver-down', '#a775a5'], jotaro: ['starplat', '#a585c4'],
      emporio: [null, '#b4a877'],
    };
    const base = G.starplatLegacy.SP_J1;
    for (const [id, [standId, accent]] of Object.entries(rows)) {
      const combo = ['J1', 'J2', 'J3'].map((slot, index) => {
        const moveId = 'P6_' + id.toUpperCase() + '_' + slot;
        const legacy = G.starplatLegacy['SP_' + slot];
        G.MOVES[moveId] = G.boxing.move({ ...legacy, from: 'body', body: 'attack', accent,
          word: index === 2 ? (id === 'jolyne' ? 'オラッ！' : null) : null,
          dmg: [10, 10, 18][index], push: index === 2 ? 18 : 3,
          reach: [4, index === 2 ? 46 : 42], launch: index === 2 ? { z: 8, t: .3 } : null,
        }, 'attack', true);
        return moveId;
      });
      const specialId = 'P6_' + id.toUpperCase() + '_SKILL';
      G.MOVES[specialId] = G.boxing.move({ ...G.starplatLegacy.SP_J2, from: 'body', body: 'skill',
        accent, dmg: 14, reach: [0, 60], dur: .52, active: [.18, .28], word: null }, 'skill', true);
      G.KITS[id] = {
        hp: id === 'jolyne' ? 110 : 100, speed: 64, standId,
        combo, technique: specialId, guard: { pose: 'block' }, dodge: {}, parry: {},
        rush: { tick: .08, dmg: 4, push: 0, reach: [0, 48], depth: 12, accent, hitSfx: 'punch', finisher: 'SP_FIN' },
        special: id === 'jolyne' ? { need: 100, title: '石之自由・欧拉！', pose: 'special', async run(player, C) {
          const boss = C.target(112);
          if (!boss) return;
          player.stand?.act('rush', { dx: 18, dur: .48, hold: true });
          await C.rush(.72, { dmg: 8, tick: .09, reach: [0, 64], depth: 12, accent: '#76cde4', word: 'オラオラオラ！', hitSfx: 'punch_heavy' });
          if (C.valid()) C.impact(['invert', 'blue'], .18);
        } } : id === 'jotaro' ? { need: 100, title: 'jotaro_ts', pose: 'cmd', run(player) {
          G.time.stop(player, { tint: 'blue', sfx: 'timestop_sp', dur: 2, burst: .4, resume: .36,
            prewarn: false, words: false, lines: { start: 'jotaro_ts', end: 'jotaro_resume' } });
        } } : undefined,
      };
    }
    // 尚未接入本体专属替身美术的队员不借用其他角色的替身贴图。
    G.KITS.jolyne.standId = 'stone_free';
    G.D.heroes.jolyne.stand = 'stone_free';
    registerStoneFree();
    G.NAMES ||= {};
    for (const [id, [name]] of Object.entries(fighters)) if (id !== 'narrator') G.NAMES[id] = name;
    if (base) G.MOVES.SP_FIN = { ...G.MOVES.SP_FIN, accent: '#76cde4' };
    const oldPrimary = G.P5?.primary;
    const oldTechnique = G.P5?.technique;
    if (G.P5) {
      G.P5.primary = (player, context) => window.JOJO_PART6?.active ? false : oldPrimary?.(player, context) || false;
      G.P5.technique = context => {
        if (!window.JOJO_PART6?.active || !context) return oldTechnique?.(context) || false;
        const player = context.player;
        const id = G.KITS[player.cid]?.technique;
        if (!id || player._p6SkillCd > context.t) return true;
        player._p6SkillCd = context.t + 2.5;
        G.combat.startMove(player, id);
        return true;
      };
    }
  }

  function registerStages() {
    registerBackgrounds();
    for (const chapter of source) {
      const suffix = String(chapter.id).padStart(2, '0');
      G.STAGES['p6_ch' + suffix] = G.p5Stage.base('p6_ch' + suffix, 'p6_bg_' + suffix, 480, {
        x0: 0, x1: 480, yMin: 122, yMax: 146, ground: 134, music: 'battle',
      });
    }
  }

  function sayScene(S, scene) {
    return (async () => {
      for (const line of scene?.lines || []) await S.say(line.actor, line.text);
    })();
  }

  function runChapter(chapter) {
    const encounters = [...(chapter.encounters || []), chapter.boss].map(data => ({
      data, battle: registerBoss(data),
    }));
    const key = 'p6_ch' + String(chapter.id).padStart(2, '0');
    G.STORY[key] = async S => {
      const roster = [...new Set([chapter.lead, ...(chapter.party || [])])].filter(id => fighters[id]);
      const lead = chapter.lead || roster[0] || 'jolyne';
      const stage = 'p6_ch' + String(chapter.id).padStart(2, '0');
      await S.chapterCard(key);
      S.party(roster, { leader: lead });
      await S.setStage(stage, { x: 140, y: 134, facing: 1, music: 'battle' });
      await sayScene(S, chapter.intro);
      await S.fight({
        id: 'p6_boss_' + String(chapter.id).padStart(2, '0'), lead, arena: [8, 474],
        allies: roster.filter(id => id !== lead), swap: roster.length > 1,
        losable: true, finish: 'ko', bench: 'stay', energy: { start: 36 },
        waves: encounters.map(({ data, battle }) => [{
          cid: battle.actorId, actor: battle.actorId, boss: true, hp: data.hp,
          x: scaled(data.x || 427), y: scaled(data.y || 268), kit: battle.kit,
          moves: battle.moves, phases: battle.phases, speed: battle.kit.speed,
        }]),
      });
      await sayScene(S, chapter.outro);
      await S.tbc();
    };
    return [key, '第' + chapter.id + '章　' + chapter.title, chapter.mechanic];
  }

  window.JOJO_PART6 = {
    active: false,
    names: source.map(chapter => runChapter(chapter)),
    chapters: source,
    activate() { this.active = true; },
  };
  registerStages();
  registerHeroes();
  G.D.packKeys.core = [...new Set([...(G.D.packKeys.core || []),
    ...Object.keys(G.D.img).filter(key => key.startsWith('p6/'))])];
})();
