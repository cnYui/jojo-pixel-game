// 第六部（石之海）1:1 共用引擎接入层：体型、替身图集、像素切入（Cut-in）、四段浮空多拳墙大招、VS 卡与训练场全部与第三、四、五部保持 1:1。
'use strict';
(() => {
  const G = window.G;
  const f = n => n / 60;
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
    westwood: '维瓦诺·威斯伍德', kenzo: '健藏', 'dg-yo-yo-ma': 'Yo-Yo Ma',
    'sports-maxx': 'Sports Maxx', 'ff-wetland': 'F·F', rikiel: '利奇艾尔',
    versus: '多纳泰罗·维斯', 'bohemian-shadow': '波西米亚狂想曲',
    'pucci-whitesnake': '普奇·白蛇', 'pucci-cmoon': '普奇·C-MOON',
    'pucci-heaven': '普奇·天堂制造', 'pucci-heaven-sea': '普奇·天堂制造',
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

  function registerPixelCutins() {
    const cutinBases = [
      'jolyne', 'ermes', 'ff', 'weather', 'anasui', 'jotaro', 'emporio', 'emporio-weather',
      'gwess', 'johngalli', 'mcqueen', 'miraschon', 'lang', 'westwood', 'kenzo',
      'dg-yo-yo-ma', 'sports-maxx', 'rikiel', 'versus', 'ungalo', 'green-baby',
      'miu-miu', 'pucci', 'pucci-cmoon', 'pucci-heaven-sea',
    ];
    G.D.pixelCutins ||= {};
    for (const base of cutinBases) {
      G.D.img['pixel-cutins/' + base] = ROOT + 'pixel-cutins/' + base + '.png';
      G.D.img['pixel-cutins/' + base + '@vs128'] = ROOT + 'pixel-cutins/' + base + '@vs128.png';
      G.D.pixelCutins[base] = base;
    }
    Object.assign(G.D.pixelCutins, {
      jolyne: 'jolyne', stone_free: 'jolyne',
      ermes: 'ermes', kiss: 'ermes',
      ff: 'ff', ff_stand: 'ff',
      weather: 'weather', weather_report: 'weather',
      anasui: 'anasui', diver_down: 'anasui',
      jotaro: 'jotaro', starplat: 'jotaro',
      emporio: 'emporio-weather',
      p6_gwess: 'gwess', p6_johngalli: 'johngalli', p6_mcqueen: 'mcqueen',
      p6_ff: 'ff', 'p6_ff-wetland': 'ff', p6_miraschon: 'miraschon',
      p6_lang: 'lang', p6_whitesnake: 'pucci', p6_westwood: 'westwood',
      p6_kenzo: 'kenzo', 'p6_dg-yo-yo-ma': 'dg-yo-yo-ma', 'p6_sports-maxx': 'sports-maxx',
      p6_rikiel: 'rikiel', p6_versus: 'versus', 'p6_bohemian-shadow': 'ungalo',
      'p6_green-baby': 'green-baby', 'p6_miu-miu': 'miu-miu',
      'p6_pucci-whitesnake': 'pucci', 'p6_pucci-cmoon': 'pucci-cmoon',
      'p6_pucci-heaven': 'pucci-heaven-sea', 'p6_pucci-heaven-sea': 'pucci-heaven-sea',
    });
  }

  function registerBody(id, name) {
    const image = ROOT + 'characters/party-motion/' + id + '.png';
    G.D.img['p6/body/' + id] = image;
    G.D.chars[id] = {
      name, image: 'p6/body/' + id, cell: [40, 32], pivot: [19, 29], top: 29, bodyW: 6,
      animations: bodyRows, aliases: {
        pose: 'idle', run: 'walk', cmd: 'attack', cmd2: 'attack', cmd_hold: 'attack',
        guard: 'idle', block: 'idle', special: 'skill', punch: 'attack', punch2: 'attack',
        punch_heavy: 'attack', upper: 'attack', rush: 'attack', shock: 'hurt', getup: 'hurt',
      },
      kind: 'char',
    };
    G.D.heroes[id] = Object.assign({}, G.D.heroes[id], {
      cid: id, cn: name, short: name, stand: null,
      burst: ['#0d3b56', '#186a8a', '#48b8d8'], panel: '#081824', accent: '#9be7f5', nameColor: '#58b8d8', blipHz: 480,
    });
    registerPortrait(id, id);
    G.NAMES[id] = name;
  }

  function enemyAtlas(id) {
    const requested = atlasAliases[id] || id;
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
      aliases: {
        cmd: 'attack', cmd2: 'attack', cmd_hold: 'attack', guard: 'idle', dodge: 'walk',
        run: 'walk', punch: 'attack', punch_heavy: 'attack', rush: 'attack', special: 'attack',
      },
      kind: 'char',
    };
    registerPortrait('p6_' + id, id);
    G.NAMES['p6_' + id] = name;
  }

  function registerPortrait(actorId, assetId) {
    const dialogue = 'p6/portrait/dialogue/' + actorId;
    const hud = 'p6/portrait/hud/' + actorId;
    const available = new Set([
      ...Object.keys(fighters), ...(enemyMotion.actors || []),
      ...Object.keys(enemyMotion.atlases || {}), ...Object.keys(enemyMotion.portraits || {}),
      'pucci', 'bohemian-shadow', 'green-baby',
    ]);
    const portraitId = ['pucci-whitesnake', 'pucci-cmoon', 'pucci-heaven', 'pucci-heaven-sea'].includes(assetId) ? 'pucci' : assetId;
    if (!available.has(portraitId)) return;
    const metadata = enemyMotion.portraits?.[portraitId];
    const hasDialogue = !!fighters[portraitId] || !!metadata?.dialogue || !['bohemian-shadow', 'green-baby'].includes(portraitId);
    const hasHud = !!fighters[portraitId] || !!metadata?.hud || enemyMotion.actors.includes(portraitId) || portraitId === 'pucci';
    if (hasDialogue) G.D.img[dialogue] = SOURCE_ROOT + 'portraits/dialogue/' + portraitId + '.png';
    if (hasHud) G.D.img[hud] = SOURCE_ROOT + 'portraits/hud/' + portraitId + '.png';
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

  function registerStands() {
    // 石之自由（12 行标准 G.Atlas + 第 11 行 5x4 独立拳头）
    const sfKey = 'p6/stand/stone-free';
    G.D.img[sfKey] = ROOT + 'characters/stands/stone-free.png';
    G.D.stands.stone_free = {
      cn: '石之自由', en: 'STONE FREE', owner: 'jolyne',
      aura: '#6dbde0', card: '#9be7f5', ghost: '#b8f2ff', impact: 'blue',
      kind: 'humanoid', idle: { dx: -8, z: 6 }, summonSfx: 'stand_summon_star', fist: true,
    };
    G.D.chars.stone_free = {
      name: '石之自由', image: sfKey, cell: [48, 40], pivot: [19, 35], top: 34, bodyW: 7, kind: 'stand',
      animations: {
        idle:       { row: 0,  frames: 4, fps: 6,  kind: 'loop' },
        box_jab:    { row: 1,  frames: 4, fps: 12, kind: 'oneshot' },
        box_cross:  { row: 2,  frames: 4, fps: 12, kind: 'oneshot' },
        box_upper:  { row: 3,  frames: 4, fps: 12, kind: 'oneshot' },
        box_rush:   { row: 4,  frames: 2, fps: 20, kind: 'loop' },
        box_finish: { row: 5,  frames: 4, fps: 12, kind: 'oneshot' },
        u_intro:    { row: 6,  frames: 3, fps: 8,  kind: 'oneshot' },
        u_dash:     { row: 7,  frames: 2, fps: 15, kind: 'oneshot' },
        u_rush:     { row: 8,  frames: 2, fps: 20, kind: 'loop' },
        u_fin:      { row: 9,  frames: 2, fps: 12, kind: 'oneshot' },
        thread:     { row: 10, frames: 8, fps: 18, kind: 'oneshot' },
        fist:       { row: 11, frames: 1, fps: 1,  kind: 'static' },
      },
      aliases: {
        punch: 'box_jab', punch2: 'box_cross', upper: 'box_upper', punch_heavy: 'box_upper',
        rush: 'box_rush', fin: 'box_finish', intro: 'u_intro', dash: 'u_dash',
        pose: 'idle', block: 'idle', guard: 'idle', hurt: 'idle', special: 'u_intro', attack: 'box_jab',
      },
    };
    G.NAMES.stone_free = '石之自由';

    // 其余主角替身（5 行标准 G.Atlas + 第 4 行 5x4 独立拳头）
    const partyStands = [
      ['kiss', 'kiss.png', '亲吻', 'KISS', 'ermes', '#f28cb8', '#ffd2e6', 'red'],
      ['ff_stand', 'ff-stand.png', '斗魂骇客', 'FOO FIGHTERS', 'ff', '#72d69c', '#c8f8dc', 'green'],
      ['weather_report', 'weather-report.png', '天气预报', 'WEATHER REPORT', 'weather', '#8ed6f6', '#dcf6ff', 'blue'],
      ['diver_down', 'diver-down.png', '怒海潜将', 'DIVER DOWN', 'anasui', '#d882d6', '#f6ccf8', 'purple'],
    ];
    for (const [sid, file, cn, en, owner, aura, ghost, impact] of partyStands) {
      const imgKey = 'p6/stand/' + sid;
      G.D.img[imgKey] = ROOT + 'characters/stands/' + file;
      G.D.stands[sid] = {
        cn, en, owner, aura, card: ghost, ghost, impact,
        kind: 'humanoid', idle: { dx: -8, z: 6 }, summonSfx: 'stand_summon_star', fist: true,
      };
      G.D.chars[sid] = {
        name: cn, image: imgKey, cell: [48, 40], pivot: [20, 35], top: 34, bodyW: 7, kind: 'stand',
        animations: {
          idle:  { row: 0, frames: 4, fps: 6,  kind: 'loop' },
          punch: { row: 1, frames: 3, fps: 12, kind: 'oneshot' },
          rush:  { row: 2, frames: 2, fps: 18, kind: 'loop' },
          pose:  { row: 3, frames: 2, fps: 6,  kind: 'loop' },
          fist:  { row: 4, frames: 1, fps: 1,  kind: 'static' },
        },
        aliases: {
          box_jab: 'punch', box_cross: 'punch', box_upper: 'punch', box_finish: 'punch', box_rush: 'rush',
          punch2: 'punch', upper: 'punch', punch_heavy: 'punch', fin: 'punch',
          u_intro: 'pose', intro: 'pose', u_dash: 'punch', dash: 'punch', u_rush: 'rush', u_fin: 'punch',
          block: 'pose', guard: 'pose', hurt: 'idle', special: 'pose', attack: 'punch',
        },
      };
      G.NAMES[sid] = cn;
    }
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

  // 1:1 复用第三部四段替身大招（切入 → 起势 0.5s → 前冲 8f → 浮空多拳连打墙 1.0s → 终结重拳 + 冲击波 + 反色顿帧震屏）
  function makeStandUltimate({ title, skillText, colours, fist, word, uFinMove, shockColor, impactColor, timeStop }) {
    return {
      need: 100, name: skillText, title, skillText, bg: 'radial', colours, pose: 'special',
      async run(p, C) {
        const t = C.target(180);
        C.aim(t);
        C.stand('u_intro', { dx: 8, hold: true, dur: .5, seq: [[0, f(8)], [1, f(20)], [2, 99]] });
        await C.wait(0.5);
        if (!C.valid()) return;
        if (timeStop) {
          // 白金之星保留前冲、连打和终结帧，命中在解冻后一起结算。
          G.time.stop(p, {
            tint: 'blue', sfx: 'timestop_sp', dur: 2, burst: .36, resume: .36,
            prewarn: false, words: false, lines: { start: 'jotaro_ts', end: 'jotaro_resume' },
          });
          await C.wait(.37);
          if (!C.valid()) return;
        }
        C.stand('u_dash', { dx: 14, hold: true, dur: f(8), seq: [[0, f(4)], [1, 99]] });
        if (t) await C.dash(t.x - p.facing * 30, t.y, f(8));
        else await C.wait(f(8));
        C.stand('u_rush', { dx: 16, jitter: 1 });
        await C.rush(1, {
          pose: 'u_rush', dmg: 15, tick: f(12), reach: [6, 56], depth: 12,
          word, wordEvery: f(14), fx: 'fists', fist,
          visual: { reach: 42, spread: 34, rate: 45, scale: 1.35, big: 0.3 },
        });
        C.stand('u_fin', { dx: 20, dur: .45, seq: [[0, f(26)], [1, 99]] });
        const queuedBefore = t ? (G.time.queue.get(t)?.length ?? 0) : 0;
        const hit = C.hitArea(C.front(0, 64, 14), uFinMove);
        const queuedHit = timeStop && t && (G.time.queue.get(t)?.length ?? 0) > queuedBefore;
        const victim = hit[0] || (queuedHit ? t : null);
        if (victim) {
          C.fx('shockwave', { x: victim.x, y: victim.y - 24, r_max: 64, dur: 0.4, colour: shockColor });
          C.impact(['invert', impactColor], f(2), f(12));
          C.stopAll(f(12) + 0.2);
          C.shake(6, f(30));
        }
        await C.wait(0.45);
      },
    };
  }

  function registerHeroes() {
    registerPixelCutins();
    registerStands();
    for (const [id, [name]] of Object.entries(fighters)) if (id !== 'narrator') registerBody(id, name);

    const heroSpecs = {
      jolyne:  { cn: '空条徐伦', standCN: '石之自由', standEN: 'STONE FREE',     standId: 'stone_free',     accent: '#78daf2', shock: '#b8f2ff', impact: 'blue',   word: 'ORA',  skillCN: '丝线束缚', ultJP: 'ストーン・フリー',     colours: ['#0d3b56', '#061d2c', '#1c7ca0'], hp: 130 },
      ermes:   { cn: '艾梅斯',   standCN: '亲吻',     standEN: 'KISS',           standId: 'kiss',           accent: '#f49ac0', shock: '#ffd2e6', impact: 'red',    word: 'ORA',  skillCN: '贴纸分裂', ultJP: 'キッス',               colours: ['#68183e', '#360a20', '#a82c68'], hp: 130 },
      ff:      { cn: 'F·F',      standCN: '斗魂骇客', standEN: 'FOO FIGHTERS',   standId: 'ff_stand',       accent: '#7ae0a4', shock: '#c8f8dc', impact: 'green',  word: 'ORA',  skillCN: '浮游弹幕', ultJP: 'フー・ファイターズ',   colours: ['#144e34', '#08281a', '#248658'], hp: 125 },
      weather: { cn: '天气预报', standCN: '天气预报', standEN: 'WEATHER REPORT', standId: 'weather_report', accent: '#9be4ff', shock: '#dcf6ff', impact: 'blue',   word: 'ORA',  skillCN: '暴风气压', ultJP: 'ウェザー・リポート',   colours: ['#164468', '#0a2236', '#2c7cb4'], hp: 130 },
      anasui:  { cn: '安娜苏',   standCN: '怒海潜将', standEN: 'DIVER DOWN',     standId: 'diver_down',     accent: '#e492e2', shock: '#f6ccf8', impact: 'purple', word: 'ORA',  skillCN: '潜行蓄击', ultJP: 'ダイバー・ダウン',     colours: ['#541a5e', '#2a0c32', '#8e329c'], hp: 130 },
      jotaro:  { cn: '空条承太郎', standCN: '白金之星', standEN: 'STAR PLATINUM', standId: 'starplat',       accent: '#c8a8ff', shock: '#d8c8ff', impact: 'purple', word: 'ORA',  skillCN: '流星指刺', ultJP: 'スタープラチナ',       colours: ['#5a2aa0', '#34146a', '#46208a'], hp: 135 },
      emporio: { cn: '安波里欧', standCN: '天气预报', standEN: 'WEATHER REPORT', standId: 'weather_report', accent: '#aeeeff', shock: '#e0faff', impact: 'blue',   word: 'ORA',  skillCN: '纯氧风暴', ultJP: 'ウェザー・リポート',   colours: ['#1a4e72', '#0c263a', '#328ac4'], hp: 115 },
    };

    G.P6_ROSTER = {};
    G.P6_STAND_EN = [];
    for (const [id, spec] of Object.entries(heroSpecs)) {
      G.D.heroes[id].stand = spec.standId;
      G.D.heroes[id].cn = spec.cn;
      G.NAMES[id] = spec.cn;
      G.P6_ROSTER[id] = [spec.cn, spec.standCN, spec.skillCN, spec.ultJP, spec.accent];
      G.P6_STAND_EN.push(spec.standEN);

      const standPoses = id === 'jolyne'
        ? ['box_jab', 'box_cross', 'box_upper', 'box_finish']
        : id === 'jotaro'
          ? ['punch', 'punch2', 'upper', 'fin']
          : ['punch', 'punch', 'punch', 'punch'];

      const combo = ['J1', 'J2', 'J3'].map((slot, index) => {
        const moveId = 'P6_' + id.toUpperCase() + '_' + slot;
        const legacy = G.starplatLegacy['SP_' + slot];
        G.MOVES[moveId] = Object.assign({}, legacy, {
          slot, body: 'attack', stand: standPoses[index],
          standDx: [14, 18, 24][index],
          accent: spec.accent,
          word: index === 2 ? spec.word + '!' : null,
          dmg: [10, 10, 18][index],
          push: index === 2 ? 22 : 6,
          reach: [6, [40, 42, 46][index]],
          launch: index === 2 ? { z: 10, t: f(24) } : null,
        });
        return moveId;
      });

      const finId = 'P6_' + id.toUpperCase() + '_FIN';
      G.MOVES[finId] = Object.assign({}, G.starplatLegacy.SP_FIN, {
        body: 'attack', stand: standPoses[3], standDx: 24,
        accent: spec.accent, word: spec.word + '!!',
      });

      const uFinId = 'P6_' + id.toUpperCase() + '_U_FIN';
      G.MOVES[uFinId] = Object.assign({}, G.starplatLegacy.SP_U_FIN, {
        body: 'skill', stand: id === 'jolyne' ? 'u_fin' : standPoses[3],
        accent: spec.accent, word: spec.word + '!!!',
      });

      const specialSkillId = 'P6_' + id.toUpperCase() + '_SKILL';
      G.MOVES[specialSkillId] = Object.assign({}, G.starplatLegacy.SP_J2, {
        body: 'skill',
        stand: id === 'jolyne' ? 'thread' : 'pose',
        standDx: 18,
        accent: spec.accent,
        dmg: 16,
        reach: [0, id === 'jolyne' || id === 'ff' ? 72 : 60],
        dur: .46,
        active: [.14, .26],
        sfxHit: 'punch_heavy',
        fxHit: 'heavy',
        word: null,
      });

      G.KITS[id] = {
        hp: spec.hp, speed: 66, standId: spec.standId,
        combo, technique: specialSkillId,
        guard: { pose: 'block' }, dodge: {}, parry: { effect: 'reflect' },
        rush: {
          tick: f(4), dmg: 4, push: 1, reach: [6, 52], depth: 10,
          loop: 'ora_loop', word: spec.word,
          fx: 'fists', fist: spec.standId, accent: spec.accent,
          hitSfx: 'punch', finisher: finId, pose: id === 'jolyne' ? 'box_rush' : 'rush',
        },
        special: makeStandUltimate({
          title: id, skillText: spec.ultJP, colours: spec.colours,
          fist: spec.standId, word: spec.word, uFinMove: uFinId,
          shockColor: spec.shock, impactColor: spec.impact, timeStop: id === 'jotaro',
        }),
      };
    }

    const oldPrimary = G.P5?.primary;
    const oldTechnique = G.P5?.technique;
    if (G.P5) {
      G.P5.primary = (player, context) => window.JOJO_PART6?.active ? false : oldPrimary?.(player, context) || false;
      G.P5.technique = context => {
        if (!window.JOJO_PART6?.active || !context) return oldTechnique?.(context) || false;
        const player = context.player;
        const id = G.KITS[player.cid]?.technique;
        if (!id || player._p6SkillCd > context.t) return true;
        player._p6SkillCd = context.t + 1.8;
        G.combat.startMove(player, id);
        return true;
      };
      installP6Training();
    }
  }

  function installP6Training() {
    const P = G.P5;
    const oldSelect = P.selectPractice, oldPlay = P.playPractice, oldHUD = P.practiceHUD;
    const dark = '#0b1822', muted = '#9cc0cf', paper = '#eefcff';
    const txt = (g, s, x, y, color = paper, big = false) => (big ? G.f16 : G.f12).draw(g, String(s), x, y, color);
    const rect = (g, x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
    const print = (g, s, x, y, color, size = 10) => {
      g.fillStyle = color; g.font = 'bold ' + size + 'px Consolas, monospace'; g.textBaseline = 'top'; g.fillText(s, x, y);
    };
    const tile = i => ({ x: 18 + (i % 4) * 153, y: 54 + Math.floor(i / 4) * 122, w: 145, h: 114 });

    P.selectPractice = initial => {
      if (!window.JOJO_PART6?.active) return oldSelect(initial);
      const ids = Object.keys(G.P6_ROSTER);
      let cursor = Math.max(0, initial ?? 0);
      G.audio.music('title', { fade: .35 });
      G.setScene({
        name: 'practice-select',
        enter() { document.body.classList.add('p5-selection'); },
        leave() { document.body.classList.remove('p5-selection'); },
        update() {
          const I = G.input;
          if (I.hit('pause')) { G.goTitle(); return; }
          const d = I.hit('right') ? 1 : I.hit('left') ? -1 : I.hit('down') || I.hit('up') ? 4 : 0;
          if (d) { cursor = (cursor + d + ids.length) % ids.length; G.audio.sfx('blip', { vol: .3 }); }
          if (I.tap) {
            const { x, y } = I.tap;
            if (x > 549 && y < 42) { G.goTitle(); return; }
            for (let i = 0; i < ids.length; i++) {
              const b = tile(i);
              if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) { G.startPractice(ids[i]); return; }
            }
          } else if (I.okHit()) G.startPractice(ids[cursor]);
        },
        drawUI(g) {
          rect(g, 0, 0, 640, 360, dark);
          print(g, 'GREEN DOLPHIN STREET PRISON', 19, 10, '#62c4dc', 10);
          txt(g, '替身训练场', 18, 24, paper, true); txt(g, '返回标题', 558, 18, muted);
          ids.forEach((id, i) => {
            const [hero, stand, , , accent] = G.P6_ROSTER[id], b = tile(i), on = cursor === i;
            rect(g, b.x, b.y, b.w, b.h, on ? accent : '#2b4a5a');
            rect(g, b.x + 1, b.y + 1, b.w - 2, b.h - 2, on ? '#142c3a' : '#0e202c');
            if (on) rect(g, b.x + 1, b.y + 1, 4, b.h - 2, accent);
            print(g, G.P6_STAND_EN[i], b.x + 10, b.y + 8, accent, 10);
            const stAt = G.atlas(G.KITS[id].standId), hAt = G.atlas(id);
            if (stAt?.ready()) stAt.draw(g, 'idle', 0, b.x + 82, b.y + 78, { scale: 1.35 });
            if (hAt?.ready()) hAt.draw(g, 'idle', hAt.frameAt('idle', G.clk.ui), b.x + 54, b.y + 79, { scale: 1.35 });
            rect(g, b.x + 6, b.y + 82, b.w - 12, 1, '#2b4a5a');
            txt(g, hero, b.x + 10, b.y + 83, paper, true);
            txt(g, stand, b.x + 10, b.y + 99, muted);
          });
          const data = G.P6_ROSTER[ids[cursor]];
          rect(g, 18, 304, 604, 1, '#36687e');
          txt(g, 'I  ' + data[2] + '     U  ' + data[3], 19, 317, data[4], true);
          txt(g, '方向键选人   Enter 确认   Esc 返回', 19, 342, muted);
        },
      });
    };

    P.playPractice = async id => {
      if (!window.JOJO_PART6?.active) return oldPlay(id);
      const run = G.runId, kit = G.KITS[id], S = G.S, ids = Object.keys(G.P6_ROSTER);
      S.party([id], { leader: id });
      const stage = G.p5Stage.base('p6_practice', 'p6_bg_01', 320, {
        x0: 0, x1: 320, yMin: 122, yMax: 146, ground: 134, music: 'battle',
      });
      await S.setStage(stage, { x: 124, y: 134, fade: false, music: 'battle' });
      if (run !== G.runId) return;
      S.player.setStand(kit.standId); S.player.visible = true; G.fadeA = 0;
      await S.fight({
        id: 'p6_training_' + id, practice: id, p5Boss: true, arena: [12, 308],
        lead: id, playerMinHp: 1, energy: { start: 100 }, losable: false,
        waves: [[{
          id: 'practice_gwess', cid: 'p6_gwess', name: '奎丝', boss: true, hp: 450, minHp: 1, armor: true, x: 178, y: 134,
          kit: {
            hp: 450, speed: 28, moves: [],
            brain(e, dt, c) {
              const p = c.player; e.facing = p.x < e.x ? -1 : 1;
              if (c.data.moving && !e.rootT && !e.stunT) {
                G.combat.walkTo(e, p.x - e.facing * 26, p.y, dt, 26);
              }
              return true;
            },
          },
        }]],
        onWave(_s, _w, _actors, _attempt, c) {
          Object.assign(c.data, { hits: 0, damage: 0, moving: false });
          c.boss.hp = c.boss.maxHp; c.player.hp = c.player.maxHp;
          c.player.x = 132; c.player.y = 134; c.player.facing = 1;
          c.boss.x = 174; c.boss.y = 134; c.boss.facing = -1;
          c.on('hit', ({ att, t, dmg }) => { if (att === c.player && t === c.boss) { c.data.hits++; c.data.damage += dmg || 0; } });
        },
        tick(c) {
          const I = G.input, tap = I.tap;
          if (I.hit('practiceReset') || (tap && tap.y < 36 && tap.x > 535)) { Promise.resolve().then(() => G.startPractice(id)); return; }
          if (I.hit('practiceTarget') || (tap && tap.y < 36 && tap.x > 424 && tap.x <= 535)) { c.data.moving = !c.data.moving; }
          if (I.hit('swap') || (tap && tap.y < 36 && tap.x >= 365 && tap.x <= 424)) { Promise.resolve().then(() => G.openPractice(ids.indexOf(id))); return; }
          c.player.energy = 100; c.player.hp = Math.max(1, c.player.hp);
          if (c.boss.hp <= 1 && !c.data.refill) c.data.refill = c.t + 1;
          if (c.data.refill && c.t >= c.data.refill) { c.boss.hp = c.boss.maxHp; c.data.refill = 0; }
          if (c.player.stand?.mode === 'hidden') c.player.stand?.summon({ instant: true, sfx: false });
        },
      });
    };

    P.practiceHUD = (g, c) => {
      if (!window.JOJO_PART6?.active) return oldHUD(g, c);
      const ids = Object.keys(G.P6_ROSTER), id = c.spec.practice;
      const [name, stand, skill, ult, color] = G.P6_ROSTER[id], e = c.boss;
      rect(g, 0, 0, 640, 38, dark); rect(g, 0, 37, 640, 1, color); rect(g, 14, 8, 3, 22, color);
      txt(g, name, 22, 5, paper, true); txt(g, stand, 22, 23, color);
      print(g, G.P6_STAND_EN[ids.indexOf(id)], 164, 9, color, 12); txt(g, '绿海豚街监狱 · 训练场', 164, 23, muted);
      txt(g, 'Q 换人', 372, 13, muted); txt(g, c.data.moving ? 'T 对练中' : 'T 固定靶', 439, 13, muted); txt(g, 'R 复位', 559, 13, muted);
      rect(g, 0, 321, 640, 39, dark); rect(g, 0, 321, 640, 1, color);
      txt(g, 'J 普攻   I ' + skill + '   U ' + ult, 15, 328, paper);
      txt(g, '方向键移动   K 闪避   L 格挡', 15, 345, color);
      G.hud.drawLeader(g, c.player, 34);
      if (e) {
        G.hud.drawBoss(g, e, 34);
        txt(g, '命中 ' + c.data.hits + '   伤害 ' + Math.round(c.data.damage), 443, 345, color);
      }
    };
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
    const mainBoss = encounters[encounters.length - 1].battle;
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
        id: 'p6_boss_' + String(chapter.id).padStart(2, '0'), lead, arena: [12, 468],
        vsPortrait: mainBoss.actorId, p5Boss: true, p5MaxHp: mainBoss.hp,
        allies: roster.filter(id => id !== lead), swap: roster.length > 1,
        losable: true, finish: 'ko', bench: 'stay', energy: { start: 36 },
        waves: encounters.map(({ data, battle }) => [{
          cid: battle.actorId, actor: battle.actorId, name: battle.name, boss: true, hp: data.hp,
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
  G.D.packKeys.core = [...new Set([
    ...(G.D.packKeys.core || []),
    ...Object.keys(G.D.img).filter(key => key.startsWith('p6/')),
  ])];
})();
