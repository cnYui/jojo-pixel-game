// 第五部成就的定义、判定和独立存档。战斗与探索按实际完成的事件记账。
'use strict';
(function () {
  const G = window.G;
  const epPart = window.Chapter?.part;
  const getKey = () => epPart ? 'p' + epPart + '-achievements' : window.JOJO_PART6 ? 'p6-achievements' : 'p5-achievements';
  const enabled = !G.dbg.autotest && !/[?&]debug=1(?:&|$)/.test(location.search);
  const defs = [];
  const chapterBadges = new Map(), battleBadges = new Map();
  const queue = [];
  const clues = new Set(), lifeForms = ['vine', 'butterfly'];
  const LIFE = 'life_pair', EVIDENCE = 'three_clues', ALL_CHAPTERS = 'all_chapters';
  let state;

  function define(id, cat, name, desc, tier, hidden = false) {
    const def = { id, cat, name, desc, tier, hidden };
    defs.push(def);
    return def;
  }

  function readFrom(key) {
    const saved = G.store.get(key, null);
    if (!saved || saved.v !== 1 || !saved.got || typeof saved.got !== 'object' || Array.isArray(saved.got)) return null;
    const got = Object.create(null);
    for (const { id } of defs) {
      const when = saved.got[id];
      if (Number.isSafeInteger(when) && when >= 0 && when <= 864e13) got[id] = when;
    }
    return {
      v: 1, got,
      life: Array.isArray(saved.life) ? [...new Set(saved.life.filter(id => lifeForms.includes(id)))] : [],
      evidence: Array.isArray(saved.evidence) ? [...new Set(saved.evidence.filter(id => clues.has(id)))] : [],
    };
  }
  function read() {
    const k = getKey();
    const cur = readFrom(k);
    if (cur) return cur;
    if (window.JOJO_PART6) {
      const legacy = readFrom('p5-achievements');
      if (legacy && Object.keys(legacy.got).length > 0) return legacy;
    }
    return null;
  }

  const has = id => state.got[id] !== undefined;
  function unlock(def, notify = true, when = Date.now()) {
    if (!def || has(def.id)) return false;
    state.got[def.id] = when;
    if (notify) queue.push(def);
    return true;
  }
  function unlockId(id, notify, when) { return unlock(defs.find(def => def.id === id), notify, when); }
  function collect(def, values, id, goal) {
    if (values.includes(id)) return false;
    values.push(id);
    if (values.length >= goal) unlockId(def);
    return true;
  }
  function checkJourney(notify = true) {
    return [...chapterBadges.values()].every(def => has(def.id)) &&
      unlockId(ALL_CHAPTERS, notify, notify ? Date.now() : 0);
  }
  function update(fn) {
    if (!enabled || !state) return;
    // 同源多标签页在写之前合并记录，避免覆盖另一个标签页刚取得的成就。
    const latest = read();
    if (latest) {
      Object.assign(state.got, latest.got);
      state.life = [...new Set([...latest.life, ...state.life])];
      state.evidence = [...new Set([...latest.evidence, ...state.evidence])];
    }
    if (fn()) G.store.set(getKey(), state);
  }

  G.ach = {
    enabled,
    init(chapters, oldProgress) {
      for (const [i, chapter] of chapters.entries()) {
        const tier = i < 3 ? 'bronze' : i < chapters.length - 1 ? 'silver' : 'gold';
        const def = define('chapter_' + chapter.key, 'story', chapter.sub, '完成' + chapter.title + '。', tier, i >= 7);
        chapterBadges.set(chapter.key, def);
      }
      const ep = window.JOJO_EPISODE;
      if (ep) {
        for (const cId of ep.clues || []) clues.add(cId);
        for (const b of ep.battles || []) {
          const tier = b.num <= 3 ? 'bronze' : b.num === chapters.length ? 'gold' : 'silver';
          battleBadges.set(b.id, define(b.id, 'battle', b.name, '在「' + b.title + '」中战胜' + b.name + '。', tier, b.num >= 8));
        }
        define(EVIDENCE, 'explore', '沿途的线索', '主动调查三处不同的场景线索。', 'bronze');
        define('all_clues', 'explore', '全部调查', '调查所有章节中的场景线索。', 'silver');
        define('parry_win', 'skill', '正中时机', '在获胜的一次尝试中成功弹反。', 'bronze');
        define('no_damage', 'skill', '无伤制胜', '在可战败的战斗中，无伤且未用放水获胜。', 'gold');
        define('retry_win', 'skill', '再来一次', '选择重试并赢下一场战斗。', 'silver');
        define(ALL_CHAPTERS, 'story', '黄金精神', '完成从第1章到终章的全部章节。', 'gold');
      } else if (window.JOJO_PART6) {
        const p6Chapters = (window.JOJO_PART6.chapters || window.P6_CHAPTERS || []).slice().sort((a, b) => a.id - b.id);
        const p6Battles = {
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
        for (const ch of p6Chapters) {
          const id = 'p6_boss_' + String(ch.id).padStart(2, '0');
          const [bName, bDesc] = p6Battles[ch.id] || [ch.boss?.name || ch.title, '战胜本章首领'];
          const tier = ch.id <= 3 ? 'bronze' : ch.id === p6Chapters.length ? 'gold' : 'silver';
          battleBadges.set(id, define(id, 'battle', bName, '在「' + ch.title + '」中' + bDesc + '。', tier, ch.id >= 9));
        }
        define('parry_win', 'skill', '正中时机', '在获胜的一次尝试中成功弹反。', 'bronze');
        define('no_damage', 'skill', '无伤制胜', '在可战败的战斗中，无伤且未用放水获胜。', 'gold');
        define('retry_win', 'skill', '再来一次', '选择重试并赢下一场战斗。', 'silver');
        define(ALL_CHAPTERS, 'story', '黄金精神', '完成从第1章到第15章的全部章节。', 'gold');
      } else {
        for (const [id, name, desc] of [
          ['b_pro1_taxi', '别想开走', '拦下出租车，追回行李。'],
          ['b_ch1_1', '车厢里的拉链', '撑过布加拉提在车厢中的攻击。'],
          ['b_ch1_2', '街头对决', '在站前广场战胜布加拉提。'],
        ]) battleBadges.set(id, define(id, 'battle', name, desc, 'bronze'));
        for (const [key, p5ep] of Object.entries(G.P5_EPISODES)) {
          for (const [, scene] of p5ep.scenes.entries()) {
            const sceneId = scene.id;
            if (scene.explore) for (let n=0;n<(scene.investigations?.length||1);n++) clues.add(sceneId+'_clue'+n);
            if (scene.fight) {
              const id = scene.fight.id, name = scene.fight.name;
              const hidden = (key === 'ch7' && scene.fight.enemy === 'diavolo') || key === 'ch8' || key === 'final';
              battleBadges.set(id, define(id, 'battle', name, '在战斗中击败' + name + '。', key === 'final' ? 'gold' : 'silver', hidden));
            }
          }
        }
        for (const [key, p5ep] of Object.entries(G.P5_EPISODES)) define('games_'+key,'skill','一气呵成·'+p5ep.title.split('　')[0],'本章小游戏全部一次通过。','bronze');
        define('all_clues','explore','全部调查','调查所有章节的线索。','silver');
        define('taxi_freeze', 'skill', '原地停住', '用回音 ACT 3 压住出租车并赢下追车战。', 'bronze');
        define('parry_win', 'skill', '正中时机', '在获胜的一次尝试中成功弹反。', 'bronze');
        define('no_damage', 'skill', '无伤制胜', '在可战败的战斗中，无伤且未用放水获胜。', 'gold');
        define('retry_win', 'skill', '再来一次', '选择重试并赢下一场战斗。', 'silver');
        define(LIFE, 'explore', '生命的形状', '在第1章用黄金体验赋予藤蔓和蝴蝶生命。', 'silver');
        define(EVIDENCE, 'explore', '沿途的线索', '主动调查三处不同的后续章节线索。', 'silver');
        define(ALL_CHAPTERS, 'story', '黄金精神', '完成从序章到终章的全部章节。', 'gold');
      }

      state = read();
      if (state) {
        if (window.JOJO_PART6) {
          let backfilled = false;
          for (const chapter of chapters) {
            const cId = 'chapter_' + chapter.key;
            const m = String(chapter.key || '').match(/^p6_ch(\d+)$/);
            const bId = m ? 'p6_boss_' + m[1] : null;
            if (bId && state.got[cId] !== undefined && state.got[bId] === undefined) {
              if (unlockId(bId, false, state.got[cId])) backfilled = true;
            }
          }
          if (backfilled) G.store.set(getKey(), state);
        }
        return;
      }
      state = { v: 1, got: Object.create(null), life: [], evidence: [] };
      update(() => {
        if (oldProgress) {
          const startIdx = (ep || window.JOJO_PART6) ? 0 : 1;
          for (const chapter of chapters.slice(startIdx, oldProgress.max)) {
            unlock(chapterBadges.get(chapter.key), false, 0);
            if (window.JOJO_PART6) {
              const m = String(chapter.key || '').match(/^p6_ch(\d+)$/);
              if (m) unlockId('p6_boss_' + m[1], false, 0);
            }
          }
          if (oldProgress.clear) {
            const last = chapters[chapters.length - 1];
            unlock(chapterBadges.get(last?.key), false, 0);
            if (window.JOJO_PART6 && last) {
              const m = String(last.key || '').match(/^p6_ch(\d+)$/);
              if (m) unlockId('p6_boss_' + m[1], false, 0);
            }
          }
        }
        checkJourney(false);
        // 新玩家打开标题时不建立空存档，以免容器把它当作已有本机进度。
        return Object.keys(state.got).length > 0;
      });
    },
    chapterDone(key) {
      update(() => {
        const changed = unlock(chapterBadges.get(key));
        return checkJourney() || changed;
      });
    },
    battleWon(id, { attempt, assist, hurt, parry, losable, freezes }) {
      const def = battleBadges.get(id);
      if (!def) return;
      update(() => {
        let changed = unlock(def);
        if (id === 'b_pro1_taxi' && freezes > 0) changed = unlockId('taxi_freeze') || changed;
        if (parry > 0) changed = unlockId('parry_win') || changed;
        if (losable && hurt === false && !assist) changed = unlockId('no_damage') || changed;
        if (attempt > 0) changed = unlockId('retry_win') || changed;
        return changed;
      });
    },
    gamesDone(key) { update(() => unlockId('games_'+key)); },
    life(id) {
      if (lifeForms.includes(id)) update(() => collect(LIFE, state.life, id, lifeForms.length));
    },
    investigate(id) {
      if (clues.has(id)) update(() => { const changed=collect(EVIDENCE,state.evidence,id,3); if(state.evidence.length===clues.size) return unlockId('all_clues')||changed; return changed; });
    },
    list(cat) { return defs.filter(def => !cat || def.cat === cat); },
    has,
    date(id) { return state.got[id]; },
    count() { return defs.filter(def => has(def.id)).length; },
    progress(id) {
      if (id === LIFE) return [state.life.length, lifeForms.length];
      if (id === EVIDENCE) return [Math.min(state.evidence.length, 3), 3];
      return null;
    },
    nextToast() { return queue.shift(); },
  };
})();
