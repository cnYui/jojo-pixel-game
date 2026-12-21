// 第一、二、七部共用三至六部同款像素标题（Title A）、角色图集、章节演出与独立存档入口。
'use strict';
(() => {
  const G = window.G, D = G.D, m = window.Chapter, frames = window.TRIAL_FRAMES;
  const part = m.part, first = part === 1, tour = part === 7;
  // 第三部的老年乔瑟夫已占用 joseph，青年时期使用独立角色 ID。
  const hero = part === 2 ? 'young_joseph' : m.id, rival = tour ? 'gyro' : first ? 'ghoul' : 'boxer';
  const key = 'p' + part + '_ch01', bg = key + (tour ? '_coast' : first ? '_garden' : '_street');
  const root='../../第五部/游戏/';
  for (const pack of [...Object.values(D.packs), ...Object.values(D.audio.music)]) {
    if (pack.file && !/^(?:[a-z]+:|\/)/i.test(pack.file)) pack.file = root + pack.file;
  }
  D.packsLoaded['bg_' + key] = true;

  function image(id, file) {
    D.img[id] = window.TRIAL_ART[file];
    D.packKeys.core.push(id);
    return id;
  }

  function register(id, name, player) {
    const file = player ? m.id : id, base = player ? '' : 'foe-';
    const body = image('trial/body/' + id, 'trial-' + file);
    const portrait = image('pixel-cutins/' + id, base + 'cut');
    image(portrait + '@vs128', base + 'vs');
    (D.pixelCutins ||= {})[id] = id;
    const face = player ? image('trial/face/' + id, 'trial-face') : portrait;
    (D.hudFaces ||= {})[id] = { front: true, image: face };
    (G.NAMES ||= {})[id] = name;
    D.chars[id] = {
      name, image: body, cell: frames.cell, pivot: frames.pivot, kind: 'char',
      top: 31, bodyW: 6, animations: frames.desc, heads: { normal: [face, face] },
      aliases: {
        run: 'walk', cmd: 'jab', cmd2: 'cross', cmd_hold: 'windup', punch: 'jab', upper: 'rise',
        pose: 'idle', attack: 'jab', punch_heavy: 'rise', block: 'guard', special: 'skill', shock: 'hurt', getup: 'hurt',
      },
    };
    if (player) {
      D.heroes[id] = {
        cid: id, cn: name, short: name, stand: null,
        burst: ['#170e2e', '#422962', m.color],
        panel: '#140f20', accent: m.color, nameColor: m.color, blipHz: 460,
      };
    }
  }

  register(hero, m.name, true);
  register(rival, m.foe, false);

  // 牙在回转、普攻、必杀与标题待机时显形。
  let tuskKey = null;
  if (tour) {
    tuskKey = image('trial/tusk', 'trial-tusk');
    const draw = G.Actor.prototype.draw;
    G.Actor.prototype.draw = function (g, cx, cy, opts) {
      if (this.cid === hero && this.visible && this.alpha > 0 &&
        (this.atk || this.state === 'special' || this.anim === 'rush' || this.anim === 'skill')) {
        // 牙在世界场景中跟随第七部与第六部统一后的人景比例缩放，标题页立绘仍走原尺寸。
        const t = this.ownT || 0, sc = G.actorScale ? G.actorScale(this) : (this.scale || 1);
        g.save();
        g.globalAlpha *= this.alpha;
        g.translate(Math.round(this.x - cx - this.facing * 13 * sc), Math.round(this.y - this.z - cy - 10 * sc + Math.sin(t * 7) * 1.5 * sc));
        g.scale(this.facing * sc, sc); g.imageSmoothingEnabled = false;
        g.drawImage(G.image(tuskKey), -19, -23, 40, 32);
        g.restore();
      }
      return draw.call(this, g, cx, cy, opts);
    };
  }

  const scene = image('trial/scene', 'scene');
  image('trial/poster', 'hero');
  const ground = 137;
  D.bg[bg] = { w: 480, h: 180, ground, walk: [125, 149], layers: [{ type: 'pano', image: scene, k: 1 }], placeholder: false };
  G.STAGES[key] = G.p5Stage.base(key, bg, 480, { x0: 0, x1: 480, yMin: 125, yMax: 149, ground, music: 'battle' });
  const skills = G.trialSkills(m, hero, rival);
  const boss = G.KITS[rival], hp = boss.hp;

  if (tour) {
    for (const [suffix, name] of [['desert', 'dune'], ['coast', 'bay']]) {
      const k = 'sbr_' + suffix;
      D.bg[k] = { ...D.bg[bg], layers: [{ type: 'pano', image: image('trial/' + name, name), k: 1 }] };
      G.STAGES[k] = G.p5Stage.base(k, k, 480, { x0: 0, x1: 480, yMin: 125, yMax: 149, ground, music: 'battle' });
    }
  }

  async function duel(S, leg = 0, route) {
    if (!route) await S.chapterCard(key);
    S.party([hero], { leader: hero });
    const stage = route?.continental || [key, 'sbr_desert', 'sbr_coast'][leg], floor = route?.floor ?? ground;
    await S.setStage(stage, { x: 139, y: floor, facing: 1, music: 'battle' });
    const lines = route?.continental
      ? ['杰洛，趁风还没起来，陪我再确认一次铁球回转的轨迹！', '这棵白桦树我们已经绕过三次了！守住十八秒，冲出迷失森林！', '列车已经在冒烟了！最后一场切磋，我要看穿你的双重回转！']
      : [m.intro, '流沙越来越深了！稳住慢舞者的节奏，撑过这十八秒！', '海湾终点旗就在眼前了！来吧杰洛，让我正面接下你的双重回转！'];
    await S.say(hero, lines[leg]);
    const result = await S.fight({
      id: stage + '_duel', lead: hero, arena: [18, 462], skills,
      allies: [], swap: false, vsPortrait: rival, losable: true, finish: 'ko', survive: leg === 1 ? 18 : undefined,
      energy: { start: 36 },
      onWave(_, _wi, [enemy], _attempt, c) {
        skills.open(c, enemy);
        if (leg === 1) G.ui.hint('守住 18 秒，上下错线避开铁球', 3);
        if (leg === 2) enemy.energy = 72;
      },
      waves: [[{
        cid: rival, name: m.foe, hp: leg === 1 ? 999 : leg === 2 ? 245 : hp, boss: true, kit: boss,
        x: tour ? 275 : 243, y: floor, speed: boss.speed, facing: -1,
      }]],
    });
    return { hp: G.world.player.hp, maxHp: G.world.player.maxHp, retries: result.attempts - 1 };
  }

  // ---- 与四/五/六部一致的像素化 Title Screen A 资源烘焙 ----
  const THEME = first ? {
    rays: ['12071e', '1f0b30', '311246', '481a5e', '682578', '8f3590'],
    spark1: '#ff7096', spark2: '#ffe4ec',
    fill: ['#fff4f7', '#ff7096', '#b01848'], edge: '#230826', shadow: '#100414',
    enText: 'PHANTOM  BLOOD', enCol: '#ffb6c9',
    barBg: '#11061c', barLine: '#e8527a', barSub: '#5a1d38', menuOn: '#ffd6e4',
    emblemCols: { k: '#1a0622', h: '#fff7fb', l: '#ff7ea5', d: '#b31d4e', b: '#ffd86b' },
    emblemRows: [
      '....kkkk...',
      '..kkllllkk.',
      '.kllhhhhllk',
      '.klhkkkkhlk',
      'kllkbbbbkll',
      'klhkbbbbkhl',
      'kllkhllhkll',
      '.klhkkkkhlk',
      '.kllllhlllk',
      '..kllhhhllk',
      '..kldddddlk',
      '...klllllk.',
      '....kdddk..',
      '.....kkk...',
    ],
  } : tour ? {
    rays: ['061224', '0a1e38', '0f2e50', '16436c', '1f5d8e', '3382b5'],
    spark1: '#64d8ff', spark2: '#e8fbff',
    fill: ['#f0fdff', '#62dcff', '#1c6ab8'], edge: '#0b1e3b', shadow: '#050d1c',
    enText: 'STEEL  BALL  RUN', enCol: '#9beeff',
    barBg: '#061422', barLine: '#44b8dc', barSub: '#16455a', menuOn: '#dcf8ff',
    emblemCols: { k: '#06192b', h: '#f5ffff', l: '#64dcff', d: '#1e75a8', b: '#ffd85a' },
    emblemRows: [
      '..kkk...kkk',
      '.klllk.kbbb',
      'kllhllkbbbb',
      'klh.kkkkbb.',
      'klh..kk.k..',
      'klh........',
      'klh....kk..',
      'kllk..kllk.',
      '.kllkkllhk.',
      '.kllllllhk.',
      '..kllllhkk.',
      '...kddddk..',
      '....kkkk...',
      '...........',
    ],
  } : {
    rays: ['180918', '280f22', '3e1828', '5b242c', '82392c', 'b3582c'],
    spark1: '#ffb347', spark2: '#fff4c2',
    fill: ['#fffbe0', '#ffae38', '#c83e0b'], edge: '#260d18', shadow: '#12050b',
    enText: 'BATTLE  TENDENCY', enCol: '#ffd584',
    barBg: '#130812', barLine: '#e5942e', barSub: '#5e3214', menuOn: '#ffe588',
    emblemCols: { k: '#1c0912', h: '#fff8e8', l: '#ff5268', d: '#9e112a', b: '#ffd24c' },
    emblemRows: [
      '.....kk....',
      '....kbbk...',
      '...kbhhbk..',
      '..kblhhlbk.',
      '.kbllhhllbk',
      'kblllhhlllb',
      'kblhhhhhhlb',
      'kblllhhlllb',
      '.kbllhhllbk',
      '..kblddlbk.',
      '...kbddbk..',
      '....kbbk...',
      '.....kk....',
      '...........',
    ],
  };

  const titleRoot = 'ui/title' + part + '/';

  function bakePixelText(str, size, fillStops, edgeCol, shadowCol, edgeW, shadowD, spacing) {
    const pad = edgeW + 8;
    const probe = document.createElement('canvas').getContext('2d');
    const fontSpec = '900 ' + size + 'px "Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", sans-serif';
    probe.font = fontSpec;
    const chars = [...str];
    const widths = chars.map(ch => Math.ceil(probe.measureText(ch).width));
    const totalW = widths.reduce((a, b) => a + b, 0) + Math.max(0, chars.length - 1) * spacing;
    const h = Math.ceil(size * 1.24);
    const W = totalW + pad * 2, H = h + pad * 2;

    const maskCv = document.createElement('canvas');
    maskCv.width = W; maskCv.height = H;
    const mg = maskCv.getContext('2d');
    mg.font = fontSpec;
    mg.textBaseline = 'top';
    mg.fillStyle = '#fff';
    let cx = pad;
    chars.forEach((ch, idx) => {
      mg.fillText(ch, cx, pad + Math.round(size * 0.08));
      cx += widths[idx] + spacing;
    });
    const mData = mg.getImageData(0, 0, W, H);
    const alpha = new Uint8Array(W * H);
    let minY = H, maxY = 0, minX = W, maxX = 0;
    for (let i = 0; i < alpha.length; i++) {
      if (mData.data[i * 4 + 3] >= 118) {
        alpha[i] = 1;
        const x = i % W, y = (i / W) | 0;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
      }
    }
    if (maxY < minY) minY = 0, maxY = H - 1, minX = 0, maxX = W - 1;

    const outCv = document.createElement('canvas');
    outCv.width = W; outCv.height = H;
    const og = outCv.getContext('2d');
    const out = og.createImageData(W, H);
    const parseHex = hex => {
      const n = parseInt(hex.slice(1), 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    };
    const put = (x, y, rgb) => {
      if (x < 0 || x >= W || y < 0 || y >= H) return;
      const idx = (y * W + x) * 4;
      out.data[idx] = rgb[0]; out.data[idx + 1] = rgb[1]; out.data[idx + 2] = rgb[2]; out.data[idx + 3] = 255;
    };

    if (shadowCol && shadowD) {
      const sRgb = parseHex(shadowCol);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (!alpha[y * W + x]) continue;
        for (let dy = -edgeW; dy <= edgeW; dy++) for (let dx = -edgeW; dx <= edgeW; dx++) {
          if (dx * dx + dy * dy <= edgeW * edgeW + 1) put(x + dx + shadowD[0], y + dy + shadowD[1], sRgb);
        }
      }
    }
    const eRgb = parseHex(edgeCol);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!alpha[y * W + x]) continue;
      for (let dy = -edgeW; dy <= edgeW; dy++) for (let dx = -edgeW; dx <= edgeW; dx++) {
        if (dx * dx + dy * dy <= edgeW * edgeW + 1) put(x + dx, y + dy, eRgb);
      }
    }
    const stops = fillStops.map(parseHex);
    const span = Math.max(1, maxY - minY);
    for (let y = 0; y < H; y++) {
      const u = Math.max(0, Math.min(1, (y - minY) / span));
      let rgb;
      if (stops.length === 3) {
        const a = u < .52 ? stops[0] : stops[1], b = u < .52 ? stops[1] : stops[2];
        const k = u < .52 ? u / .52 : (u - .52) / .48;
        rgb = [0, 1, 2].map(j => Math.round(a[j] + (b[j] - a[j]) * k));
      } else {
        rgb = stops[0];
      }
      for (let x = 0; x < W; x++) {
        if (!alpha[y * W + x]) continue;
        const topEdge = y === 0 || !alpha[(y - 1) * W + x];
        put(x, y, topEdge && size >= 40 ? [255, 255, 255] : rgb);
      }
    }
    og.putImageData(out, 0, 0);
    const cropL = Math.max(0, minX - edgeW - 2), cropT = Math.max(0, minY - edgeW - 2);
    const cropR = Math.min(W, maxX + edgeW + (shadowD ? shadowD[0] : 0) + 3);
    const cropB = Math.min(H, maxY + edgeW + (shadowD ? shadowD[1] : 0) + 3);
    const finalCv = document.createElement('canvas');
    finalCv.width = Math.max(1, cropR - cropL);
    finalCv.height = Math.max(1, cropB - cropT);
    finalCv.getContext('2d').drawImage(outCv, cropL, cropT, finalCv.width, finalCv.height, 0, 0, finalCv.width, finalCv.height);
    return finalCv.toDataURL('image/png');
  }

  function bakeEmblem() {
    const half = THEME.emblemRows, pal = THEME.emblemCols;
    const w = half[0].length * 2 - 1, h = half.length;
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const g = cv.getContext('2d');
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < half[y].length; x++) {
        const c = pal[half[y][x]];
        if (!c) continue;
        g.fillStyle = c;
        g.fillRect(x, y, 1, 1);
        g.fillRect(w - 1 - x, y, 1, 1);
      }
    }
    return cv.toDataURL('image/png');
  }

  D.img[titleRoot + 'logo_main'] = bakePixelText(m.title, 58, THEME.fill, THEME.edge, THEME.shadow, 3, [3, 4], 4);
  D.img[titleRoot + 'logo_en'] = bakePixelText(THEME.enText, 11, [THEME.enCol], THEME.edge, null, 1, null, 3);
  D.img[titleRoot + 'emblem'] = bakeEmblem();
  if (D.img['ui/title5/logo_sub']) D.img[titleRoot + 'logo_sub'] = D.img['ui/title5/logo_sub'];
  for (const k of ['logo_main', 'logo_en', 'emblem', 'logo_sub']) {
    if (D.img[titleRoot + k]) D.packKeys.core.push(titleRoot + k);
  }

  let goBaked = false;
  function ensureTitleGo() {
    if (goBaked) return;
    if (!D.img['ui/title5/go']) { goBaked = true; return; }
    const src = G.image('ui/title5/go');
    if (!G.ready(src)) return;
    goBaked = true;
    const cv = document.createElement('canvas');
    cv.width = src.naturalWidth; cv.height = src.naturalHeight;
    const g = cv.getContext('2d');
    g.drawImage(src, 0, 0);
    const id = g.getImageData(0, 0, cv.width, cv.height);
    const n1 = parseInt(THEME.edge.slice(1), 16), n2 = parseInt(THEME.enCol.slice(1), 16);
    const c1 = [(n1 >> 16) & 255, (n1 >> 8) & 255, n1 & 255];
    const c2 = [(n2 >> 16) & 255, (n2 >> 8) & 255, n2 & 255];
    for (let i = 0; i < id.data.length; i += 4) {
      if (!id.data[i + 3]) continue;
      const lum = (id.data[i] * .3 + id.data[i + 1] * .59 + id.data[i + 2] * .11) / 255;
      id.data[i] = Math.round(c1[0] + (c2[0] - c1[0]) * lum);
      id.data[i + 1] = Math.round(c1[1] + (c2[1] - c1[1]) * lum);
      id.data[i + 2] = Math.round(c1[2] + (c2[2] - c1[2]) * lum);
    }
    g.putImageData(id, 0, 0);
    D.img[titleRoot + 'go'] = cv.toDataURL('image/png');
    G.image(titleRoot + 'go');
  }

  G.STORY[key] = async S => { await duel(S); await S.tbc(); };

  window.JOJO_EPISODE = {
    part,
    title: m.title,
    sub: m.sub,
    color: m.color,
    titleRoot,
    titleColors: THEME.rays,
    theme: THEME,
    bgSceneKey: bg,
    tour: window.SBRCampaign,
    duel,
    skills,
    hero,
    rival,
    roster: skills.roster,
    battles: [],
    clues: [],
    names: [[key, '第1章　' + m.level, m.title]],
    controls: '方向键 / WASD 移动；Q 换队长。\n自由：E 调查沿途线索、与伙伴交谈。\n战斗：J 三连与连打；K 闪避；L 格挡，\n看准命中前按 L 弹反；I 角色技能，能量满按 U 必杀。\nEnter / 空格 / 点击确认；Esc 暂停。',
    ensureTitleGo,
    drawTitleBackdrop(g, step, t) {
      const im = G.image(scene);
      if (!G.ready(im)) return;
      const cam = Math.round(80 + 68 * Math.sin(step / 94));
      g.save();
      g.globalAlpha = .37;
      g.imageSmoothingEnabled = false;
      g.drawImage(im, cam, 0, 320, 180, 0, 0, 320, 180);
      g.restore();
    },
    drawTitleActors(g, t, frame, bob) {
      ensureTitleGo();
      if (first) {
        const willAt = G.D.chars.ep1_will ? G.atlas('ep1_will') : null;
        if (willAt?.ready()) willAt.draw(g, 'idle', 0, 138, 151 + bob, { scale: 2.02, aura: { color: '#ffd86b', t, alpha: .32 } });
        G.atlas(hero).draw(g, 'idle', frame, 175, 156, { scale: 2.34, aura: { color: '#ffcd58', t, alpha: .45 } });
      } else if (tour) {
        const tk = tuskKey && G.image(tuskKey);
        if (tk && G.ready(tk)) {
          g.save(); g.imageSmoothingEnabled = false;
          g.drawImage(tk, 125, 86 + bob, 52, 42);
          g.restore();
        }
        const gyroAt = G.atlas('gyro');
        if (gyroAt?.ready()) gyroAt.draw(g, 'idle', 0, 206, 152, { scale: 2.12 });
        G.atlas(hero).draw(g, 'idle', frame, 166, 156, { scale: 2.32, aura: { color: '#7fecff', t, alpha: .42 } });
      } else {
        const caeAt = G.D.chars.ep2_caesar ? G.atlas('ep2_caesar') : null;
        if (caeAt?.ready()) caeAt.draw(g, 'idle', 0, 137, 151 + bob, { scale: 2.06, aura: { color: '#73faff', t, alpha: .36 } });
        G.atlas(hero).draw(g, 'idle', frame, 176, 156, { scale: 2.34, aura: { color: '#93ef9b', t, alpha: .42 } });
      }
    },
  };
})();
