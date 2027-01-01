// 第六部（石之海）1:1 共用引擎接入层：80×64 高清人物（零前倾步态）、80×70 骨骼替身、前三部同款欧拉大招、Boss替身与双形态安波里欧。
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
  for (const [k, music] of Object.entries(G.D.audio?.music || {})) {
    if (k !== 'title_song' && music.file && !/^(?:[a-z]+:|\/)/i.test(music.file)) music.file = SHARED_ROOT + music.file;
  }
  // 第六部首页及训练选人默认播放徐伦官方处刑曲；小红书容器禁用 Blob 流式，由构建阶段注入静态 WebAudio 循环 title_song。
  if (G.D.audio?.music && !window.XHS_VARIANT) {
    G.D.audio.music.title = {
      file: 'data/music/title_p6.js',
      stream: true,
      loop: true,
    };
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
    versus: '多纳泰罗·维斯', 'bohemian-shadow': '翁加洛',
    'pucci-whitesnake': '普奇·白蛇', 'pucci-cmoon': '普奇·C-MOON',
    'pucci-heaven': '普奇·天堂制造', 'pucci-heaven-sea': '普奇·天堂制造',
    'green-baby': '绿色婴儿', 'miu-miu': '缪缪',
  };
  const scaled = value => Math.max(1, Math.round(value / 2));

  // 80×64 人物与 80×70 替身清晰缩放：世界里对齐三/五部 29px/33px，选人界面的 scale=1.35 直接采样原图保持锐利。
  const BODY_RATIO = 29 / 53;
  const STAND_RATIO = 33 / 49;
  const p6Ratios = new Map();
  if (G.Atlas && !G.Atlas.prototype._p6ScaleHooked) {
    const origDraw = G.Atlas.prototype.draw;
    const origPix = G.Atlas.prototype.pix;
    const pixCache = G.px.lru(256);
    G.Atlas.prototype.draw = function (g, logical, frame, x, y, options) {
      const r = p6Ratios.get(this.id);
      if (!r) return origDraw.call(this, g, logical, frame, x, y, options);
      const o = options || {};
      const scale = (o.scale == null ? 1 : o.scale) * r;
      const aura = o.aura ? { ...o.aura, grow: Math.max(1, Math.round((o.aura.grow ?? 1) / r)) } : o.aura;
      return origDraw.call(this, g, logical, frame, x, y, { ...o, scale, aura });
    };
    G.Atlas.prototype.pix = function (logical, frame, flip) {
      const resolvedName = this.resolve?.(logical)?.name ?? logical;
      // 第六部替身 9×7 拳头统一按 0.56 倍缩至与前三部白金之星一致的 5×4 像素尺寸，避免欧拉拳墙过大。
      const r = resolvedName === 'fist' ? 0.56 : p6Ratios.get(this.id);
      const raw = origPix.call(this, logical, frame, flip);
      if (!r || !raw) return raw;
      const cacheKey = `${this.id}|${resolvedName}|${frame == null ? '' : frame}|${!!flip}|${r}`;
      const hit = pixCache.get(cacheKey);
      if (hit) return hit;
      return pixCache.set(cacheKey, G.px.scaleCell(raw, r, { centered: true }));
    };
    G.Atlas.prototype._p6ScaleHooked = true;
  }

  const bodyRows = {
    idle:   { row: 0, frames: 4, fps: 5,  kind: 'loop' },
    walk:   { row: 1, frames: 8, fps: 14, kind: 'loop' },
    dodge:  { row: 2, frames: 6, fps: 15, kind: 'oneshot' },
    attack: { row: 3, frames: 8, fps: 16, kind: 'oneshot' },
    skill:  { row: 4, frames: 8, fps: 16, kind: 'oneshot' },
    hurt:   { row: 5, frames: 3, fps: 16, kind: 'oneshot' },
    down:   { row: 6, frames: 3, fps: 11, kind: 'oneshot' },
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
      weather: 'weather', weather_report: 'weather', heavy_weather: 'weather',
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
      name, image: 'p6/body/' + id, cell: [80, 64], pivot: [38, 59], top: id === 'emporio' ? 24 : 29, bodyW: 7,
      animations: bodyRows,
      aliases: {
        pose: 'idle', run: 'walk', cmd: 'attack', cmd2: 'attack', cmd_hold: 'attack',
        guard: 'idle', block: 'idle', special: 'skill', punch: 'attack', punch2: 'attack',
        punch_heavy: 'attack', upper: 'attack', rush: 'attack', shock: 'hurt', getup: 'hurt',
      },
      kind: 'char',
    };
    p6Ratios.set(id, BODY_RATIO);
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
    const actorId = 'p6_' + id;
    G.D.img[key] = image;
    G.D.chars[actorId] = {
      name, image: key, cell: [80, 64], pivot: [38, 59], top: id === 'green-baby' ? 19 : 28, bodyW: 7,
      animations: {
        idle:   { row: 0, frames: 3, fps: 4,  kind: 'loop' },
        walk:   { row: 1, frames: 4, fps: 10, kind: 'loop' },
        windup: { row: 2, frames: 3, fps: 8,  kind: 'loop' },
        attack: { row: 3, frames: 3, fps: 12, kind: 'oneshot' },
        hurt:   { row: 4, frames: 3, fps: 12, kind: 'oneshot' },
        down:   { row: 4, frames: 3, fps: 8,  kind: 'oneshot' },
      },
      aliases: {
        cmd: 'attack', cmd2: 'attack', cmd_hold: 'attack', guard: 'idle', dodge: 'walk',
        run: 'walk', punch: 'attack', punch_heavy: 'attack', rush: 'attack', special: 'attack',
      },
      kind: 'char',
    };
    p6Ratios.set(actorId, BODY_RATIO);
    registerPortrait(actorId, id);
    G.NAMES[actorId] = name;
  }

  function registerPortrait(actorId, assetId) {
    const dialogue = 'p6/portrait/dialogue/' + actorId;
    const hud = 'p6/portrait/hud/' + actorId;
    const available = new Set([
      ...Object.keys(fighters), ...(enemyMotion.actors || []),
      ...Object.keys(enemyMotion.atlases || {}), ...Object.keys(enemyMotion.portraits || {}),
      'pucci', 'bohemian-shadow', 'green-baby', 'ff-wetland', 'whitesnake',
    ]);
    const portraitId = ['pucci-whitesnake', 'pucci-cmoon', 'pucci-heaven', 'pucci-heaven-sea'].includes(assetId) ? 'pucci' : assetId;
    if (!available.has(portraitId)) return;
    G.D.img[dialogue] = SOURCE_ROOT + 'portraits/dialogue/' + portraitId + '.png';
    G.D.img[hud] = SOURCE_ROOT + 'portraits/hud/' + portraitId + '.png';
    const meta = G.D.chars[actorId];
    if (meta) meta.heads = { normal: [dialogue, dialogue] };
    (G.D.hudFaces ||= {})[actorId] = { front: true, image: hud };
  }

  function registerBackgrounds() {
    // 全景图与角色共用 480×180 世界坐标，镜头卷动时地面和落点不会错位。
    for (const suffix of [...source.map(ch => String(ch.id).padStart(2, '0')), '15b']) {
      const key = 'p6/background/' + suffix;
      G.D.img[key] = 'assets/p6/stages/ch' + suffix + '.png';
      G.D.bg['p6_bg_' + suffix] = {
        w: 480, h: 180, ground: 134, walk: [122, 146],
        layers: [{ type: 'pano', image: key, k: 1 }], placeholder: false,
      };
    }
  }

  function registerStands() {
    // 8 个 80×70 人形/半人马替身：完整 13+ 行骨骼拳击 + 对齐前三部 frameColumns 大招动作 + 9×7 独立拳头
    const standSpecs = [
      { sid: 'stone_free',     file: 'stone-free.png',     cn: '石之自由', en: 'STONE FREE',     owner: 'jolyne',              aura: '#6dbde0', ghost: '#b8f2ff', impact: 'blue',   pivot: [32, 62], threadRow: 13, fistRow: 14 },
      { sid: 'kiss',           file: 'kiss.png',           cn: '亲吻',     en: 'KISS',           owner: 'ermes',               aura: '#f28cb8', ghost: '#ffd2e6', impact: 'red',    pivot: [32, 62], fistRow: 13 },
      { sid: 'ff_stand',       file: 'ff-stand.png',       cn: '斗魂骇客', en: 'FOO FIGHTERS',   owner: 'ff',                  aura: '#62c8d8', ghost: '#bceef6', impact: 'blue',   pivot: [32, 62], fistRow: 13 },
      { sid: 'weather_report', file: 'weather-report.png', cn: '天气预报', en: 'WEATHER REPORT', owner: 'weather',             aura: '#8ed6f6', ghost: '#dcf6ff', impact: 'blue',   pivot: [32, 62], fistRow: 13 },
      { sid: 'diver_down',     file: 'diver-down.png',     cn: '怒海潜将', en: 'DIVER DOWN',     owner: 'anasui',              aura: '#d882d6', ghost: '#f6ccf8', impact: 'purple', pivot: [32, 62], fistRow: 13 },
      { sid: 'whitesnake',     file: 'whitesnake.png',     cn: '白蛇',     en: 'WHITESNAKE',     owner: 'p6_pucci-whitesnake', aura: '#b8a8d8', ghost: '#e4dcff', impact: 'purple', pivot: [32, 62], fistRow: 13 },
      { sid: 'cmoon',          file: 'cmoon.png',          cn: 'C-MOON',   en: 'C-MOON',         owner: 'p6_pucci-cmoon',      aura: '#78c870', ghost: '#ccf2c4', impact: 'green',  pivot: [32, 62], fistRow: 13 },
      { sid: 'made_in_heaven', file: 'made-in-heaven.png', cn: '天堂制造', en: 'MADE IN HEAVEN', owner: 'p6_pucci-heaven',     aura: '#f0d488', ghost: '#fff6d6', impact: 'gold',   pivot: [36, 62], fistRow: 13 },
    ];
    for (const s of standSpecs) {
      const imgKey = 'p6/stand/' + s.sid;
      G.D.img[imgKey] = ROOT + 'characters/stands/' + s.file;
      G.D.stands[s.sid] = {
        cn: s.cn, en: s.en, owner: s.owner, aura: s.aura, card: s.ghost, ghost: s.ghost, impact: s.impact,
        kind: 'humanoid', idle: { dx: -8, z: 6 }, summonSfx: 'stand_summon_star', fist: true,
      };
      const anims = {
        idle:          { row: 0,  frames: 4, fps: 6,  kind: 'loop' },
        punch:         { row: 1,  frames: 3, fps: 12, kind: 'oneshot' },
        rush:          { row: 2,  frames: 2, fps: 16, kind: 'loop' },
        pose:          { row: 3,  frames: 2, fps: 4,  kind: 'loop' },
        block:         { row: 4,  frames: 1, fps: 1,  kind: 'static' },
        hurt:          { row: 5,  frames: 1, fps: 1,  kind: 'static' },
        box_jab:       { row: 6,  frames: 4, fps: 12, kind: 'oneshot' },
        box_cross:     { row: 7,  frames: 4, fps: 12, kind: 'oneshot' },
        box_upper:     { row: 8,  frames: 4, fps: 12, kind: 'oneshot' },
        box_finish:    { row: 9,  frames: 4, fps: 12, kind: 'oneshot' },
        box_rush:      { row: 10, frames: 6, fps: 24, kind: 'loop' },
        intro:         { row: 11, frames: 3, fps: 8,  kind: 'oneshot' },
        dash:          { row: 12, frames: 2, fps: 15, kind: 'loop' },
        u_punch_intro: { row: 11, frames: 3, fps: 8,  kind: 'oneshot' },
        u_punch_dash:  { row: 12, frames: 2, fps: 15, kind: 'loop' },
        u_punch_rush:  { row: 10, frames: 4, fps: 24, kind: 'loop', frameColumns: [1, 2, 4, 5] },
        u_punch_fin:   { row: 9,  frames: 3, fps: 12, kind: 'oneshot' },
        fist:          { row: s.fistRow, frames: 1, fps: 1, kind: 'static' },
      };
      if (s.threadRow != null) anims.thread = { row: s.threadRow, frames: 8, fps: 18, kind: 'oneshot' };
      G.D.chars[s.sid] = {
        name: s.cn, image: imgKey, cell: [80, 70], pivot: s.pivot, top: 33, bodyW: 7, kind: 'stand',
        animations: anims,
        aliases: {
          punch2: 'box_cross', upper: 'box_upper', punch_heavy: 'box_upper', fin: 'box_finish',
          guard: 'block', special: 'intro', attack: 'box_jab',
        },
      };
      p6Ratios.set(s.sid, STAND_RATIO);
      G.NAMES[s.sid] = s.cn;
    }
  }

  function registerBoss(boss) {
    const actorId = 'p6_' + boss.id;
    const kit = G.P6Combat.bossKit(boss);
    G.KITS[actorId] = kit;
    const name = enemyNames[boss.id] || boss.name;
    registerEnemy(boss.id, name);
    return { ...boss, actorId, name, kit, moves: kit.moves, phases: kit.phases };
  }

  // 直接复用第三/四/五部大招时序：承太郎带 2 秒时停（与三部同一节拍）；狂风暴雨解放态触发全场景 3 秒蜗牛异化；其余主角维持欧拉拳击必杀。
  function makeHeroUltimate({ id, skillText, colours, fist, word, uFinMove, shockColor, impactColor, timeStop }) {
    return {
      need: 100, name: skillText, title: id, skillText, bg: 'radial', colours, pose: 'cmd',
      async run(p, C) {
        if (id === 'heavy_weather' || (id === 'weather' && G.world?.fight?.spec?.heavyWeather)) {
          return G.P6Combat.runHeavyWeatherUltimate(p, C, { colours, shockColor });
        }
        if (timeStop) {
          const t = C.target(180);
          C.aim(t);
          C.stand('intro', { dx: 8, hold: true, seq: [[0, f(8)], [1, f(20)], [2, 99]] });
          const done = G.time.stop(p, {
            tint: 'blue', sfx: 'timestop_sp', dur: 2, burst: .36, resume: .36,
            prewarn: false, words: false, lines: { start: 'jotaro_ts', end: 'jotaro_resume' },
          });
          // 触发纯时间暂停后立刻交还操作权，让玩家在时停中自由移动普攻，结束后统一结算累积伤害。
          if (C && C.releaseCine) C.releaseCine();
          else {
            const w = G.world;
            if (w && w.cine && w.cine.by === 'special-run') w.cine = null;
          }
          if (p.state === 'special') { p.state = 'idle'; p.hold = false; if (p.play) p.play('idle'); }
          await done;
          return;
        }
        return G.runPunchUltimate(C, {
          intro: 'u_punch_intro', dash: 'u_punch_dash', rush: 'u_punch_rush', fin: 'u_punch_fin',
          fist: p.standId === 'weather_report' ? 'weather_report' : fist,
          word, hitMove: uFinMove, colour: shockColor, impact: impactColor,
        });
      },
    };
  }

  function registerHeroes() {
    registerPixelCutins();
    registerStands();
    for (const [id, [name]] of Object.entries(fighters)) if (id !== 'narrator') registerBody(id, name);

    const heroSpecs = {
      jolyne:        { cn: '空条徐伦',          standCN: '石之自由', standEN: 'STONE FREE',     standId: 'stone_free',     accent: '#78daf2', shock: '#b8f2ff', impact: 'blue',   word: 'ORA', skillCN: '丝线束缚', ultJP: 'ストーン・フリー',     colours: ['#0d3b56', '#061d2c', '#1c7ca0'], hp: 130, speed: 66, dmg: [10, 10, 18] },
      ermes:         { cn: '艾梅斯',            standCN: '亲吻',     standEN: 'KISS',           standId: 'kiss',           accent: '#f49ac0', shock: '#ffd2e6', impact: 'red',    word: 'ORA', skillCN: '贴纸分裂', ultJP: 'キッス',               colours: ['#68183e', '#360a20', '#a82c68'], hp: 130, speed: 64, dmg: [11, 11, 20] },
      ff:            { cn: 'F·F',               standCN: '斗魂骇客', standEN: 'FOO FIGHTERS',   standId: 'ff_stand',       accent: '#74d6e4', shock: '#c4f4fa', impact: 'blue',   word: 'ORA', skillCN: '浮游弹幕', ultJP: 'フー・ファイターズ',   colours: ['#144e5c', '#08262e', '#24869c'], hp: 125, speed: 68, dmg: [8, 8, 14] },
      weather:       { cn: '天气预报',          standCN: '天气预报', standEN: 'WEATHER REPORT', standId: 'weather_report', accent: '#9be4ff', shock: '#dcf6ff', impact: 'blue',   word: 'ORA', skillCN: '随机天气', ultJP: 'ウェザー・リポート',   colours: ['#164468', '#0a2236', '#2c7cb4'], hp: 130, speed: 62, dmg: [9, 9, 17] },
      anasui:        { cn: '安娜苏',            standCN: '怒海潜将', standEN: 'DIVER DOWN',     standId: 'diver_down',     accent: '#e492e2', shock: '#f6ccf8', impact: 'purple', word: 'ORA', skillCN: '潜地突袭', ultJP: 'ダイバー・ダウン',     colours: ['#541a5e', '#2a0c32', '#8e329c'], hp: 130, speed: 70, dmg: [9, 9, 18] },
      jotaro:        { cn: '空条承太郎',        standCN: '白金之星', standEN: 'STAR PLATINUM',  standId: 'starplat',       accent: '#c8a8ff', shock: '#d8c8ff', impact: 'purple', word: 'ORA', skillCN: '流星指刺', ultJP: 'ザ・ワールド',         colours: ['#1e3f8a', '#0a1a3c', '#3a6ac8'], hp: 135, speed: 64, dmg: [10, 10, 18] },
      heavy_weather: { cn: '天气预报·狂风暴雨', standCN: '狂风暴雨', standEN: 'HEAVY WEATHER',  standId: 'weather_report', accent: '#ffe478', shock: '#fff4b8', impact: 'blue',   word: 'ORA', skillCN: '随机天气', ultJP: 'ヘビー・ウェザー',     colours: ['#2c1658', '#140a2c', '#7440b8'], hp: 130, speed: 62, dmg: [9, 9, 17], bodyId: 'weather' },
      emporio:       { cn: '安波里欧',          standCN: '天气预报', standEN: 'WEATHER REPORT', standId: 'weather_report', accent: '#aeeeff', shock: '#e0faff', impact: 'blue',   word: 'ORA', skillCN: '纯氧风暴', ultJP: 'ウェザー・リポート',   colours: ['#1a4e72', '#0c263a', '#328ac4'], hp: 115, speed: 64, dmg: [9, 9, 17] },
    };

    G.P6_ROSTER = {};
    G.P6_STAND_EN = [];
    for (const [id, spec] of Object.entries(heroSpecs)) {
      if (spec.bodyId && G.D.chars[spec.bodyId]) {
        G.D.chars[id] = Object.assign({}, G.D.chars[spec.bodyId], { name: spec.cn });
        p6Ratios.set(id, BODY_RATIO);
        G.D.heroes[id] = Object.assign({}, G.D.heroes[spec.bodyId], { cid: id, cn: spec.cn, short: spec.cn, accent: spec.accent });
        registerPortrait(id, spec.bodyId);
      }
      G.D.heroes[id].stand = spec.standId;
      G.D.heroes[id].cn = spec.cn;
      G.NAMES[id] = spec.cn;
      G.P6_ROSTER[id] = [spec.cn, spec.standCN, spec.skillCN, spec.ultJP, spec.accent];
      G.P6_STAND_EN.push(spec.standEN);

      const humanoidP6 = ['jolyne', 'ermes', 'ff', 'weather', 'heavy_weather', 'anasui', 'emporio'].includes(id);
      const standPoses = humanoidP6
        ? ['box_jab', 'box_cross', 'box_upper', 'box_finish']
        : ['punch', 'punch2', 'upper', 'fin'];

      const combo = ['J1', 'J2', 'J3'].map((slot, index) => {
        const moveId = 'P6_' + id.toUpperCase() + '_' + slot;
        const legacy = G.starplatLegacy['SP_' + slot];
        G.MOVES[moveId] = Object.assign({}, legacy, {
          slot, body: 'attack', stand: standPoses[index],
          standDx: [14, 18, 24][index],
          accent: spec.accent,
          word: index === 2 ? spec.word + '!' : null,
          dmg: spec.dmg[index],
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
        body: 'skill', stand: humanoidP6 ? 'u_punch_fin' : standPoses[3],
        accent: spec.accent, word: spec.word + '!!!',
      });

      const specialSkillId = 'P6_' + id.toUpperCase() + '_SKILL';
      G.MOVES[specialSkillId] = G.P6Combat.techniqueMove(id, spec.accent);

      G.KITS[id] = {
        hp: spec.hp, speed: spec.speed || 66, standId: spec.standId,
        combo, technique: specialSkillId,
        onHitBy(a, att, m) {
          if (m.standFx === 'pull' && a.mem.mobius > G.world.fight.t) return 'evade';
        },
        guard: { pose: 'block' }, dodge: {}, parry: { effect: 'reflect' },
        rush: {
          tick: f(4), dmg: 4, push: 1, reach: [6, 52], depth: 10,
          loop: 'ora_loop', word: spec.word,
          fx: 'fists',
          fist: spec.standId,
          accent: spec.accent,
          hitSfx: 'punch', finisher: finId,
          pose: humanoidP6 ? 'box_rush' : 'rush',
        },
        special: makeHeroUltimate({
          id, skillText: spec.ultJP, colours: spec.colours,
          fist: spec.standId, word: spec.word, uFinMove: uFinId,
          shockColor: spec.shock, impactColor: spec.impact, timeStop: id === 'jotaro',
        }),
      };
    }

    installP6Training();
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

    const hwUnlocked = () => !!(G.store?.get?.('p6-heavy-weather', false) || G.progress?.clear || (G.progress?.max >= 13));
    const rosterKeys = Object.keys(G.P6_ROSTER);
    const trainingIds = () => rosterKeys.filter(id => id !== 'emporio');

    P.selectPractice = initial => {
      if (!window.JOJO_PART6?.active) return oldSelect(initial);
      const ids = trainingIds();
      let cursor = Math.max(0, initial ?? 0), lockedHint = false;
      G.audio.music('title', { fade: .35 });
      G.setScene({
        name: 'practice-select',
        enter() { document.body.classList.add('p5-selection'); },
        leave() { document.body.classList.remove('p5-selection'); },
        update() {
          const I = G.input;
          if (I.hit('pause')) { G.goTitle(); return; }
          const d = I.hit('right') ? 1 : I.hit('left') ? -1 : I.hit('down') || I.hit('up') ? 4 : 0;
          if (d) { cursor = (cursor + d + ids.length) % ids.length; lockedHint = false; G.audio.sfx('blip', { vol: .3 }); }
          if (I.tap) {
            const { x, y } = I.tap;
            if (x > 549 && y < 42) { G.goTitle(); return; }
            for (let i = 0; i < ids.length; i++) {
              const b = tile(i);
              if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) {
                if (ids[i] === 'heavy_weather' && !hwUnlocked()) { cursor = i; lockedHint = true; return; }
                G.startPractice(ids[i]); return;
              }
            }
          } else if (I.okHit()) {
            if (ids[cursor] === 'heavy_weather' && !hwUnlocked()) { lockedHint = true; return; }
            G.startPractice(ids[cursor]);
          }
        },
        drawUI(g) {
          rect(g, 0, 0, 640, 360, dark);
          print(g, 'GREEN DOLPHIN STREET PRISON', 19, 10, '#62c4dc', 10);
          txt(g, '替身训练场', 18, 24, paper, true); txt(g, '返回标题', 558, 18, muted);
          ids.forEach((id, i) => {
            const [hero, stand, , , accent] = G.P6_ROSTER[id], b = tile(i), on = cursor === i;
            const locked = id === 'heavy_weather' && !hwUnlocked();
            rect(g, b.x, b.y, b.w, b.h, on ? accent : '#2b4a5a');
            rect(g, b.x + 1, b.y + 1, b.w - 2, b.h - 2, locked ? '#0b151e' : on ? '#142c3a' : '#0e202c');
            if (on) rect(g, b.x + 1, b.y + 1, 4, b.h - 2, accent);
            print(g, G.P6_STAND_EN[rosterKeys.indexOf(id)], b.x + 10, b.y + 8, locked ? '#5e7a8a' : accent, id === 'heavy_weather' ? 9 : 10);
            const stAt = G.atlas(G.KITS[id].standId), hAt = G.atlas(id === 'heavy_weather' ? 'weather' : id);
            if (!locked) {
              if (stAt?.ready()) stAt.draw(g, 'idle', 0, b.x + 86, b.y + 78, { scale: 1.35 });
              if (hAt?.ready()) hAt.draw(g, 'idle', hAt.frameAt('idle', G.clk.ui), b.x + 54, b.y + 79, { scale: 1.35 });
            } else {
              txt(g, '未解锁', b.x + 52, b.y + 44, '#8aa8b8', true);
            }
            rect(g, b.x + 6, b.y + 82, b.w - 12, 1, '#2b4a5a');
            txt(g, hero, b.x + 10, b.y + 83, locked ? '#7894a6' : paper, true);
            txt(g, locked ? '第13章解锁' : stand, b.x + 10, b.y + 99, locked ? '#607a8a' : muted);
          });
          const data = G.P6_ROSTER[ids[cursor]];
          rect(g, 18, 304, 604, 1, '#36687e');
          const showLock = lockedHint || (ids[cursor] === 'heavy_weather' && !hwUnlocked());
          txt(g, showLock ? '通关第 13 章「恶魔的彩虹」，解锁「天气预报·狂风暴雨」' : 'I  ' + data[2] + '     U  ' + data[3], 19, 317, data[4], true);
          txt(g, '方向键选人   Enter 确认   Esc 返回', 19, 342, muted);
        },
      });
    };

    P.playPractice = async id => {
      if (!window.JOJO_PART6?.active) return oldPlay(id);
      if (id === 'emporio' || (id === 'heavy_weather' && !hwUnlocked())) return;
      const run = G.runId, kit = G.KITS[id], S = G.S, ids = trainingIds();
      S.party([id], { leader: id });
      const stage = G.p5Stage.base('p6_practice', 'p6_bg_01', 320, {
        x0: 0, x1: 320, yMin: 122, yMax: 146, ground: 134, music: 'battle',
      });
      await S.setStage(stage, { x: 124, y: 134, fade: false, music: 'battle' });
      if (run !== G.runId) return;
      S.player.setStand(kit.standId); S.player.visible = true; G.fadeA = 0;
      await S.fight({
        id: 'p6_training_' + id, practice: id, skills: G.P6Combat, p5Boss: true, arena: [12, 308],
        heavyWeather: id === 'heavy_weather',
        lead: id, playerMinHp: 1, energy: { start: 100 }, losable: false,
        waves: [[{
          id: 'practice_gwess', cid: 'p6_gwess', name: '奎丝', boss: true, hp: 450, minHp: 1, armor: true, x: 178, y: 134,
          kit: {
            hp: 450, speed: 28, moves: [],
            brain(e, dt, c) {
              if (e.mem?.snailUntil > c.t || e.rootT || e.stunT) return true;
              const p = c.player;
              if (!p || p.dead || p.remove || p.hp <= 0 || p.untargetable) {
                e.mem.confusedUntil = Math.max(e.mem.confusedUntil || 0, c.t + .25);
                if (c.data.moving) G.combat.walkTo(e, e.x, e.y, 0, e.speed);
                return true;
              }
              e.facing = p.x < e.x ? -1 : 1;
              if (c.data.moving) {
                G.combat.walkTo(e, p.x - e.facing * 26, p.y, dt, e.speed || 26);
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
          if (I.hit('practiceTarget') || (tap && tap.y < 36 && tap.x > 424 && tap.x <= 535)) {
            c.data.moving = !c.data.moving;
            if (!c.data.moving) {
              c.boss.energy = 0;
              for (const h of G.world.hazards) if (h.owner === c.boss) h.dead = true;
              delete c.data.enemyUltimateNotice;
            }
          }
          if (I.hit('swap') || (tap && tap.y < 36 && tap.x >= 365 && tap.x <= 424)) { Promise.resolve().then(() => G.openPractice(ids.indexOf(id))); return; }
          c.player.energy = 100; c.player.hp = Math.max(1, c.player.hp);
          if (c.boss.hp <= 1 && !c.data.refill) c.data.refill = c.t + 1;
          if (c.data.refill && c.t >= c.data.refill) { c.boss.hp = c.boss.maxHp; c.data.refill = 0; }
          if (!G.enemyUltimate.sealed(c.player) && c.player.stand?.mode === 'hidden') c.player.stand?.summon({ instant: true, sfx: false });
        },
      });
    };

    P.practiceHUD = (g, c) => {
      if (!window.JOJO_PART6?.active) return oldHUD(g, c);
      const id = c.spec.practice;
      const [name, stand, skill, ult, color] = G.P6_ROSTER[id], e = c.boss;
      rect(g, 0, 0, 640, 38, dark); rect(g, 0, 37, 640, 1, color); rect(g, 14, 8, 3, 22, color);
      txt(g, name, 22, 5, paper, true); txt(g, stand, 22, 23, color);
      print(g, G.P6_STAND_EN[rosterKeys.indexOf(id)], 164, 9, color, 11); txt(g, '绿海豚街监狱 · 训练场', 164, 23, muted);
      txt(g, 'Q 换人', 372, 13, muted); txt(g, c.data.moving ? 'T 对练中' : 'T 固定靶', 439, 13, muted); txt(g, 'R 复位', 559, 13, muted);
      rect(g, 0, 321, 640, 39, dark); rect(g, 0, 321, 640, 1, color);
      txt(g, 'J 普攻   I ' + skill + '   U ' + ult, 15, 328, paper);
      txt(g, '方向键移动   K 闪避   L 格挡', 15, 345, color);
      G.hud.drawLeader(g, c.player, 34);
      G.P6Combat.drawHud(g, c);
      if (e) {
        G.hud.drawBoss(g, e, 34);
        txt(g, '命中 ' + c.data.hits + '   伤害 ' + Math.round(c.data.damage), 443, 345, color);
      }
    };
  }

  function registerChapterCards() {
    G.D.ui ||= {};
    G.D.ui.chapters ||= {};
    for (const chapter of source) {
      const suffix = String(chapter.id).padStart(2, '0');
      const key = 'p6_ch' + suffix;
      const imgKey = 'p6/ui/chapter/' + key;
      const cv = document.createElement('canvas');
      cv.width = 640; cv.height = 360;
      const g = cv.getContext('2d');
      const grad = g.createLinearGradient(0, 0, 640, 360);
      grad.addColorStop(0, '#0f162a');
      grad.addColorStop(0.55, '#1b1132');
      grad.addColorStop(1, '#0c1f24');
      g.fillStyle = grad;
      g.fillRect(0, 0, 640, 360);
      // 石之海斜纹底纹与双框装饰
      g.strokeStyle = 'rgba(72, 224, 196, 0.08)';
      g.lineWidth = 1;
      for (let x = -360; x < 640; x += 28) {
        g.beginPath(); g.moveTo(x, 360); g.lineTo(x + 360, 0); g.stroke();
      }
      g.strokeStyle = '#38d6b8';
      g.lineWidth = 2;
      g.strokeRect(24, 24, 592, 312);
      g.strokeStyle = 'rgba(255, 224, 96, 0.45)';
      g.lineWidth = 1;
      g.strokeRect(32, 32, 576, 296);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = 'bold 13px monospace';
      g.fillStyle = '#5eead4';
      g.fillText("JOJO'S BIZARRE ADVENTURE · PART 6 STONE OCEAN", 320, 74);
      g.font = 'bold 18px "Microsoft YaHei", sans-serif';
      g.fillStyle = '#ffd84d';
      g.fillText('第 ' + chapter.id + ' 章', 320, 122);
      g.font = 'bold 38px "Microsoft YaHei", sans-serif';
      g.lineWidth = 6;
      g.strokeStyle = '#090612';
      g.strokeText(chapter.title || key, 320, 178);
      g.fillStyle = '#fff7dc';
      g.fillText(chapter.title || key, 320, 178);
      if (chapter.subtitle) {
        g.font = '15px "Microsoft YaHei", sans-serif';
        g.fillStyle = '#a5f3fc';
        g.fillText(chapter.subtitle, 320, 228);
      }
      g.fillStyle = 'rgba(94, 234, 212, 0.35)';
      g.fillRect(180, 260, 280, 2);
      if (chapter.mechanic) {
        g.font = '12px "Microsoft YaHei", sans-serif';
        g.fillStyle = '#cbd5e1';
        g.fillText(chapter.mechanic, 320, 292);
      }
      G.D.img[imgKey] = cv.toDataURL('image/png');
      G.D.ui.chapters[key] = { image: imgKey, w: 640, h: 360 };
    }
  }

  function registerStages() {
    registerBackgrounds();
    registerChapterCards();
    for (const chapter of source) {
      const suffix = String(chapter.id).padStart(2, '0');
      G.STAGES['p6_ch' + suffix] = G.p5Stage.base('p6_ch' + suffix, 'p6_bg_' + suffix, 480, {
        x0: 0, x1: 480, yMin: 122, yMax: 146, ground: 134, music: 'battle',
      });
    }
  }

  async function sayScene(S, scene) {
    if (!scene) return;
    if (scene.music && G.audio?.music) G.audio.music(scene.music, { fade: 0.45 });
    const spawned = [];
    const st = G.world?.stage;
    for (const c of scene.cast || []) {
      const id = c.actor;
      const cid = G.D.chars['p6_' + id] && !fighters[id] ? 'p6_' + id : id;
      if (!G.D.chars[cid] && !fighters[id]) registerEnemy(id, c.name || enemyNames[id] || id);
      const finalCid = G.D.chars['p6_' + id] && !fighters[id] ? 'p6_' + id : id;
      const existing = st?.find?.(finalCid);
      const tx = scaled(c.x || 280);
      if (existing) {
        existing.x = tx;
        existing.y = 134;
        if (c.facing != null) existing.facing = c.facing;
      } else if (G.D.chars[finalCid]) {
        const a = S.spawn(finalCid, tx, 134, { facing: c.facing != null ? c.facing : -1 });
        if (a) spawned.push(a);
      }
    }
    try {
      if (scene.narration) await S.say(null, scene.narration);
      for (const line of scene.lines || []) {
        if (line.music && G.audio?.music) G.audio.music(line.music, { fade: 0.45 });
        const cid = G.D.chars['p6_' + line.actor] && !fighters[line.actor] ? 'p6_' + line.actor : line.actor;
        await S.say(cid, line.text);
      }
    } finally {
      for (const a of spawned) S.remove(a);
    }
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
      await S.setStage(stage, { x: 140, y: 134, facing: 1, music: chapter.intro?.music || 'tension' });
      await sayScene(S, chapter.intro);
      if (chapter.prelude?.prompt) await S.say(null, chapter.prelude.prompt);
      if (G.audio?.music) G.audio.music('battle', { fade: 0.35 });
      await S.fight({
        id: 'p6_boss_' + String(chapter.id).padStart(2, '0'), lead, arena: [12, 468],
        skills: G.P6Combat, heavyWeather: chapter.id === 13,
        onWave(_s, wi, [enemy], _attempt, c) {
          enemy.moves = enemy.kit.moves;
          G.P6Combat.wave(c, chapter, encounters[wi].data, wi);
        },
        vsPortrait: encounters[0].battle.actorId, p5Boss: true, p5MaxHp: mainBoss.hp,
        allies: roster.filter(id => id !== lead), swap: roster.length > 1,
        losable: true, finish: 'ko', bench: 'stay', energy: { start: 15 },
        waves: encounters.map(({ data, battle }) => [{
          cid: battle.actorId, actor: battle.actorId, name: battle.name, boss: true, hp: data.hp,
          x: scaled(data.x || 427), y: scaled(data.y || 268), kit: battle.kit,
          minHp: chapter.objective?.kind === 'catch' ? 1 : 0, moves: battle.moves, phases: battle.phases, speed: battle.kit.speed,
        }]),
      });
      if (chapter.id === 13) G.store?.set?.('p6-heavy-weather', true);
      // 提前预加载并解码章末 To Be Continued 配乐，确保定格瞬间零延迟响起。
      G.audio?.prefetch?.('theme_continued');
      await sayScene(S, chapter.outro);
      await S.tbc();
    };
    return [key, '第' + chapter.id + '章　' + chapter.title, chapter.mechanic];
  }

  // 第六部成就配置单独留在第六部数据层，由共用成就引擎 p5_achievements.js 读取。
  const p6BattleDefs = {
    1: ['咕咕玩偶', '击败奎丝'],
    2: ['曼哈顿转运站', '击败约翰格里·A'],
    3: ['斗魂骇客', '击败麦昆与 F·F'],
    4: ['讨债人', '击败米拉休'],
    5: ['跳跃杰克闪电', '击败拉格·朗格勒'],
    6: ['阴魂不散', '击败运动极限'],
    7: ['陨石与龙之梦', '击败威斯伍德与健藏'],
    8: ['夺回记忆 DISC', '击退 Yo-Yo Ma 与白蛇'],
    9: ['监狱枷锁', '击败缪缪'],
    10: ['波西米亚狂想曲', '击退狂想曲幻影'],
    11: ['天之火', '击败里奇艾尔'],
    12: ['地底世界', '击败凡苏斯'],
    13: ['宿命兄弟', '迎战普奇神父（白蛇）'],
    14: ['莫比乌斯之环', '迎战普奇神父（C-MOON）'],
    15: ['命运的尽头', '击败普奇神父（天堂制造）'],
  };
  const p6Achievements = {
    storageKey: 'p6-achievements',
    legacyKeys: ['p5-achievements'],
    allChaptersDesc: '完成从第1章到第15章的全部章节。',
    battles: source.map(ch => {
      const num = ch.id;
      const [name, desc] = p6BattleDefs[num] || [ch.boss?.name || ch.title, '战胜本章首领'];
      return {
        id: 'p6_boss_' + String(num).padStart(2, '0'),
        num,
        name,
        desc: '在「' + ch.title + '」中' + desc + '。',
        tier: num <= 3 ? 'bronze' : num === source.length ? 'gold' : 'silver',
        hidden: num >= 9,
      };
    }),
    chapterToBattleId(key) {
      const m = String(key || '').match(/^p6_ch(\d+)$/);
      return m ? 'p6_boss_' + m[1] : null;
    },
  };

  window.JOJO_PART6 = {
    active: false,
    names: source.map(chapter => runChapter(chapter)),
    chapters: source,
    achievements: p6Achievements,
    activate() { this.active = true; },
  };
  registerStages();
  registerHeroes();
  if (G.D.packs) G.D.packs = {};
  if (G.D.packKeys) delete G.D.packKeys.bg_common;
  G.D.packKeys.core = [...new Set([
    ...(G.D.packKeys.core || []),
    ...Object.keys(G.D.img).filter(key => key.startsWith('p6/')),
  ])];
})();
